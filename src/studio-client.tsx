'use client';
import { FlashReceiver } from './client.js';
import { FlashViewport } from './sonner.js';
import { show } from './actions.js';
import { viewport } from './presets.mjs';
import type { Delivery } from './transport.js';
import type { Design } from './studio.js';
export function StudioClient({ design, deliveries }: { design: Design; deliveries: readonly Delivery[] }) {
  return (
    <>
      <FlashViewport {...viewport(design)} />
      <FlashReceiver
        deliveries={deliveries}
        dedupeMs={design.grouping ? 800 : 0}
        adapter={(event) => show(event, design)}
      />
    </>
  );
}
