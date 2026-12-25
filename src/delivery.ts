import { loadCards, loadedCards, type Cards } from './card-loader.js';
import { diagnostic } from './diagnostic.js';
import { documentText, type Flash } from './core.js';
import type { Block, NotificationJSON } from './json.js';
import { showPlain, type ReceiveOptions } from './plain.js';

// Messages behind a card whose code is still on its way. The queue outlives the component that received them, because
// their cookies are already gone.
let waiting: Promise<void> | undefined;

// A connection can hang without failing. Nobody waits longer than this for the code of the cards.
const patience = 5000;
function cardsSoon() {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Error('Timed out')), patience);
  });
  return Promise.race([loadCards(), late]).finally(() => clearTimeout(timer));
}
/** What an ordinary toast can say of a card: the title is in the message, the rest only in the document. */
function outline(event: Flash, card?: NotificationJSON): Flash {
  const find = (blocks: Block[]): string | undefined => {
    for (const block of blocks) {
      if ((block.kind === 'description' || block.kind === 'text') && block.text) return block.text;
      const inner = 'children' in block ? find(block.children) : undefined;
      if (inner) return inner;
    }
  };
  try {
    const { id, content }: NotificationJSON = card ?? JSON.parse(documentText(event) ?? '{}');
    const description = event.description ?? find(content);
    return { ...event, ...(id && { id }), ...(description && { description }) };
  } catch {
    return event;
  }
}
function show(event: Flash, options: ReceiveOptions, card?: NotificationJSON, cards?: Cards) {
  const doc = cards && (card ?? cards.readCard(event));
  // The id in the document names the card, so sending it again updates that card.
  if (doc) cards.showCard(doc, { event: doc.id ? { ...event, id: doc.id } : event });
  else showPlain(cards ? event : outline(event, card), options);
}
/** Show a message of the server, plain or with a document, in the order of arrival. */
export function deliver(event: Flash, options: ReceiveOptions = {}, card?: NotificationJSON) {
  const rich = card !== undefined || documentText(event) !== undefined;
  const cards = loadedCards();
  if (!waiting && (!rich || cards)) return show(event, options, card, rich ? cards : undefined);
  const code = rich
    ? cardsSoon().catch(() => {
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
