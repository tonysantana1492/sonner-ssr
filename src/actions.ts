'use client';
import type { Flash } from './core.js';
import type { ActionType } from './design-types.js';
export type ActionDetail = { id: string; type: ActionType; label: string; event: Flash; result?: Promise<unknown> };
/** Run your code when someone presses an action with this `value`. Returns the function that stops it. */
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
