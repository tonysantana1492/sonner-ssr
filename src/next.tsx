import { createServer, type Config } from './server.js';
import { SonnerReceiver } from './sonner.js';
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
