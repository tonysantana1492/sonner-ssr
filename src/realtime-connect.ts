import { frameReceiver } from './live-receiver.js';
import { parseFrame } from './flow.js';
import { openRealtime, defaultRealtimeUrl } from './realtime-stream.js';
import { expire, open } from './toast-store.js';

export function connectRealtime(url = defaultRealtimeUrl, onError?: (error: unknown) => void, sessionKey?: string) {
  const owned = new WeakSet<object>();
  let receive = frameReceiver({}, owned, true);
  function reset() {
    for (const item of open) if (owned.has(item)) expire(item);
    receive = frameReceiver({}, owned, true);
  }
  const stop = openRealtime(
    url,
    {
      message(data) {
        try {
          receive(parseFrame(data));
        } catch (e) {
          onError?.(e);
        }
      },
      error: (e) => onError?.(e),
      reset,
    },
    sessionKey,
  );
  return () => {
    stop();
    reset();
  };
}
