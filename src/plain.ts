import type { Durations, Flash } from './core.js';
import { toast } from './renderer.js';
export interface ReceiveOptions {
  durations?: Durations;
  translate?: (message: string, metadata: Flash['metadata']) => string;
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
