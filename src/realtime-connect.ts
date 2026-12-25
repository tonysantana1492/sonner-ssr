import { createLiveReceiver } from './live-receiver.js';
import { openRealtime, defaultRealtimeUrl } from './realtime-stream.js';
import { toast } from './renderer.js';

export function connectRealtime(
  url = defaultRealtimeUrl,
  onError?: (error: unknown) => void,
  sessionKey?: string,
  /** Cards without `appearance` look like the other toasts of the viewport. */
  themed = false,
) {
  const ids = new Set<string>();
  function receiver() {
    return createLiveReceiver({
      themed,
      onFrame(frame) {
        if (!frame.notification) {
          ids.delete(frame.id);
          return;
        }
        ids.add(frame.id);
        // Forget the cards that already left. The renderer limits those that are open.
        if (ids.size > 256) {
          const open = new Set(toast.getToasts().map((item) => item.id));
          for (const id of ids) if (!open.has(id)) ids.delete(id);
        }
      },
    });
  }
  let receive = receiver();
  function reset() {
    for (const id of ids) toast.dismiss(id);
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
