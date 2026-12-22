// Copies text, by hand when the browser refuses its clipboard. It fails when nothing was copied.
function byHand(text) {
  const area = document.createElement("textarea"), back = document.activeElement;
  area.value = text;
  area.style.cssText = "position:fixed;opacity:0";
  document.body.append(area);
  area.select();
  const done = document.execCommand("copy");
  area.remove();
  back?.focus({ preventScroll: true });
  if (!done) throw Error("blocked");
}
export const write = async (text) => (navigator.clipboard ? navigator.clipboard.writeText(text).catch(() => byHand(text)) : byHand(text));
