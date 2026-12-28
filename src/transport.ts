import { decode, flashPrefix, maxBytes, parse } from './cookies.js';
import { isFlash, type Flash, type Kind, type Options } from './core.js';
import { createFlash } from './create-flash.js';

export interface Config {
  secret: string;
  /** Bind to a trusted session and tenant. Never serialized to the browser. */
  scope: string;
  ttl?: number;
  secure?: boolean;
}
type Cookie = { name: string; value: string };
export interface Reader {
  getAll(): Cookie[];
}
export interface Writer extends Reader {
  set(
    name: string,
    value: string,
    options: { path: '/'; secure: boolean; sameSite: 'lax'; maxAge: number; httpOnly: false },
  ): unknown;
}
export interface Delivery {
  event: Flash;
  cookie: string;
  /** Used to measure remaining lifetime without assuming matching clocks. */
  verifiedAt: number;
}
const utf8 = new TextEncoder();
const encode = (v: Uint8Array) =>
  btoa(String.fromCharCode(...v))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
const limit = 6;
export const publicScope = 'public';

/** @internal Measure the same serialized message before a server action and at delivery. */
export function flashBytes(event: Flash) {
  const bytes = utf8.encode(JSON.stringify(event));
  if (bytes.length > 2300) throw new RangeError('Flash payload too large');
  return bytes;
}

/** The cookie suffix identifies one delivery, distinct from the public toast id. */
export function createTransport({ secret, scope, ttl = 30, secure = true }: Config) {
  if (typeof secret !== 'string' || utf8.encode(secret).length < 32)
    throw new Error(
      'document' in globalThis
        ? "sonner-ssr/server works on the server. In a Client Component import toast from 'sonner-ssr'."
        : 'Set a random SONNER_SSR_SECRET of at least 32 bytes',
    );
  if (typeof scope !== 'string' || !scope.trim() || scope.length > 512) throw new Error('Invalid flash scope');
  const prefix = flashPrefix(secure);
  // The browser reads public messages by itself. It leaves the ones with this mark to the server.
  const mark = scope === publicScope ? '' : 's-';
  const key = crypto.subtle.importKey('raw', utf8.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
  const data = (name: string, payload: string) => utf8.encode(JSON.stringify([scope, name, payload]));
  const pending = (jar: Reader) => jar.getAll().filter((c) => c.name.startsWith(prefix));
  async function write(jar: Writer, type: Kind, title: string, options?: Options) {
    const event = createFlash(type, title, options, ttl);
    const name = prefix + mark + crypto.randomUUID();
    const payload = encode(flashBytes(event));
    const signature = await crypto.subtle.sign('HMAC', await key, data(name, payload));
    const value = payload + '.' + encode(new Uint8Array(signature));
    const queue = pending(jar);
    if (
      queue.length >= limit ||
      queue.reduce((n, c) => n + c.name.length + c.value.length + 2, name.length + value.length + 2) > maxBytes
    )
      return null;
    jar.set(name, value, { path: '/', secure, sameSite: 'lax', maxAge: ttl, httpOnly: false });
    return event.id;
  }
  async function read(jar: Reader): Promise<Delivery[]> {
    const result: Delivery[] = [];
    for (const { name, value } of pending(jar).slice(0, limit)) {
      if (!/^(?:s-)?[a-f0-9-]{36}$/.test(name.slice(prefix.length)) || value.length > maxBytes) continue;
      const [payload, signature, extra] = value.split('.');
      if (!payload || !signature || extra !== undefined || !/^[\w-]{43}$/.test(signature)) continue;
      try {
        const sig = decode(signature);
        if (encode(sig) !== signature || !(await crypto.subtle.verify('HMAC', await key, sig, data(name, payload))))
          continue;
        const event: unknown = parse(payload);
        const verifiedAt = Date.now();
        if (isFlash(event, verifiedAt)) result.push({ event, cookie: name, verifiedAt });
      } catch (error) {
        // Ignore only malformed input. Surface crypto/runtime failures.
        if (!(
          error instanceof SyntaxError ||
          (error instanceof DOMException && error.name === 'InvalidCharacterError')
        ))
          throw error;
      }
    }
    return result;
  }
  return { write, read };
}
