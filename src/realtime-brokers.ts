import type { Frame } from './flow.js';

type Cleanup = () => void | Promise<void>;
type Listener = (frame: Frame, cursor?: string) => void;
export type Resume = {
  after?: string;
  ready(cursor: string, reset: boolean): void;
  error(error: unknown): void;
};
export interface RealtimeBroker {
  publish(recipient: string, frame: Frame): void | Promise<void>;
  subscribe(recipient: string, listener: Listener, resume?: Resume): Cleanup | Promise<Cleanup>;
}
type Entry = { cursor: string; frame: Frame };
export function recipientKey(value: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 512) throw TypeError('Invalid recipient');
  return value;
}
function topic(namespace: string, recipient: string) {
  return 'sonner-ssr:realtime:' + encodeURIComponent(recipientKey(namespace)) + ':' + encodeURIComponent(recipient);
}

// What a journal still holds. base is the cursor right before the first row, or '0' when nothing is known.
type Journal = { rows: Entry[]; base: string };

// A fresh connection starts at the current tail. Reconnects replay only newer
// snapshots, coalescing progress ticks by card, never by per-card sequence alone.
// Expiry alone is not a gap: the client missed something only if it saw neither a stored row nor base.
function replay({ rows, base }: Journal, listener: Listener, resume?: Resume) {
  const after = resume?.after;
  const tail = rows.at(-1)?.cursor ?? base;
  if (!after) {
    resume?.ready(tail, false);
    return tail;
  }
  const index = rows.findIndex((row) => row.cursor === after);
  const missing = index === -1 && after !== base;
  resume?.ready(missing ? base : after, missing);
  const latest = new Map<string, Entry>();
  for (const row of rows.slice(index + 1)) {
    latest.delete(row.frame.id);
    latest.set(row.frame.id, row);
  }
  for (const row of latest.values()) listener(row.frame, row.cursor);
  return tail;
}

export function memoryBroker({ limit = 64, ttlMs = 120_000, maxBytes = 8 * 1024 * 1024 } = {}): RealtimeBroker {
  for (const n of [limit, ttlMs, maxBytes])
    if (!Number.isSafeInteger(n) || n < 1) throw RangeError('Invalid replay limit');
  const channels = new Map<string, Set<Listener>>();
  type Item = Entry & { expires: number; bytes: number; owner: string };
  const journal = new Map<string, Set<Item>>();
  const all = new Set<Item>();
  // The last cursor dropped for each recipient tells an expired journal from a missed update.
  const bases = new Map<string, string>();
  let bytes = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function drop(item: Item) {
    all.delete(item);
    bytes -= item.bytes;
    const rows = journal.get(item.owner);
    rows?.delete(item);
    if (!rows?.size) journal.delete(item.owner);
    bases.delete(item.owner);
    bases.set(item.owner, item.cursor);
    const oldest = bases.keys().next().value;
    if (bases.size > 10_000 && oldest !== undefined) bases.delete(oldest);
  }
  function prune() {
    const now = Date.now();
    for (const item of all) {
      if (item.expires > now && bytes <= maxBytes) break;
      drop(item);
    }
    if (!timer && all.size) {
      timer = setTimeout(
        () => {
          timer = undefined;
          prune();
        },
        Math.min(ttlMs, 30_000),
      );
      timer.unref?.();
    }
  }
  return {
    publish(owner, input) {
      const frame = structuredClone(input);
      const item = {
        frame,
        owner,
        cursor: crypto.randomUUID(),
        expires: Date.now() + ttlMs,
        bytes: new TextEncoder().encode(JSON.stringify(frame)).length + owner.length * 2 + 128,
      };
      const rows = journal.get(owner) ?? new Set<Item>();
      journal.set(owner, rows);
      rows.add(item);
      all.add(item);
      bytes += item.bytes;
      const first = rows.values().next().value;
      if (first && rows.size > limit) drop(first);
      prune();
      for (const fn of channels.get(owner) ?? []) fn(structuredClone(frame), item.cursor);
    },
    subscribe(owner, listener, resume) {
      prune();
      const stored = { rows: Array.from(journal.get(owner) ?? []), base: bases.get(owner) ?? '0' };
      replay(stored, (f, id) => listener(structuredClone(f), id), resume);
      const listeners = channels.get(owner) ?? new Set<Listener>();
      channels.set(owner, listeners);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) channels.delete(owner);
      };
    },
  };
}

type Subscriber = {
  subscribe(channel: string, listener: (value: string) => void): Promise<unknown>;
  unsubscribe(channel: string, listener: (value: string) => void): Promise<unknown>;
};
export function redisBroker(
  publisher: { publish(channel: string, value: string): Promise<unknown> },
  subscriber: Subscriber,
  onError: (error: unknown) => void,
  namespace = 'default',
): RealtimeBroker {
  return {
    async publish(recipient, frame) {
      await publisher.publish(topic(namespace, recipient), JSON.stringify(frame));
    },
    async subscribe(recipient, listener) {
      const key = topic(namespace, recipient);
      const receive = (value: string) => {
        try {
          listener(JSON.parse(value));
        } catch (e) {
          onError(e);
        }
      };
      await subscriber.subscribe(key, receive);
      return async () => {
        await subscriber.unsubscribe(key, receive);
      };
    },
  };
}

// Register the wake-up listener before reading the journal. A notification
// arriving during a read schedules another pass, never a concurrent replay.
function journalBroker(
  namespace: string,
  append: (key: string, frame: Frame) => Promise<void>,
  read: (key: string, cursor?: string) => Promise<Journal>,
  watch: (key: string, wake: () => void) => Promise<Cleanup>,
): RealtimeBroker {
  return {
    publish: (owner, frame) => append(topic(namespace, owner), frame),
    async subscribe(owner, listener, resume) {
      const key = topic(namespace, owner);
      let cursor = resume?.after,
        busy = true,
        dirty = false,
        stopped = false;
      async function drain() {
        do {
          dirty = false;
          const stored = await read(key, cursor);
          if (stopped) return;
          cursor = replay(stored, listener, {
            ...(cursor && { after: cursor }),
            ready(id, reset) {
              if (cursor === undefined || reset || initial) resume?.ready(id, reset);
            },
            error(e) {
              resume?.error(e);
            },
          });
          initial = false;
        } while (dirty && !stopped);
        busy = false;
      }
      let initial = true;
      const off = await watch(key, () => {
        if (stopped) return;
        if (busy) {
          dirty = true;
          return;
        }
        busy = true;
        void drain().catch((e) => resume?.error(e));
      });
      try {
        await drain();
      } catch (e) {
        stopped = true;
        await off();
        throw e;
      }
      return () => {
        stopped = true;
        return off();
      };
    },
  };
}

// A single atomic append + wake-up, no blocking Redis connection per browser.
export function redisStreamsBroker(
  client: { sendCommand(args: string[]): Promise<unknown> },
  subscriber: Subscriber,
  namespace = 'default',
): RealtimeBroker {
  // Each entry names the one before it. The last id outlives the stream, in the same cluster slot.
  const last = (key: string) => '{' + key + '}:last';
  const append = `local id=redis.call('XADD',KEYS[1],'MAXLEN',128,'*','frame',ARGV[1],'prev',redis.call('GET',KEYS[2]) or '0')
redis.call('EXPIRE',KEYS[1],300)
redis.call('SET',KEYS[2],id,'EX',86400)
redis.call('PUBLISH',KEYS[1],id)
return id`;
  return journalBroker(
    'streams:' + namespace,
    async (key, frame) => {
      await client.sendCommand(['EVAL', append, '2', key, last(key), JSON.stringify(frame)]);
    },
    async (key, cursor) => {
      const command =
        cursor === undefined
          ? ['XREVRANGE', key, '+', '-', 'COUNT', '1']
          : ['XRANGE', key, /^\d+-\d+$/.test(cursor) ? cursor : '-', '+'];
      const load = async () => (await client.sendCommand(command)) as [string, string[]][];
      let rows = await load(),
        base = '0';
      if (!rows.length) {
        base = ((await client.sendCommand(['GET', last(key)])) as string | null) ?? base;
        // An update can land between the two reads.
        rows = await load();
      }
      return {
        base: rows[0]?.[1][3] ?? base,
        rows: rows.map(([cursor, [, raw = '']]) => ({ cursor, frame: JSON.parse(raw) })),
      };
    },
    async (key, wake) => {
      await subscriber.subscribe(key, wake);
      return async () => {
        await subscriber.unsubscribe(key, wake);
      };
    },
  );
}

// Run this migration once, outside request handling. One row per recipient
// serializes concurrent publishers and keeps the last 64 frames. Each event
// names the one before it, which tells an idle recipient from a missed update.
export const postgresSchema = `CREATE TABLE IF NOT EXISTS sonner_realtime (
  topic text PRIMARY KEY, events jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
)`;
type Stored = Entry & { prev?: string | null };
export async function postgresBroker(
  db: { query(sql: string, params: string[]): Promise<{ rows: { events: Stored[]; tail?: string | null }[] }> },
  connection: {
    query(sql: string): Promise<unknown>;
    on(event: 'notification', fn: (event: { channel: string; payload?: string }) => void): unknown;
    removeListener(event: 'notification', fn: (event: { channel: string; payload?: string }) => void): unknown;
  },
  namespace = 'default',
) {
  const handlers = new Map<string, Set<() => void>>();
  const receive = ({ channel, payload }: { channel: string; payload?: string }) => {
    if (channel === 'sonner_realtime' && payload) for (const wake of handlers.get(payload) ?? []) wake();
  };
  await connection.query('LISTEN sonner_realtime');
  connection.on('notification', receive);
  const broker = journalBroker(
    'postgres:' + namespace,
    async (key, frame) => {
      await db.query(
        `INSERT INTO sonner_realtime(topic,events) VALUES ($1, jsonb_build_array($2::jsonb))
        ON CONFLICT(topic) DO UPDATE SET updated_at=now(), events=
        (CASE WHEN sonner_realtime.updated_at <= now() - interval '5 minutes' THEN '[]'::jsonb WHEN jsonb_array_length(sonner_realtime.events)>=64 THEN sonner_realtime.events - 0
        ELSE sonner_realtime.events END) || jsonb_build_array((excluded.events->0) || jsonb_build_object('prev', sonner_realtime.events->-1->>'cursor'))
        RETURNING pg_notify('sonner_realtime', topic)`,
        [key, JSON.stringify({ cursor: crypto.randomUUID(), frame })],
      );
    },
    async (key) => {
      const [row] = (
        await db.query(
          `SELECT events->-1->>'cursor' AS tail,
          CASE WHEN updated_at > now() - interval '5 minutes' THEN events ELSE '[]'::jsonb END AS events
          FROM sonner_realtime WHERE topic=$1`,
          [key],
        )
      ).rows;
      const rows = row?.events ?? [];
      return { rows, base: (rows[0] ? rows[0].prev : row?.tail) ?? '0' };
    },
    async (key, wake) => {
      const listeners = handlers.get(key) ?? new Set();
      handlers.set(key, listeners);
      listeners.add(wake);
      return () => {
        listeners.delete(wake);
        if (!listeners.size) handlers.delete(key);
      };
    },
  );
  return {
    ...broker,
    async close() {
      connection.removeListener('notification', receive);
      await connection.query('UNLISTEN sonner_realtime');
      handlers.clear();
    },
  };
}
