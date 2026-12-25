'use client';
import { FlashReceiver, type ReceiverProps } from './client.js';
import { FlashViewport } from './sonner.js';
import { show } from './actions.js';
import { viewport } from './presets.mjs';
import type { Design } from './studio.js';
export function StudioClient({ design, ...source }: Pick<ReceiverProps, 'deliveries' | 'secure'> & { design: Design }) {
  return (
    <>
      <FlashViewport {...viewport(design)} />
      <FlashReceiver {...source} dedupeMs={design.grouping ? 800 : 0} adapter={(event) => show(event, design)} />
    </>
  );
}
