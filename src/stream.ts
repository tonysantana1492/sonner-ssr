type Handlers = { message: (data: string) => void; error: (event: Event) => void; open?: () => void };
/**
 * EventSource gives up after any answer other than 200, such as a 502 during a deploy. Open it again with a growing
 * delay. The browser hides the status, so an address that never worked gets four more tries in fifteen seconds, and
 * one that did gets about nine minutes. Each outage is reported once.
 */
export function openStream(url: string | URL, { message, error, open }: Handlers) {
  let source: EventSource,
    timer: ReturnType<typeof setTimeout> | undefined,
    silence: ReturnType<typeof setTimeout> | undefined,
    failures = 0,
    limit = 4,
    pace = 0,
    down = false;
  // A connection can die without a sign. Our server says how often it speaks, in milliseconds. Others need not.
  function watch() {
    clearTimeout(silence);
    if (pace >= 1000) silence = setTimeout(connect, pace * 2.5);
  }
  function connect() {
    clearTimeout(timer);
    clearTimeout(silence);
    timer = undefined;
    source?.close();
    source = new EventSource(url);
    source.onopen = () => {
      failures = 0;
      limit = 20;
      down = false;
      watch();
      open?.();
    };
    source.onmessage = (e) => {
      watch();
      message(e.data);
    };
    source.addEventListener('ping', (e) => {
      pace = parseInt(e.data);
      watch();
    });
    source.onerror = (e) => {
      // The browser retries a refused connection by itself, so failures alone cannot tell one outage from the next.
      const first = !down;
      down = true;
      if (source.readyState === 2 && failures < limit)
        timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** failures++));
      if (first) error(e);
    };
  }
  // The network or the person came back, so do not sit out the rest of a delay, or stay away after the last try.
  function wake() {
    if (source.readyState === 2 && document.visibilityState !== 'hidden') connect();
  }
  connect();
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  return () => {
    clearTimeout(timer);
    clearTimeout(silence);
    window.removeEventListener('online', wake);
    document.removeEventListener('visibilitychange', wake);
    source.close();
  };
}
