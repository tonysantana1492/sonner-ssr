import { logoutVersion, listenForLogout } from './disconnect.js';
import { emit } from './emit.js';
import { useEffect } from 'react';
import type { RealtimeOption } from './realtime-stream.js';
/** Connect while the component is mounted. The code of the connection and of the cards loads only then. */
export function useRealtime(realtime: RealtimeOption | undefined) {
  const enabled = !!realtime;
  const { url, sessionKey } = typeof realtime === 'object' && realtime ? realtime : {};
  useEffect(() => {
    if (!enabled) return;
    // Listen before the connection chunk is requested, even without a center or Inbox.
    const unwatch = listenForLogout();
    let version: number | undefined = logoutVersion,
      dispose: (() => void) | undefined;
    const report = (error: unknown) => emit('realtime-error', error);
    void import('./realtime-connect.js')
      .then(({ connectRealtime }) => {
        if (version === logoutVersion) dispose = connectRealtime(url, report, sessionKey);
      })
      .catch(report);
    return () => {
      version = undefined;
      unwatch();
      dispose?.();
    };
  }, [enabled, url, sessionKey]);
}
