import { defaultsFor, loadCards, loadedCards, type Cards } from './card-loader.js';
import { documentText, type Durations, type Flash } from './core.js';
import type { MessageInput, NotificationJSON } from './json.js';
import { toast, type ToastOptions } from './renderer.js';

export interface ReceiveOptions {
  /** How long each kind of message stays, in ms. */
  durations?: Durations | undefined;
  /** Change the title and the description of a plain message, for example into the language of the page. */
  translate?: ((message: string, metadata: Flash['metadata']) => string) | undefined;
}
// Messages behind a card whose code is still on its way. The queue outlives the component that received them, because
// their cookies are already gone.
let waiting: Promise<void> | undefined;

/** What an ordinary toast can say of a card: the title is in the message, the rest only in the document. */
function outline(event: Flash, card?: NotificationJSON): Flash {
  let { description } = event;
  try {
    const { id } = JSON.parse(card ? JSON.stringify(card) : (documentText(event) ?? '{}'), (_, value) => {
      if (value?.kind === 'description' || value?.kind === 'text') description ??= value.text;
      return value;
    });
    return { ...event, ...(id && { id }), ...(description && { description }) };
  } catch {
    return event;
  }
}
function show(event: Flash, { translate, durations }: ReceiveOptions, card?: NotificationJSON, cards?: Cards) {
  const { id, type, toasterId, title, description } = cards || !isRich(event, card) ? event : outline(event, card);
  const localize = (text: string) => translate?.(text, event.metadata) ?? text;
  const message = { type, title: localize(title), ...(description && { description: localize(description) }) };
  const doc: MessageInput | NotificationJSON | undefined =
    cards &&
    (card ??
      cards.readCard(event) ??
      // A Toaster with a design draws plain messages as cards.
      (defaultsFor(toasterId)?.appearance && message));
  // The id in the document names the card, so sending it again updates that card.
  if (cards && doc) cards.showCard(doc, { event: doc.id ? { ...event, id: doc.id } : event, durations });
  else
    toast[type](message.title, {
      id,
      toasterId,
      description: message.description,
      duration: event.duration ?? durations?.[type],
      replace: true,
    } as ToastOptions);
}
const isRich = (event: Flash, card?: NotificationJSON) =>
  !!card || documentText(event) !== undefined || !!defaultsFor(event.toasterId)?.appearance;
/** Show a message of the server, plain or with a document, in the order of arrival. */
export function deliver(event: Flash, options: ReceiveOptions = {}, card?: NotificationJSON) {
  const rich = isRich(event, card);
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
  try {
    return !!(card ?? JSON.parse(documentText(event) ?? 'null'))?.behavior?.grouping;
  } catch {
    return false;
  }
}
