import { descriptionLength, invalidField, longest, titleLength, type Flash, type Kind, type Options } from './core.js';
import { uid } from './uid.js';
// Never half of an emoji.
const shorten = (text: string, max: number) =>
  text.length > max ? text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '') + '…' : text;
/**
 * Return this as action state for forms that stay on the current page.
 * The work is done by now, so a text that is too long or empty must not turn it into a failure.
 */
export function createFlash(type: Kind, title: string, options: Options = {}, ttl = 30): Flash {
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > 300) throw new RangeError('TTL must be 1–300 seconds');
  const { id, description, duration, ...rest } = options;
  const issuedAt = Date.now();
  const words = String(description ?? '');
  const event = {
    ...rest,
    type,
    title: shorten(String(title ?? ''), titleLength),
    ...(words.trim() && { description: shorten(words, descriptionLength) }),
    // As in the browser, 0 is the same as nothing.
    ...(duration && { duration: Math.min(Math.ceil(duration), longest) }),
    id: String(id ?? uid()),
    issuedAt,
    expiresAt: issuedAt + ttl * 1000,
  };
  const wrong = invalidField(event);
  if (wrong) throw new TypeError('Invalid notification: check ' + wrong);
  return event;
}
