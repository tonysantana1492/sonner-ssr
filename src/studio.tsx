import type { Design } from './design-types.js';
import { Suspense } from 'react';
import { browserFlash, createServer, type Config } from './server.js';
export type { Design } from './design-types.js';
import { PageStudio } from './studio-next-client.js';
type Props = Design & { server?: Partial<Config> };
async function Inbox({ server, ...design }: Props) {
  const source = browserFlash(server) ?? { deliveries: await createServer(server).read() };
  return (
    <PageStudio
      {...source}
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
