'use client';
import { useEffect } from 'react';
import { defaultRealtimeUrl, type RealtimeProps } from './realtime-stream.js';
import { connectRealtime } from './realtime-connect.js';
import { JsonHost } from './json-client.js';
export { connectRealtime, defaultRealtimeUrl, type RealtimeProps };
export function disconnectRealtime() {
  window.dispatchEvent(new Event('sonner-ssr:logout'));
}
export function RealtimeNotifications({ url = defaultRealtimeUrl, sessionKey }: RealtimeProps) {
  useEffect(() => connectRealtime(url, undefined, sessionKey), [url, sessionKey]);
  return null;
}
export function RealtimeToaster({ haptics, ...props }: RealtimeProps & { haptics?: boolean } = {}) {
  return (
    <>
      <JsonHost haptics={haptics ?? false} />
      <RealtimeNotifications {...props} />
    </>
  );
}
