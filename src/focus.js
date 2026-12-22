// When the control someone pressed goes away, the keyboard stays in the same place instead of at the top of the page.
const CONTROL = 'button:not(:disabled),a[href],[tabindex="0"]';
const usable = (e) => !e.closest("[inert]") && e.getClientRects().length;
const inside = (e) => e && [...(e.matches(CONTROL) ? [e] : []), ...e.querySelectorAll(CONTROL)].find(usable);
export function keepFocus() {
  const watch = () => {
    const held = document.activeElement, path = [];
    if (!held || held === document.body) return;
    for (let e = held; e.parentElement; e = e.parentElement) path.push([e.parentElement, [...e.parentElement.children].indexOf(e)]);
    let frames = 0;
    const look = () => {
      if (document.activeElement !== document.body) return;
      if (held.isConnected) return ++frames < 4 && requestAnimationFrame(look);
      const [home, at] = path.find(([e]) => e.isConnected);
      (inside(home.children[Math.min(at, home.children.length - 1)]) ?? inside(home))?.focus({ preventScroll: true });
    };
    requestAnimationFrame(() => requestAnimationFrame(look));
  };
  addEventListener("click", watch, true);
  addEventListener("keydown", watch, true);
}
