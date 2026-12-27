/** Where `NotificationCenter` keeps its lists. */
export const kept = 'sonner-ssr:history:';
export const keptInbox = 'sonner-ssr:inbox:';
export const keptQueue = 'sonner-ssr:pending:';
const erase = (storage: () => Storage, prefixes: string[]) => {
  try {
    const store = storage();
    for (const key of Object.keys(store)) if (prefixes.some((prefix) => key.startsWith(prefix))) store.removeItem(key);
  } catch {}
};
/**
 * Call it when the person signs out. It closes the realtime connection of this page, and deletes what this browser
 * keeps of their messages: the history of this tab, every `NotificationInbox` and what a queue has not shown yet.
 */
export function disconnectRealtime() {
  window.dispatchEvent(new Event('sonner-ssr:logout'));
  erase(() => sessionStorage, [kept]);
  erase(() => localStorage, [keptInbox, keptQueue]);
}
