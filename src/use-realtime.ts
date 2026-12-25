import { useEffect } from 'react';
import type { RealtimeOption, RealtimeProps } from './realtime-stream.js';
/** Connect while the component is mounted. The code of the connection and of the cards loads only then. */
export function useRealtime(realtime: RealtimeOption | undefined, themed: boolean) {
  const settings = !!realtime && JSON.stringify(realtime);
  useEffect(() => {
    if (!settings) return;
    const { url, sessionKey }: RealtimeProps = JSON.parse(settings);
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
  }, [settings, themed]);
}
