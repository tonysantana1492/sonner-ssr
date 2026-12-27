import type { Delivery, DeliveryChannel } from './channels.js';
import { type ChannelError, publishAll } from './fanout.js';
import { actions, parseFrame, progress, type Frame } from './flow.js';
import { composeNotification, titled, type NotificationJSON, type MessageInput } from './json.js';
import { memoryBroker, recipientKey, storable, type RealtimeBroker } from './realtime-brokers.js';
export {
  memoryBroker,
  redisBroker,
  redisStreamsBroker,
  postgresBroker,
  postgresSchema,
  type RealtimeBroker,
} from './realtime-brokers.js';

export type Recipient = string | { tenantId: string; userId: string };
type Identity = Recipient | { userId: string; tenantId?: string; sessionKey: string };
type DocumentInput = MessageInput | NotificationJSON;
type Targets = Recipient | readonly Recipient[];
type MaybePromise<T> = T | Promise<T>;
type Audience = (id: string) => MaybePromise<readonly Recipient[]>;
type Directory = { organization?: Audience; group?: Audience; delivery?: Delivery };
export type RealtimeOptions = {
  authorize: (request: Request) => MaybePromise<Identity | null | undefined>;
  maxConnectionMs?: number;
  revalidateMs?: number;
  onError?: (error: unknown) => void;
};
function address(value: Identity) {
  if (typeof value === 'string') return 'u:' + recipientKey(value);
  const user = recipientKey(value.userId);
  // Without this, a tenant that is missing by mistake would reach the user of the same id without a tenant.
  if ('tenantId' in value && value.tenantId === undefined)
    throw TypeError('tenantId is undefined. Leave it out if the application has no tenants');
  return value.tenantId === undefined ? 'u:' + user : 't:' + JSON.stringify([recipientKey(value.tenantId), user]);
}
let explained = false;
function session(value: Identity) {
  return typeof value === 'object' && 'sessionKey' in value ? recipientKey(value.sessionKey) : '';
}
function check(doc: NotificationJSON | null) {
  if (doc && actions(doc).some((a) => a.type === 'custom'))
    throw TypeError('Custom actions require an authorized live job route');
  return doc;
}
// A reader could not show anything else, so it is refused here, where someone notices.
function sendable(input: unknown) {
  const frame = parseFrame(typeof input === 'string' ? input : JSON.stringify(input, storable));
  check(frame.notification);
  return frame;
}
const framed = (id: string, seq: number, notification: NotificationJSON | null, done: boolean) =>
  sendable({ id, seq, notification, state: 'message', sentAt: Date.now(), done });
/** Tells the page that another person is signed in now, without saying who. */
function fingerprint(key: string) {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(key)) hash = Math.imul(hash ^ byte, 0x01000193);
  return (hash >>> 0).toString(36);
}
// What a reader that does not keep up can leave in memory. It comes back and continues from its cursor.
const maxWaitingBytes = 2 * 1024 * 1024;
const cursorPattern = /^[a-zA-Z0-9_-]{1,100}$/;
type Stop = () => void | Promise<void>;
export function createRealtime(broker: RealtimeBroker = memoryBroker(), directory: Directory = {}) {
  async function publish(recipient: Recipient, input: unknown) {
    await broker.publish(address(recipient), sendable(input));
  }
  const invalidate = (recipient: Recipient) =>
    publish(recipient, {
      id: 'revoked_' + crypto.randomUUID(),
      seq: 1,
      state: 'revoked',
      sentAt: Date.now(),
      done: true,
      notification: null,
    });
  // Low-level send/start use null to bypass configured defaults and remain realtime-only.
  function targets(input: Targets, selected?: readonly DeliveryChannel[] | null) {
    const users: readonly Recipient[] = Array.isArray(input) ? input : [input as Recipient];
    if (selected !== null && directory.delivery) return directory.delivery(users, address, selected);
    if (selected && (!selected.length || selected.some((channel) => channel !== 'realtime')))
      throw Error('Configure delivery for external channels');
    return { users: new Map(users.map((user) => [address(user), user])) };
  }
  async function write(
    { users, deliver }: ReturnType<typeof targets>,
    id: string,
    seq: number,
    doc: NotificationJSON | null,
    done: boolean,
  ) {
    const frame = framed(id, seq, doc, done);
    const publish = (key: string) => broker.publish(key, frame);
    if (done && doc && deliver) return deliver(doc, publish, broker.concurrency);
    const errors = await publishAll(users, publish, broker.concurrency);
    if (errors.length && users.size === 1) throw errors[0]?.cause;
    if (errors.length) throw new AggregateError(errors, 'One or more notification deliveries failed');
  }
  async function send(recipient: Targets, input: DocumentInput) {
    return sendTo(targets(recipient, null), input);
  }
  async function sendTo(to: ReturnType<typeof targets>, input: DocumentInput) {
    const id = 'rt_' + crypto.randomUUID();
    await write(to, id, 1, composeNotification(input), true);
    return id;
  }
  async function start(recipient: Targets, input: DocumentInput) {
    return startFor(targets(recipient, null), input);
  }
  async function startFor(to: ReturnType<typeof targets>, input: DocumentInput) {
    const id = 'rt_' + crypto.randomUUID();
    let last = composeNotification(input),
      seq = 1,
      finished = false,
      tail = Promise.resolve();
    // Emails and texts cannot be taken back, so only the first result sends them.
    let sent = false;
    try {
      await write(to, id, seq, last, false);
    } catch (e) {
      // Nobody gets a handle to close the cards that did arrive.
      await write(to, id, ++seq, null, true).catch(() => {});
      throw e;
    }
    function change(value: NotificationJSON | null | (() => NotificationJSON), done: boolean) {
      const task = tail.then(async () => {
        if (finished || (sent && !done)) throw Error('Notification closed');
        const doc = typeof value === 'function' ? value() : value;
        check(doc);
        const { users, deliver } = to;
        const external = done && doc && deliver && !sent;
        if (external) {
          // Refused here, nothing was sent yet and another result can follow.
          framed(id, seq + 1, doc, done);
          sent = true;
        }
        try {
          await write(external ? to : { users }, id, ++seq, doc, done);
        } catch (e) {
          // The browser part can be repeated. A job with only external failures is over.
          finished =
            !!external &&
            !(e instanceof AggregateError && e.errors.some((x: ChannelError) => x.channel === 'realtime'));
          throw e;
        }
        if (doc) last = doc;
        finished = done;
      });
      tail = task.catch(() => {});
      return task;
    }
    const finish = async (input: DocumentInput) => change(composeNotification(input), true);
    return {
      id,
      update: async (input: DocumentInput) => change(composeNotification(input), false),
      progress: (percent: number) => change(() => progress(last, percent), false),
      finish,
      dismiss: () => change(null, true),
      success: (title: string) => finish({ type: 'success', title: titled(title, 'Success') }),
      error: (title: string) => finish({ type: 'error', title: titled(title, 'Error') }),
    };
  }
  function select(resolve: () => MaybePromise<Targets>) {
    function methods(selected?: readonly DeliveryChannel[]) {
      const audience = async () => targets(await resolve(), selected);
      const message = async (input: DocumentInput) => sendTo(await audience(), input);
      return {
        send: message,
        success: (title: string) => message({ type: 'success', title: titled(title, 'Success') }),
        info: (title: string) => message({ type: 'info', title: titled(title, 'Info') }),
        error: (title: string) => message({ type: 'error', title: titled(title, 'Error') }),
        warning: (title: string) => message({ type: 'warning', title: titled(title, 'Warning') }),
        loading: async (title: string) =>
          startFor(await audience(), { type: 'info', title: titled(title, 'Loading'), behavior: { sticky: true } }),
      };
    }
    return { ...methods(), via: (...channels: [DeliveryChannel, ...DeliveryChannel[]]) => methods(channels) };
  }
  function audience(kind: 'organization' | 'group', id: string) {
    return select(() => {
      const lookup = directory[kind];
      if (!lookup) throw Error('Configure an authorized ' + kind + ' resolver');
      return lookup(recipientKey(id));
    });
  }
  const notify = Object.assign((recipient: Targets) => select(() => recipient), {
    organization: (id: string) => audience('organization', id),
    group: (id: string) => audience('group', id),
  });

  function routes({
    authorize,
    maxConnectionMs = 60000,
    revalidateMs = 15000,
    onError = console.error,
  }: RealtimeOptions) {
    for (const n of [maxConnectionMs, revalidateMs])
      if (!Number.isSafeInteger(n) || n < 1000 || n > 300000) throw RangeError('Expected a duration of 1–300 seconds');
    return {
      async GET(request: Request) {
        const owner = await authorize(request);
        const params = new URL(request.url).searchParams;
        const headers = {
          'Cache-Control': 'private, no-store, no-transform',
          'X-Accel-Buffering': 'no',
          Vary: 'Cookie, Authorization',
          'Content-Type': 'text/event-stream; charset=utf-8',
        };
        const expected = params.get('session');
        if (!owner || (expected !== null && expected !== session(owner))) {
          if (owner && !explained && process.env.NODE_ENV === 'development') {
            explained = true;
            console.warn(
              'sonner-ssr: this page has another sessionKey than the one that auth returns, so it gets no messages. ' +
                'Unless somebody just signed in or out, return from auth the sessionKey of the Toaster.',
            );
          }
          if (['session', 'after', 'renew'].some((name) => params.has(name)) || request.headers.has('last-event-id'))
            return new Response('event: revoked\ndata: 1\n\n', { headers });
          return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } });
        }
        const key = address(owner),
          version = session(owner),
          pace = revalidateMs + '\ndata: ' + fingerprint(key);
        // Some versions of Next.js answer HEAD with GET, and never read or cancel its body.
        if (request.method === 'HEAD') return new Response(null, { headers });
        if (params.has('check') && expected)
          return new Response(null, {
            status: 204,
            headers: { 'Cache-Control': 'private, no-store', 'X-Sonner-Session': 'ok' },
          });
        const after = request.headers.get('last-event-id') || params.get('after');
        if (after && !cursorPattern.test(after)) return new Response(null, { status: 400 });
        let closed = false,
          cleanup: Stop | undefined,
          checking = false,
          live = false,
          doubted = false;
        let expiry: ReturnType<typeof setTimeout> | undefined, timer: ReturnType<typeof setInterval> | undefined;
        let controller: ReadableStreamDefaultController<Uint8Array>;
        const encoder = new TextEncoder();
        function release(fn: Stop) {
          void Promise.resolve().then(fn).catch(onError);
        }
        function stop(close = true) {
          if (closed) return;
          closed = true;
          clearTimeout(expiry);
          clearInterval(timer);
          request.signal.removeEventListener('abort', abort);
          if (cleanup) release(cleanup);
          if (close) controller.close();
        }
        function abort() {
          stop();
        }
        // The page opens its next stream while this one still delivers. A client that does not know the
        // event comes back when this one ends, without the seconds a browser waits after a failure.
        const overlap = Math.min(5000, maxConnectionMs / 4);
        function rotate() {
          emit('event: rotate\ndata: 1');
          expiry = setTimeout(() => {
            emit('retry: ' + Math.round(100 + Math.random() * 200));
            stop();
          }, overlap);
        }
        function error(e: unknown) {
          // The delay of a rotation would turn an outage into a burst of requests.
          emit('retry: ' + Math.round(3000 + Math.random() * 1000));
          stop();
          onError(e);
        }
        function emit(text: string) {
          if (!closed) controller.enqueue(encoder.encode(text + '\n\n'));
        }
        // This request keeps the cookies of its start. The page may have newer ones by now, or be another device
        // of the same person, so it asks again. That request decides whether the session is over.
        function doubt() {
          emit('event: recheck\ndata: 1');
          stop();
        }
        async function verify() {
          if (closed) return;
          // Without an answer nobody knows whether this session still counts.
          if (checking) return error(Error('auth did not answer within revalidateMs'));
          checking = true;
          try {
            const current = await authorize(request);
            if (!current || address(current) !== key || session(current) !== version) return doubt();
            if ((controller.desiredSize ?? 0) > 0) emit('event: ping\ndata: ' + revalidateMs);
          } catch (e) {
            error(e);
          } finally {
            checking = false;
          }
        }
        const source: UnderlyingDefaultSource<Uint8Array> = {
          async start(value) {
            controller = value;
            if (request.signal.aborted) return stop();
            request.signal.addEventListener('abort', abort, { once: true });
            expiry = setTimeout(rotate, maxConnectionMs - overlap);
            try {
              let ready = false;
              const greet = () => {
                if (!ready) emit('retry: 3000\nevent: ready\ndata: ' + pace);
                ready = true;
              };
              const unsubscribe = await broker.subscribe(
                key,
                (input, cursor) => {
                  if (closed) return;
                  try {
                    if (cursor && !cursorPattern.test(cursor)) throw Error('Invalid cursor');
                    if ((controller.desiredSize ?? 0) < -maxWaitingBytes) return stop();
                    let frame: Frame;
                    try {
                      frame = parseFrame(input);
                      check(frame.notification);
                    } catch (e) {
                      // Another program or version wrote it. Everything after it still arrives.
                      if (cursor) emit('id: ' + cursor + '\nevent: ready\ndata: ' + pace);
                      return onError(e);
                    }
                    // Without a journal, a message can come before the subscription is confirmed.
                    if (!cursor) greet();
                    if (frame.state === 'revoked' && frame.notification === null) {
                      if (live) return doubt();
                      // A stored one can be older than this session. Its own check decides.
                      doubted = true;
                      // The page moves past it, or its old position looks like a gap when this one expires.
                      if (cursor) emit('id: ' + cursor + '\nevent: ready\ndata: ' + pace);
                      return;
                    }
                    emit((cursor ? 'id: ' + cursor + '\n' : '') + 'data: ' + JSON.stringify(frame));
                  } catch (e) {
                    error(e);
                  }
                },
                {
                  ...(after && { after }),
                  error,
                  ready(cursor, reset) {
                    if (!cursorPattern.test(cursor)) throw Error('Invalid cursor');
                    ready = true;
                    emit('retry: 3000\nid: ' + cursor + '\nevent: ' + (reset ? 'reset' : 'ready') + '\ndata: ' + pace);
                  },
                },
              );
              if (closed) return release(unsubscribe);
              cleanup = unsubscribe;
              live = true;
              if (doubted) void verify();
              greet();
              timer = setInterval(verify, revalidateMs);
            } catch (e) {
              error(e);
            }
          },
          cancel() {
            stop(false);
          },
        };
        const body = new ReadableStream(source, { highWaterMark: 1, size: (chunk) => chunk.byteLength });
        return new Response(body, { headers });
      },
    };
  }
  return { send, start, publish, notify, routes, invalidate };
}
const key = Symbol.for('sonner-ssr.realtime.v1');
const registry = globalThis as typeof globalThis & { [key]?: RealtimeBroker };
const defaultBroker = registry[key] ?? memoryBroker();
registry[key] = defaultBroker;
/** What `sonner.config` exports: `notify` for your code, and `GET` for the route of the browser. */
export function defineConfig({
  auth,
  broker,
  organization,
  group,
  delivery,
  ...options
}: Omit<RealtimeOptions, 'authorize'> & Directory & { auth: RealtimeOptions['authorize']; broker?: RealtimeBroker }) {
  const directory = { ...(organization && { organization }), ...(group && { group }), ...(delivery && { delivery }) };
  // One broker in memory for the whole process, which survives the reloads of `next dev`.
  const api = createRealtime(broker ?? defaultBroker, directory);
  return { ...api, ...api.routes({ ...options, authorize: auth }) };
}
