/**
 * A strict content security policy refuses style elements, which then have no sheet. Constructed sheets are exempt.
 * A nonce would not help: Next.js does not give React one for styles, and React then leaves it out of the HTML.
 */
export function adopt(style: HTMLStyleElement | null, css: string, root: Document | ShadowRoot = document) {
  // React keeps one element for each address in the head, also when its component leaves.
  // Test tools such as jsdom may leave out the sheet of an element, and have no constructed ones.
  if (!style || style.sheet || style.dataset.adopted || !root.adoptedStyleSheets) return;
  style.dataset.adopted = 'yes';
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets.push(sheet);
}
