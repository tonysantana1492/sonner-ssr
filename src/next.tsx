import { browserFlash, createServer, type Config } from './server.js';
import { Suspense } from 'react';
import { PageReceiver } from './next-client.js';
import { FlashViewport, type ViewportProps } from './sonner.js';
import type { Durations } from './core.js';
import type { RealtimeOption } from './realtime-stream.js';

export interface FlashToasterProps extends Partial<Config> {
  durations?: Durations;
  dedupeMs?: number;
}
/** Server component. Never spread server configuration into the client boundary. */
export async function FlashToaster({ durations = {}, dedupeMs = 0, ...config }: FlashToasterProps = {}) {
  const source = browserFlash(config) ?? { deliveries: await createServer(config).read() };
  return <PageReceiver {...source} durations={durations} dedupeMs={dedupeMs} />;
}

/** All-in-one layout helper. Pass only serializable viewport settings to the browser. */
export function Notifications({
  viewport,
  realtime,
  ...server
}: FlashToasterProps & {
  realtime?: RealtimeOption;
  viewport?: Pick<
    ViewportProps,
    | 'position'
    | 'theme'
    | 'haptics'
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
      <FlashViewport {...viewport} {...(realtime && { realtime })} />
      <Suspense fallback={null}>
        <FlashToaster {...server} />
      </Suspense>
    </>
  );
}

export function FlashReceiver(props: FlashToasterProps) {
  return (
    <Suspense fallback={null}>
      <FlashToaster {...props} />
    </Suspense>
  );
}
export type Defaults = Partial<Record<keyof Durations, { duration: number }>>;
export function Toaster({
  defaults,
  dedupeMs,
  durations,
  scope,
  ttl,
  secure,
  secret,
  ...viewport
}: FlashToasterProps & ViewportProps & { defaults?: Defaults }) {
  const times = Object.fromEntries(Object.entries(defaults ?? {}).map(([kind, value]) => [kind, value.duration]));
  const server = { dedupeMs, scope, ttl, secure, secret };
  return (
    <>
      <FlashViewport {...viewport} />
      <FlashReceiver
        {...Object.fromEntries(Object.entries(server).filter(([, value]) => value !== undefined))}
        durations={{ ...times, ...durations }}
      />
    </>
  );
}
