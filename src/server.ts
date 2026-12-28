// Turbopack replaces next/navigation in a Route Handler, but not with the extension that Node.js needs.
import { redirect, unstable_rethrow } from '#next/navigation';
import { cookies } from 'next/headers.js';
import type { Kind, Options } from './core.js';
import { createFlash } from './create-flash.js';
import { failed } from './outcome.js';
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
import { secureByDefault } from './public-flash.js';
import { createTransport, flashBytes, publicScope, type Config } from './transport.js';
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
    [...path].some((c) => c.charCodeAt(0) < 32) ||
    // A browser reads '/.//site' as '//site', which is another site.
    !URL.canParse(path, 'http://site') ||
    new URL(path, 'http://site').pathname.startsWith('//')
  )
    throw new Error('Expected a local redirect path');
}
const shorter = (letters: string[]) => letters.slice(0, letters.length * 0.8).join('') + '…';
export function createServer({ templates = {}, ...options }: ServerOptions = {}) {
  const transport = () =>
    createTransport({
      secret: options.secret ?? process.env.SONNER_SSR_SECRET ?? '',
      scope: options.scope ?? publicScope,
      secure: options.secure ?? secureByDefault(),
      ttl: options.ttl ?? 30,
    });
  // A long description can shrink. Metadata and the title must fit even after that.
  function fit(type: Kind, title: string, settings: Options) {
    for (;;) {
      const event = createFlash(type, title, settings, options.ttl);
      try {
        flashBytes(event);
        return settings;
      } catch (e) {
        const letters = Array.from(event.description ?? '');
        if (!(e instanceof RangeError) || letters.length < 20) throw e;
        settings = { ...settings, description: shorter(letters) };
      }
    }
  }
  const send =
    (type: Kind) =>
    async (title: string, { redirect: path, ...settings }: SendOptions = {}) => {
      if (path !== undefined) destination(path);
      const target = transport();
      const jar = await cookies();
      let result: string | null;
      try {
        result = await target.write(jar, type, title, settings);
      } catch (e) {
        if (!settings.description || !(e instanceof RangeError) || e.message !== 'Flash payload too large') throw e;
        result = await target.write(jar, type, title, fit(type, title, settings));
      }
      if (path !== undefined) redirect(path);
      return result;
    };
  const plain = { success: send('success'), error: send('error'), info: send('info'), warning: send('warning') };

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
      for (let input = card; ;) {
        const doc = composeNotification(input);
        try {
          return await write(doc, doc, settings);
        } catch (error) {
          const letters = Array.from(('title' in input && input.description) || '');
          if (!(error instanceof RangeError) || letters.length < 20) throw error;
          input = { ...input, description: shorter(letters) } as MessageInput;
        }
      }
    },
    /** Send a card of `templates` by its name. */
    async template(name: string, variables: Variables = {}, settings: CardSettings = {}) {
      return write(resolveTemplate(templates, name, variables), { template: name, variables }, settings);
    },
    /** Send the result of some work: a promise, or a function that returns one. */
    async promise<T>(
      operation: PromiseLike<T> | (() => T | PromiseLike<T>),
      {
        success: title,
        error: failure,
        loading: _,
        ...settings
      }: SendOptions & {
        success: string;
        error: string;
        /** Nothing shows while a server works. This is here for calls that come from the browser. */
        loading?: unknown;
      },
    ) {
      let value: T, good: Options, bad: Options;
      const { redirect: path, ...rest } = settings;
      // Work that is done cannot be undone, so a mistake in the options shows before it starts.
      try {
        if (path !== undefined) destination(path);
        transport();
        good = fit('success', title, rest);
        bad = fit('error', failure, rest);
      } catch (mistake) {
        if (typeof operation !== 'function') Promise.resolve(operation).catch(() => {});
        throw mistake;
      }
      try {
        value = await (typeof operation === 'function' ? (operation as () => T | PromiseLike<T>)() : operation);
      } catch (reason) {
        unstable_rethrow(reason);
        // The reason matters more than a message that could not be sent.
        await plain.error(failure, bad).catch(console.error);
        throw reason;
      }
      // Losing a cookie cannot make completed work safe to repeat. Keep Next's redirect outside the catch.
      if (failed(value)) await plain.error(failure, bad).catch(console.error);
      else {
        await plain.success(title, good).catch(console.error);
        if (path !== undefined) redirect(path);
      }
      return value;
    },
  };
  return { toast, read: async () => transport().read(await cookies()) };
}
// Two names, because TypeScript 7.1 writes a declaration that older versions refuse for a pattern.
const { toast: publisher, read } = createServer();
export const toast = publisher;
export const readFlashes = read;
