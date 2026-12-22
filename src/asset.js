// Pages live at different depths, so every local address goes through here.
// The build sets the prefix while it writes a page. The browser reads it from <html data-root>.
const prefix = () => globalThis.siteRoot ?? document.documentElement.dataset.root ?? "";
export const asset = (path) => prefix() + path.slice(1);
