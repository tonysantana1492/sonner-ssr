import { useEffect } from 'react';
import type { RealtimeOption } from './realtime-stream.js';
/** Connect while the component is mounted. The code of the connection and of the cards loads only then. */
export function useRealtime(realtime: RealtimeOption | undefined, themed: boolean) {
  const url = typeof realtime === 'object' ? realtime.url : undefined;
  const sessionKey = typeof realtime === 'object' ? realtime.sessionKey : undefined;
  const enabled = !!realtime;
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      dispose: (() => void) | undefined;
    const report = (error: unknown) =>
      window.dispatchEvent(new CustomEvent('sonner-ssr:realtime-error', { detail: error }));
    void import('./realtime-connect.js')
      .then(({ connectRealtime }) => {
        if (active) dispose = connectRealtime(url, report, sessionKey, themed);
      })
      .catch(report);
    return () => {
      active = false;
      dispose?.();
    };
  }, [enabled, url, sessionKey, themed]);
}
