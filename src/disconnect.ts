/** Where `NotificationCenter` keeps its lists. */
export const kept = 'sonner-ssr:history:';
export const keptInbox = 'sonner-ssr:inbox:';
export const keptRows = 'sonner-ssr:inbox-row:';
export const keptQueue = 'sonner-ssr:pending:';
export const cancelledQueue = 'sonner-ssr:cancelled:';
export const queueClaims = 'sonner-ssr:claims:';
// A receiver can still be loading when the user leaves.
export let logoutVersion = 0;
const erase = (storage: () => Storage, prefixes: string[]) => {
  try {
    const store = storage();
    for (const key of Object.keys(store)) if (prefixes.some((prefix) => key.startsWith(prefix))) store.removeItem(key);
  } catch {}
};
// Share one sender with this page's queues so the local logout is never delivered twice.
const logout = 'sonner-ssr:logout';
let channel: BroadcastChannel | undefined;
let listeners = 0;
function open() {
  try {
    return new window.BroadcastChannel(logout);
  } catch {
    return undefined;
  }
}
export function watchLogout(clear: () => void) {
  channel ??= open();
  listeners++;
  const storage = (e: StorageEvent) => {
    if (e.key === logout && e.newValue) clear();
  };
  channel?.addEventListener('message', clear);
  window.addEventListener('storage', storage);
  window.addEventListener(logout, clear);
  return () => {
    channel?.removeEventListener('message', clear);
    window.removeEventListener('storage', storage);
    window.removeEventListener(logout, clear);
    if (!--listeners) {
      channel?.close();
      channel = undefined;
    }
  };
}
/**
 * Call it when the person signs out. It closes the realtime connection of this page, and deletes what this browser
 * keeps of their messages: the history of this tab, every `NotificationInbox` and what a queue has not shown yet.
 */
export function disconnectRealtime() {
  logoutVersion++;
  window.dispatchEvent(new Event(logout));
  const sender = channel ?? open();
  if (sender) {
    sender.postMessage(null);
    if (!channel) sender.close();
  } else {
    try {
      localStorage.setItem(logout, '1');
      localStorage.removeItem(logout);
    } catch {}
  }
  erase(() => sessionStorage, [kept]);
  erase(() => localStorage, [keptInbox, keptRows, keptQueue, cancelledQueue, queueClaims]);
}
