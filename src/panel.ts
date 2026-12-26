import { adopt } from './adopt.js';
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') {
  const n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
}
export function button(label: string, click: () => void) {
  const b = el('button', label);
  b.type = 'button';
  b.onclick = click;
  return b;
}
export type Skin = { accent?: string; theme?: 'auto' | 'dark' | 'light'; radius?: number };
export function panel(host: HTMLElement, skin: Skin, css: string) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const style = el(
    'style',
    `
 :host{display:block;-webkit-tap-highlight-color:transparent;min-width:0;width:100%;font:14px/1.45 system-ui,sans-serif;text-align:left}
 *{box-sizing:border-box;overflow-wrap:anywhere}
 section{color-scheme:light dark;--ink:light-dark(#172034,#f5f7ff);--muted:light-dark(#586276,#b5bfd3);--wash:color-mix(in srgb,currentColor 6%,transparent);--line:color-mix(in srgb,currentColor 13%,transparent);--tint:color-mix(in srgb,var(--accent) 68%,var(--ink));color:var(--ink);background:light-dark(#fffffff5,#1c2230f5);box-shadow:0 8px 28px #10193414,inset 0 0 0 1px var(--line);padding:18px;accent-color:var(--accent)}
 h3,p,fieldset{margin:0;border:0;padding:0;min-width:0}h3{font-size:17px;letter-spacing:-.02em}p,small{color:var(--muted)}small{font-size:12px}
 button,input,textarea,select{font:inherit;color:inherit;background:transparent;border:none;max-width:100%;min-width:0}
 button{cursor:pointer;color:var(--tint);font-weight:600;padding:8px 5px;border-radius:8px}button:hover{background:var(--wash)}button:active{opacity:.6}button[aria-disabled=true]{opacity:.55;cursor:wait}
 :focus-visible{outline:2px solid var(--tint);outline-offset:2px}
 input:not([type=checkbox],[type=radio]),textarea,select{background:var(--wash);box-shadow:0 0 0 1px var(--line);border-radius:9px;padding:10px;width:100%;display:block;margin:6px 0 0}
 option{background:Canvas;color:CanvasText}
 ` + css,
  );
  const box = el('section');
  box.style.setProperty('--accent', skin.accent ?? '#3164cd');
  box.style.borderRadius = (skin.radius ?? 18) + 'px';
  if (skin.theme && skin.theme !== 'auto') box.style.colorScheme = skin.theme;
  root.replaceChildren(style, box);
  adopt(style, style.textContent ?? '', root);
  return box;
}
