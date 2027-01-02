import { resetToasts } from './toast-store.js';
export let logoutVersion = 0;
/** Where `NotificationCenter` keeps its lists. */
export const kept = 'sonner-ssr:history:';
export const keptInbox = 'sonner-ssr:inbox:';
export const keptRows = 'sonner-ssr:inbox-row:';
export const keptQueue = 'sonner-ssr:pending:';
export const cancelledQueue = 'sonner-ssr:cancelled:';
export const queueCounters = 'sonner-ssr:counter:';
export const queueClaims = 'sonner-ssr:claims:';
// A failed key must not interrupt the rest of the sign-out. Retry before returning
// so a later login cannot lose its data to a delayed cleanup.
export function forget(store: Storage, key: string) {
  try {
    store.removeItem(key);
  } catch {
    try {
      store.removeItem(key);
    } catch (error) {
      return error;
    }
  }
}
// Dispatch once in each listening page. A receiving page must never echo a logout.
function leave() {
  logoutVersion++;
  resetToasts();
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(kept)) forget(sessionStorage, key);
  } catch {}
  window.dispatchEvent(new Event(logout));
}
function storage(e: StorageEvent) {
  if (e.key === logout && e.newValue) leave();
}
const logout = 'sonner-ssr:logout';
let channel: BroadcastChannel | undefined;
let listeners = 0;
// The renderer only needs the shared listener. Subscribers with private state
// also listen for this page's reset event.
export function listenForLogout() {
  if (!listeners++) {
    // WebKit starts forwarding storage events after the first access in this document.
    try {
      void localStorage.length;
    } catch {}
    try {
      channel = new window.BroadcastChannel(logout);
      channel.onmessage = leave;
    } catch {}
    window.addEventListener('storage', storage);
  }
  return () => {
    if (--listeners) return;
    window.removeEventListener('storage', storage);
    channel?.close();
    channel = undefined;
  };
}
export function watchLogout(clear: () => void) {
  const stop = listenForLogout();
  window.addEventListener(logout, clear);
  return () => {
    window.removeEventListener(logout, clear);
    stop();
  };
}
/**
 * Call it when the person signs out. It closes the realtime connection of this page, and deletes what this browser
 * keeps of their messages: the history of this tab, every `NotificationInbox` and what a queue has not shown yet.
 */
export function disconnectRealtime() {
  leave();
  try {
    indexedDB.deleteDatabase(queueClaims);
  } catch {}
  // Storage also reaches a standalone Web Component. Use the channel when storage is unavailable.
  try {
    // A previous page may have stopped before removing the signal. Writing
    // the same value again would send no storage event to other tabs.
    localStorage.setItem(logout, localStorage.getItem(logout) === '1' ? '2' : '1');
    forget(localStorage, logout);
  } catch {
    try {
      const sender = channel ?? new window.BroadcastChannel(logout);
      sender.postMessage(null);
      if (!channel) sender.close();
    } catch {}
  }
  try {
    const prefixes = [keptInbox, keptRows, keptQueue, cancelledQueue, queueCounters, queueClaims];
    for (const key of Object.keys(localStorage))
      if (prefixes.some((prefix) => key.startsWith(prefix))) forget(localStorage, key);
  } catch {}
}
