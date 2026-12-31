import { logoutVersion } from './disconnect.js';
import { defaultsFor, loadCards, loadedCards, type Cards } from './card-loader.js';
import { documentText, type Durations, type Flash } from './core.js';
import type { NotificationJSON } from './json.js';
import type { ToastOptions } from './renderer.js';
import { send } from './toast-store.js';
import { shorten } from './shorten.js';

export interface ReceiveOptions {
  /** How long each kind of message stays, in ms. */
  durations?: Durations | undefined;
  /** Change the title and the description of a plain message, for example into the language of the page. */
  translate?: ((message: string, metadata: Flash['metadata']) => string) | undefined;
}
// Messages behind a card whose code is still on its way. The queue outlives the component that received them, because
// their cookies are already gone.
let waiting: Promise<void> | undefined;

/** A card as a plain message. The title is in the message, the rest only in the document. */
export function outline(event: Flash, card?: NotificationJSON): Flash {
  let { description } = event;
  try {
    const { id } = JSON.parse(card ? JSON.stringify(card) : (documentText(event) ?? '{}'), (_, value) => {
      if (value?.kind === 'description' || value?.kind === 'text') description ??= value.text;
      return value;
    });
    return { ...event, ...(id && { id }), ...(description && { description: shorten(description, 480) }) };
  } catch {
    return event;
  }
}
function show(event: Flash, { translate, durations }: ReceiveOptions, card?: NotificationJSON, cards?: Cards) {
  const session = logoutVersion;
  const { id, type, toasterId, title, description } = cards ? event : outline(event, card);
  const localize = (text: string) =>
    (session === logoutVersion ? translate?.(text, event.metadata) : undefined) ?? text;
  // Translation is application code. It can sign out before the next field or before publication.
  const message = {
    type,
    title: localize(title),
    description: description && localize(description),
  };
  if (session === logoutVersion && !cards?.receiveCard(event, message, durations, card))
    send(type)(message.title, {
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
  if (!waiting && (!rich || loadedCards)) return show(event, options, card, rich ? loadedCards : undefined);
  const code = rich ? loadCards().catch(() => undefined) : undefined;
  const session = logoutVersion;
  const turn = Promise.all([code, waiting])
    .then(([cards]) => {
      if (session === logoutVersion) show(event, options, card, cards);
    })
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
