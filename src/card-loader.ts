// The code that draws JSON cards, about 17 kB with its styles, loads with the first card. Nothing here may import it
// in any other way, or it would reach the first download of every application.
import { refresh } from './renderer.js';
export type Cards = typeof import('./cards.js');
let loading: Promise<Cards> | undefined, loaded: Cards | undefined;
/** One shared import. A failure is forgotten, so the next card tries again. */
export function loadCards(): Promise<Cards> {
  loading ??= import('./cards.js').then(
    (cards) => {
      loaded = cards;
      return cards;
    },
    (error) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}
export const loadedCards = () => loaded;
// Only JsonHost places cards one by one. In any other viewport they join the rest.
let placing = 0;
export const hosted = () => placing > 0;
export function hostCards() {
  placing++;
  refresh();
  return () => {
    placing--;
  };
}
export function diagnostic(message: string) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('sonner-ssr:diagnostic', { detail: message }));
}
