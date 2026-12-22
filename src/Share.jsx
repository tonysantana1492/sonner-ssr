import { Live } from "./Live.jsx";
import { Phone } from "./Phone.jsx";
import { samples } from "./samples.js";

// The picture people see when a page is shared: one line of code, and what arrives on the phone.
const find = (text) => samples.find(([, doc]) => JSON.stringify(doc).includes(text))[1];
const onPhone = ["Maya Chen", "Refund $84.00", "Harbour Cup"].map(find);
const loose = [["Rain at four", 864, 384, 0.76, 5], ["Atlantic 214", 574, 344, 0.95, -4]];
const code = [["await ", "#c9a6ff"], ["toast", "#e9ecf1"], [".", "#aeb5c1"], ["send", "#8fbcff"], ["(", "#aeb5c1"], ["boardingPass", "#e9ecf1"], [")", "#aeb5c1"]];

// Light leaves the code and opens towards the phone. The numbers look random and are always the same.
const hues = ["#46b0ff", "#845cff", "#ff7a68", "#ffbe54", "#4ece80"];
const some = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const rays = Array.from({ length: 54 }, (_, i) => {
  const from = 526 + (some(i, 3) - 0.5) * 26, to = -60 + (760 * (i + some(i, 1))) / 54, bend = 610 + some(i, 2) * 90;
  return { d: `M500 ${from}C${bend} ${from} ${bend + 40} ${to} 1210 ${to}`, hue: hues[i % 5], wide: 1 + some(i, 5) * 1.6, at: 2 + some(i, 6) * 66, long: 9 + some(i, 7) * 12 };
});
const sparks = rays.map((r, i) => <path key={i} pathLength="100" d={r.d} stroke={r.hue} strokeWidth={r.wide * 1.5} strokeDasharray={r.long + " 200"} strokeDashoffset={-r.at} />);

const font = "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif";
const at = (left, top, more) => ({ position: "absolute", left, top, ...more });
export const Share = () => (
  <div style={{ position: "relative", width: 1200, height: 630, overflow: "hidden", background: "#0c0e13", color: "#ffffff", fontFamily: font }}>
    <div style={at(0, 0, { right: 0, bottom: 0, background: "radial-gradient(520px 420px at 560px 530px, rgba(106,125,255,.5), rgba(132,92,255,.16) 52%, rgba(132,92,255,0)), radial-gradient(560px 520px at 1010px 300px, rgba(255,122,84,.3), rgba(255,122,84,0))" })} />
    <svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" strokeLinecap="round" style={at(0, 0)}>
      <filter id="soft" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="6" /></filter>
      <g opacity=".3">{rays.map((r, i) => <path key={i} d={r.d} stroke={r.hue} strokeWidth={r.wide} />)}</g>
      <g filter="url(#soft)" opacity=".9">{sparks}</g>
      <g>{sparks}</g>
    </svg>
    <div style={at(64, 56, { display: "flex", alignItems: "center", gap: 18 })}>
      <svg width="66" height="66" viewBox="0 0 27 27" strokeLinecap="round">
        <rect x="6.5" y="2.5" width="14" height="8" rx="3" fill="#5d6373" />
        <rect x="4" y="6.5" width="19" height="10" rx="3.5" fill="#9aa1b1" />
        <rect x="1" y="11.5" width="25" height="13" rx="4.5" fill="#ffffff" />
        <path d="M6 18h6.5" stroke="#12141a" strokeWidth="1.8" />
        <path d="M16 16v4" stroke="#12141a" strokeWidth="1.2" opacity="0.5" />
        <circle cx="20.3" cy="18" r="1.5" fill="#2fbf6b" />
      </svg>
      <div style={{ fontSize: 36, fontWeight: 600, letterSpacing: "-0.02em" }}>Sonner SSR</div>
    </div>
    <div style={at(60, 176, { font: "500 88px/1 'Host Grotesk', " + font, letterSpacing: "-0.05em", whiteSpace: "pre-line" })}>{"Your notifications,\nserver-driven"}</div>
    <div style={at(806, 30, { width: 308, height: 645, transform: "scale(1.17) rotate(5deg)", transformOrigin: "50% 0" })}><Phone docs={onPhone} /></div>
    {loose.map(([text, left, top, scale, turn]) => (
      <div key={text} style={at(left, top, { width: 392, height: 300, transform: `scale(${scale}) rotate(${turn}deg)`, filter: "drop-shadow(0 30px 40px rgba(0,0,0,.45))" })}><Live doc={find(text)} /></div>
    ))}
    <div style={at(64, 486, { height: 84, boxSizing: "border-box", display: "flex", alignItems: "center", padding: "0 28px", borderRadius: 20, background: "#171a20", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14), 0 0 50px rgba(122,184,255,.28)", font: "500 23px 'JetBrains Mono', ui-monospace, monospace", letterSpacing: "-0.03em", whiteSpace: "pre" })}>
      {code.map(([text, color], i) => <span key={i} style={{ color }}>{text}</span>)}
    </div>
  </div>
);
