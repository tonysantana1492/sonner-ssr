import { stale } from './history.js';
import type { Frame } from './flow.js';

type Cleanup = () => void | Promise<void>;
type Listener = (frame: Frame, cursor?: string) => void;
export type Resume = {
  after?: string;
  ready(cursor: string, reset: boolean): void;
  error(error: unknown): void;
};
export interface RealtimeBroker {
  /** Recipients of a group published at the same time, 64 by default. Raise it if publish groups its writes. */
  concurrency?: number;
  publish(recipient: string, frame: Frame): void | Promise<void>;
  subscribe(recipient: string, listener: Listener, resume?: Resume): Cleanup | Promise<Cleanup>;
}
type Entry = { cursor: string; frame: Frame };
// Applications sharing a broker need a namespace even if their user ids happen to differ.
export function recipientKey(value: string, field = 'recipient') {
  if (typeof value !== 'string' || !value.trim() || value.length > 512) throw TypeError('Invalid ' + field);
  return value;
}
function topic(namespace: string, recipient: string) {
  return 'sonner-ssr:realtime:' + encodeURIComponent(namespace) + ':' + encodeURIComponent(recipient);
}

// What a journal still holds. base is the cursor right before the first row, or '0' when nothing is known.
type Journal = { rows: Entry[]; base: string };

// Another program can write in the store. Its entry is refused later, but the ones after it still arrive.
function readFrame(raw: string): Frame {
  try {
    return JSON.parse(raw);
  } catch {
    return null as unknown as Frame;
  }
}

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
    const id = row.frame?.id ?? row.cursor;
    // Advance in journal order even when a late result belongs to an older run.
    const previous = latest.get(id)?.frame;
    const frame = previous && row.frame && stale(previous, row.frame.seq, row.frame.sentAt) ? previous : row.frame;
    latest.delete(id);
    latest.set(id, { frame, cursor: row.cursor });
  }
  for (const row of latest.values()) listener(row.frame, row.cursor);
  return tail;
}

/** One process. Next.js can load a module once for its actions and once for its routes, so keep it on `globalThis`. */
export function memoryBroker({
  limit = 64,
  ttlMs = 120_000,
  maxBytes = 8 * 1024 * 1024,
  /** Recipients whose last position is remembered after their messages expire. One beyond them clears its cards. */
  maxRecipients = 10_000,
} = {}): RealtimeBroker {
  for (const n of [limit, ttlMs, maxBytes, maxRecipients])
    if (!Number.isSafeInteger(n) || n < 1) throw RangeError('Invalid replay limit');
  const channels = new Map<string, Set<Listener>>();
  // Queue nested publishes behind the current fan-out so all readers see the same order.
  const deliveries: Array<() => void> = [];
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
    if (bases.size > maxRecipients && oldest !== undefined) bases.delete(oldest);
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
      const nested = deliveries.length > 0;
      for (const fn of channels.get(owner) ?? []) deliveries.push(() => fn(structuredClone(frame), item.cursor));
      if (nested) return;
      const errors: unknown[] = [];
      for (const deliver of deliveries)
        try {
          deliver();
        } catch (error) {
          errors.push(error);
        }
      deliveries.length = 0;
      if (errors.length) throw errors[0];
    },
    subscribe(owner, listener, resume) {
      prune();
      const stored = { rows: Array.from(journal.get(owner) ?? []), base: bases.get(owner) ?? '0' };
      // The ready callback and the replay itself may publish synchronously.
      let backlog: Parameters<Listener>[] | undefined = [];
      const receive: Listener = (...args) => {
        if (backlog) backlog.push(args);
        else listener(...args);
      };
      const listeners = channels.get(owner) ?? new Set<Listener>();
      channels.set(owner, listeners);
      listeners.add(receive);
      const stop = () => {
        if (listeners.delete(receive) && !listeners.size) channels.delete(owner);
      };
      try {
        replay(stored, (f, id) => listener(structuredClone(f), id), resume);
        for (const args of backlog) listener(...args);
        backlog = undefined;
        return stop;
      } catch (error) {
        stop();
        throw error;
      }
    },
  };
}

type Subscriber = {
  subscribe(channel: string, listener: (value: string) => void): Promise<unknown>;
  unsubscribe(channel: string, listener: (value: string) => void): Promise<unknown>;
  on?(event: 'ready', listener: () => void): unknown;
};
type Failures = { onError?: (error: unknown) => void };
/** Redis Pub/Sub. Nothing is stored, so a page misses what is sent while it is away. */
export function redisBroker({
  client,
  subscriber,
  namespace,
  onError = console.error,
}: {
  client: { publish(channel: string, value: string): Promise<unknown> };
  /** A connection of its own, for subscriptions only. */
  subscriber: Subscriber;
  /** Keeps applications and environments apart in one Redis. */
  namespace: string;
} & Failures): RealtimeBroker {
  recipientKey(namespace, 'namespace');
  return {
    async publish(recipient, frame) {
      await client.publish(topic(namespace, recipient), JSON.stringify(frame));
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
      async function pass() {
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
      }
      async function drain() {
        while (dirty && !stopped) await pass();
        busy = false;
      }
      const go = () => void drain().catch((e) => resume?.error(e));
      let initial = true;
      const off = await watch(key, () => {
        if (stopped) return;
        dirty = true;
        if (busy) return;
        busy = true;
        go();
      });
      try {
        await pass();
      } catch (e) {
        stopped = true;
        await off();
        throw e;
      }
      // The rest goes on alone. Updates that never stop must not hold back the checks of the session.
      go();
      return () => {
        stopped = true;
        return off();
      };
    },
  };
}

// A single atomic append + wake-up, no blocking Redis connection per browser.
export function redisStreamsBroker({
  client,
  subscriber,
  namespace,
}: {
  client: { sendCommand(args: string[]): Promise<unknown> };
  /** A connection of its own, for subscriptions only. */
  subscriber: Subscriber;
  /** Keeps applications and environments apart in one Redis. */
  namespace: string;
}): RealtimeBroker {
  recipientKey(namespace, 'namespace');
  // A wake-up sent while the subscriber was away is lost, but its frame is stored. node-redis emits
  // 'ready' once it has subscribed again.
  const wakes = new Set<() => void>();
  subscriber.on?.('ready', () => {
    for (const wake of wakes) wake();
  });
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
      const from = (start: string) => ['XRANGE', key, start, '+'];
      let command =
        cursor === undefined
          ? ['XREVRANGE', key, '+', '-', 'COUNT', '1']
          : from(/^\d{1,19}-\d{1,19}$/.test(cursor) ? cursor : '-');
      const load = async () => (await client.sendCommand(command)) as [string, string[]][];
      let rows = await load(),
        base = '0';
      if (!rows.length) {
        base = ((await client.sendCommand(['GET', last(key)])) as string | null) ?? base;
        // An update can land between the two reads.
        rows = await load();
      }
      // The page saw a message that Redis lost, as when a replica takes over. It gets everything that is stored.
      if (cursor !== undefined && rows[0]?.[0] !== cursor && (rows[0]?.[1][3] ?? base) !== cursor) {
        command = from('-');
        rows = await load();
      }
      return {
        base: rows[0]?.[1][3] ?? base,
        rows: rows.map(([cursor, [, raw = '']]) => ({ cursor, frame: readFrame(raw) })),
      };
    },
    async (key, wake) => {
      await subscriber.subscribe(key, wake);
      wakes.add(wake);
      return async () => {
        wakes.delete(wake);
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
const batchSize = 500;
/** A replacer for JSON. PostgreSQL refuses a zero character and half of a surrogate pair. */
export const storable = (_: string, value: unknown) =>
  typeof value === 'string' ? value.replaceAll('\0', '').replace(/\p{Surrogate}/gu, '\uFFFD') : value;
// NOTIFY holds a database-wide lock until its transaction is on disk, so one transaction per recipient
// queues the whole server. Updates that arrive during a write leave together in the next one.
function batched(write: (batch: string) => Promise<unknown>) {
  type Item = { key: string; cursor: string; frame: string; resolve(): void; reject(error: unknown): void };
  const queue: Item[] = [];
  let busy = false;
  // A row cannot change twice in one statement: the updates of a recipient travel together, in order.
  function send(items: Item[]) {
    const topics = new Map<string, { events: string[]; prev: string }>();
    for (const { key, cursor, frame } of items) {
      const topic = topics.get(key) ?? { events: [], prev: '' };
      topics.set(key, topic);
      topic.events.push('{"cursor":"' + cursor + '",' + topic.prev + '"frame":' + frame + '}');
      topic.prev = '"prev":"' + cursor + '",';
    }
    return write(
      '[' + Array.from(topics, ([key, { events }]) => `{"topic":${JSON.stringify(key)},"events":[${events}]}`) + ']',
    );
  }
  function take() {
    const seen = new Map<string, number>();
    let size = 0,
      count = 0;
    for (const { key, frame } of queue) {
      const n = (seen.get(key) ?? 0) + 1;
      size += frame.length;
      if (count === batchSize || n > 64 || (count && size > 1 << 20)) break;
      seen.set(key, n);
      count++;
    }
    return queue.splice(0, count);
  }
  async function drain() {
    await null;
    while (queue.length) {
      const items = take();
      try {
        await send(items);
        for (const item of items) item.resolve();
      } catch (error) {
        // The database refused some value and stored nothing. Any other failure may have been stored.
        if (items.length > 1 && /^(22|23|54)/.test(String((error as { code?: unknown } | null)?.code)))
          for (const item of items) await send([item]).then(item.resolve, item.reject);
        else for (const item of items) item.reject(error);
      }
    }
    busy = false;
  }
  return (key: string, frame: Frame) =>
    new Promise<void>((resolve, reject) => {
      queue.push({ key, cursor: crypto.randomUUID(), frame: JSON.stringify(frame, storable), resolve, reject });
      if (busy) return;
      busy = true;
      void drain();
    });
}
type Notice = { channel: string; payload?: string };
type PostgresListener = {
  query(sql: string): Promise<unknown>;
  on(event: 'notification', listener: (event: Notice) => void): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
  on(event: 'end', listener: () => void): unknown;
  end(): Promise<unknown>;
};
/** `connect` opens a dedicated connection. The broker owns it, and calls `connect` again when it is lost. */
export async function postgresBroker({
  pool: db,
  connect,
  namespace,
  onError = console.error,
}: {
  pool: { query(sql: string, params: string[]): Promise<{ rows: { events: Stored[]; tail?: string | null }[] }> };
  connect: () => Promise<PostgresListener>;
  /** Keeps applications and environments apart in one database. */
  namespace: string;
} & Failures) {
  if (typeof connect !== 'function') throw TypeError('Expected a LISTEN connection factory');
  recipientKey(namespace, 'namespace');
  const handlers = new Map<string, Set<() => void>>();
  let current: PostgresListener | undefined,
    timer: ReturnType<typeof setTimeout> | undefined,
    closed = false,
    told = '';
  // An outage fails again with each attempt. Each reason is reported once.
  function report(error: unknown) {
    const reason = String(error);
    if (told !== reason) onError(error);
    told = reason;
  }
  function end(connection: PostgresListener) {
    void Promise.resolve()
      .then(() => connection.end())
      .catch(() => {});
  }
  async function listen() {
    const connection = await connect();
    let lost = false;
    // node-postgres emits both events for one loss, and kills the process if nobody listens to 'error'.
    const drop = (error: unknown = Error('PostgreSQL LISTEN connection ended')) => {
      if (lost) return;
      lost = true;
      if (current !== connection) return;
      current = undefined;
      end(connection);
      if (closed) return;
      report(error);
      retry(100);
    };
    connection.on('error', drop);
    connection.on('end', () => drop());
    connection.on('notification', ({ channel, payload }) => {
      if (!lost && channel === 'sonner_realtime' && payload) for (const wake of handlers.get(payload) ?? []) wake();
    });
    try {
      await connection.query('LISTEN sonner_realtime');
      if (lost) throw Error('PostgreSQL LISTEN connection ended');
    } catch (error) {
      lost = true;
      end(connection);
      throw error;
    }
    if (closed) return end(connection);
    current = connection;
    told = '';
  }
  function retry(delay: number) {
    timer = setTimeout(async () => {
      try {
        await listen();
        // What arrived meanwhile is stored.
        for (const wakes of handlers.values()) for (const wake of wakes) wake();
      } catch (error) {
        if (closed) return;
        report(error);
        retry(Math.min(delay * 2, 5000));
      }
    }, delay);
  }
  // A server that starts during an outage would keep the failure of this module for as long as it runs.
  try {
    await listen();
  } catch (error) {
    report(error);
    retry(100);
  }
  const broker = journalBroker(
    'postgres:' + namespace,
    // Every process locks the rows in the same order, so two groups cannot block each other.
    batched((batch) =>
      db.query(
        `INSERT INTO sonner_realtime(topic,events)
        SELECT topic, events FROM jsonb_to_recordset($1::jsonb) AS batch(topic text, events jsonb) ORDER BY topic
        ON CONFLICT(topic) DO UPDATE SET updated_at=now(), events=
        jsonb_path_query_array(
          CASE WHEN sonner_realtime.updated_at <= now() - interval '5 minutes' THEN '[]'::jsonb ELSE sonner_realtime.events END,
          '$[$drop to last]',
          jsonb_build_object('drop', greatest(0, jsonb_array_length(sonner_realtime.events) + jsonb_array_length(excluded.events) - 64))
        ) || jsonb_set(excluded.events, '{0,prev}', coalesce(sonner_realtime.events->-1->'cursor', 'null'))
        RETURNING pg_notify('sonner_realtime', topic)`,
        [batch],
      ),
    ),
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
    concurrency: batchSize,
    async close() {
      closed = true;
      clearTimeout(timer);
      handlers.clear();
      await current?.end();
    },
  };
}
