import { createServer, type Config } from './server.js';
import { Suspense } from 'react';
import { SonnerReceiver, FlashViewport, type ViewportProps } from './sonner.js';
import type { Durations } from './core.js';

export interface FlashToasterProps extends Partial<Config> {
  durations?: Durations;
  dedupeMs?: number;
}
/** Server component. Never spread server configuration into the client boundary. */
export async function FlashToaster({ durations = {}, dedupeMs = 0, ...config }: FlashToasterProps = {}) {
  const deliveries = await createServer(config).read();
  return <SonnerReceiver deliveries={deliveries} durations={durations} dedupeMs={dedupeMs} />;
}

/** All-in-one layout helper. Pass only serializable viewport settings to the browser. */
export function Notifications({
  viewport,
  ...server
}: FlashToasterProps & {
  viewport?: Pick<
    ViewportProps,
    | 'position'
    | 'theme'
    | 'closeButton'
    | 'closeButtonPosition'
    | 'richColors'
    | 'mobile'
    | 'mobileBreakpoint'
    | 'visibleToasts'
    | 'duration'
    | 'id'
  >;
}) {
  return (
    <>
      <FlashViewport {...viewport} />
      <Suspense fallback={null}>
        <FlashToaster {...server} />
      </Suspense>
    </>
  );
}
