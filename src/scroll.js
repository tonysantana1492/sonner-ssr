// Our own scroll bar: a thin line that stays out of sight until you scroll or point at the edge.
// Scrolling itself stays with the browser, so the wheel, the keyboard and touch work as always.
const EDGE = 16, GAP = 3, LEAST = 36;
const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

class Bar {
  constructor(across) {
    this.across = across;
    this.el = document.createElement("div");
    this.el.className = "bar" + (across ? " bar-x" : "");
    this.el.setAttribute("aria-hidden", "true");
    this.el.append((this.thumb = document.createElement("i")));
    this.el.addEventListener("pointerdown", (e) => this.press(e));
    this.el.addEventListener("pointermove", (e) => this.held && this.drag(e));
    for (const end of ["pointerup", "pointercancel"]) this.el.addEventListener(end, () => { this.held = null; delete this.el.dataset.held; this.show(); });
    // Turning the wheel over the bar must scroll what the bar belongs to.
    this.el.addEventListener("wheel", (e) => { if (!this.page) { this.of.scrollTop += e.deltaY; this.of.scrollLeft += e.deltaX; e.preventDefault(); } }, { passive: false });
  }
  // Where the bar goes, or nothing when there is nothing to scroll.
  read() {
    const of = this.of;
    if (!of?.isConnected) return null;
    const r = this.page ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : of.getBoundingClientRect();
    const [view, all, at] = this.across ? [of.clientWidth, of.scrollWidth, of.scrollLeft] : [this.page ? innerHeight : of.clientHeight, of.scrollHeight, of.scrollTop];
    if (all - view < 2 || (!this.page && (r.bottom < 0 || r.top > innerHeight))) return null;
    const room = view - GAP * 2, size = Math.max(LEAST, (room * view) / all);
    return { r, view, all, room, size, at: (Math.max(0, Math.min(all - view, at)) / (all - view)) * (room - size) };
  }
  draw() {
    const m = this.read(), s = this.el.style;
    if (!m) { this.hide(); return; }
    Object.assign(s, this.across ? { left: m.r.left + "px", top: m.r.bottom - EDGE + "px", width: m.view + "px", height: EDGE + "px" } : { left: m.r.right - EDGE + "px", top: m.r.top + "px", width: EDGE + "px", height: m.view + "px" });
    this.thumb.style[this.across ? "width" : "height"] = m.size + "px";
    this.thumb.style.transform = this.across ? `translateX(${GAP + m.at}px)` : `translateY(${GAP + m.at}px)`;
    return m;
  }
  target(of) { if (this.of === of || this.held) return; this.of = of; this.page = of === document.documentElement; }
  show(stay) {
    if (!this.draw()) return;
    this.el.dataset.on = "";
    clearTimeout(this.timer);
    if (!stay && !this.held) this.timer = setTimeout(() => this.hide(), 900);
  }
  hide() { if (this.held) return; clearTimeout(this.timer); delete this.el.dataset.on; }
  press(e) {
    if (e.button) return;
    const m = this.draw();
    if (!m) return;
    e.preventDefault();
    const start = this.across ? m.r.left : m.r.top, at = (this.across ? e.clientX : e.clientY) - start - GAP - m.at;
    // Pressing beside the thumb brings it under the pointer.
    this.held = { grip: at >= 0 && at <= m.size ? at : m.size / 2, start };
    this.el.dataset.held = "";
    this.el.setPointerCapture(e.pointerId);
    this.drag(e);
  }
  drag(e) {
    const m = this.read();
    if (!m) return;
    const at = (this.across ? e.clientX : e.clientY) - this.held.start - GAP - this.held.grip, to = (at / (m.room - m.size)) * (m.all - m.view);
    this.of.scrollTo({ [this.across ? "left" : "top"]: to, behavior: "instant" });
    this.draw();
  }
}

export function ownScroll() {
  const root = document.documentElement;
  if (!root.classList.contains("own")) return;
  if (!fine()) { root.classList.remove("own"); return; }
  const page = new Bar(false), inner = new Bar(false), low = new Bar(true);
  page.target(root);
  document.body.append(page.el, inner.el, low.el);
  const scrolls = (el, key, more) => el[more] - el["client" + key] > 1 && /auto|scroll/.test(getComputedStyle(el)[key === "Height" ? "overflowY" : "overflowX"]);
  const find = (el, key, more) => { for (; el && el !== document.body && el !== root; el = el.parentElement) if (scrolls(el, key, more)) return el; return null; };
  addEventListener("scroll", (e) => {
    if (e.target === document) { page.show(); inner.hide(); low.hide(); return; }
    if (!(e.target instanceof Element)) return;
    if (scrolls(e.target, "Height", "scrollHeight")) { inner.target(e.target); inner.show(); }
    if (scrolls(e.target, "Width", "scrollWidth") && !e.target.matches("[role=group]")) { low.target(e.target); low.show(); }
  }, { capture: true, passive: true });
  let last = null;
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || page.held || inner.held || low.held || !(e.target instanceof Element)) return;
    if (page.el.contains(e.target) || e.clientX > innerWidth - EDGE) page.show(true);
    else if (page.near) page.show();
    page.near = page.el.contains(e.target) || e.clientX > innerWidth - EDGE;
    if (e.target.closest(".bar")) { [inner, low].find((b) => b.el.contains(e.target))?.show(true); return; }
    if (e.target === last) return;
    last = e.target;
    const tall = find(e.target, "Height", "scrollHeight"), wide = find(e.target, "Width", "scrollWidth");
    if (tall) { inner.target(tall); inner.show(true); } else inner.hide();
    if (wide && !wide.matches("[role=group]")) { low.target(wide); low.show(true); } else low.hide();
  }, { passive: true });
  root.addEventListener("pointerleave", () => [page, inner, low].forEach((b) => b.hide()));
  addEventListener("resize", () => [page, inner, low].forEach((b) => "on" in b.el.dataset && b.draw()));
}
