// The code that draws JSON cards, about 17 kB with its styles, loads with the first card. Nothing here may import it
// in any other way, or it would reach the first download of every application.
import type { Durations } from './core.js';
import type { NotificationJSON } from './json.js';
import { emit } from './emit.js';
export type Cards = typeof import('./cards.js');
let loading: Promise<Cards> | undefined;
export let loadedCards: Cards | undefined;
// A stalled module must not leave a loading toast pending forever.
export function withinLimit<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Timed out')), 5000);
    request.then(resolve, reject).then(() => clearTimeout(timer));
  });
}
/** One shared import. A failure is forgotten, so the next card tries again. */
export function loadCards(): Promise<Cards> {
  loading ??= withinLimit(
    import('./cards.js').then((cards) => {
      loadedCards = cards;
      return cards;
    }),
  ).catch((error) => {
    loading = undefined;
    emit('diagnostic', 'Card code did not load');
    throw error;
  });
  return loading;
}
export type Appearance = NonNullable<NotificationJSON['appearance']>;
/** What a Toaster gives to the cards that leave it out. */
export interface Defaults {
  appearance?: Appearance | undefined;
  durations?: Durations | undefined;
  duration?: number | undefined;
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
