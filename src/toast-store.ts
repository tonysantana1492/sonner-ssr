import type { ReactNode } from 'react';
import type { Item, ToastOptions, ToastT } from './renderer.js';
import { scan } from './modal.js';
import { media } from './media.js';
type Kind = Item['type'];
type Content = ToastT['title'];
type ID = ToastT['id'];
// The server and the first render of the browser see this one.
export const empty: Item[] = [];
export let items: Item[] = [];
export let open = empty;
export let serial = 0;
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function publish(next: Item[]) {
  // CSS can open a dialog without a DOM change, so look again when a card arrives.
  if (next.length > items.length) scan();
  items = next;
  // The ones on their way out are not in it, as in Sonner.
  open = next.filter((item) => !item.removed);
  for (const fn of listeners) fn();
}
export const observers = new Set<(type: Kind | 'dismiss', id: ID) => void>();
function observe(type: Kind | 'dismiss', id: ID) {
  for (const fn of observers) fn(type, id);
}
// Store only bounded scalar summaries. DOM nodes, callbacks and JSX must be collectable.
export const history = new Map<ID, ToastT>();
const scalar = (value: Content) => (typeof value === 'string' || typeof value === 'number' ? value : undefined);
// Cards of toast.send whose code is still on its way. A later toast or dismiss with the same id takes them out.
export const pending = new Map<ID, { spinner: Item | undefined }>();
// A definitive replacement supersedes a promise even if the replacement is later dismissed.
export const runs = new Map<ID, () => Item | undefined>();
// As in Sonner, an empty id is no id.
export function named(id?: ID): ID {
  if (id != null && id !== '') return id;
  do id = 'auto-' + ++serial;
  while (findToast(id) || runs.has(id) || pending.has(id));
  return id;
}
// Internal delivery needs none of the optional methods on toast.
export const send = (type: Kind, beforePublish?: (item: Item) => void) => (title: Content, options?: ToastOptions | null, jsx?: ReactNode) => {
  const opts = options ?? {};
  const id = named(opts.id),
    version = ++serial;
  // An update keeps its place and whatever it does not mention.
  const old = findToast(id);
  const kept = !opts.replace && !old?.replace && old;
  const next = { ...kept, ...opts, id, title, type, version, jsx, felt: old?.felt ?? { born: version } };
  pending.delete(id);
  if (type !== 'loading') runs.get(id)?.();
  history.set(id, { id, type, title: scalar(title), description: scalar(next.description) });
  if (history.size > 100) history.delete(history.keys().next().value ?? id);
  // The list is already bounded. A single insertion can evict at most one card.
  const all = old ? items.map((x) => (x === old ? next : x)) : [next, ...items.filter((x) => x.id !== id)];
  const evicted = all.length > 64 ? all.pop() : undefined;
  beforePublish?.(next);
  publish(all);
  observe(type, id);
  if (evicted && !evicted.removed) {
    observe('dismiss', evicted.id);
    evicted.onAutoClose?.(evicted);
  }
  return id;
};
export function expire(item: Item, by?: 'time' | 'button') {
  if (!open.includes(item)) return;
  const leaving = { ...item, removed: true };
  publish(items.map((x) => (x === item ? leaving : x)));
  const remove = () => {
    if (items.includes(leaving)) publish(items.filter((x) => x !== leaving));
  };
  if (typeof window === 'undefined' || media('(prefers-reduced-motion: reduce)').matches) remove();
  else setTimeout(remove, 410);
  observe('dismiss', item.id);
  if (by !== 'button') (by ? item.onAutoClose : item.onDismiss)?.(item);
}
export const findToast = (id: ID) => open.find((item) => item.id === id);
export function dismiss(target?: ID | { id: ID } | null) {
  const id = typeof target === 'object' ? target?.id : target;
  if (id === undefined) pending.clear();
  else pending.delete(id);
  for (const item of items) if (id === undefined || item.id === id) expire(item);
  return id ?? 'all';
}

// Drop pending effects as well as visible items. A logout is not a user click on each dismiss button.
export function resetToasts() {
  pending.clear();
  for (const release of runs.values()) release();
  history.clear();
  publish([]);
}
