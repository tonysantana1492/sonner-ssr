import {
  parseFrame,
  parseFlow,
  actions,
  transition,
  progress,
  measured,
  validId,
  validName,
  type Frame,
} from './flow.js';
import { readCommand } from './body.js';
import { parseNotification, composeNotification, titled, type NotificationJSON, type MessageInput } from './json.js';

// Only the job itself can mark a deferred update obsolete. A callback or store may
// throw a TypeError of its own, which must reach the caller.
/** @internal */
export class ObsoleteUpdate extends TypeError {}

export function createJob(
  input: unknown,
  id = 'job_' + crypto.randomUUID(),
  /** `save` also gets the sequence that opened the state. Give it back as `opened`, or its actions get a new key. */
  persistence?: {
    restore?: Frame;
    opened?: number;
    save: (frame: Frame, previous: number, opened: number) => void;
  },
) {
  const flow = parseFlow(input);
  if (!validId(id)) throw TypeError('Invalid job id');
  const listeners = new Set<(f: Frame) => void>();
  function frame(state: string, notification: NotificationJSON | null, seq: number, done = false): Frame {
    return { id, state, notification, seq, done, sentAt: Date.now() };
  }
  const start = flow.states[flow.initial];
  if (!start) throw TypeError('Missing initial state');
  let latest = frame(flow.initial, start.notification, 1);
  if (persistence?.restore) {
    latest = parseFrame(persistence.restore);
    if (latest.id !== id || !Object.hasOwn(flow.states, latest.state)) throw TypeError('Invalid checkpoint');
  } else persistence?.save(structuredClone(latest), 0, 1);
  // First sequence that shows the current state. Ticks after it keep the same buttons.
  let opened = persistence?.opened ?? latest.seq;
  let pending = false;
  // An action that did not answer in time. It can still be working, so its outcome is unknown until it settles.
  let late: { event: string; done: Promise<Frame> } | undefined;
  // Worker updates that arrive while an action is handled. They run in order when it settles.
  let waiting: { run: () => Frame; tick: boolean }[] = [];
  function verify(state: string, doc: NotificationJSON, done: boolean) {
    for (const button of actions(doc)) {
      if (button.type === 'custom') {
        if (done || !button.value || button.close !== false) throw TypeError('Invalid action for live state');
        transition(flow, state, button.value);
      }
    }
  }
  function publish(state: string, doc: NotificationJSON | null, done = false, tick = false) {
    if (latest.done) throw Error('Job closed');
    if (doc) verify(state, doc, done);
    const next = frame(state, doc, latest.seq + 1, done);
    persistence?.save(structuredClone(next), latest.seq, tick ? opened : next.seq);
    latest = next;
    if (!tick) opened = next.seq;
    for (const fn of listeners) {
      try {
        fn(structuredClone(latest));
      } catch {
        listeners.delete(fn);
      }
    }
    if (done) listeners.clear();
    return structuredClone(latest);
  }
  function send(event: string, result?: NotificationJSON) {
    const actions = flow.states[latest.state]?.on;
    const target = actions && Object.hasOwn(actions, event) ? actions[event] : undefined;
    if (!target) throw new ObsoleteUpdate('Event not allowed in ' + latest.state);
    if (target === '$dismiss') return publish(latest.state, null, true);
    const next = flow.states[target];
    if (!next) throw TypeError('Missing next state');
    return publish(
      target,
      result === undefined ? next.notification : parseNotification(result),
      !Object.keys(next.on).length,
    );
  }
  function whenIdle(run: () => Frame, tick = false) {
    if (late)
      try {
        return run();
      } catch (error) {
        // The worker can be quicker than the answer of the action that started it, so this waits for it.
        if (latest.done || !(error instanceof ObsoleteUpdate)) throw error;
      }
    else if (!pending) return run();
    // Only the last of several consecutive ticks matters.
    if (tick && waiting.at(-1)?.tick) waiting.pop();
    waiting.push({ run, tick });
    return structuredClone(latest);
  }
  // Every waiting update gets its turn. Returns the first failure, such as a store that cannot save.
  function settle() {
    pending = false;
    const updates = waiting;
    waiting = [];
    const failures: unknown[] = [];
    for (const { run } of updates) {
      if (latest.done) break;
      try {
        run();
      } catch (error) {
        if (!(error instanceof ObsoleteUpdate)) failures.push(error);
      }
    }
    return failures;
  }
  async function answer(event: string, handle: (event: string, frame: Frame) => Promise<void>) {
    pending = true;
    const { state } = latest;
    let next: Frame;
    try {
      // The sequence that opened this state, so a repeated attempt has the same key.
      await handle(event, { ...structuredClone(latest), seq: opened });
      // After the limit, the server can have moved the job by itself.
      if (latest.state !== state || latest.done) throw Error('Unavailable or stale action');
      next = send(event);
    } catch (error) {
      late = undefined;
      settle();
      throw error;
    }
    late = undefined;
    const failures = settle();
    if (failures.length) throw failures[0];
    return next;
  }
  function subscribe(fn: (frame: Frame) => void) {
    if (!latest.done) listeners.add(fn);
    try {
      fn(structuredClone(latest));
    } catch (e) {
      listeners.delete(fn);
      throw e;
    }
    return () => {
      listeners.delete(fn);
    };
  }
  /** `allowed` runs every 15 seconds. The stream ends when it is not true, or has no answer by the next time. */
  function stream(signal?: AbortSignal, allowed?: () => Promise<boolean>) {
    let stop = () => {};
    let flush = () => {};
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const encode = new TextEncoder();
        let timer: ReturnType<typeof setInterval> | undefined;
        let closed = false;
        let latestUnsent: Frame | undefined;
        const close = () => {
          if (!closed) {
            stop();
            controller.close();
          }
        };
        const emit = (value: Frame) => {
          if (closed) return;
          // Every frame is a full snapshot. A reader that falls behind only needs the last one.
          if (latestUnsent || (controller.desiredSize ?? 0) < -8) {
            latestUnsent = value;
            return;
          }
          controller.enqueue(encode.encode('id: ' + value.seq + '\ndata: ' + JSON.stringify(value) + '\n\n'));
          if (value.done) close();
        };
        flush = () => {
          const value = latestUnsent;
          latestUnsent = undefined;
          if (value) emit(value);
        };
        stop = () => {
          closed = true;
          clearInterval(timer);
          listeners.delete(emit);
          signal?.removeEventListener('abort', close);
        };
        if (signal?.aborted) {
          close();
          return;
        }
        signal?.addEventListener('abort', close, { once: true });
        let checking = false;
        timer = setInterval(() => {
          if (checking) return close();
          if (allowed) {
            checking = true;
            void allowed().then((ok) => {
              checking = false;
              if (!ok) close();
            }, close);
          }
          if ((controller.desiredSize ?? 0) > 0) controller.enqueue(encode.encode('event: ping\ndata: 15000\n\n'));
        }, 15000);
        subscribe(emit);
      },
      // Called once the reader has drained the queue.
      pull() {
        flush();
      },
      cancel() {
        stop();
      },
    });
    return new Response(body, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'private, no-store, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  }
  function check(event: string, seq: number) {
    if (
      pending ||
      late ||
      latest.done ||
      seq < opened ||
      seq > latest.seq ||
      !latest.notification ||
      !actions(latest.notification).some((a) => a.type === 'custom' && a.value === event)
    )
      throw Error('Unavailable or stale action');
    transition(flow, latest.state, event);
  }
  return {
    stream,
    subscribe,
    /** Pass a function to choose the event from the state in which it runs, which can be later than this call. */
    send(event: string | ((state: string) => string), result?: NotificationJSON) {
      if (typeof event === 'string' && !Object.values(flow.states).some((s) => Object.hasOwn(s.on, event)))
        transition(flow, latest.state, event);
      const doc = result === undefined ? undefined : parseNotification(result);
      return whenIdle(() => send(typeof event === 'string' ? event : event(latest.state), doc));
    },
    snapshot: () => structuredClone(latest),
    action(event: string, seq: number) {
      check(event, seq);
      return send(event);
    },
    /**
     * Without an answer of `handle` in `timeoutMs`, the action fails for the person and the job goes on.
     * The same action waits for that answer again. The others wait until it is known.
     * `onLate` gets what fails after the limit: by then the click has its answer and nobody else would hear it.
     */
    async dispatch(
      event: string,
      seq: number,
      handle: (event: string, frame: Frame) => Promise<void>,
      timeoutMs = 60_000,
      onLate?: (error: unknown) => void,
    ) {
      if (!late || late.event !== event || seq > latest.seq) check(event, seq);
      const work = late?.done ?? answer(event, handle);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const slow = new Promise<never>((_, reject) => {
        if (timeoutMs <= 2 ** 31 - 1)
          timer = setTimeout(() => {
            reject(Error('The action timed out'));
            // It may have settled in the same turn.
            if (pending) {
              late = { event, done: work };
              if (onLate) void work.catch(onLate);
              pending = false;
              const updates = waiting;
              waiting = [];
              for (const { run, tick } of updates)
                if (!latest.done)
                  try {
                    whenIdle(run, tick);
                  } catch (error) {
                    // Its caller already has an answer.
                    (onLate ?? console.error)(error);
                  }
            }
          }, timeoutMs);
      });
      try {
        return await Promise.race([work, slow]);
      } finally {
        clearTimeout(timer);
      }
    },
    progress(value: number) {
      if (!latest.notification) throw Error('Job closed');
      progress(latest.notification, value);
      const { state } = latest;
      return whenIdle(() => {
        const doc = latest.notification as NotificationJSON;
        // The next state can be a pause or a failure. Only a design with progress takes it from another state.
        if (latest.state !== state && !measured(doc)) throw new ObsoleteUpdate('State changed');
        return publish(latest.state, progress(doc, value), false, true);
      }, true);
    },
    update(input: unknown) {
      const doc = parseNotification(input),
        { state } = latest;
      verify(state, doc, false);
      return whenIdle(() => {
        // Content written for one state must not replace the buttons of the next.
        if (latest.state !== state) throw new ObsoleteUpdate('State changed');
        return publish(state, doc);
      });
    },
    finish(input: unknown) {
      const doc = parseNotification(input);
      verify(latest.state, doc, true);
      return whenIdle(() => publish(latest.state, doc, true));
    },
    dismiss() {
      return whenIdle(() => publish(latest.state, null, true));
    },
  };
}
export function live(title: string) {
  const job = createJob({
    version: 1,
    initial: 'working',
    states: {
      working: {
        notification: composeNotification({
          type: 'info',
          title: titled(title, 'Loading'),
          behavior: { sticky: true },
        }),
        on: {},
      },
    },
  });
  const finish =
    (type: 'success' | 'error', name: string) =>
    (message: string, opts: Omit<MessageInput, 'type' | 'title'> = {}) =>
      job.finish(composeNotification({ ...opts, type, title: titled(message, name) }));
  return { ...job, success: finish('success', 'Success'), error: finish('error', 'Error') };
}

export type LiveJob = ReturnType<typeof createJob>;
/** The stream of the job that `resolve` finds, for as long as it finds the same one. */
export async function openStream(
  request: Request,
  resolve: (request: Request) => Promise<Pick<LiveJob, 'stream' | 'snapshot'> | null>,
  onError: (error: unknown) => void,
) {
  const job = await resolve(request);
  if (!job) return new Response(null, { status: 404 });
  // Some versions of Next.js answer HEAD with GET, and never read or cancel its body.
  if (request.method === 'HEAD') return new Response(null);
  const { id } = job.snapshot();
  return job.stream(request.signal, async () => {
    try {
      return (await resolve(request))?.snapshot().id === id;
    } catch (error) {
      onError(error);
      return false;
    }
  });
}
// The application resolves ownership, not a browser-supplied account identifier.
export function liveRoutes({
  resolve,
  handle,
  origin,
  onError = console.error,
  timeoutMs,
}: {
  resolve: (request: Request) => Promise<LiveJob | null>;
  handle: (request: Request, event: string, frame: Frame) => Promise<void>;
  origin?: string;
  /** What `handle` throws. The browser only learns that the action failed. */
  onError?: (error: unknown) => void;
  /** Longest wait for `handle`, 60 seconds by default. Its button fails after this. */
  timeoutMs?: number;
}) {
  return {
    GET: (req: Request) => openStream(req, resolve, onError),
    async POST(req: Request) {
      if (req.headers.get('origin') !== (origin ?? new URL(req.url).origin)) return new Response(null, { status: 403 });
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return new Response(null, { status: 415 });
      const job = await resolve(req);
      if (!job) return new Response(null, { status: 404 });
      const body = await readCommand(req);
      if (body instanceof Response) return body;
      const command = body.command as { id: string; event: string; seq: number } | null;
      if (
        !command ||
        command.id !== job.snapshot().id ||
        !validName(command.event) ||
        !Number.isSafeInteger(command.seq)
      )
        return new Response(null, { status: 400 });
      // Before this, an error only means that the click came too late.
      let handled = false;
      const run = (event: string, frame: Frame) => {
        handled = true;
        return handle(req, event, frame);
      };
      try {
        await job.dispatch(command.event, command.seq, run, timeoutMs, onError);
        return new Response(null, { status: 204 });
      } catch (error) {
        if (handled) onError(error);
        return new Response(null, { status: 409 });
      }
    },
  };
}

// Applications, environments and tenants can share a Redis and repeat the ids of their jobs, so the namespace is required.
function channelOf(namespace: string, id: string) {
  if (typeof namespace !== 'string' || !namespace.trim() || namespace.length > 512)
    throw TypeError('Pass a namespace, such as the environment and the tenant');
  return 'sonner-ssr:live:' + encodeURIComponent(namespace) + ':' + id;
}
// One authoritative writer per job. Consumers use a dedicated node-redis subscriber.
export function redisPublisher({
  job,
  client,
  namespace,
  onError = console.error,
}: {
  job: ReturnType<typeof createJob>;
  client: { publish: (channel: string, value: string) => Promise<unknown> };
  namespace: string;
  onError?: (error: unknown) => void;
}) {
  const channel = channelOf(namespace, job.snapshot().id);
  // Every frame is a full snapshot, so a slow Redis only needs the last one.
  let next: Frame | undefined, busy: Promise<void> | undefined;
  async function drain() {
    for (let frame = next; frame; frame = next) {
      next = undefined;
      try {
        await client.publish(channel, JSON.stringify(frame));
      } catch (error) {
        // A client that throws at once would otherwise end this before `busy` is set.
        await null;
        onError(error);
      }
    }
    busy = undefined;
  }
  const stop = job.subscribe((frame) => {
    next = frame;
    busy ??= drain();
  });
  return async () => {
    stop();
    await busy;
  };
}
export async function redisSubscriber({
  jobId: id,
  subscriber: client,
  receive,
  namespace,
  onError = console.error,
}: {
  jobId: string;
  /** A connection of its own, for subscriptions only. */
  subscriber: {
    subscribe: (channel: string, listener: (value: string) => void) => Promise<unknown>;
    unsubscribe: (channel: string, listener: (value: string) => void) => Promise<unknown>;
  };
  receive: (frame: Frame) => void;
  namespace: string;
  onError?: (error: unknown) => void;
}) {
  if (!validId(id)) throw TypeError('Invalid job id');
  const channel = channelOf(namespace, id);
  let latest = 0;
  function listen(value: string) {
    try {
      const frame = parseFrame(value);
      if (frame.id !== id) throw Error('Unexpected job');
      if (frame.seq <= latest) return;
      latest = frame.seq;
      receive(frame);
    } catch (e) {
      onError(e);
    }
  }
  await client.subscribe(channel, listen);
  return () => client.unsubscribe(channel, listen);
}
