import { actions, parseFrame, type Frame } from './flow.js';
import { composeNotification, type NotificationJSON, type MessageInput } from './json.js';

type Listener = (frame: Frame) => void;
type Cleanup = () => void | Promise<void>;

export interface RealtimeBroker {
  publish(recipient: string, frame: Frame): void | Promise<void>;
  subscribe(recipient: string, listener: Listener): Cleanup | Promise<Cleanup>;
}

function recipientKey(value: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 256) throw TypeError('Invalid recipient');
  return value;
}

// Only connected recipients are retained. No offline storage or process-to-process delivery.
export function memoryBroker(): RealtimeBroker {
  const channels = new Map<string, Set<Listener>>();
  return {
    publish(recipient, frame) {
      for (const listener of channels.get(recipient) ?? []) listener(structuredClone(frame));
    },
    subscribe(recipient, listener) {
      const listeners = channels.get(recipient) ?? new Set<Listener>();
      channels.set(recipient, listeners);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size && channels.get(recipient) === listeners) channels.delete(recipient);
      };
    },
  };
}

export function redisBroker(
  publisher: { publish(channel: string, value: string): Promise<unknown> },
  subscriber: {
    subscribe(channel: string, listener: (value: string) => void): Promise<unknown>;
    unsubscribe(channel: string, listener: (value: string) => void): Promise<unknown>;
  },
  onError: (error: unknown) => void,
): RealtimeBroker {
  const channel = (recipient: string) => 'sonner-ssr:realtime:' + encodeURIComponent(recipientKey(recipient));
  return {
    async publish(recipient, frame) {
      await publisher.publish(channel(recipient), JSON.stringify(frame));
    },
    async subscribe(recipient, listener) {
      const topic = channel(recipient);
      const receive = (value: string) => {
        try {
          listener(checkedFrame(value));
        } catch (error) {
          onError(error);
        }
      };
      await subscriber.subscribe(topic, receive);
      return async () => {
        await subscriber.unsubscribe(topic, receive);
      };
    },
  };
}

function checkedFrame(input: unknown): Frame {
  const frame = parseFrame(input);
  // Interactive business actions still use the existing authorized job routes.
  if (frame.notification && actions(frame.notification).some((action) => action.type === 'custom'))
    throw TypeError('Custom actions require an authorized live job route');
  return frame;
}

export type RealtimeOptions = {
  /** Return a trusted, tenant-qualified user ID from the application's authenticated session. */
  authorize: (request: Request) => string | null | Promise<string | null>;
  /** Reconnect periodically so the session and permissions are checked again. */
  maxConnectionMs?: number;
  onError?: (error: unknown) => void;
};

export function createRealtime(broker: RealtimeBroker = memoryBroker()) {
  async function publish(recipient: string, input: unknown) {
    await broker.publish(recipientKey(recipient), checkedFrame(input));
  }
  async function send(recipient: string, input: MessageInput | NotificationJSON) {
    const id = 'rt_' + crypto.randomUUID();
    await publish(recipient, {
      id,
      seq: 1,
      state: 'message',
      sentAt: Date.now(),
      done: true,
      notification: composeNotification(input),
    });
    return id;
  }
  /** One writer per notification. Calls are serialized even when the broker is asynchronous. */
  async function start(recipient: string, input: MessageInput | NotificationJSON) {
    const id = 'rt_' + crypto.randomUUID();
    let seq = 1;
    let finished = false;
    let tail: Promise<void> = Promise.resolve();
    await publish(recipient, {
      id,
      seq,
      state: 'message',
      sentAt: Date.now(),
      done: false,
      notification: composeNotification(input),
    });
    function change(notification: NotificationJSON | null, done: boolean) {
      const task = tail.then(async () => {
        if (finished) throw Error('Notification closed');
        await publish(recipient, {
          id,
          seq: seq + 1,
          state: 'message',
          sentAt: Date.now(),
          done,
          notification,
        });
        seq++;
        finished = done;
      });
      tail = task.catch(() => {});
      return task;
    }
    return {
      id,
      update: async (input: MessageInput | NotificationJSON) => change(composeNotification(input), false),
      finish: async (input: MessageInput | NotificationJSON) => change(composeNotification(input), true),
      dismiss: () => change(null, true),
    };
  }
  function routes({ authorize, maxConnectionMs = 60_000, onError = console.error }: RealtimeOptions) {
    if (!Number.isSafeInteger(maxConnectionMs) || maxConnectionMs < 1000 || maxConnectionMs > 300_000)
      throw RangeError('Expected a connection lifetime of 1–300 seconds');
    return {
      async GET(request: Request) {
        const owner = await authorize(request);
        if (!owner) return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } });
        const recipient = recipientKey(owner);
        const encode = new TextEncoder();
        let closed = false;
        let cleanup: Cleanup | undefined;
        let timer: ReturnType<typeof setInterval> | undefined;
        let expiry: ReturnType<typeof setTimeout> | undefined;
        let controller: ReadableStreamDefaultController<Uint8Array>;
        function release(stop: Cleanup) {
          void Promise.resolve().then(stop).catch(onError);
        }
        function stop(close = true) {
          if (closed) return;
          closed = true;
          clearInterval(timer);
          clearTimeout(expiry);
          request.signal.removeEventListener('abort', abort);
          if (cleanup) release(cleanup);
          if (close) controller.close();
        }
        function abort() {
          stop();
        }
        const body = new ReadableStream<Uint8Array>({
          async start(value) {
            controller = value;
            if (request.signal.aborted) return stop();
            request.signal.addEventListener('abort', abort, { once: true });
            expiry = setTimeout(abort, maxConnectionMs);
            try {
              const unsubscribe = await broker.subscribe(recipient, (input) => {
                if (closed) return;
                try {
                  // Never let a lagging browser grow an unbounded queue.
                  if ((controller.desiredSize ?? 0) < -32) return stop();
                  const frame = checkedFrame(input);
                  controller.enqueue(encode.encode('data: ' + JSON.stringify(frame) + '\n\n'));
                } catch (error) {
                  onError(error);
                  stop();
                }
              });
              if (closed) return release(unsubscribe);
              cleanup = unsubscribe;
              controller.enqueue(encode.encode(': connected\n\n'));
              timer = setInterval(() => {
                if ((controller.desiredSize ?? 0) > 0) controller.enqueue(encode.encode(': keepalive\n\n'));
              }, 15_000);
            } catch (error) {
              onError(error);
              stop();
            }
          },
          cancel() {
            stop(false);
          },
        });
        return new Response(body, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'private, no-store, no-transform',
            'X-Accel-Buffering': 'no',
            Vary: 'Cookie, Authorization',
          },
        });
      },
    };
  }
  return { send, start, publish, routes };
}

// Next.js may bundle publishers and route handlers separately; share the opt-in
// default broker within a single JS runtime, not across replicas.
const key = Symbol.for('sonner-ssr.realtime.v1');
const registry = globalThis as typeof globalThis & { [key]?: ReturnType<typeof createRealtime> };
registry[key] ??= createRealtime();
export const notifications = registry[key];
