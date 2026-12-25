'use client';
import { Toaster } from './renderer.js';
import { FlashReceiver } from './client.js';
import type { Delivery } from './transport.js';
import type { NotificationJSON } from './json.js';
const none = {};
const glass = { preset: 'glass' } as const;
export function JsonHost({
  deliveries = [],
  documents = none,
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
  return (
    <>
      <Toaster theme="system" closeButton haptics={haptics} appearance={glass} />
      <FlashReceiver {...(flash ?? { deliveries })} documents={documents} />
    </>
  );
}
