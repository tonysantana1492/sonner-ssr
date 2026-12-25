import { type Flash, type Kind, type Options } from './core.js';
import { createFlash as create } from './create-flash.js';
// The root entry must not export core.js itself: bundlers would then move all of it into the first download, because
// the code of the cards also uses it.
/** Return this as action state for forms that stay on the current page. */
export function createFlash(type: Kind, title: string, options?: Options, ttl?: number): Flash {
  return create(type, title, options, ttl);
}
