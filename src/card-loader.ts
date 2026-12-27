// The code that draws JSON cards, about 17 kB with its styles, loads with the first card. Nothing here may import it
// in any other way, or it would reach the first download of every application.
import type { Durations } from './core.js';
import type { NotificationJSON } from './json.js';
import type { Labels } from './labels.js';
import { emit } from './emit.js';
export type Cards = typeof import('./cards.js');
let loading: Promise<Cards> | undefined, loaded: Cards | undefined;
/** One shared import. A failure is forgotten, so the next card tries again. */
export function loadCards(): Promise<Cards> {
  loading ??= new Promise<Cards>((resolve, reject) => {
    // A connection can hang without failing. Nobody waits longer than this.
    setTimeout(() => reject(Error('Timed out')), 5000);
    import('./cards.js').then((cards) => {
      loaded = cards;
      resolve(cards);
    }, reject);
  }).catch((error) => {
    loading = undefined;
    emit('diagnostic', 'Card code did not load');
    throw error;
  });
  return loading;
}
export const loadedCards = () => loaded;
export type Appearance = NonNullable<NotificationJSON['appearance']>;
/** What a Toaster gives to the cards that leave it out. */
export interface Defaults {
  appearance?: Appearance | undefined;
  durations?: Durations | undefined;
  duration?: number | undefined;
  labels?: Labels | undefined;
  /** Its duration comes first, as in a plain toast. */
  toastOptions?: { duration?: number | undefined } | undefined;
}
const defaults = new Map<string | undefined, Defaults>();
/** Returns the function that removes them, unless another Toaster replaced them. */
export function setDefaults(toasterId: string | undefined, next: Defaults) {
  defaults.set(toasterId, next);
  return () => {
    if (defaults.get(toasterId) === next) defaults.delete(toasterId);
  };
}
export const defaultsFor = (toasterId: string | undefined) => defaults.get(toasterId);
