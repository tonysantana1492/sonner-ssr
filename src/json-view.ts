import { designStyle } from './primitives.mjs';
import type { IconSource, NotificationJSON } from './json.js';
export function mediaURL(source: IconSource) {
  let url: string;
  if ('svg' in source) {
    const svg = source.svg.includes('xmlns=')
      ? source.svg
      : source.svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    url =
      'data:image/svg+xml;charset=utf-8,' +
      // Half of an emoji, such as the one that a cut leaves, has no encoding.
      encodeURIComponent(svg.replace(/\p{Surrogate}/gu, '\ufffd'));
  } else url = source.url;
  return url;
}
// Any color of its own makes it a picture. This only finds the usual attributes, because style is not allowed.
const colored = /\b(?:fill|stroke|color)\s*=\s*["']\s*(?!currentcolor|none)/i;
// These only cut. Figma fills them with white.
const cuts = /<(clipPath|mask)\b.*?<\/\1>/gis;
/** How an icon that is all currentColor takes the color of the words, which an image cannot do. */
export const tint = (source: IconSource) =>
  'svg' in source &&
  /currentcolor/i.test(source.svg) &&
  !colored.test(source.svg.replace(cuts, '')) && {
    display: 'block',
    flex: 'none',
    maxWidth: '100%',
    background: 'currentColor',
    forcedColorAdjust: 'none' as const,
    WebkitMask: 'url("' + mediaURL(source) + '") center/contain no-repeat',
  };
export function view(doc: NotificationJSON) {
  const a = doc.appearance ?? {};
  return {
    className:
      'demo-toast demo-toast--' +
      (a.preset ?? 'glass') +
      (a.still ? ' studio-still' : (a.motion ? ' studio-' + a.motion : '') + (a.glow ? ' studio-glow' : '')),
    style: {
      ...designStyle(a),
      ...(a.padding !== undefined && { padding: a.padding, minHeight: 0 }),
      ...(a.font && {
        '--json-font': {
          system: 'system-ui, sans-serif',
          serif: 'Georgia, serif',
          mono: 'ui-monospace, monospace',
          rounded: 'ui-rounded, system-ui, sans-serif',
        }[a.font],
      }),
      ...(a.distance !== undefined && { '--entry': a.distance + 'px' }),
      ...(a.motionMs !== undefined && { animationDuration: a.motionMs + 'ms' }),
      ...(a.easing && { animationTimingFunction: a.easing === 'spring' ? 'cubic-bezier(.2,1.4,.4,1)' : a.easing }),
      ...(a.background && { '--demo-bg': a.background }),
      ...(a.foreground && { '--toast-text': a.foreground, '--toast-secondary': a.foreground }),
    },
  };
}
