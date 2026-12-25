import { isFlash } from './core.js';
import type { Delivery } from './transport.js';

export const maxBytes = 3200;
export const flashPrefix = (secure: boolean) => (secure ? '__Host-' : '') + 'ssrflash-';
export const decode = (s: string) =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
export const parse = (payload: string): unknown => JSON.parse(new TextDecoder().decode(decode(payload)));

/**
 * The public messages in `document.cookie`. Browsers accept the __Host- prefix only over HTTPS and from this host, so
 * nobody but the site writes them. Messages with a scope have another name, and only the server can check them.
 */
export function readFlashCookies(line: string, secure: boolean) {
  const prefix = flashPrefix(secure);
  const result: Delivery[] = [];
  for (const item of line.split(';')) {
    const [cookie, value] = item.trim().split('=', 2) as [string, string?];
    if (!value || value.length > maxBytes || !cookie.startsWith(prefix)) continue;
    if (!/^[a-f0-9-]{36}$/.test(cookie.slice(prefix.length))) continue;
    try {
      const event = parse(value.split('.')[0] as string) as Delivery['event'];
      // The browser drops the cookie when its time is up, whatever its clock says.
      const verifiedAt = event?.issuedAt;
      if (isFlash(event, verifiedAt)) result.push({ event, cookie, verifiedAt });
    } catch {
      // Another program wrote it.
    }
  }
  return result;
}
