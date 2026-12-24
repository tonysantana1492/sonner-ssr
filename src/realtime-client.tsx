'use client';
import { useEffect } from 'react';
import { createLiveReceiver } from './live-client.js';
import { parseFrame } from './flow.js';
import { openStream } from './stream.js';
import { toast } from './renderer.js';
import { JsonHost } from './json-client.js';

export const defaultRealtimeUrl = '/api/sonner-ssr/realtime';

export function connectRealtime(url = defaultRealtimeUrl, onError?: (error: unknown) => void) {
  const endpoint = new URL(url, location.href);
  if (
    endpoint.origin !== location.origin ||
    !/^https?:$/.test(endpoint.protocol) ||
    endpoint.username ||
    endpoint.password
  )
    throw Error('Expected same-origin realtime URL');
  const receive = createLiveReceiver();
  const ids = new Set<string>();
  const stop = openStream(endpoint, {
    message(data) {
      try {
        const frame = parseFrame(data);
        if (!receive(frame)) return;
        if (frame.notification) {
          ids.add(frame.id);
          const oldest = ids.values().next().value;
          if (ids.size > 256 && oldest) {
            toast.dismiss(oldest);
            ids.delete(oldest);
          }
        } else ids.delete(frame.id);
      } catch (error) {
        onError?.(error);
      }
    },
    error: (event) => onError?.(event),
  });
  return () => {
    stop();
    for (const id of ids) toast.dismiss(id);
    ids.clear();
  };
}

/** Mount once alongside JsonHost. Change sessionKey on login/logout to reconnect. */
export function RealtimeNotifications({ url = defaultRealtimeUrl, sessionKey }: { url?: string; sessionKey?: string }) {
  return <Connection key={sessionKey} url={url} />;
}
function Connection({ url }: { url: string }) {
  useEffect(() => connectRealtime(url), [url]);
  return null;
}

/** React-only all-in-one host. Do not mount another notification viewport. */
export function RealtimeToaster({
  url,
  sessionKey,
  haptics,
}: { url?: string; sessionKey?: string; haptics?: boolean } = {}) {
  return (
    <>
      <JsonHost haptics={haptics ?? false} />
      <RealtimeNotifications {...(url !== undefined && { url })} {...(sessionKey !== undefined && { sessionKey })} />
    </>
  );
}
