// Numbers that change alone turn like the wheels of an odometer: the words stay, and each new digit comes down from above.
export const ROLL = 380;
const NUMBER = /(\d+)/;
export const sameWords = (a, b) => a !== b && /\d/.test(a) && a.replace(/\d+/g, "0") === b.replace(/\d+/g, "0");
// The pieces of a text: { text } stays, { text, was } turns. Digits are matched from the right, as in 9 and 10.
export function wheels(from, to) {
  const old = from.split(NUMBER), out = [];
  const stay = (text) => { const last = out.at(-1); if (last && last.was === undefined) last.text += text; else if (text) out.push({ text }); };
  to.split(NUMBER).forEach((part, i) => {
    if (i % 2 === 0) return stay(part);
    const was = old[i].padStart(part.length).slice(-part.length);
    [...part].forEach((digit, k) => (digit === was[k] ? stay(digit) : out.push({ text: digit, was: was[k].trim(), wait: Math.min(part.length - 1 - k, 3) * 35 + "ms" })));
  });
  return out;
}
// Turns the digits of an element, and leaves plain text when they rest.
export function roll(e, from, to) {
  e.style.fontVariantNumeric = "tabular-nums";
  e.replaceChildren(...wheels(from, to).map((x) => {
    if (x.was === undefined) return document.createTextNode(x.text);
    const wheel = document.createElement("span"), face = document.createElement("span");
    wheel.className = x.was ? "odo" : "odo odo-new"; face.dataset.was = x.was; face.textContent = x.text; face.style.animationDelay = x.wait; wheel.append(face);
    return wheel;
  }));
  clearTimeout(e.rest);
  e.rest = setTimeout(() => { e.textContent = to; }, ROLL + 80);
}
