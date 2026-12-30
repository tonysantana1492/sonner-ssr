declare const __SONNER_WEB__: boolean;
export const defaultRealtimeUrl = '/api/sonner-ssr/realtime';
export type RealtimeProps = { url?: string; sessionKey?: string };
export type RealtimeOption = boolean | RealtimeProps;
type Handlers = {
  message: (data: string) => void;
  reset: () => void;
  error: (error: unknown) => void;
};

export function liveURL(url: string) {
  const endpoint = new URL(url, location.href);
  if (
    endpoint.origin !== location.origin ||
    !/^https?:$/.test(endpoint.protocol) ||
    endpoint.username ||
    endpoint.password
  )
    throw Error('Expected same-origin live URL');
  return endpoint;
}

// The standalone component needs the same exit signals for both stream types.
export function watchExit(signal: AbortSignal, logout: () => void) {
  const exit = 'sonner-ssr:logout';
  window.addEventListener(exit, logout, { signal });
  try {
    void localStorage.length;
  } catch {}
  window.addEventListener(
    'storage',
    (e) => {
      if (e.key === exit && e.newValue) logout();
    },
    { signal },
  );
  try {
    const exits = new BroadcastChannel(exit);
    exits.onmessage = logout;
    signal.addEventListener('abort', () => exits.close());
  } catch {}
}

// Only share a stream when the application supplies a public, per-login,
// tenant-specific version. Never put credentials on a BroadcastChannel.
export function openRealtime(url: string, handlers: Handlers, sessionKey?: string) {
  const endpoint = liveURL(url);
  if (sessionKey) endpoint.searchParams.set('session', sessionKey);
  const name = 'sonner-ssr:' + endpoint.href;
  let channel: BroadcastChannel | undefined,
    source: EventSource | undefined,
    next: EventSource | undefined,
    old: EventSource | undefined,
    cursor = '',
    owner = '',
    closed = false,
    renew = false,
    pace = 0;
  let timer: ReturnType<typeof setTimeout> | undefined,
    retire: ReturnType<typeof setTimeout> | undefined,
    silence: ReturnType<typeof setTimeout> | undefined,
    release: (() => void) | undefined;
  const abort = new AbortController();
  // An address that never worked gets four more tries. One that did is tried until the page closes.
  let retries = 0,
    limit = 4;
  function stop() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    clearTimeout(retire);
    clearTimeout(silence);
    for (const stream of [source, next, old]) stream?.close();
    channel?.close();
    abort.abort();
    release?.();
  }
  function logout() {
    if (closed) return;
    channel?.postMessage(['revoked']);
    accept('revoked', '', '');
  }
  // The network or the person came back, so do not sit out the rest of a delay.
  function wake() {
    // After the last try the stream stays closed. A person who looks again is worth another one.
    if ((timer === undefined && source?.readyState !== 2) || document.hidden) return;
    clearTimeout(timer);
    connect();
  }
  // What was open before the network went away can wait minutes to fail.
  function online() {
    if (source?.readyState === 1) again(source);
    else wake();
  }
  const { signal } = abort;
  const options = { signal };
  // React already forwards logout from other tabs to this window.
  if (typeof __SONNER_WEB__ === 'undefined') window.addEventListener('sonner-ssr:logout', logout, options);
  else watchExit(signal, logout);
  window.addEventListener('online', online, options);
  document.addEventListener('visibilitychange', wake, options);
  function accept(type: string, data: string, id: string) {
    if (closed) return;
    if (type === 'revoked') {
      stop();
      return handlers.reset();
    }
    renew = false;
    if (type === 'reset') handlers.reset();
    if (type === 'message') handlers.message(data);
    if (id) cursor = id;
  }
  // The old stream may still carry a message sent before the next one was ready. Sequences drop repeats.
  function promote() {
    old?.close();
    clearTimeout(retire);
    old = source;
    source = next;
    next = undefined;
    watch();
    retire = setTimeout(() => old?.close(), 1000);
  }
  // A connection can die without a sign, or never give one. The server says how often it speaks, in milliseconds.
  function watch() {
    const current = source;
    clearTimeout(silence);
    if (current && pace >= 1000) silence = setTimeout(again, pace * 2.5, current);
  }
  // Replace a stream that is of no use any more.
  function again(current: EventSource) {
    if (closed || (current !== source && current !== next)) return;
    current.close();
    if (current === next) next = undefined;
    else if (next) promote();
    else connect();
  }
  function connect() {
    timer = undefined;
    if (closed) return;
    source = open();
    watch();
  }
  function open() {
    const target = new URL(endpoint);
    if (cursor) target.searchParams.set('after', cursor);
    // Says that this page had a session, so the answer can be that it is over.
    if (renew) target.searchParams.set('renew', '1');
    const current = new EventSource(target);
    function alive(e: MessageEvent<string>) {
      if (e.type !== 'message') pace = parseInt(e.data);
      if (current === source) watch();
    }
    current.addEventListener('ping', alive);
    function receive(e: MessageEvent<string>) {
      if (closed) return;
      if (current === next) promote();
      if (e.type !== 'revoked') alive(e);
      // Someone else signed in without a new page. What is on screen is not theirs.
      const now = (e.type !== 'message' && e.data.split('\n')[1]) || owner;
      if (owner && now !== owner) {
        old?.close();
        accept('reset', '', '');
      }
      owner = now;
      channel?.postMessage([e.type, e.data, e.lastEventId]);
      accept(e.type, e.data, e.lastEventId);
    }
    current.onmessage = receive;
    for (const type of ['ready', 'reset', 'revoked']) current.addEventListener(type, receive as EventListener);
    current.addEventListener('rotate', () => {
      if (!closed && current === source && !next) next = open();
    });
    current.addEventListener('recheck', () => {
      renew ||= current === source && !next;
      again(current);
    });
    current.onopen = () => {
      retries = 0;
      limit = Infinity;
    };
    current.onerror = (e) => {
      if (closed) return;
      // A failed rotation leaves the stream in use alone. One that ends during a rotation has a successor.
      if (current === source && next) promote();
      if (current !== source) {
        if (current === next) next = undefined;
        current.close();
        return;
      }
      if (current.readyState === 2 && retries < limit) {
        source = undefined;
        // A page that had a session has to learn that it is over, also without a cursor.
        renew ||= limit > 4;
        // Spread the pages of everyone, or they all return in the same instant.
        timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** retries++) * (1 + Math.random() / 4));
      }
      handlers.error(e);
    };
    return current;
  }
  async function share() {
    const check = new URL(endpoint);
    check.searchParams.set('check', '1');
    const res = await fetch(check, {
      signal,
      redirect: 'error',
      cache: 'no-store',
    });
    const allowed = res.status === 204 && res.headers.get('X-Sonner-Session') === 'ok';
    await res.body?.cancel();
    if (closed) return;
    if (!allowed) return connect();
    // The server accepted this session, and other tabs will depend on this one.
    limit = Infinity;
    const bus = new BroadcastChannel(name);
    channel = bus;
    bus.onmessage = ({ data }) => {
      if (Array.isArray(data) && data[0] !== 'join') accept(data[0], data[1], data[2]);
    };
    bus.postMessage(['join']);
    await navigator.locks.request(name, { signal }, async () => {
      if (closed) return;
      bus.onmessage = ({ data }) => {
        if (data?.[0] === 'revoked') accept('revoked', '', '');
        else if (data?.[0] === 'join' && cursor) bus.postMessage(['ready', '1', cursor]);
      };
      connect();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    });
  }
  if (sessionKey && typeof BroadcastChannel !== 'undefined' && navigator.locks) {
    void share().catch((e) => {
      if (closed) return;
      channel?.close();
      channel = undefined;
      handlers.error(e);
      connect();
    });
  } else connect();
  return stop;
}
