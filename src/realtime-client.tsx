'use client';
import { defaultRealtimeUrl, type RealtimeProps } from './realtime-stream.js';
import { connectRealtime } from './realtime-connect.js';
import { JsonHost } from './json-host.js';
import { RealtimeNotifications } from './realtime-notifications.js';
export { disconnectRealtime } from './disconnect.js';
export { connectRealtime, defaultRealtimeUrl, RealtimeNotifications, type RealtimeProps };
export function RealtimeToaster({ haptics, ...props }: RealtimeProps & { haptics?: boolean } = {}) {
  return (
    <>
      <JsonHost haptics={haptics ?? false} />
      <RealtimeNotifications {...props} />
    </>
  );
}
