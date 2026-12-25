import { Suspense } from 'react';
import { browserFlash, createServer, type Config } from './server.js';
import { decodeNotification, type NotificationJSON, type Templates } from './json.js';
import { PageJsonHost } from './json-next-client.js';
import { RealtimeNotifications } from './realtime-notifications.js';
type Props = Partial<Config> & {
  templates?: Templates;
  realtime?: boolean | { url?: string; sessionKey?: string };
  /** Vibrate the phone when a card arrives or its news changes. Android only: iPhone browsers cannot. */
  haptics?: boolean;
};
async function Inbox({ templates, haptics = false, ...options }: Omit<Props, 'realtime'>) {
  const flash = browserFlash(options);
  // Templates stay on the server, so a page that uses them reads its messages there.
  if (flash && !templates) return <PageJsonHost flash={flash} haptics={haptics} />;
  const deliveries = await createServer(options).read();
  const documents: Record<string, NotificationJSON> = {};
  for (const { event } of deliveries) {
    try {
      const doc = decodeNotification(event, templates);
      if (doc) documents[event.id] = doc;
    } catch {
      console.warn('Sonner SSR: invalid JSON notification or missing template. Showing the title only.');
    }
  }
  return <PageJsonHost deliveries={deliveries} documents={documents} haptics={haptics} />;
}
export function Toaster({ realtime, ...props }: Props) {
  return (
    <Suspense fallback={null}>
      <Inbox {...props} />
      {realtime && <RealtimeNotifications {...(typeof realtime === 'object' ? realtime : {})} />}
    </Suspense>
  );
}
