import { logoutVersion } from './disconnect.js';
import { emit } from './emit.js';
import { useEffect } from 'react';
import type { RealtimeOption } from './realtime-stream.js';
/** Connect while the component is mounted. The code of the connection and of the cards loads only then. */
export function useRealtime(realtime: RealtimeOption | undefined) {
  const enabled = !!realtime;
  const { url, sessionKey } = typeof realtime === 'object' && realtime ? realtime : {};
  useEffect(() => {
    if (!enabled) return;
    const version = logoutVersion;
    let active = true,
      dispose: (() => void) | undefined;
    const report = (error: unknown) => emit('realtime-error', error);
    void import('./realtime-connect.js')
      .then(({ connectRealtime }) => {
        if (active && version === logoutVersion) dispose = connectRealtime(url, report, sessionKey);
      })
      .catch(report);
    return () => {
      active = false;
      dispose?.();
    };
  }, [enabled, url, sessionKey]);
}
