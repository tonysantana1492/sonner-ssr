import type { Durations, Flash } from './core.js';
import { toast } from './renderer.js';
export interface ReceiveOptions {
  /** How long each kind of message stays, in ms. */
  durations?: Durations | undefined;
  /** Change the title and the description of a plain message, for example into the language of the page. */
  translate?: ((message: string, metadata: Flash['metadata']) => string) | undefined;
}
/** Show a message of the server as an ordinary toast. */
export function showPlain(event: Flash, { durations, translate }: ReceiveOptions = {}) {
  const localize = (message: string) => translate?.(message, event.metadata) ?? message;
  const duration = event.duration ?? durations?.[event.type];
  toast[event.type](localize(event.title), {
    id: event.id,
    replace: true,
    ...(event.toasterId && { toasterId: event.toasterId }),
    ...(event.description && { description: localize(event.description) }),
    ...(duration !== undefined && { duration }),
  });
}
