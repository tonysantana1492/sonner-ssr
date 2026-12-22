import { Component } from "react";
import { EASE, Note } from "./note.js";


export class Live extends Component {
get doc() { return this.props.doc ?? {"version": 1, "type": "info", "content": [{"kind": "image", "url": "/photos/river.webp", "alt": "A bridge at sunset", "size": 320}, {"kind": "row", "gap": 12, "children": [{"kind": "avatar", "url": "/people/leo.webp", "size": 40}, {"kind": "column", "gap": 2, "children": [{"kind": "title", "text": "Leo shared a photo"}, {"kind": "description", "text": "The river this evening"}]}]}]}; }
mount = (el) => { if (!el || this.stage === el) return; this.stage = el; this.note = new Note(this); this.note.draw(this.doc, false); this.note.card.dataset.card = ''; el.replaceChildren(this.note.card); this.open(); };
componentDidUpdate(prev) { if (this.note && JSON.stringify(prev.doc ?? {"version": 1, "type": "info", "content": [{"kind": "image", "url": "/photos/river.webp", "alt": "A bridge at sunset", "size": 320}, {"kind": "row", "gap": 12, "children": [{"kind": "avatar", "url": "/people/leo.webp", "size": 40}, {"kind": "column", "gap": 2, "children": [{"kind": "title", "text": "Leo shared a photo"}, {"kind": "description", "text": "The river this evening"}]}]}]}) !== JSON.stringify(this.doc)) { if (this.typing()) { this.note.doc = this.doc; return; } clearTimeout(this.t); this.note.card.style.visibility = ''; this.note.draw(this.doc, !this.props.quick); this.open(); } }
typing() { const e = document.activeElement; return !!this.props.onEdit && (this.dragging || (this.note.card.contains(e) && (e.isContentEditable || e.getAttribute('role') === 'slider'))); }
write(e, name, hint, most, tell, focus, left) {
try { e.contentEditable = 'plaintext-only'; } catch { e.contentEditable = 'true'; } e.classList.add('write'); e.dataset.hint = hint; e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', name); e.spellcheck = false;
e.addEventListener('beforeinput', (x) => { if (/^insert(LineBreak|Paragraph)$/.test(x.inputType)) { x.preventDefault(); e.blur(); } else if (/^insert/.test(x.inputType) && e.textContent.length - String(getSelection()).length + (x.data ?? x.dataTransfer?.getData('text/plain') ?? '').length > most) x.preventDefault(); });
e.addEventListener('focus', () => { e.classList.remove('cue'); focus(); }); e.addEventListener('input', () => { if (!e.textContent) e.replaceChildren(); const v = e.textContent.replace(/\s+/g, ' '); e.dataset.sign = v; tell(v); }); e.addEventListener('blur', () => { getSelection()?.removeAllRanges(); left?.(); });
}
open() {
const tell = this.props.onEdit; if (!tell) return; const inner = this.note.card.firstChild, find = (part) => inner.querySelector('[data-part=' + part + '1]'), title = find('title'), text = find('description'), pic = find('media'), acts = find('actions'), bar = find('progress'); if (!title || title.isContentEditable) return;
this.write(title, 'Title', 'Write a title', 80, (v) => tell('title', v), () => tell('words')); if (this.props.cue) title.classList.add('cue'); if (text) this.write(text, 'Message', 'Add a line', 160, (v) => tell('text', v), () => tell('words'));
if (pic) { pic.classList.add('swap'); pic.tabIndex = 0; pic.setAttribute('role', 'button'); pic.alt = 'Change the picture'; pic.onclick = () => tell('picture'); pic.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tell('picture'); } }; }
acts?.querySelectorAll('button').forEach((b, i) => { const e = document.createElement('div'); e.style.cssText = b.style.cssText + ';box-sizing:border-box;min-height:32px;margin:6px 8px;padding:0 4px;line-height:32px;text-align:center;white-space:nowrap;overflow:hidden'; e.textContent = b.textContent; b.replaceWith(e); this.write(e, 'Button ' + (i + 1), 'Name it', 22, (v) => tell('label', v, i), () => tell('button', null, i), () => tell('left')); });
if (bar) { const track = bar.querySelector('[role=progressbar]'), fill = track.firstChild, set = (v) => { v = Math.max(0, Math.min(100, Math.round(v))); fill.style.width = v + '%'; fill.dataset.bar = v; knob.style.left = v + '%'; bar.setAttribute('aria-valuenow', v); tell('bar', v); }, knob = document.createElement('span');
bar.style.position = 'relative'; bar.style.cursor = 'ew-resize'; bar.style.touchAction = 'none'; bar.classList.add('slide'); bar.tabIndex = 0; bar.setAttribute('role', 'slider'); bar.setAttribute('aria-label', 'Progress'); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100); bar.setAttribute('aria-valuenow', fill.dataset.bar); track.setAttribute('role', 'presentation'); track.style.overflow = 'visible';
knob.style.cssText = 'position:absolute;top:50%;left:' + fill.dataset.bar + '%;width:16px;height:16px;margin:-8px;border-radius:50%;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.25),0 2px 5px rgba(0,0,0,.28)'; track.style.position = 'relative'; track.append(knob);
const at = (e) => { const r = track.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); }; bar.onpointerdown = (e) => { this.dragging = true; bar.setPointerCapture(e.pointerId); at(e); }; bar.onpointermove = (e) => { if (this.dragging) at(e); }; bar.onpointerup = bar.onpointercancel = () => { this.dragging = false; };
bar.onkeydown = (e) => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (d) { e.preventDefault(); set(+fill.dataset.bar + d); } }; }
}
componentWillUnmount() { clearTimeout(this.t); this.note?.stop(); }
deaf() { return this.props.deaf?.(); }
acted(note, x) { this.props.onAct?.(x, note.card.getBoundingClientRect()); }
place(a) {
const [v, h] = (a.position ?? 'middle-center').split('-');
this.stage.style.alignItems = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[v]; this.stage.style.justifyContent = { left: 'flex-start', center: 'center', right: 'flex-end' }[h];
}
leave(note) {
clearTimeout(this.t); const c = note.card, calm = note.calm(); if (!calm) c.animate([{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-14px) scale(0.96)', filter: 'blur(4px)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).id = 'out';
this.t = setTimeout(() => { c.style.visibility = 'hidden'; this.t = setTimeout(() => { c.getAnimations().filter((x) => x.id === 'out').forEach((x) => x.cancel()); note.draw(this.doc, false); c.style.visibility = ''; if (!calm) c.animate([{ opacity: 0, transform: 'translateY(-22px) scale(0.95)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 620, easing: EASE }); }, 700); }, calm ? 0 : 250);
}
renderVals() { return { mount: this.mount }; }
render() {
const v = this.renderVals();
return (<div ref={v.mount} style={{ boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", minHeight: "100%", padding: "24px" }} />);
}
}
