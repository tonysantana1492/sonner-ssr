// The first notification of the page: our mark puts itself together while light runs into it, and it answers.
const INK = "#12141a", HUES = ["#46b0ff", "#845cff", "#ff7a68", "#ffbe54", "#4ece80"];
const spring = "cubic-bezier(.3,1.5,.5,1)";
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const n = (x) => +x.toFixed(1);
// Threads of light from both sides to the middle, in the colours of the site. They run twice and rest: a picture that never stops costs a phone or an old computer.
const threads = (w, h, x, y, count) => Array.from({ length: count }, (_, i) => {
  const left = i % 2 === 0, from = left ? -6 : w + 6, y0 = h * (0.04 + 0.92 * rnd(i, 1)), reach = x - (left ? 1 : -1) * (26 + 14 * rnd(i, 4)), mid = left ? x * 0.55 : w - x * 0.55;
  const d = `M${from} ${n(y0)}C${n(mid)} ${n(y0)} ${n(mid)} ${n(y + (rnd(i, 2) - 0.5) * 20)} ${n(reach)} ${n(y + (rnd(i, 3) - 0.5) * 16)}`;
  return `<path pathLength="100" d="${d}" stroke="${HUES[i % 5]}" stroke-width="${n(0.8 + rnd(i, 5) * 1.1)}" style="--w:${n(0.5 + rnd(i, 6) * 1.5)}s"/>`;
}).join("");
const css = (hi) => `.a{animation:up .62s ${spring} .2s backwards}.b{animation:up .56s ${spring} .5s backwards}.c{animation:up .56s ${spring} .68s backwards}.led{fill:#2fbf6b;animation:on .3s ease-out 1s backwards}.halo{animation:on 1.1s ease-out .3s backwards}.ray path{stroke-dasharray:16 200;stroke-dashoffset:17;opacity:.9;animation:run 2.6s cubic-bezier(.45,.1,.6,1) var(--w) 2 both}.rail{opacity:.16}
@keyframes up{from{opacity:0;transform:translateY(16px)}}@keyframes on{from{opacity:0}}@keyframes run{45%,to{stroke-dashoffset:-100}}@keyframes hop{0%,to{transform:none}25%{transform:translateY(-13px) rotate(-5deg)}50%{transform:none}68%{transform:translateY(-5px) rotate(3deg)}}@keyframes ring{from{opacity:.9;transform:scale(.55)}to{opacity:0;transform:scale(2)}}
${hi ? ".a,.b,.c,.led,.halo{animation:none}.mark{animation:hop .95s ease-in-out .12s;transform-origin:50% 90%;transform-box:fill-box}.ring{animation:ring 1.1s ease-out .3s both;transform-box:fill-box;transform-origin:center}.ray path{animation-duration:1.5s;animation-delay:calc(var(--w)*.4)}" : ".ring{display:none}"}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.ray,.ring{display:none}}`;
// The mark is the one of the header, in its colours for a dark ground.
export function art({ w = 344, h = 128, size = 86, hi = false, rays = 26 } = {}) {
  const k = size / 27, x = w / 2, y = h / 2 + size * 0.09, lines = rays ? threads(w, h, x, y, rays) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><style>${css(hi)}</style><defs><radialGradient id="g"><stop offset="0" stop-color="#6a7dff" stop-opacity=".55"/><stop offset=".5" stop-color="#845cff" stop-opacity=".2"/><stop offset="1" stop-color="#845cff" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="${INK}"/><ellipse class="halo" cx="${x}" cy="${y}" rx="${n(Math.min(w * 0.42, size * 1.7))}" ry="${n(size * 0.95)}" fill="url(#g)"/><g fill="none" stroke-linecap="round">${lines && `<g class="rail">${lines}</g><g class="ray">${lines}</g>`}</g><circle class="ring" cx="${x}" cy="${y}" r="${n(size * 0.52)}" fill="none" stroke="#9db4ff" stroke-width="1.5"/><g class="mark"><g transform="translate(${n(x - size / 2)} ${n(h / 2 - size / 2)}) scale(${n(k * 100) / 100})"><g class="c"><rect x="6.500" y="2.500" width="14" height="8" rx="3" fill="#5d6373"/></g><g class="b"><rect x="4" y="6.500" width="19" height="10" rx="3.500" fill="#9aa1b1"/></g><g class="a"><rect x="1" y="11.500" width="25" height="13" rx="4.500" fill="#fff"/><path d="M6 18h6.500" stroke="${INK}" stroke-width="1.800" stroke-linecap="round"/><path d="M16 16v4" stroke="${INK}" stroke-width="1.200" stroke-linecap="round" opacity=".5"/><circle class="led" cx="20.300" cy="18" r="1.500"/></g></g></g></svg>`;
}
const picture = (o) => ["data:image/svg+xml;charset=utf-8," + encodeURIComponent(art(o)), `${o.w ?? 344} / ${o.h ?? 128}`];
const small = { w: 64, h: 64, size: 44, rays: 0 };
// The pictures by the address a notification asks for.
export const ART = { "/art/welcome.svg": picture({}), "/art/hello.svg": picture({ hi: true }), "/art/welcome-small.svg": picture(small), "/art/hello-small.svg": picture({ ...small, hi: true }) };
// On a phone the card is low, so it leaves the page's title in sight.
export function welcome(low, position) {
  const card = (hi, title, text, items) => {
    const words = { kind: "column", gap: 2, children: [{ kind: "title", text: title, size: low ? 17 : 18, weight: 650 }, { kind: "description", text }] };
    return {
      version: 1, type: hi ? "success" : "info", appearance: { preset: "glass", theme: "light", position }, behavior: { duration: 14000, closeButton: true },
      content: [
        ...(low ? [{ kind: "row", gap: 13, children: [{ kind: "image", url: `/art/${hi ? "hello" : "welcome"}-small.svg`, size: 60, alt: "Sonner SSR" }, words] }] : [{ kind: "image", url: `/art/${hi ? "hello" : "welcome"}.svg`, size: 320, alt: "Sonner SSR" }, words]),
        { kind: "actions", layout: "bottom", items },
      ],
    };
  };
  const docs = { type: "link", label: "Read the docs", url: "/docs/index.html" };
  return {
    ask: card(false, "Welcome to Sonner SSR", low ? "It’s real. Say hi, it answers." : "This is a real notification. Say hi, it answers.", [{ type: "custom", label: "Say hi", value: "hi" }, docs]),
    hi: card(true, "Hi! Nice to meet you", low ? "The card changed in place." : "You pressed, and the card changed in place.", [{ type: "copy", label: "Copy install", value: "npm install sonner-ssr" }, docs]),
  };
}
