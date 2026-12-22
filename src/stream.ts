type Handlers = { message: (data: string) => void; error: (event: Event) => void; open?: () => void };
/** EventSource gives up after any answer other than 200, such as a 502 during a deploy. Open it again with a growing delay. */
export function openStream(url: string | URL, { message, error, open }: Handlers) {
  let source: EventSource,
    timer: ReturnType<typeof setTimeout> | undefined,
    failures = 0;
  function connect() {
    source = new EventSource(url);
    source.onopen = () => {
      failures = 0;
      open?.();
    };
    source.onmessage = (e) => message(e.data);
    source.onerror = (e) => {
      // Stop after about nine minutes. A job that no longer exists must not be polled forever.
      if (source.readyState === 2 && failures < 20)
        timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** failures++));
      error(e);
    };
  }
  connect();
  return () => {
    clearTimeout(timer);
    source.close();
  };
}
