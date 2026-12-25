import { defaultsFor, loadCards, loadedCards, type Cards } from './card-loader.js';
import { documentText, type Flash } from './core.js';
import type { Block, MessageInput, NotificationJSON } from './json.js';
import { showPlain, type ReceiveOptions } from './plain.js';

// Messages behind a card whose code is still on its way. The queue outlives the component that received them, because
// their cookies are already gone.
let waiting: Promise<void> | undefined;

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
  const { type, title, description } = event;
  const translate = (text: string) => options.translate?.(text, event.metadata) ?? text;
  // A Toaster with a design draws plain messages as cards.
  const doc: MessageInput | NotificationJSON | undefined =
    cards &&
    (card ??
      cards.readCard(event) ??
      (defaultsFor(event.toasterId)?.appearance && {
        type,
        title: translate(title),
        ...(description && { description: translate(description) }),
      }));
  // The id in the document names the card, so sending it again updates that card.
  if (cards && doc)
    cards.showCard(doc, {
      event: doc.id ? { ...event, id: doc.id } : event,
      durations: options.durations,
    });
  else showPlain(cards ? event : outline(event, card), options);
}
/** Show a message of the server, plain or with a document, in the order of arrival. */
export function deliver(event: Flash, options: ReceiveOptions = {}, card?: NotificationJSON) {
  const rich = !!card || documentText(event) !== undefined || !!defaultsFor(event.toasterId)?.appearance;
  const cards = loadedCards();
  if (!waiting && (!rich || cards)) return show(event, options, card, rich ? cards : undefined);
  const code = rich ? loadCards().catch(() => undefined) : undefined;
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
