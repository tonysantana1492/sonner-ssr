// The arrival light. Threads of light run round the outline of the card from the side that faces the page,
// a halo swells where they meet, and the card comes into focus inside. Drawn on a canvas that removes itself.
import { calm, play } from './motion.js';
const PAD = 48,
  TIME = 460,
  WAIT = 200;
type Color = number[];
const hues: Record<string, Color[]> = {
  success: [
    [22, 150, 74],
    [78, 206, 128],
    [22, 178, 176],
  ],
  error: [
    [214, 52, 44],
    [255, 122, 104],
    [236, 72, 132],
  ],
  warning: [
    [228, 132, 8],
    [255, 190, 84],
    [240, 96, 60],
  ],
  info: [
    [24, 116, 224],
    [96, 190, 255],
    [132, 92, 255],
  ],
};
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (u: number) => u * u * (3 - 2 * u) * 0.55 + (1 - (1 - u) ** 2.2) * 0.45;
const seen = new WeakSet<Element>();
export interface Light {
  /** An update can replace the card while the light is still running. */
  follow(panel: HTMLElement): void;
}
function palette(type: string, accent?: string): Color[] {
  const hex = accent?.match(/^#(\w\w)(\w\w)(\w\w)$/) ?? accent?.match(/^#(\w)(\w)(\w)$/);
  if (!hex) return hues[type] ?? (hues.info as Color[]);
  const c = hex.slice(1).map((p) => parseInt(p.length > 1 ? p : p + p, 16)) as [number, number, number],
    // Lean a third of the way towards the neighbouring hue, as the built-in palettes do.
    turned = c.map((v, i) => Math.round(v * 0.62 + (c[(i + 1) % 3] as number) * 0.38));
  return [c, c.map((v) => Math.round(v + (255 - v) * 0.42)), turned];
}
export function glow(card: HTMLElement, type: string, accent?: string, host = card.parentElement): Light | undefined {
  let panel = card;
  if (!host || calm(panel) || document.hidden || seen.has(panel)) return;
  const canvas = document.createElement('canvas'),
    g = canvas.getContext?.('2d'),
    w = panel.offsetWidth,
    h = panel.offsetHeight;
  if (!g?.roundRect || !w) return;
  seen.add(panel);
  const k = Math.min(2.2, devicePixelRatio),
    W = w + PAD * 2,
    H = h + PAD * 2,
    R = Math.min(parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0.01, w / 2, h / 2),
    a = w - 2 * R,
    b = h - 2 * R,
    q = (Math.PI * R) / 2,
    all = 2 * (a + b) + 4 * q,
    reach = all * 0.54,
    colors = palette(type, accent);
  canvas.width = W * k;
  canvas.height = H * k;
  // Inert keeps it out of the stack, the accessibility tree and pointer events.
  canvas.inert = true;
  canvas.ariaHidden = 'true';
  canvas.dataset.light = '';
  canvas.style.cssText =
    'position:absolute;left:0;top:0;z-index:999;max-width:none;pointer-events:none;width:' +
    W +
    'px;height:' +
    H +
    'px';
  host.append(canvas);
  let x = 0,
    y = 0,
    enter: Animation | undefined;
  // Comparing both boxes works inside any containing block, and follows a stack that moves.
  // The card enters through a light that stays still, so its own offset does not count.
  const place = () => {
    const to = panel.getBoundingClientRect(),
      at = canvas.getBoundingClientRect(),
      own =
        enter && enter.playState !== 'finished'
          ? parseFloat(getComputedStyle(panel).translate.split(' ')[1] ?? '') || 0
          : 0;
    x += to.left + (to.width - W) / 2 - at.left;
    y += to.top + (to.height - H) / 2 - at.top - own;
    canvas.style.translate = x + 'px ' + y + 'px';
    return to;
  };
  // The card is measured where it will rest, before its own entrance moves it.
  const box = place(),
    middle = Math.abs(box.left + box.width / 2 - innerWidth / 2) < 40,
    low = box.top + box.height / 2 > innerHeight / 2,
    left = box.left + box.width / 2 > innerWidth / 2;
  const arc = (cx: number, cy: number, from: number, d: number) => [
    cx + R * Math.cos(from + d / R),
    cy + R * Math.sin(from + d / R),
  ];
  // A point on the outline, clockwise from the top left corner.
  const at = (s: number) => {
    s = ((s % all) + all) % all;
    if (s < a) return [PAD + R + s, PAD];
    s -= a;
    if (s < q) return arc(PAD + w - R, PAD + R, -Math.PI / 2, s);
    s -= q;
    if (s < b) return [PAD + w, PAD + R + s];
    s -= b;
    if (s < q) return arc(PAD + w - R, PAD + h - R, 0, s);
    s -= q;
    if (s < a) return [PAD + w - R - s, PAD + h];
    s -= a;
    if (s < q) return arc(PAD + R, PAD + h - R, Math.PI / 2, s);
    s -= q;
    if (s < b) return [PAD, PAD + h - R - s];
    return arc(PAD + R, PAD + R, Math.PI, s - b);
  };
  const threads = Array.from({ length: 46 }, (_, i) => {
    const fan = i / 45 - 0.5,
      from = colors[i % 2 ? 1 : 0] as Color,
      to = colors[i % 3 ? 1 : 2] as Color,
      mix = Math.random();
    return {
      turn: i % 2 ? 1 : -1,
      start: middle
        ? low
          ? a / 2 + fan * 70
          : 1.5 * a + b + 2 * q - fan * 70
        : left
          ? all - q - b / 2 - fan * b * 0.9
          : a + q + b / 2 + fan * b * 0.9,
      lag: Math.random() * 0.2,
      tail: (46 + Math.random() * 60) * 5,
      thick: 0.8 + Math.random() * 1.5,
      ink: from.map((c, j) => Math.round(c + ((to[j] as number) - c) * mix)).join(),
    };
  });
  const halo = g.createLinearGradient(PAD, PAD, PAD + w, PAD + h);
  colors.forEach((c, i) => {
    halo.addColorStop(i / 2, 'rgb(' + c + ')');
  });
  let began = 0;
  const draw = () => {
    // The light shares the clock of the entrance, which starts further on when a card follows a dialog.
    began ||= performance.now() - Number(clock?.currentTime ?? 0);
    const t = (performance.now() - began) / TIME;
    if (t > 2 || !panel.isConnected) return canvas.remove();
    place();
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    for (const n of threads) {
      const u = clamp((t - n.lag) / 0.8);
      if (!u || u >= 1) continue;
      const head = ease(u) * (reach + n.tail),
        long = n.tail * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.15))),
        seenIn = Math.min(1, u * 7);
      for (let j = 1; j <= 12; j++) {
        const from = Math.max(0, head - long * (1 - (j - 1) / 12)),
          to = Math.min(reach, head - long * (1 - j / 12));
        if (to <= from) continue;
        g.beginPath();
        for (let s = from; s < to; s += 5) g.lineTo(...(at(n.start + n.turn * s) as [number, number]));
        g.lineTo(...(at(n.start + n.turn * to) as [number, number]));
        const o = (j / 12) ** 1.7 * seenIn;
        if (j > 7) {
          g.strokeStyle = 'rgba(' + n.ink + ',' + o * 0.1 + ')';
          g.lineWidth = n.thick * 6;
          g.stroke();
        }
        g.strokeStyle = 'rgba(' + n.ink + ',' + o * 0.85 + ')';
        g.lineWidth = n.thick * (0.45 + (0.75 * j) / 12);
        g.stroke();
      }
      if (head < reach) {
        const [px, py] = at(n.start + n.turn * head) as [number, number];
        g.fillStyle = 'rgba(' + n.ink + ',' + 0.95 * seenIn + ')';
        g.beginPath();
        g.arc(px, py, n.thick * 1.15, 0, 7);
        g.fill();
      }
    }
    const down = clamp((t - 0.86) / 1.1),
      swell = clamp((t - 0.3) / 0.36) * (1 - down) ** 1.6;
    g.strokeStyle = halo;
    g.beginPath();
    g.roundRect(PAD, PAD, w, h, R);
    for (const [width, o] of [
      [76, 0.012],
      [58, 0.016],
      [42, 0.024],
      [28, 0.036],
      [17, 0.06],
      [9, 0.11],
      [4, 0.24],
      [1.8, 0.95],
    ] as const) {
      g.globalAlpha = swell * o;
      g.lineWidth = width * (1 + down / 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  // An explicit appearance.motion keeps its own entrance.
  if (!/studio-(fade|pop|slide)/.test(panel.className))
    enter = play(
      panel,
      [
        { opacity: 0, filter: 'blur(5px)', scale: 0.965, translate: '0 ' + (low ? 14 : -14) + 'px' },
        { filter: 'blur(0)', scale: 1, translate: '0 0' },
      ],
      { duration: TIME, delay: WAIT, fill: 'backwards' },
    );
  const clock = enter ?? panel.getAnimations()[0];
  const bar = panel.querySelector<HTMLElement>('.qa-progress');
  if (bar) play(bar, [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, {}], { duration: 1300, easing: 'ease-out' });
  return {
    follow(next) {
      enter = undefined;
      panel = next;
      seen.add(next);
    },
  };
}
