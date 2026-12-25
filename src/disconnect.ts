/** Close the realtime connection of this page. Call it when the person signs out. */
export function disconnectRealtime() {
  window.dispatchEvent(new Event('sonner-ssr:logout'));
}
