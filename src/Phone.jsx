import { asset } from "./asset.js";
import { Component } from "react";
import { EASE, Note } from "./note.js";
import { samples } from "./samples.js";

// A phone where every notification of the page arrives, one after another. It shows; what a visitor presses goes to their own device.
// With `docs` it holds those and stays still, for the picture people see when a page is shared.
export class Phone extends Component {
state = { playing: true };
notes = []; at = 0; seen = false;
calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
sized() { cancelAnimationFrame(this.f); this.f = requestAnimationFrame(() => this.lay()); }
leave() {}
acted() {}
still(doc) { return { ...doc, behavior: { sticky: true } }; }
mount = (el) => {
if (!el || this.stage === el) return; this.stage = el; el.replaceChildren(); this.notes = [];
(this.props.docs?.map((doc) => [, doc]) ?? samples.slice(-3)).toReversed().forEach((it) => this.add(it, true));
this.lay(true); document.fonts?.ready.then(() => this.lay(true)); if (this.props.docs || this.calm()) return;
this.eye = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.wait(900); }, { threshold: 0.3 }); this.eye.observe(el);
this.shown = () => this.wait(900); document.addEventListener('visibilitychange', this.shown);
};
componentWillUnmount() { this.eye?.disconnect(); document.removeEventListener('visibilitychange', this.shown); clearTimeout(this.t); clearTimeout(this.t2); cancelAnimationFrame(this.f); this.notes.forEach((n) => n.stop()); }
componentDidUpdate(_, was) {
const on = this.state.playing; if (was.playing === on) return; if (!on) clearTimeout(this.t2);
// Whatever moves stops where it is, a bar or a card on its way included.
this.stage.getAnimations({ subtree: true }).forEach((x) => { if (on && x.playState === 'paused') x.play(); else if (!on && x.playState === 'running') x.pause(); });
this.wait(300);
}
wait(ms) { clearTimeout(this.t); if (this.seen && this.state.playing && !document.hidden) this.t = setTimeout(() => this.next(), ms); }
next() {
const it = samples[this.at], turns = this.turns(it); this.at = (this.at + 1) % samples.length; const n = this.add(it), pace = 850;
this.lay(); clearTimeout(this.t2); const go = (i) => { if (i < turns.length) this.t2 = setTimeout(() => { if (!n.gone) n.draw(this.still(turns[i]), true); go(i + 1); }, i ? pace : 1200); }; go(0);
this.wait(turns.length ? 1200 + pace * turns.length + 1100 : 2300);
}
// What a notification turns into while it is on the screen: a job that ends, an agent that goes through its steps.
turns([, doc, , next, , film]) { return film && !film.live ? film.chain.map(([d]) => d) : next ? [next] : []; }
add([, doc, , , , film], old) {
const n = new Note(this); n.draw(this.still(film && !film.live && !old ? film.start : doc), false); const s = n.card.style; Object.assign(s, { position: 'absolute', left: 0, top: 0, width: '344px' }); n.px = '344px';
this.stage.prepend(n.card); this.notes.unshift(n); n.fresh = !old; return n;
}
lay(now) {
if (!this.stage) return; let y = 0; const calm = now || this.calm();
this.notes.forEach((n) => { n.h = n.card.firstChild.offsetHeight; });
[...this.notes].forEach((n, i) => {
const s = n.card.style, to = 'translateY(' + y + 'px)'; s.zIndex = 40 - i;
if (n.fresh) { n.fresh = false; s.transition = 'none'; s.opacity = 0; s.transform = 'translateY(-70px) scale(0.86)'; n.card.getBoundingClientRect(); }
s.transition = calm ? 'none' : 'transform 720ms ' + EASE + ',opacity 420ms ease'; s.transform = to; s.opacity = y && y + n.h > 510 ? 0 : 1; y += n.h + 10;
if (y - n.h > 900) { n.gone = true; n.stop(); n.card.remove(); this.notes = this.notes.filter((x) => x !== n); }
});
}
renderVals() {
const on = this.state.playing;
return { live: !this.props.docs, set: !!this.props.docs, mount: this.mount, toggle: () => this.setState((s) => ({ playing: !s.playing })), label: on ? 'Pause the notifications on the phone' : 'Play the notifications on the phone', sign: on ? 'M6 3.5h3.2v15H6ZM12.8 3.5H16v15h-3.2Z' : 'M6 3.900c0-.9 1-1.500 1.800-1l10.700 6.900c.7.500.7 1.500 0 2L7.800 18.700c-.8.500-1.800-.100-1.800-1Z' };
}
render() {
const v = this.renderVals();
return (<div style={{ position: "relative", width: "308px", height: "644.7px" }}><span aria-hidden="true" style={{ position: "absolute", left: "-2.5px", top: "115.0px", width: "4px", height: "24.6px", borderRadius: "2px", background: "#7d7a75" }} /><span aria-hidden="true" style={{ position: "absolute", left: "-2.5px", top: "162.2px", width: "4px", height: "47.2px", borderRadius: "2px", background: "#7d7a75" }} /><span aria-hidden="true" style={{ position: "absolute", left: "-2.5px", top: "219.7px", width: "4px", height: "47.2px", borderRadius: "2px", background: "#7d7a75" }} /><span aria-hidden="true" style={{ position: "absolute", right: "-2.5px", top: "182.7px", width: "4px", height: "76.0px", borderRadius: "2px", background: "#7d7a75" }} /><div style={{ position: "absolute", inset: "0", borderRadius: "53.4px", background: "linear-gradient(100deg, #8c8983 0%, #d8d5ce 4%, #a19e97 9%, #b4b1aa 50%, #a19e97 91%, #dcd9d2 96%, #85827c 100%)", boxShadow: "0 0 0 0.5px rgba(0,0,0,0.35), 0 40px 80px -24px rgba(16,24,40,0.42), 0 12px 26px -8px rgba(16,24,40,0.22)" }} /><div style={{ position: "absolute", inset: "3.5px", borderRadius: "50.3px", background: "#050608" }} /><div className="wall-w3" style={{ position: "absolute", inset: "10.3px", borderRadius: "43.6px", overflow: "hidden", color: "#ffffff", fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif" }}><div style={{ position: "absolute", left: "24.6px", right: "22.6px", top: "13.3px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13.9px", fontWeight: "600" }}><span>9:41</span><svg aria-hidden="true" width="59.5" height="12.3" viewBox="0 0 58 12" fill="#ffffff"><rect x="0" y="7.500" width="2.800" height="4" rx="0.800" /><rect x="4.300" y="5.500" width="2.800" height="6" rx="0.800" /><rect x="8.600" y="3" width="2.800" height="8.500" rx="0.800" /><rect x="12.900" y="0.500" width="2.800" height="11" rx="0.800" /><path d="M26 2.200c2.200 0 4.200.800 5.700 2.300l1.200-1.300A9.900 9.900 0 0 0 26 .400a9.900 9.900 0 0 0-6.900 2.800l1.200 1.300A8.100 8.100 0 0 1 26 2.200Zm0 3.700c1.200 0 2.300.500 3.100 1.200l1.200-1.300A6.300 6.300 0 0 0 26 4.100c-1.700 0-3.200.6-4.300 1.700l1.200 1.300A4.500 4.500 0 0 1 26 5.900Zm0 3.500L28 7.900a2.900 2.900 0 0 0-4 0l2 3.400Z" /><rect x="36.500" y="0.800" width="18" height="10" rx="3" fill="none" stroke="#ffffff" strokeOpacity="0.5" /><rect x="38" y="2.300" width="13" height="7" rx="1.700" /><path d="M56 4v3.600c.9-.300 1.500-1 1.500-1.800S56.900 4.300 56 4Z" opacity="0.5" /></svg></div><div aria-hidden="true" style={{ position: "absolute", left: "50%", top: "9.2px", width: "86.2px", height: "25.7px", marginLeft: "-43.1px", borderRadius: "14.4px", background: "#000000" }} /><div style={{ position: "absolute", left: "0", right: "0", top: "50px", textAlign: "center" }}><div style={{ fontSize: "16.4px", fontWeight: "600" }}>Tuesday, December 22</div><div style={{ marginTop: "-4.1px", fontSize: "62px", lineHeight: "1.1", fontWeight: "600", letterSpacing: "-0.03em" }}>9:41</div></div><div aria-hidden="true" inert="inert" ref={v.mount} className="ph-list" /><div style={{ position: "absolute", left: "34.9px", right: "34.9px", bottom: "34.9px", display: "flex", justifyContent: "space-between" }}><span aria-hidden="true" style={{ width: "44px", height: "44px", borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(20,16,14,0.42)" }}><svg width="20.5" height="20.5" viewBox="0 0 20 20" fill="#ffffff"><path d="M6.300 2h7.400v2.200l-1.900 3.200v9.300c0 .7-.6 1.300-1.300 1.300h-1c-.7 0-1.300-.6-1.300-1.300V7.400L6.300 4.200Z" /></svg></span>{v.live ? <><button type="button" className="ph-stop" onClick={v.toggle} aria-label={v.label}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 22 22" fill="#ffffff"><path d={v.sign} /></svg></button></> : null}{v.set ? <><span style={{ width: "44px" }} /></> : null}</div><div aria-hidden="true" style={{ position: "absolute", left: "50%", bottom: "7.2px", width: "110.9px", height: "4.6px", marginLeft: "-55.4px", borderRadius: "4px", background: "#ffffff" }} /></div></div>);
}
}
