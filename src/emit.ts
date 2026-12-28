/** Tell the page. The history and DevTools listen, and so can the app. */
export function emit(name: 'delivered' | 'diagnostic' | 'frame' | 'realtime-error', detail: unknown) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sonner-ssr:' + name, { detail }));
}
