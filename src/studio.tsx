import type { Design } from './design-types.js';
import { Suspense } from 'react';
import { createServer, type Config } from './server.js';
export type { Design } from './design-types.js';
import { StudioClient } from './studio-client.js';
type Props = Design & { server?: Partial<Config> };
async function Inbox({ server, ...design }: Props) {
  const deliveries = await createServer(server).read();
  return (
    <StudioClient
      deliveries={deliveries}
      design={{ ...design, preset: design.preset === 'default' ? 'native' : (design.preset ?? 'native') }}
    />
  );
}
export function Toaster(props: Props) {
  return (
    <Suspense fallback={null}>
      <Inbox {...props} />
    </Suspense>
  );
}
