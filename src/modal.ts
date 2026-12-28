// A modal can make every sibling of its portal inert, including a global live region.
const dialogs = 'dialog[open],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]';
// Headless UI marks its dialog, the panel and the backdrop. An application can give the panel its own id.
export const headless = '[data-headlessui-state]';
const hosts = new Set<() => void>();
export let modal: Element | undefined;
let frame: number | undefined, observer: MutationObserver | undefined, size: ResizeObserver | undefined;
export function scan() {
  if (!hosts.size) return;
  const next = Array.from(document.querySelectorAll(dialogs))
    .reverse()
    .find(
      (el) =>
        !el.closest('[hidden],[inert],[aria-hidden="true"],[data-sonner-toaster]') &&
        el.getClientRects().length &&
        getComputedStyle(el).visibility === 'visible',
    );
  if (next !== modal) {
    modal = next;
    // CSS alone can close it. Its box then goes away without a DOM change.
    size?.disconnect();
    if (next && window.ResizeObserver) {
      size = new ResizeObserver(scan);
      size.observe(next);
    }
  }
  // Also for the same dialog, because its page can have replaced what is inside.
  for (const fn of hosts) fn();
}
const opens = (n: Node) => n instanceof Element && (n.matches(dialogs) || n.querySelector(dialogs));
// One observer serves every viewport. It searches the page at most once per frame, and only for a change that
// involves a dialog or while one is open, because CSS can hide it without touching an attribute.
export function watch(fn: () => void) {
  if (!hosts.size) {
    observer = new MutationObserver((records) => {
      if (
        frame === undefined &&
        (modal ||
          records.some((r) =>
            r.type === 'attributes'
              ? !(r.target as Element).closest('[data-sonner-toaster]')
              : Array.from(r.addedNodes).some(opens),
          ))
      )
        frame = requestAnimationFrame(() => {
          frame = undefined;
          scan();
        });
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'hidden', 'aria-modal', 'inert', 'aria-hidden'],
    });
  }
  hosts.add(fn);
  scan();
  return () => {
    hosts.delete(fn);
    if (hosts.size) return;
    observer?.disconnect();
    size?.disconnect();
    modal = undefined;
  };
}
