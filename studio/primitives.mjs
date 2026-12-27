export const symbols = {
  link: '↗',
  share: '⇧',
  copy: '⧉',
  download: '↓',
  undo: '↶',
  retry: '↻',
  accept: '✓',
  decline: '×',
  save: '☆',
  reply: '↩',
  more: '•••',
  dismiss: '✕',
  custom: '⚡',
};
// Stroke paths in a 24 × 24 viewBox. Only built-in action keys index this table.
export const paths = {
  link: 'M14 3h7v7m0-7L10 14m0-10H4v16h16v-6',
  copy: 'M9 8H20V21H9ZM15 5V3H3V15H6',
  share: 'M12 15V2m-5 5 5-5 5 5M6 10H3v11h18V10h-3',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  undo: 'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
  retry: 'M21 10a9 9 0 1 0-2 8M21 4v6h-6',
  accept: 'M4 12l5 5L20 6',
  decline: 'M6 6l12 12M6 18L18 6',
  dismiss: 'M6 6l12 12M6 18L18 6',
  save: 'M12 2l3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7z',
  reply: 'M10 4l-8 8 8 8v-5q8 0 12 5-1-11-12-11z',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  custom: 'M14 2L4 14h7l-1 8 10-12h-7z',
};
export function safeUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return;
  try {
    const url = new URL(value, location.href);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {}
}
async function copy(text) {
  // Browsers hide the clipboard from pages without HTTPS.
  if (!navigator.clipboard) throw Error('Copying needs HTTPS');
  await navigator.clipboard.writeText(text);
}
export async function execute(action, event) {
  const { type, value, label } = action;
  if (type === 'dismiss') return;
  if (type === 'copy') return copy(value || event.title);
  if (['share', 'download', 'link'].includes(type)) {
    const url = safeUrl(value);
    if (!url) throw Error('Enter an HTTP or HTTPS address');
    if (type === 'share') {
      if (navigator.share) return navigator.share({ title: event.title, url });
      await copy(url);
      return 'Link copied';
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.rel = 'noopener noreferrer';
    if (type === 'download') anchor.download = '';
    anchor.click();
    return;
  }
  const request = new CustomEvent('sonner-ssr:action', {
    cancelable: true,
    detail: { id: value || type, type, label, event },
  });
  if (window.dispatchEvent(request)) throw Error('Action not connected');
  await request.detail.result;
}
/** Tell whether a card has more content than fits on the screen, now and when it changes. */
export function tall(card, set, gap = 72) {
  const check = () => set(card.scrollHeight > Math.max(160, innerHeight - gap)),
    sizes = window.ResizeObserver && new ResizeObserver(check);
  // What is inside goes on growing when the card itself no longer can.
  for (const el of [card, ...card.children]) sizes?.observe(el);
  addEventListener('resize', check);
  check();
  return () => {
    sizes?.disconnect();
    removeEventListener('resize', check);
  };
}
export const shapes = {
  success: ['M21 11v1a9 9 0 1 1-5-8M8 11l4 4L22 4', 'none', 2],
  info: ['M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v.2M10 11h2v6h2', 'none', 2],
  warning: ['M10 4q2-3 4 0l8 14q1 3-2 3H4q-3 0-2-3zM12 9v4m0 4v.1', 'none', 2],
  error: ['M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9l6 6m0-6-6 6', 'none', 2],
};
/** Black or white, the one that reads better on a color. */
export function ink(color) {
  const hex = color.length < 5 ? color.replace(/\w/g, '$&$&') : color;
  const [r, g, b] = [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#000' : '#fff';
}
export function designStyle(d) {
  return {
    ...(d.accent && {
      '--tone': d.accent,
      '--on-tone': ink(d.accent),
      ...(typeof __SONNER_WEB__ === 'undefined' && {
        '--tone-glow': d.accent,
        '--tone-top': d.accent,
        '--tone-deep': d.accent,
        '--icon-bg': d.accent,
        '--icon-ink': ink(d.accent),
      }),
    }),
    ...(d.radius != null && { '--demo-radius': d.radius + 'px' }),
    ...(d.flat && { '--demo-shadow': 'none' }),
    ...(d.border && { border: '1px solid var(--tone)' }),
  };
}
