// Milliseconds on, off, on. Bad news is longer, so it feels different in the pocket.
const beats: Record<string, number[]> = {
  success: [40, 60, 90],
  warning: [90, 80, 90],
  error: [90, 70, 90, 70, 90],
};
export function buzz(type: string) {
  // A browser refuses, and complains in the console, until the person has touched the page.
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(beats[type] ?? [50, 60, 50]);
}
/** What makes a card news. A number that ticks does not. */
export const news = (type: string, title: string) => type + title.replace(/\d+/g, '');
