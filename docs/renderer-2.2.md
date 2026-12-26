# Sonner SSR 2.2 renderer

> This page describes version 2.2. Since 2.6, `toast` and `Toaster` come from `sonner-ssr`.

The client renderer is independent of the external Sonner package. The compatibility path is `sonner-ssr/sonner`. Client publishers and receivers must use the same renderer. No external issue was modified or closed.

## Using the renderer

```tsx
'use client';
import { Toaster, toast } from 'sonner-ssr/sonner';
import type { ToasterProps } from 'sonner-ssr/sonner';

const options: ToasterProps = {
  position: 'bottom-right', closeButton: true, closeButtonPosition: 'right',
  durations: { error: 8000 }, expand: false, containerAriaLabel: 'Updates'
};

export function Example() {
  return <>
    <Toaster {...options} />
    <button onClick={() => toast.success('Saved')}>Test</button>
  </>;
}
```

The default offset is 24px on desktop and 14px up to 600px. Defaults are three visible items and 4000ms. Stacks collapse by default. On touch screens, tap the front card to open the stack, tap outside to collapse it, or swipe sideways to dismiss one card. Action buttons remain directly tappable. Set expand to true to keep all visible notices open. The list has a polite live region. Tab to interactive controls and press Escape to dismiss. Alt+T focuses the list. Set hotkey to an array of key names or modifier properties, or an empty array to disable it. The optional popover prop changes the stacking layer and does not override an inert ancestor. The global Toaster portals its list into an active modal and shows it in the top layer there, so a drawer that is transformed or animated does not move or clip it. The same holds for a global Toaster mounted inside that modal. Cards keep their reading time, open section and running action when the list moves. A scoped Toaster stays where mounted. Use unique message IDs across scopes.

## Verification

Run npm test, npm run typecheck, npm run size, node scripts/test-renderer.mjs and node scripts/latency.mjs. Chromium must be installed for browser tests. Run the packaged Next.js demo and the Pages tests separately. Size measurements include minified renderer styles and exclude framework peers. Studio includes its preset CSS. The timing harness records title mutations before paint after 20 warmups and 100 same-ID updates.

## Upstream report mapping

This table tracks the 50 reports from the original survey. It distinguishes our implementation decisions and regression checks from validation on external products. The entries include documentation requests and feature proposals.

| Upstream | Topic | 2.2 implementation and evidence |
| --- | --- | --- |
| [#821](https://github.com/emilkowalski/sonner/issues/821) | Toast expires with keyboard focus and reuses elapsed time after a paused same-ID update | Chromium checks focus pause and duration reset after an update. |
| [#816](https://github.com/emilkowalski/sonner/issues/816) | A toast created under the id of a toast that is leaving is removed with it and never shown | Chromium reuses an ID during exit. Exit cleanup compares item identity. |
| [#809](https://github.com/emilkowalski/sonner/issues/809) | Stylesheet is appended to document.head again on every module evaluation | React 19 deduplicates the versioned style resource. The browser test counts style tags across remounts. |
| [#808](https://github.com/emilkowalski/sonner/issues/808) | Toasts stop auto-closing for the session when a press ends outside the toaster (interacting stays true) | Chromium releases the mouse outside the item. Capture listeners handle release and cancellation. |
| [#805](https://github.com/emilkowalski/sonner/issues/805) | Toaster overrides deliberate focus moves across shadow roots | A toast that closes returns the focus only when it had it. The test moves focus into a shadow root before dismissing, and it stays there. |
| [#804](https://github.com/emilkowalski/sonner/issues/804) | Slow mouse drag over toast text dismisses the toast | A mouse drag starts a swipe, as in Sonner, but a slow one under 45 pixels returns the toast to its place. JSON cards swipe with touch and pen only. |
| [#802](https://github.com/emilkowalski/sonner/issues/802) | Hovering a toast after narrowing the viewport pushes its action off-screen | Flex wrapping and viewport bounds. Narrow long text and action layouts tested separately. |
| [#801](https://github.com/emilkowalski/sonner/issues/801) | VoiceOver does not announce Sonner toasts while a Headless UI dialog is open | A single body portal follows the Headless UI modal. After two open/send/close cycles Chromium, Opera and Linux WebKit exposed the message in one polite live region and preserved button focus. Audible VoiceOver output on Safari is unverified. |
| [#799](https://github.com/emilkowalski/sonner/issues/799) | Toast updated twice by id can end on the older update when the first was published from nested timers | A synchronous store preserves update order. Nested timer test checks the final title. |
| [#795](https://github.com/emilkowalski/sonner/issues/795) | Support `exactOptionalPropertyTypes` | Compiler checks exactOptionalPropertyTypes and strict mode. |
| [#792](https://github.com/emilkowalski/sonner/issues/792) | The loading spinner disappears in forced-colors mode | The spinner inherits CanvasText in forced colors. Chromium checks the loading element remains visible. |
| [#791](https://github.com/emilkowalski/sonner/issues/791) | Toast shown again with the same id while the dismissed one animates out is lost | Same ID replaces the leaving object. Browser test checks the replacement survives. |
| [#789](https://github.com/emilkowalski/sonner/issues/789) | Below 600px the toaster is an over-constrained box: `right` / `mobileOffset.right` is ignored and the element hangs 16px past the viewport | Offsets support numbers or individual edges. Chromium checks 27px right and centered mobile placement. |
| [#786](https://github.com/emilkowalski/sonner/issues/786) | `Toaster` remount re-shows a toast that was still active when it unmounted, and keeps re-showing it indefinitely (2.0.7 → 2.0.8) | Unmount cleanup checks remaining mounts and publication sequence. Browser test checks no replay. |
| [#782](https://github.com/emilkowalski/sonner/issues/782) | Toaster leaks matchMedia change listeners when theme prop changes or on unmount | The system theme effect unregisters the same change listener on cleanup. Browser tests switch theme and unmount. |
| [#781](https://github.com/emilkowalski/sonner/issues/781) | Docs: three prop-table errors (offset default, hotkey type, containerAriaLabel placement) | API defaults and accessible labels documented here. Alt+T by default, configurable with hotkey (string[]). |
| [#779](https://github.com/emilkowalski/sonner/issues/779) | Toast swipe-to-dismiss never resets on pointercancel, only pointerup | The Chromium touchCancel test checks translate is reset. Lost pointer capture also resets the drag. |
| [#770](https://github.com/emilkowalski/sonner/issues/770) | Sonner animations disappear when Windows “Show animations” is disabled | Reduced motion intentionally keeps content visible without transitions. Tested with Chromium emulation. |
| [#761](https://github.com/emilkowalski/sonner/issues/761) | Dynamic/scoped `<Toaster />` configuration support | Use a matching Toaster id and toast toasterId. Tested with scoped updates. |
| [#759](https://github.com/emilkowalski/sonner/issues/759) | Add ability to hook into method calls for side effects | toast.subscribe reports type and ID and returns an unsubscribe function. Unit tested. |
| [#758](https://github.com/emilkowalski/sonner/issues/758) | Allow changing toast props, especially duration by toast type. | Per-toast duration wins over durations by type and the viewport default. |
| [#752](https://github.com/emilkowalski/sonner/issues/752) | When using mui's Popover rendering in a toast, it cannot be used. | The MUI Popover test reproduced the covered menu. Hiding an aria-hidden or inert viewport restores selection. Passed in Chromium and Opera. |
| [#748](https://github.com/emilkowalski/sonner/issues/748) | [Bug] Custom toast bottom bleeds through shorter front toast in stacked view | Collapsed cards occupy the front height and clip hidden contents. Chromium checks clipping. |
| [#747](https://github.com/emilkowalski/sonner/issues/747) | Allow changing toast close button position | Set closeButtonPosition to left or right on the viewport. |
| [#743](https://github.com/emilkowalski/sonner/issues/743) | Missing animation when replacing loading toast with success | The status icon remounts on type changes. Chromium checks loading to success. |
| [#742](https://github.com/emilkowalski/sonner/issues/742) | No grip / identifier on Toaster <section /> container | Use className, data-toaster-id or data-sonner-toaster on the list. |
| [#739](https://github.com/emilkowalski/sonner/issues/739) | impossible to properly change spinner on unstyled toast with custom css | The icons.loading slot accepts a React node. Tested with a replacement spinner. |
| [#738](https://github.com/emilkowalski/sonner/issues/738) | Release Notes | Release notes are in CHANGELOG.md. |
| [#733](https://github.com/emilkowalski/sonner/issues/733) | bug: Toast sticks to the cursor when swiping (video) | Pointer capture is released on up or cancellation. Drag translation resets on lost capture. |
| [#730](https://github.com/emilkowalski/sonner/issues/730) | Bug: Updating toast during dismiss animation results in skipped display | Immediate ID reuse is covered by the Chromium exit regression. |
| [#719](https://github.com/emilkowalski/sonner/issues/719) | Bug: Replacing a shorter toast with a longer toast of the same toast ID will result in rendering bugs (size allotted to the toast does not change) | Content determines the height. Chromium updates a short toast with a wrapped message. |
| [#715](https://github.com/emilkowalski/sonner/issues/715) | bug: Toast height from shorter toast is not preserved when another toast with longer content is initiated | The grid uses individual natural heights when expanded. The stack test checks expansion. |
| [#714](https://github.com/emilkowalski/sonner/issues/714) | feat: Add data-toast-id support to <Toast /> component | The item exposes data-toast-id. Browser tests locate items by it. |
| [#705](https://github.com/emilkowalski/sonner/issues/705) | Partially revert issue #224: restore hover-to-show close button behavior on desktop devices | Use closeOnHover with closeButton. Focus-within keeps the control accessible and touch devices retain it. |
| [#691](https://github.com/emilkowalski/sonner/issues/691) | nextjs15 + sonner + shadcn is not applying rich colors on Opera browser  | Corrected semantic CSS precedence. Distinct success and error backgrounds verified in Opera 142 with a shadcn wrapper and Next.js 15.5.31 in an isolated fixture. Next.js 16 remains the supported server target. |
| [#682](https://github.com/emilkowalski/sonner/issues/682) | With Headless/TailwindCSS: top-center / bottom-center not really centering | Scoped center styles use left 50% and translation. Headless UI with Tailwind on desktop and mobile passed in Chromium and Opera. |
| [#681](https://github.com/emilkowalski/sonner/issues/681) | Abortable promise toast with abort signal | Pass an AbortSignal to toast.promise. Cancellation suppresses notifications. Pass it to the operation as well to cancel work. |
| [#678](https://github.com/emilkowalski/sonner/issues/678) | Toast is not centered when using `w-auto` | Center anchoring is independent of the width. Set style.width to auto if needed. |
| [#671](https://github.com/emilkowalski/sonner/issues/671) | Toast appearance direction | The direction prop accepts top or bottom. The default follows position. |
| [#669](https://github.com/emilkowalski/sonner/issues/669) | Cannot skip toast promise showing message if options func returns undefined | Returning undefined from a promise message callback dismisses the loader without a result toast. Unit tested. |
| [#667](https://github.com/emilkowalski/sonner/issues/667) | Sonner toast appears above Radix UI/ShadCN dialogs & sheets and cannot be swiped | Scoped viewport inside a shadcn Radix dialog passed the touch dismissal test in Chromium and Opera. |
| [#656](https://github.com/emilkowalski/sonner/issues/656) | The requested module 'sonner' does not provide an export named 'ToasterProps' | Import ToasterProps using import type from sonner-ssr/sonner. |
| [#655](https://github.com/emilkowalski/sonner/issues/655) | Feature Request: Popover API Support | Use popover for manual top-layer display in supported browsers. Chromium checks :popover-open. |
| [#654](https://github.com/emilkowalski/sonner/issues/654) | New Feature: `closeButtonPosition` prop support for Toaster component | closeButtonPosition controls the native viewport. Studio presets have their own close control styling. |
| [#635](https://github.com/emilkowalski/sonner/issues/635) | Use stricter type checks | The package compiles with strict, noUncheckedIndexedAccess and exactOptionalPropertyTypes. |
| [#633](https://github.com/emilkowalski/sonner/issues/633) | Important behaviour is hidden behind data-styled='true' selector | Geometry, timing and interaction are independent of the visual data-styled attribute. unstyled removes default card decoration. |
| [#632](https://github.com/emilkowalski/sonner/issues/632) | Challenges by customizing sonner | Use className, style, icons, Studio presets or a custom receiver adapter. |
| [#630](https://github.com/emilkowalski/sonner/issues/630) | Misleading documentation or bug - custom toast width | The default width is 356px bounded by viewport width minus twice the edge offset. Use style.width to override. |
| [#605](https://github.com/emilkowalski/sonner/issues/605) | Toast DOM nodes are leaked | Chromium heap snapshots after 20, 220 and 420 JSX toasts retained zero list items after GC. DOM nodes and listener counts stayed at 13 and 160 in this run. A deliberately detached list item was detected in the control snapshot. |
| [#376](https://github.com/emilkowalski/sonner/issues/376) | Feature: support custom mobile breakpoint | FlashViewport accepts mobileBreakpoint and mobile. Next.js tests switch the placement at a custom breakpoint. |

## Local comparison

| Entry | Previous client with Sonner 2.0.8 | 2.2 | Gzip reduction |
| --- | ---: | ---: | ---: |
| Client adapter and viewport | 11,244 B | 7,132 B | 36.6% |
| Studio client with presets | 17,631 B | 14,413 B | 18.3% |

The renderer alone is 6,165 bytes gzip. Its styles are part of that figure. These are individual esbuild entries, not a whole Next.js application. The original 4 KiB guard excluded the third-party renderer. Core modules still have a 4 KiB ceiling. The expanded client API has budgets of 6,200 bytes for the renderer, 7,450 for the adapter, 9,000 for the Next entry and 17,350 for Studio with CSS. The standalone Sonner 2.0.8 npm entry measured 9,859 bytes with the same esbuild settings.

A headless Chromium sample measured a median 0.30 ms and p95 0.50 ms to change an existing toast title. The historical Sonner run measured 1.20 ms and 1.80 ms respectively. These separate local runs measure DOM mutations only. They do not establish end-to-end rendering speed on other hardware.


### Dialog regression tests

Build at the repository root. Run `npm ci --ignore-scripts` and `npm test` inside `tests/integrations`. These dependencies are isolated from the published package. Set OPERA to the path of the Opera executable to repeat the browser checks. Tests load hash-pinned shadcn registry fixtures with the renderer import replaced and the unused footer button simplified. For offline testing set REGISTRY_FIXTURES to a directory with the original ssr-dialog.json and ssr-sonner.json files.

To generate the standalone Safari fixture from tests/integrations, run `VOICEOVER_HTML=/tmp/voiceover.html npm test`. Open the file in Safari on macOS with VoiceOver enabled. Activate “Toast on page” for comparison. Choose “Open dialog” and “Send invitation”. Check for a single audible “Invitation sent” and focus remaining on the button. Close and repeat. A browser accessibility snapshot cannot verify speech.

### Memory and migration checks

Run `node scripts/test-heap.mjs` to exercise alternating automatic and manual dismissal and inspect native list items after forced garbage collection. The test includes a retained-node positive control. It covers the reported detached DOM leak in Chromium.

Run `node scripts/check-sonner-api.mjs /path/to/sonner/dist/index.d.ts` with the declaration from Sonner 2.0.8. This compares public keys, including option and icon slots. It does not prove identical behavior. History intentionally stores 100 scalar summaries and the active store holds up to 64 entries. Promise handles are awaitable and provide id and unwrap(). Default stacks are expanded. Swipe dismissal uses pen or touch to protect mouse text selection.
