// Carry one card into its next state. Shared by the React JSON host and the Web Component.
import { media } from './media.js';
export const EASE = 'cubic-bezier(.22,1,.36,1)';
export const TIME = 520;
type Part = {
  el: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
  sign: string;
  value: number | undefined;
  flow: CSSNumberish | null | undefined;
};
export interface Shot {
  ghost: HTMLElement;
  parts: Map<string, Part>;
  h: number;
  paint: string[];
  busy: boolean;
}
const changed = new WeakMap<Element, number>();
export function calm(panel: HTMLElement) {
  // Test DOMs without Web Animations keep the instant update.
  return (
    !panel.animate || panel.classList.contains('studio-still') || media('(prefers-reduced-motion: reduce)').matches
  );
}
export function play(
  el: HTMLElement,
  frames: Keyframe[] | PropertyIndexedKeyframes,
  options: KeyframeAnimationOptions = {},
) {
  return el.animate(frames, { id: 'ssr-motion', duration: TIME, easing: EASE, ...options });
}
export function halt(el: HTMLElement, subtree = false) {
  for (const a of el.getAnimations({ subtree })) if (a.id === 'ssr-motion') a.cancel();
}
const body = (panel: HTMLElement) => panel.querySelector<HTMLElement>('.qa-card') as HTMLElement;
function paint(panel: HTMLElement) {
  const s = getComputedStyle(panel);
  return [s.backgroundColor, s.borderRadius];
}
function measure(panel: HTMLElement) {
  const base = panel.getBoundingClientRect(),
    k = base.width / panel.offsetWidth || 1,
    parts = new Map<string, Part>(),
    count: Record<string, number> = {};
  for (const el of body(panel).querySelectorAll<HTMLElement>('.json-block,.qa-toggle')) {
    const kind = el.className.split(' ').at(-1) as string,
      r = el.getBoundingClientRect();
    // Containers follow their children. A closed section has nothing to carry over.
    if (/row|column|expandable|spacer/.test(kind) || !r.width || el.closest('.fold[inert]')) continue;
    count[kind] = (count[kind] ?? 0) + 1;
    const meter = el.querySelector('progress');
    parts.set(kind + count[kind], {
      el,
      x: (r.left - base.left) / k,
      y: (r.top - base.top) / k,
      w: r.width / k,
      h: r.height / k,
      // A ticking number swaps in place. Fading it on every update would make it unreadable.
      sign:
        el.querySelector('img')?.src ??
        el.querySelector<HTMLElement>('.json-icon')?.style.webkitMask ??
        el.querySelector('path')?.getAttribute('d') + (el.textContent as string).replace(/\d+/g, '0'),
      value: meter?.value,
      flow: meter?.getAnimations?.()[0]?.startTime,
    });
  }
  return parts;
}
export function shoot(panel: HTMLElement): Shot | undefined {
  const card = body(panel);
  if (!card || calm(panel) || !panel.offsetWidth) return;
  const base = panel.getBoundingClientRect(),
    r = card.getBoundingClientRect(),
    ghost = card.cloneNode(true) as HTMLElement,
    parts = measure(panel);
  // Clone and original share their order, so parts can be matched by position.
  const all = [...card.querySelectorAll('*')],
    copies = ghost.querySelectorAll<HTMLElement>('*');
  for (const p of parts.values()) p.el = copies[all.indexOf(p.el)] as HTMLElement;
  ghost.querySelector('.qa-progress')?.remove();
  ghost.classList.add('qa-ghost');
  ghost.ariaHidden = 'true';
  ghost.inert = true;
  ghost.style.cssText =
    'position:absolute;margin:0;overflow:clip;pointer-events:none;box-sizing:border-box;left:' +
    (r.left - base.left) +
    'px;top:' +
    (r.top - base.top) +
    'px;width:' +
    card.offsetWidth +
    'px';
  return {
    ghost,
    parts,
    h: card.offsetHeight,
    paint: paint(panel),
    busy: performance.now() - (changed.get(panel) ?? -1e4) < 400,
  };
}
export function morph(panel: HTMLElement, { ghost, parts, h, paint: from, busy }: Shot) {
  const card = body(panel);
  if (!card || calm(panel)) return;
  panel.querySelector('.qa-ghost')?.remove();
  halt(panel);
  halt(card, true);
  changed.set(panel, performance.now());
  const now = measure(panel),
    height = card.offsetHeight,
    to = paint(panel),
    grow = { height: [h + 'px', height + 'px'], overflow: ['clip', 'clip'] };
  if (from.join() !== to.join())
    play(panel, {
      backgroundColor: [from[0] as string, to[0] as string],
      borderRadius: [from[1] as string, to[1] as string],
    });
  if (Math.abs(h - height) > 1) play(card, grow);
  let fresh = 0,
    kept = 0;
  for (const [key, n] of now) {
    const o = parts.get(key);
    if (o?.sign === n.sign) {
      kept++;
      // Leave an empty box behind so old text is never on the page twice.
      o.el.replaceChildren();
      o.el.style.cssText = 'flex:none;visibility:hidden;width:' + o.w + 'px;height:' + o.h + 'px';
      const scale = /image|avatar|icon/.test(key) ? ' scale(' + o.w / n.w + ',' + o.h / n.h + ')' : '';
      if (Math.hypot(o.x - n.x, o.y - n.y) > 1 || (scale && Math.abs(o.w - n.w) > 1))
        play(n.el, {
          transformOrigin: ['0 0', '0 0'],
          transform: ['translate(' + (o.x - n.x) + 'px,' + (o.y - n.y) + 'px)' + scale, 'none'],
        });
      const meter = n.el.querySelector('progress');
      if (meter && o.value !== undefined && o.value !== n.value) {
        // Restart from the last painted value so a new element fills instead of jumping.
        meter.value = o.value;
        void getComputedStyle(meter, '::-webkit-progress-value').width;
        meter.value = n.value as number;
      }
      // A new element would start its light again. Keep the pace of the one it replaces.
      const flow = meter?.getAnimations()[0];
      if (flow && o.flow != null) flow.startTime = o.flow;
    } else if (!busy)
      play(
        n.el,
        { opacity: [0, 1], filter: ['blur(5px)', 'blur(0)'], transform: ['translateY(6px)', 'none'] },
        { duration: 400, delay: 110 + 40 * Math.min(fresh++, 6), easing: 'ease-out', fill: 'backwards' },
      );
  }
  if (busy || (!fresh && kept === parts.size)) return;
  panel.append(ghost);
  play(ghost, grow);
  play(
    ghost,
    { opacity: [1, 0], filter: ['blur(0)', 'blur(5px)'] },
    { duration: 200, easing: 'ease-out', fill: 'forwards' },
  ).onfinish = () => ghost.remove();
}
