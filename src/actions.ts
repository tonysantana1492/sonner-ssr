'use client';
import type { Flash, Kind } from './core.js';
import { createFlash } from './create-flash.js';
import { uid } from './uid.js';
import { toast as sonner } from './renderer.js';
import { createPresetAdapter } from './presets.mjs';
import type { Design } from './studio.js';

import type { ActionType, QuickAction } from './design-types.js';
export type { ActionType, QuickAction, QuickSettings } from './design-types.js';
export type ActionDetail = { id: string; type: ActionType; label: string; event: Flash; result?: Promise<unknown> };
export function registerActions(handlers: Record<string, (event: Flash) => unknown>) {
  function handle(e: Event) {
    const action = e as CustomEvent<ActionDetail>;
    const { id, event } = action.detail;
    if (action.defaultPrevented || !Object.hasOwn(handlers, id)) return;
    action.preventDefault();
    action.detail.result = Promise.resolve().then(() => handlers[id]?.(event));
  }
  window.addEventListener('sonner-ssr:action', handle);
  return () => window.removeEventListener('sonner-ssr:action', handle);
}
type Update = {
  type: Kind;
  title: string;
  description?: string;
  duration?: number;
  actions?: QuickAction[];
  design?: Design;
};
export function show(event: Flash, design: Design) {
  createPresetAdapter(design.preset === 'default' ? 'native' : (design.preset ?? 'native'), {
    design,
    onAction(action) {
      if (action === 'open') window.dispatchEvent(new CustomEvent('sonner-ssr:open'));
    },
  })(event);
  window.dispatchEvent(new CustomEvent('sonner-ssr:delivered', { detail: event }));
}
export const toast = {
  dismiss: sonner.dismiss,
  progress(id: string, title: string, percent: number) {
    if (!Number.isFinite(percent)) throw new RangeError('Expected a finite percentage');
    sonner.loading(title, { id, description: Math.round(Math.min(100, Math.max(0, percent))) + '%' });
    return id;
  },
  loading(title: string) {
    const id = uid();
    sonner.loading(title, { id });
    return id;
  },
  update(id: string, { type, title, description, duration, actions, design = {} }: Update) {
    const quick = actions ? { id: 'client', layout: 'bottom' as const, actions } : design.quick;
    const event = createFlash(type, title, {
      id,
      ...(description && { description }),
      ...(duration && { duration }),
      ...(quick && { metadata: { studio: quick.id } }),
    });
    show(event, quick ? { ...design, quick } : design);
    return id;
  },
};
