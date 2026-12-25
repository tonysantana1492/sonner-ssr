'use client';
import { useEffect } from 'react';
import { Toaster } from './renderer.js';
import { FlashReceiver } from './client.js';
import { loadCards } from './card-loader.js';
import { deliver, wantsGrouping } from './delivery.js';
import type { Flash } from './core.js';
import type { Delivery } from './transport.js';
import type { NotificationJSON } from './json.js';
const glass = { preset: 'glass' } as const;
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
  // A card may come at any moment. Its code is ready before.
  useEffect(() => {
    loadCards().catch(() => {});
  }, []);
  const card = (event: Flash) => (Object.hasOwn(documents, event.id) ? documents[event.id] : undefined);
  return (
    <>
      <Toaster theme="system" closeButton haptics={haptics} appearance={glass} />
      <FlashReceiver
        {...(flash ?? { deliveries })}
        dedupeMs={(event) => (wantsGrouping(event, card(event)) ? 800 : 0)}
        adapter={(event) => deliver(event, {}, card(event))}
      />
    </>
  );
}
