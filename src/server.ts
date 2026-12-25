import { redirect, unstable_rethrow } from 'next/navigation.js';
import { cookies } from 'next/headers.js';
import type { Kind, Options } from './core.js';
import {
  composeNotification,
  encodeNotification,
  notificationTitle,
  resolveTemplate,
  type MessageInput,
  type NotificationJSON,
  type Templates,
  type Variables,
} from './json.js';
import { createTransport, publicScope, type Config } from './transport.js';
export type { Config };

export interface ServerOptions extends Partial<Config> {
  /** Cards too large for a cookie. The message carries the name and the variables. */
  templates?: Templates;
}
export type SendOptions = Options & {
  /** Go to this path of the site after sending. It does not return, as `redirect` of Next.js. */
  redirect?: string;
};
type CardSettings = Pick<SendOptions, 'redirect'>;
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
export function createServer({ templates = {}, ...options }: ServerOptions = {}) {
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
  const plain = { success: send('success'), error: send('error'), info: send('info'), warning: send('warning') };
  const { success, error } = plain;
  async function write(doc: NotificationJSON, data: unknown, settings: CardSettings) {
    const duration = doc.behavior?.duration;
    const metadata = encodeNotification(data);
    try {
      return await plain[doc.type](notificationTitle(doc), { ...settings, ...(duration && { duration }), metadata });
    } catch (error) {
      if (error instanceof RangeError && error.message === 'Flash payload too large')
        throw new RangeError('Notification exceeds 2300 bytes. Use toast.template() with smaller variables.');
      throw error;
    }
  }
  const toast = {
    ...plain,
    /** Send a card. Rejects when it is not valid or does not fit in a cookie. */
    async send(card: MessageInput | NotificationJSON, settings: CardSettings = {}) {
      const doc = composeNotification(card);
      return write(doc, doc, settings);
    },
    /** Send a card of `templates` by its name. */
    async template(name: string, variables: Variables = {}, settings: CardSettings = {}) {
      return write(resolveTemplate(templates, name, variables), { template: name, variables }, settings);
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
