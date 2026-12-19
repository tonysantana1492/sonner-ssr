import { cookies } from 'next/headers.js';
import type { Kind, Options } from './core.js';
import { createTransport, type Config } from './transport.js';
export { createTransport, type Config, type Delivery, type Reader, type Writer } from './transport.js';

export function createServer(options: Partial<Config> = {}) {
  const transport = () =>
    createTransport({
      secret: options.secret ?? process.env.SONNER_SSR_SECRET ?? '',
      scope: options.scope ?? 'public',
      secure: options.secure ?? process.env.NODE_ENV === 'production',
      ttl: options.ttl ?? 30,
    });
  const send = (type: Kind) => async (title: string, settings?: Options) =>
    transport().write(await cookies(), type, title, settings);
  const toast = { success: send('success'), error: send('error'), info: send('info'), warning: send('warning') };
  return { toast, read: async () => transport().read(await cookies()) };
}
export const { toast, read: readFlashes } = createServer();
