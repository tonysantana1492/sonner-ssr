import { redirect, unstable_rethrow } from 'next/navigation.js';
import { cookies } from 'next/headers.js';
import type { Kind, Options } from './core.js';
import { createTransport, publicScope, type Config } from './transport.js';
export { createTransport, type Config, type Delivery, type Reader, type Writer } from './transport.js';

type SendOptions = Options & { redirect?: string };
function destination(path: string) {
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    [...path].some((c) => c.charCodeAt(0) < 32)
  )
    throw new Error('Expected a local redirect path');
}
const secureByDefault = () => process.env.NODE_ENV === 'production';
/**
 * Public messages say nothing about a session, so the browser can read them and the page stays static. A scope or a
 * secret of its own needs the check on the server, which makes the page dynamic.
 */
export function browserFlash({ scope = publicScope, secret, secure = secureByDefault() }: Partial<Config> = {}) {
  return scope === publicScope && secret === undefined ? { secure } : undefined;
}
export function createServer(options: Partial<Config> = {}) {
  const transport = () =>
    createTransport({
      secret: options.secret ?? process.env.SONNER_SSR_SECRET ?? '',
      scope: options.scope ?? publicScope,
      secure: options.secure ?? secureByDefault(),
      ttl: options.ttl ?? 30,
    });
  const send =
    (type: Kind) =>
    async (title: string, { redirect: path, ...settings }: SendOptions = {}) => {
      if (path !== undefined) destination(path);
      const result = await transport().write(await cookies(), type, title, settings);
      if (path !== undefined) redirect(path);
      return result;
    };
  const success = send('success'),
    error = send('error');
  const toast = {
    success,
    error,
    info: send('info'),
    warning: send('warning'),
    async redirect(path: string, { success: title, ...settings }: Options & { success: string }) {
      await success(title, { ...settings, redirect: path });
    },
    async promise<T>(
      operation: PromiseLike<T>,
      { success: title, error: failure, ...settings }: SendOptions & { success: string; error: string },
    ) {
      let value: T;
      try {
        value = await operation;
      } catch (reason) {
        unstable_rethrow(reason);
        const { redirect: _, ...rest } = settings;
        await error(failure, rest);
        throw reason;
      }
      await success(title, settings);
      return value;
    },
  };
  return { toast, read: async () => transport().read(await cookies()) };
}
export const { toast, read: readFlashes } = createServer();

export { notify } from './realtime-server.js';
