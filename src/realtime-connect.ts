import { createLiveReceiver } from './live-receiver.js';
import { openRealtime, defaultRealtimeUrl } from './realtime-stream.js';
import { dismiss, findToast } from './toast-store.js';

export function connectRealtime(url = defaultRealtimeUrl, onError?: (error: unknown) => void, sessionKey?: string) {
  const ids = new Set<string>();
  function receiver() {
    return createLiveReceiver({
      onFrame(frame) {
        if (!frame.notification) {
          ids.delete(frame.id);
          return;
        }
        ids.add(frame.id);
        // Forget the cards that already left. The renderer limits those that are open.
        if (ids.size > 256) {
          for (const id of ids) if (!findToast(id)) ids.delete(id);
        }
      },
    });
  }
  let receive = receiver();
  function reset() {
    for (const id of ids) dismiss(id);
    ids.clear();
    receive = receiver();
  }
  const stop = openRealtime(
    url,
    {
      message(data) {
        try {
          receive(data);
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
