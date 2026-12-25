'use client';
import { useLayoutEffect } from 'react';
import { Toaster } from './renderer.js';
import { sonnerAdapter } from './sonner.js';
import { FlashReceiver } from './client.js';
import { hostCards, showCard } from './cards.js';
import type { Flash } from './core.js';
import type { Delivery } from './transport.js';
import { decodeNotification, type NotificationJSON } from './json.js';
export { NotificationPreview, showCard as showNotification } from './cards.js';
const decoded = new WeakMap<Flash, NotificationJSON | undefined>();
function carried(event: Flash) {
  if (!decoded.has(event))
    try {
      decoded.set(event, decodeNotification(event));
    } catch {
      decoded.set(event, undefined);
      console.warn('Sonner SSR: invalid JSON notification or missing template. Showing the title only.');
    }
  return decoded.get(event);
}
export function JsonHost({
  deliveries = [],
  documents = {},
  flash,
  haptics = false,
}: {
  deliveries?: Delivery[];
  documents?: Record<string, NotificationJSON>;
  /** Read the public messages of this browser instead. See `secure` in FlashReceiver. */
  flash?: { secure: boolean };
  /** Vibrate the phone when a card arrives or its news changes. `behavior.vibrate` decides for one card. */
  haptics?: boolean;
}) {
  useLayoutEffect(hostCards, []);
  const find = (event: Flash) =>
    flash ? carried(event) : Object.hasOwn(documents, event.id) ? documents[event.id] : undefined;
  const render = (event: Flash) => {
    const doc = find(event);
    // The id in the document names the card, so sending it again updates that card.
    if (doc) showCard(doc, { event: doc.id ? { ...event, id: doc.id } : event });
    else sonnerAdapter()(event);
  };
  return (
    <>
      <Toaster closeButton haptics={haptics} />
      <FlashReceiver
        {...(flash ?? { deliveries })}
        dedupeMs={(event) => (find(event)?.behavior?.grouping ? 800 : 0)}
        adapter={render}
      />
    </>
  );
}
