/** Where `NotificationCenter` keeps its lists. */
export const kept = 'sonner-ssr:history:';
/** Close the realtime connection of this page and delete the history of this tab. Call it when the person signs out. */
export function disconnectRealtime() {
  window.dispatchEvent(new Event('sonner-ssr:logout'));
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(kept)) sessionStorage.removeItem(key);
  } catch {}
}
