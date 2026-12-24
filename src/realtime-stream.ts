export const defaultRealtimeUrl = '/api/sonner-ssr/realtime';
export type RealtimeProps = { url?: string; sessionKey?: string };
export type RealtimeOption = boolean | RealtimeProps;
type Handlers = { message: (data: string) => void; reset: () => void; error: (error: unknown) => void };

// Only share a stream when the application supplies a public, per-login,
// tenant-specific version. Never put credentials on a BroadcastChannel.
export function openRealtime(url: string, handlers: Handlers, sessionKey?: string) {
  const endpoint = new URL(url, location.href);
  if (
    endpoint.origin !== location.origin ||
    !/^https?:$/.test(endpoint.protocol) ||
    endpoint.username ||
    endpoint.password
  )
    throw Error('Expected same-origin realtime URL');
  if (sessionKey) endpoint.searchParams.set('session', sessionKey);
  const name = 'sonner-ssr:' + endpoint.href;
  let channel: BroadcastChannel | undefined,
    source: EventSource | undefined,
    cursor = '',
    closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined, release: (() => void) | undefined;
  const abort = new AbortController();
  let retries = 0,
    limit = 4;
  function stop() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    source?.close();
    channel?.close();
    abort.abort();
    release?.();
    window.removeEventListener('sonner-ssr:logout', logout);
  }
  function logout() {
    if (closed) return;
    channel?.postMessage(['revoked']);
    stop();
    handlers.reset();
  }
  window.addEventListener('sonner-ssr:logout', logout);
  function accept(type: string, data: string, id: string) {
    if (closed) return;
    if (type === 'revoked') {
      stop();
      handlers.reset();
      return;
    }
    if (type === 'reset') handlers.reset();
    if (type === 'message') handlers.message(data);
    if (id) cursor = id;
  }
  function connect() {
    if (closed) return;
    const target = new URL(endpoint);
    if (cursor) target.searchParams.set('after', cursor);
    const current = new EventSource(target);
    source = current;
    function receive(e: MessageEvent<string>) {
      if (closed || source !== current) return;
      channel?.postMessage([e.type, e.data, e.lastEventId]);
      accept(e.type, e.data, e.lastEventId);
    }
    current.onmessage = receive;
    for (const type of ['ready', 'reset', 'revoked']) current.addEventListener(type, receive as EventListener);
    current.onopen = () => {
      retries = 0;
      limit = 20;
    };
    current.onerror = (e) => {
      if (closed || source !== current) return;
      if (current.readyState === 2 && retries < limit) {
        source = undefined;
        timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** retries++));
      }
      handlers.error(e);
    };
  }
  async function share() {
    const check = new URL(endpoint);
    check.searchParams.set('check', '1');
    const res = await fetch(check, { signal: abort.signal, redirect: 'error', cache: 'no-store' });
    const allowed = res.status === 204 && res.headers.get('X-Sonner-Session') === 'ok';
    await res.body?.cancel();
    if (closed) return;
    if (!allowed) {
      connect();
      return;
    }
    channel = new BroadcastChannel(name);
    channel.onmessage = ({ data }) => {
      if (source || !Array.isArray(data) || data[0] === 'join') return;
      accept(data[0], data[1], data[2]);
    };
    channel.postMessage(['join']);
    await navigator.locks.request(name, { signal: abort.signal }, async () => {
      if (closed) return;
      if (channel)
        channel.onmessage = ({ data }) => {
          if (data?.[0] === 'revoked') accept('revoked', '', '');
          else if (data?.[0] === 'join' && cursor) channel?.postMessage(['ready', '1', cursor]);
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
