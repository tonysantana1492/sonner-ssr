import { diagnostic, loadCards, loadedCards, type Cards } from './card-loader.js';
import { documentText, type Flash } from './core.js';
import type { NotificationJSON } from './json.js';
import { showPlain, type ReceiveOptions } from './plain.js';

// Messages behind a card whose code is still on its way. The queue outlives the component that received them, because
// their cookies are already gone.
let waiting: Promise<void> | undefined;

function show(event: Flash, options: ReceiveOptions, card?: NotificationJSON, cards?: Cards) {
  const doc = cards && (card ?? cards.readCard(event));
  // The id in the document names the card, so sending it again updates that card.
  if (doc) cards.showCard(doc, { event: doc.id ? { ...event, id: doc.id } : event });
  else showPlain(event, options);
}
/** Show a message of the server, plain or with a document, in the order of arrival. */
export function deliver(event: Flash, options: ReceiveOptions = {}, card?: NotificationJSON) {
  const rich = card !== undefined || documentText(event) !== undefined;
  const cards = loadedCards();
  if (!waiting && (!rich || cards)) return show(event, options, card, rich ? cards : undefined);
  const code = rich
    ? loadCards().catch(() => {
        diagnostic('Card code did not load');
        return undefined;
      })
    : undefined;
  const turn = Promise.all([code, waiting])
    .then(([cards]) => show(event, options, card, cards))
    .catch((error) => console.error(error))
    .then(() => {
      if (waiting === turn) waiting = undefined;
    });
  waiting = turn;
}
export function wantsGrouping(event: Flash, card?: NotificationJSON): boolean {
  if (card) return !!card.behavior?.grouping;
  try {
    return !!JSON.parse(documentText(event) ?? 'null')?.behavior?.grouping;
  } catch {
    return false;
  }
}
