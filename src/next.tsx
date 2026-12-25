import { Suspense } from 'react';
import type { Durations } from './core.js';
import { decodeNotification, type NotificationJSON, type Templates } from './json.js';
import { PageReceiver } from './next-client.js';
import type { RealtimeOption } from './realtime-stream.js';
import { Toaster as Viewport, type ToasterProps as BrowserToasterProps } from './renderer.js';
import { browserFlash, createServer } from './server.js';

export interface ReceiveProps {
  /** Only the messages of this scope. The server checks them, so the page is dynamic. */
  scope?: string;
  /** SONNER_SSR_SECRET by default. A secret of its own makes the page dynamic. */
  secret?: string;
  /** Set it as the server that sends. True in production by default. */
  secure?: boolean;
  /** The cards of `toast.template`. They stay on the server, so the page is dynamic. */
  templates?: Templates;
  /** Coalesce equivalent messages for this many ms. Off by default. */
  dedupeMs?: number;
}
type InboxProps = ReceiveProps & { durations?: Durations };
/** Never spread the settings of the server into the client boundary. */
async function Inbox({ templates, durations, dedupeMs, ...config }: InboxProps) {
  const props = { ...(durations && { durations }), ...(dedupeMs !== undefined && { dedupeMs }) };
  const flash = browserFlash(config);
  if (flash && !templates) return <PageReceiver {...props} {...flash} />;
  const deliveries = await createServer(config).read();
  if (!templates) return <PageReceiver {...props} deliveries={deliveries} />;
  const documents: Record<string, NotificationJSON> = {};
  for (const { event } of deliveries)
    try {
      const doc = decodeNotification(event, templates);
      if (doc) documents[event.id] = doc;
    } catch {
      // The browser cannot read it either. It shows the title and warns.
    }
  return <PageReceiver {...props} deliveries={deliveries} documents={documents} />;
}

/** The receiving half alone, next to a Toaster of your own. */
export function FlashReceiver(props: InboxProps) {
  return (
    <Suspense fallback={null}>
      <Inbox {...props} />
    </Suspense>
  );
}
/** Shows every message: of the browser, after a redirect, cards and realtime. Mount one in the root layout. */
export function Toaster({
  scope,
  secret,
  secure,
  templates,
  dedupeMs,
  ...viewport
}: BrowserToasterProps & ReceiveProps) {
  return (
    <>
      <Viewport {...viewport} />
      <FlashReceiver
        {...(scope !== undefined && { scope })}
        {...(secret !== undefined && { secret })}
        {...(secure !== undefined && { secure })}
        {...(templates && { templates })}
        {...(dedupeMs !== undefined && { dedupeMs })}
      />
    </>
  );
}

export type FlashToasterProps = InboxProps;
export const FlashToaster = Inbox;
export function Notifications({
  viewport,
  ...props
}: InboxProps & { realtime?: RealtimeOption; viewport?: BrowserToasterProps }) {
  return <Toaster closeButtonPosition="right" {...viewport} {...props} />;
}
