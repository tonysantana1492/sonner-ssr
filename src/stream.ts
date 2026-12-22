type Handlers = { message: (data: string) => void; error: (event: Event) => void; open?: () => void };
/**
 * EventSource gives up after any answer other than 200, such as a 502 during a deploy. Open it again with a growing
 * delay. The browser hides the status, so an address that never worked gets four more tries in fifteen seconds, and
 * one that did gets about nine minutes. Each outage is reported once.
 */
export function openStream(url: string | URL, { message, error, open }: Handlers) {
  let source: EventSource,
    timer: ReturnType<typeof setTimeout> | undefined,
    failures = 0,
    limit = 4,
    down = false;
  function connect() {
    source = new EventSource(url);
    source.onopen = () => {
      failures = 0;
      limit = 20;
      down = false;
      open?.();
    };
    source.onmessage = (e) => message(e.data);
    source.onerror = (e) => {
      // The browser retries a refused connection by itself, so failures alone cannot tell one outage from the next.
      const first = !down;
      down = true;
      if (source.readyState === 2 && failures < limit)
        timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** failures++));
      if (first) error(e);
    };
  }
  connect();
  return () => {
    clearTimeout(timer);
    source.close();
  };
}
