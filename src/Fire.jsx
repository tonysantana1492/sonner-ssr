import { Component } from "react";
import { buzz } from "./buzz.js";
import { EASE, Note } from "./note.js";
import { Ink } from "./ink.js";



export class Fire extends Component {
notes = {};
most = 3;
hues = { success: [[22, 150, 74], [78, 206, 128], [22, 178, 176]], error: [[214, 52, 44], [255, 122, 104], [236, 72, 132]], warning: [[228, 132, 8], [255, 190, 84], [240, 96, 60]], info: [[24, 116, 224], [96, 190, 255], [132, 92, 255]] };
mount = (el) => {
if (!el || this.layer === el) return; this.layer = el; this.board = !('shot' in this.props); this.pen = new Note(this);
if (this.board) return [['success', 'Payment received', '$38.00 from Leo Martin'], ['info', 'Maya Chen', 'Dinner at eight? I booked the terrace.']].forEach(([type, title, text], i) => this.add({ version: 1, type, behavior: { sticky: true }, content: [{ kind: 'row', gap: 12, children: [i ? { kind: 'avatar', url: '/people/maya.webp', size: 40 } : { kind: 'icon', name: 'success', size: 32 }, { kind: 'column', gap: 2, children: [{ kind: 'title', text: title }, { kind: 'description', text }] }] }] }, 'top-center'));
const pen = this.pen, sky = pen.el('canvas', 'position:fixed;inset:0;z-index:61;width:100vw;height:100vh;pointer-events:none'); sky.setAttribute('aria-hidden', 'true'); this.sky = new Ink(sky, () => sky);
const bar = this.bar = pen.el('section', 'position:fixed;z-index:58;left:50%;bottom:14px;box-sizing:border-box;width:min(880px,calc(100vw - 24px));min-height:56px;display:flex;align-items:center;gap:2px 16px;padding:7px 18px;border-radius:17px;background:#15181e;color:#dfe3ea;box-shadow:inset 0 0 0 0.5px rgba(255,255,255,0.16),0 22px 50px -16px rgba(10,14,28,0.6);font-family:' + "-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif" + ';transform:translate(-50%,150%);transition:transform 620ms ' + EASE + ';visibility:hidden'); bar.setAttribute('aria-label', 'Your server');
const name = pen.el('div', 'flex:none;display:flex;align-items:center;gap:9px;font-size:15px;font-weight:600;color:#ffffff;white-space:nowrap'); this.lamp = pen.el('span', 'width:9px;height:9px;border-radius:50%;background:#34d17a'); name.append(this.lamp, 'Your server');
this.word = pen.el('div', "flex:1;min-width:0;font:400 14px/1.6 'JetBrains Mono',ui-monospace,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"); this.word.append(this.inkText(this.props.hello ?? 'Waiting for something to say')); this.state2 = pen.el('div', 'flex:none;font-size:14px;color:#9ddcb4;white-space:nowrap'); this.state2.setAttribute('role', 'status'); this.state2.textContent = 'Ready';
bar.append(name, this.word, this.state2); el.append(bar, sky); this.berth(); this.slim(); this.rise();
};
berth() { const home = this.props.dock?.(); this.docked = !!this.props.dock; if (!home || !this.bar || this.bar.parentNode === home) return; home.append(this.bar); Object.assign(this.bar.style, { position: 'relative', left: 0, bottom: 'auto', width: '100%', minHeight: '40px', padding: '4px 10px 2px', borderRadius: 0, background: 'transparent', boxShadow: 'none', transform: 'none', transition: 'none', visibility: '', zIndex: 'auto' }); }
seenBar() { if (this.from) { const r = this.from(); return !!r && r.top > 0 && r.bottom < innerHeight; } const r = this.bar.getBoundingClientRect(); return this.up && r.bottom > 0 && r.top < innerHeight; }
slim() { if (!this.bar) return; const thin = innerWidth < 640; this.bar.style.flexWrap = thin ? 'wrap' : 'nowrap'; this.word.style.order = thin ? 3 : 0; this.word.style.flex = thin ? '1 1 100%' : '1'; this.word.style.fontSize = thin ? '12.500px' : '14px'; this.state2.style.marginLeft = 'auto'; }
rise() { if (!this.bar) return; if (this.docked) { this.up = true; return; } const up = !!this.props.bar; if (up === this.up) return; this.up = up; clearTimeout(this.t0); if (up) this.bar.style.visibility = ''; else this.t0 = setTimeout(() => { this.bar.style.visibility = 'hidden'; }, 620); this.bar.getBoundingClientRect(); this.bar.style.transform = up ? 'translate(-50%,0)' : 'translate(-50%,150%)'; Object.keys(this.notes).forEach((p) => this.anchor(p)); }
anchor(p) { const c = this.notes[p]; if (c.top || this.board) return; c.el.style.transition = 'bottom 620ms ' + EASE; c.el.style.bottom = this.up && !this.docked ? this.bar.offsetHeight + 28 + 'px' : '16px'; }
inkText(source) { const f = document.createDocumentFragment(); for (const m of source.matchAll(/('[^']*'|"[^"]*")|\b(import|from|const|await|return|POST)\b|([^'"a-zA-Z]+|[a-zA-Z]+|['"])/g)) f.append(this.pen.el('span', 'color:' + (m[1] ? '#9ddcb4' : m[2] ? '#8fbcff' : '#e6e9ee'), m[0])); return f; }
speak(code, state, tone) { if (!this.bar || !code) return; this.pen.say(this.word, () => this.word.replaceChildren(this.inkText(code))); this.pen.say(this.state2, () => { this.state2.textContent = state; this.state2.style.color = tone ?? '#9ddcb4'; }); if (!this.pen.calm()) this.lamp.animate([{ boxShadow: '0 0 0 0 rgba(52,209,122,0.7)' }, { boxShadow: '0 0 0 13px rgba(52,209,122,0)' }], { duration: 800, easing: 'ease-out' }); }
mouth() { if (this.from) { const r = this.from(); return Array.from({ length: 24 }, (_, i) => [r.left + r.width * i / 23, r.top + r.height / 2]); } const r = this.word.getBoundingClientRect(), w = Math.min(r.width, 300); return Array.from({ length: 24 }, (_, i) => [r.left + 8 + (w - 16) * i / 23, this.docked ? r.bottom - 5 : r.top + 4]); }
flat(r) { return { x: r.left, y: r.top, w: r.width, h: r.height }; }
throwTo(rect, type, code, reveal, count = 30, glow, tint = this.hues[type] ?? this.hues.info) {
const calm = this.pen.calm(); if (calm || document.hidden) return reveal(); if (glow) { const mid = Math.abs(rect.x + rect.w / 2 - innerWidth / 2) < 40, low = rect.y > innerHeight / 2, at = mid ? (low ? 'over' : 'under') : rect.x > innerWidth / 2 ? 'left' : 'right'; const spot = mid ? [rect.x + rect.w / 2, low ? rect.y - 11 : rect.y + rect.h + 11] : [at === 'left' ? rect.x - 11 : rect.x + rect.w + 11, rect.y + rect.h / 2]; let done = false; const once = () => { if (!done) { done = true; reveal(); } }; this.sky.launch({ starts: [spot], route: [spot], card: rect, top: at, hue: tint, count: 46, time: 460, wide: 0, letters: [], ring: true, reveal: 0.42, done: once }); return this.later(300, once); } if (!this.seenBar()) return reveal(); let done = false; const once = () => { if (!done) { done = true; reveal(); } };
const starts = this.mouth(), pace = [440, 180], sx = starts[12][0], sy = starts[0][1], cx = rect.x + rect.w / 2; if (rect.y > sy) { const deep = rect.y - sy, floor = this.docked ? this.bar.parentNode.parentNode.getBoundingClientRect().bottom : sy, time = pace[0] + Math.min(pace[1], Math.hypot(cx - sx, deep) * 0.14); this.sky.launch({ starts, route: [[sx + (cx - sx) * 0.1, sy + deep * 0.34], [sx + (cx - sx) * 0.72, rect.y - deep * 0.34], [cx, rect.y]], card: rect, top: true, hue: tint, count, time, wide: 34, letters: [], reveal: 0.56, done: once, dark: (p) => p[1] < floor }); return this.later(time * 0.6, once); }
// A card beside the line, and not above it, takes the light through its near side.
if (this.from && rect.y + rect.h > sy - 60) { const left = cx > sx, x = left ? rect.x : rect.x + rect.w, y = rect.y + rect.h / 2, time = 520; this.sky.launch({ starts, route: [[sx + (x - sx) * 0.4, sy + (y - sy) * 0.1 + 26], [sx + (x - sx) * 0.8, y + 14], [x, y]], card: rect, top: left ? 'left' : 'right', hue: tint, count, time, wide: 34, letters: [], reveal: 0.56, done: once }); return this.later(time * 0.6, once); }
const up = rect.y + rect.h, high = sy - up, side = high < 120;
const route = side ? [[sx + (cx - sx) * 0.3, sy - 46], [cx + (sx - cx) * 0.25, up + 34], [cx, up]] : [[sx + (cx - sx) * 0.06, sy - high * 0.22], [sx + (cx - sx) * 0.45, up + high * 0.46], [cx + (sx - cx) * 0.06, up + high * 0.17], [cx, up]];
const time = pace[0] + Math.min(pace[1], Math.hypot(cx - sx, high) * 0.14); this.sky.launch({ starts, route, card: rect, top: 'bottom', hue: tint, count, time, wide: 34, letters: [], reveal: 0.56, done: once, dark: (p) => p[1] > sy - 4 }); this.later(time * 0.6, once);
}
back(rect, code) {
const land = () => this.from || this.speak(code, 'Received', '#ffd08a'); if (this.pen.calm() || !this.seenBar() || document.hidden) return land(); const m = this.mouth(), to = [m[12][0], m[0][1]], y = this.docked && rect.y > to[1] ? rect.y + 10 : rect.y + rect.h - 10, starts = Array.from({ length: 16 }, (_, i) => [rect.x + 20 + (rect.w - 40) * i / 15, y]), cx = rect.x + rect.w / 2, gap = to[1] - y;
this.sky.launch({ starts, route: [[cx + (to[0] - cx) * 0.1, y + gap * 0.3], [cx + (to[0] - cx) * 0.7, y + gap * 0.7], to], hue: this.hues.info, count: 16, time: 520, wide: 24, letters: [], reveal: 0.75 }); this.later(380, land);
}
walk(n, id, wait) { this.later(wait, () => { if (n.gone) return; if (id === '$dismiss') return this.leave(n); const { docs, next } = n.life; n.life.at = id; n.busy = false; n.life.seen?.(id); this.feel(docs[id], n.doc); n.draw(docs[id], true); if (this.notes[n.at].open) n.timer?.pause(); if (next[id]) this.walk(n, next[id], 1900); }); }
// One answer at a time: while the first is on its way the server would refuse another.
deaf(n) { return n.busy; }
acted(n, x) { const to = n.life?.on[n.life.at]?.[x.value]; if (n.life) { n.life.pressed?.(x); if (n.life.heard && (to || x.text)) { n.life.heard(x); this.from = n.from; this.back(this.flat(n.card.getBoundingClientRect())); } if (to) { n.busy = true; this.walk(n, to, 700); } return; } this.back(this.flat(n.card.getBoundingClientRect()), 'POST /events  { event: "' + (x.value ?? x.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) + '" }'); }
componentDidMount() { this.berth(); this.onSize = () => { this.slim(); Object.keys(this.notes).forEach((p) => { this.anchor(p); this.lay(p); }); }; addEventListener('resize', this.onSize); this.onTap = (e) => Object.values(this.notes).forEach((c) => c.away(e)); addEventListener('pointerdown', this.onTap); }
componentDidUpdate(prev) { this.berth(); if (prev && prev.hello !== this.props.hello && this.word) { this.word.replaceChildren(this.inkText(this.props.hello)); this.state2.textContent = "Ready"; this.state2.style.color = "#9ddcb4"; }
this.rise(); const shot = this.props.shot, was = prev.shot; if (shot && shot.id !== was?.id && this.up && !this.docked && !prev.bar && !shot.held) { shot.held = true; this.later(220, () => this.take(shot)); return; } if (shot && shot.id !== was?.id) this.take(shot);
}
// The light leaves from the server's bar, or from the line of code that a shot names.
take(shot) { const was = null; if (!shot || shot.id === was?.id) return; this.from = shot.from;
if (shot.clear) { this.era = (this.era ?? 0) + 1; this.sky?.stop(); const pic = this.sky?.el; pic?.getContext('2d').clearRect(0, 0, pic.width, pic.height); } if (shot.clear) return Object.values(this.notes).forEach((x) => [...x.list].reverse().forEach((n, i) => setTimeout(() => this.leave(n), 45 * i)));
if (Array.isArray(shot.to)) { this.speak(shot.say, 'Sent'); const top = this.docked ? innerHeight + 40 : this.bar.getBoundingClientRect().top, fit = shot.to.filter((r) => this.seenBar() && r.y + r.h < top - 24 && r.y >= 0); return fit.length ? fit.forEach((r, i) => this.later(110 * i, () => this.throwTo(r, shot.type, i ? '' : shot.say, i ? () => {} : shot.reveal, 20))) : shot.reveal(); }
if (shot.to) { this.speak(shot.say, 'Sent'); const b = this.bar.getBoundingClientRect(); return !this.up || shot.to.y + shot.to.h > b.top - 24 || shot.to.y < 0 ? shot.reveal() : this.throwTo(shot.to, shot.type, shot.say, shot.reveal, 22); }
if (shot.code) return shot.back ? this.back(shot.back, shot.code) : this.speak(shot.code, 'Received', '#ffd08a'); if (shot.say) return this.speak(shot.say, shot.state ?? 'Sent');
const era = this.era; if (shot.items.length > 1) this.batch = shot.items.length; shot.items.forEach((it, i) => { const run = () => { if (era !== this.era) return; if (!shot.from) this.speak(it.code, it.custom ? 'Drawn by your page' : 'Sent'); this.most = shot.most ?? this.most; this.add(it.doc, it.doc.appearance?.position ?? 'top-right', shot.list, it, shot.from ? 46 : shot.items.length > 1 ? 18 : 34); }; i ? this.later(110 * i, run) : run(); });
if (!shot.items.length && shot.list !== undefined) Object.keys(this.notes).forEach((p) => { this.notes[p].flat = shot.list; this.most = shot.most ?? this.most; this.lay(p); });
}
waits = new Set();
// A phone feels a new card, and a card that turns into something else. A number that moves is not news.
feel(doc, was) { const v = doc.behavior?.vibrate, title = (d) => d.type + JSON.stringify(d.content).match(/"kind":"title","text":"([^"]*)/)?.[1]; if (this.board || v === false || (this.props.quiet && !v) || (was && title(was) === title(doc))) return; buzz(doc.type); }
later(ms, fn) { const t = setTimeout(() => { this.waits.delete(t); fn(); }, ms); this.waits.add(t); }
componentWillUnmount() { this.waits.forEach(clearTimeout); clearTimeout(this.t0); this.sky?.stop(); removeEventListener('resize', this.onSize); removeEventListener('pointerdown', this.onTap); Object.values(this.notes).forEach((x) => clearTimeout(x.t) || x.list.forEach((n) => n.stop())); }
column(p) {
if (this.notes[p]) return this.notes[p]; const [v, h] = p.split('-'), el = document.createElement('section'); el.setAttribute('aria-label', 'Notifications, ' + p.replace('-', ' ')); el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-relevant', 'additions text');
// The menu stays free: on the right, the top starts under it.
const board = this.board, edge = !board && p === 'top-right' && innerWidth >= 640 ? 72 : 16;
el.style.cssText = 'position:' + (board ? 'absolute' : 'fixed') + ';z-index:60;' + v + ':' + edge + 'px;width:min(372px,calc(100vw - 24px));height:0;' + (h === 'center' ? 'left:50%;margin-left:calc(min(372px,100vw - 24px) / -2)' : h + ':max(12px,min(20px,2vw))');
this.layer.append(el); const c = { el, list: [], top: v === 'top', open: false, side: h };
const open = (o) => { if (c.open === o) return; c.open = o; c.list.forEach((n) => o ? n.timer?.pause() : n.timer?.play()); this.lay(p); };
el.addEventListener('pointerenter', () => { clearTimeout(c.t); open(true); }); const writes = () => document.activeElement?.matches('input') && el.contains(document.activeElement);
// A finger never leaves the way a mouse does: the cards go on a moment after the last tap, or with a tap elsewhere.
const rest = () => { clearTimeout(c.t); c.t = setTimeout(() => writes() ? rest() : open(false), 4000); };
c.away = (e) => { if (e.pointerType !== 'mouse' && c.open && !el.contains(e.target)) { clearTimeout(c.t); open(false); } };
el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') rest(); else if (!writes()) c.t = setTimeout(() => open(false), 160); });
el.addEventListener('focusin', () => open(true)); el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget) && !el.matches(':hover')) open(false); });
this.notes[p] = c; this.anchor(p); return c;
}
add(doc, p, list, it = {}, count) {
const c = this.column(p), n = new Note(this); n.at = p; n.from = this.from; n.life = it.life && { ...it.life }; n.life?.seen?.(n.life.at); if (list !== undefined) c.flat = list;
n.draw(doc, false, it.custom); const card = n.card, s = card.style; s.width = '100%'; n.wide = '100%'; n.timer?.pause();
card.setAttribute('role', ['error', 'warning'].includes(doc.type) ? 'alert' : 'status'); s.position = 'absolute'; s.left = 0; s[c.top ? 'top' : 'bottom'] = 0; s.touchAction = 'pan-y'; s.visibility = 'hidden'; s.zIndex = 51;
c.el.append(card); n.h = card.firstChild.offsetHeight; const r = c.el.getBoundingClientRect(), rect = { x: r.left, y: c.top ? r.top : r.bottom - n.h, w: r.width, h: n.h };
const era = this.era, show = () => {
if (era !== this.era) { n.gone = true; n.stop(); return card.remove(); } s.visibility = ''; this.feel(doc); card.querySelectorAll('[data-fly]').forEach((e) => n.fly(e)); c.list.unshift(n); this.swipe(n); if (!c.open) n.timer?.play();
if (!n.calm()) { const glow = doc.appearance?.glow && !this.board, lit = glow || ((this.up || n.from) && !this.board); s.height = n.h + 'px'; if (lit) { card.animate([{ opacity: 0, filter: 'blur(5px)', scale: 0.965, translate: '0 ' + (c.top ? -14 : 14) + 'px' }, { opacity: 1, filter: 'blur(0)', scale: 1, translate: '0 0' }], { duration: 460, easing: EASE }); n.fuse?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, {}], { duration: 1300, easing: 'ease-out' }); } else { s.transform = 'translateY(' + (c.top ? -1 : 1) * (n.h + 40) + 'px) scale(0.96)'; s.opacity = 0; } card.getBoundingClientRect(); s.transition = 'transform 560ms ' + EASE + ',opacity 340ms ease,height 520ms ' + EASE + ',background-color 420ms'; }
if (c.list.filter((x) => !x.gone).length > Math.max(6, this.most, this.batch ?? 0)) this.leave(c.list.filter((x) => !x.gone).at(-1));
this.lay(p); if (n.life?.next[n.life.at]) this.walk(n, n.life.next[n.life.at], 1900); const chain = it.chain ?? (it.next ? [[it.next, it.nextCode]] : []), go = (k) => chain[k] && this.later(it.pace ?? 2300, () => { if (n.gone) return; const [doc, code] = chain[k]; if (!n.from) this.speak(code, 'Changed'); this.feel(doc, n.doc); n.draw(doc, true); if (c.open) n.timer?.pause(); go(k + 1); }); go(0);
};
this.board ? show() : this.throwTo(rect, doc.type, it.code ?? '', show, count, doc.appearance?.glow, it.hue);
}
sized(n, h) { n.h = h ?? n.card.firstChild.offsetHeight; if (this.notes[n.at]) this.lay(n.at); }
lay(p) {
const c = this.notes[p], live = c.list.filter((n) => !n.gone), wide = c.open || c.flat, dir = c.top ? 1 : -1; let y = 0; const room = innerHeight - 32 - (this.up && !this.docked ? this.bar.offsetHeight + 14 : 0);
live.forEach((n, i) => {
const s = n.card.style, front = live[0].h, fits = i < this.most && (y + n.h <= room || i === 0);
s.zIndex = 50 - i; s.height = (wide ? n.h : i ? front : n.h) + 'px'; s.transformOrigin = c.top ? '50% 100%' : '50% 0'; s.opacity = wide ? (fits ? 1 : 0) : i < this.most ? 1 : 0; s.pointerEvents = s.opacity === '0' ? 'none' : ''; n.card.inert = s.opacity === '0';
s.transform = wide ? 'translateY(' + dir * y + 'px)' : 'translateY(' + dir * i * 13 + 'px) scale(' + (1 - i * 0.055) + ')'; if (i < this.most) y += n.h + 12;
if (!c.open) i < this.most ? n.timer?.play() : n.timer?.pause();
n.card.firstChild.style.transition = 'opacity 240ms'; n.card.firstChild.style.opacity = !wide && i ? 0 : 1;
});
c.el.style.height = live.length ? (wide ? Math.min(y, room) : live[0].h + 26) + 'px' : 0;
}
leave(n, x = 0) {
if (n.gone) return; n.gone = true; n.life?.seen?.(null); n.stop(); const c = this.notes[n.at], s = n.card.style, up = c.top ? -1 : 1, first = c.list.filter((m) => !m.gone).length === c.list.indexOf(n) || c.list[0] === n; n.card.inert = true;
s.zIndex = 40; if (x) s.transform += ' translateX(' + Math.sign(x) * 460 + 'px)'; else if (first || !c.open) s.transform = 'translateY(' + up * (first ? n.h + 40 : 0) + 'px) scale(0.95)'; else s.transform += ' scale(0.94)'; s.opacity = 0;
setTimeout(() => { n.card.remove(); c.list = c.list.filter((m) => m !== n); }, n.calm() ? 0 : 420); this.lay(n.at);
if (!c.list.some((m) => !m.gone)) c.open = false;
}
swipe(n) {
const card = n.card; let from = null, x = 0, base = '';
card.addEventListener('pointerdown', (e) => { if (e.target.closest('button,input') || n.gone) return; from = e.clientX; base = card.style.transform; x = 0; card.setPointerCapture(e.pointerId); });
card.addEventListener('pointermove', (e) => { if (from === null) return; x = e.clientX - from; if (Math.abs(x) < 4) return; card.style.transition = 'none'; card.style.transform = base + ' translateX(' + x + 'px)'; card.style.opacity = 1 - Math.min(0.6, Math.abs(x) / 500); });
const end = () => { if (from === null) return; from = null; card.style.transition = 'transform 460ms ' + EASE + ',opacity 340ms ease,height 520ms ' + EASE; card.style.transform = base; if (Math.abs(x) > 90) this.leave(n, x); else this.lay(n.at); };
card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
}
renderVals() { return { mount: this.mount }; }
render() {
const v = this.renderVals();
return (<div ref={v.mount} />);
}
}
