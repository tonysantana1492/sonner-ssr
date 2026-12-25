import { isFlash, type Flash, type Kind, type Options } from './core.js';
import { uid } from './uid.js';
/** Return this as action state for forms that stay on the current page. */
export function createFlash(type: Kind, title: string, options: Options = {}, ttl = 30): Flash {
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > 300) throw new RangeError('TTL must be 1–300 seconds');
  const issuedAt = Date.now();
  const event = {
    ...options,
    type,
    title,
    id: options.id ?? uid(),
    issuedAt,
    expiresAt: issuedAt + ttl * 1000,
  };
  if (!isFlash(event)) throw new TypeError('Invalid notification');
  return event;
}
