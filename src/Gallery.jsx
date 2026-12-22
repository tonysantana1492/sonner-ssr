import { Component } from "react";
import { EASE, Note } from "./note.js";
import { samples } from "./samples.js";


export class Gallery extends Component {
still = true; notes = [];
list = samples;
sized() { cancelAnimationFrame(this.f); this.f = requestAnimationFrame(() => this.lay()); }
leave(note) { note.draw(note.doc, true); }
acted(note, x) { this.props.onAct?.(x, note.card.getBoundingClientRect()); }
mount = (el) => {
if (!el || this.stage === el) return; this.stage = el; el.replaceChildren(); el.className = 'gal';
this.list.forEach(([kind, doc, code, next, nextCode, film], i) => {
const n = new Note(this); n.kind = kind; n.draw({ ...doc, behavior: doc.behavior?.progress ? doc.behavior : { ...doc.behavior, sticky: true } }, false); const c = n.card, s = c.style, inner = c.firstChild; s.position = 'absolute'; s.left = s.top = 0; s.width = '100%';
const hit = n.el('button', 'position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:inherit;background:transparent;cursor:pointer'); hit.type = 'button'; hit.className = 'hit'; const words = inner.innerText.split('\n')[0]; hit.setAttribute('aria-label', 'Send ' + words); c.insertBefore(hit, null);
hit.onclick = () => this.props.onSend?.(film ? { doc: this.ready(film.start), code: film.code, chain: film.chain.map(([d, c]) => [this.ready(d), c]), pace: film.pace } : { doc: this.ready(doc), code, next: next && this.ready(next), nextCode });
if (film?.live) this.trip(n, doc, film); hit.onpointerenter = () => this.props.onPeek?.(code); el.append(c); this.notes.push(n);
});
let wide = 0; this.watch = new ResizeObserver(() => { if (el.clientWidth !== wide) { wide = el.clientWidth; this.lay(true); } }); this.watch.observe(el); this.seen = new IntersectionObserver(([e]) => this.notes.forEach((n) => e.isIntersecting ? n.timer?.play() : n.timer?.pause())); this.seen.observe(el); this.lay(true); document.fonts?.ready.then(() => this.lay(true));
};
trip(n, ready, film) {
if (n.calm()) return; const still = (d) => ({ ...d, behavior: { sticky: true } }); let on = false; const eye = new IntersectionObserver(([e]) => {
if (e.intersectionRatio >= 0.6 && !on) { on = true; const pic = n.card.querySelector('[data-part=photo1]'); pic.dataset.fly = film.start.content.find((b) => b.kind === 'image').url; n.fly(pic); n.t1 = setTimeout(() => n.draw(still(film.chain[0][0]), true), film.pace); }
else if (!e.isIntersecting && on) { on = false; clearTimeout(n.t1); n.draw(still(ready), false); }
}, { threshold: [0, 0.6] }); eye.observe(n.card); (this.eyes ??= []).push(eye);
}
ready(doc) { const b = doc.behavior ?? {}; return { ...doc, behavior: { ...b, closeButton: true, ...(b.sticky ? {} : { duration: b.duration ?? 7000 }) } }; }
lay(now) {
const el = this.stage, w = el?.clientWidth; if (!w) return; const calm = this.notes[0].calm(), cols = w >= 1160 ? 4 : w >= 860 ? 3 : w >= 560 ? 2 : 1, gap = 16, cw = (w - gap * (cols - 1)) / cols, tall = Array(cols).fill(0), pick = this.props.filter ?? 'All', max = this.props.max ?? 99; let shown = 0;
this.notes.forEach((n) => { n.px = cw + 'px'; n.card.style.width = n.px; }); const sizes = this.notes.map((n) => n.card.firstChild.offsetHeight);
this.notes.forEach((n, i) => {
const on = (pick === 'All' || n.kind === pick) && shown < max, s = n.card.style; if (on) shown++; n.card.inert = !on; const first = now || calm || n.on === undefined; s.transition = first ? 'none' : 'transform 620ms ' + EASE + ',opacity 320ms ease';
if (on) { const k = tall.indexOf(Math.min(...tall)); if (n.on === false && !first) { s.transition = 'none'; s.transform = `translate(${k * (cw + gap)}px,${tall[k] + 26}px) scale(0.94)`; n.card.getBoundingClientRect(); s.transition = 'transform 620ms ' + EASE + ',opacity 320ms ease'; } s.transform = `translate(${k * (cw + gap)}px,${tall[k]}px)`; s.opacity = 1; s.visibility = ''; tall[k] += sizes[i] + gap; }
else { s.opacity = 0; if (n.on !== false) s.transform += ' scale(0.94)'; const hide = () => { if (!n.on) s.visibility = 'hidden'; }; first ? (n.on = false, hide()) : setTimeout(hide, 340); }
n.on = on;
});
const full = Math.max(0, ...tall) - gap + 24, to = pick === 'All' || w < 560 ? full : Math.max(full, 330), was = el.offsetHeight; el.style.transition = 'none';
if (!now && !calm && was) { // what falls outside the window goes at once and unseen, so the page only has to settle a little
const seen = innerHeight - el.getBoundingClientRect().top + 24; if (to < was) el.style.height = Math.max(to, Math.min(was, seen)) + 'px'; el.getBoundingClientRect(); el.style.transition = to < was ? 'height 900ms cubic-bezier(.6,0,.2,1) 120ms' : 'height 620ms ' + EASE; }
el.style.height = to + 'px';
}
componentDidUpdate(prev) { if (prev.filter !== this.props.filter || prev.max !== this.props.max) this.lay(); }
componentWillUnmount() { this.watch?.disconnect(); this.seen?.disconnect(); this.eyes?.forEach((x) => x.disconnect()); this.notes.forEach((n) => n.stop()); cancelAnimationFrame(this.f); }
renderVals() { return { mount: this.mount }; }
render() {
const v = this.renderVals();
return (<div ref={v.mount} style={{ position: "relative", width: "100%" }} />);
}
}
