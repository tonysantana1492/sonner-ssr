# From a global toast list to per-request delivery

> This page records why 2.0 changed the way messages travel. The [README](../README.md) has the current API.

## Audit

Baseline [5757c06](https://github.com/tonysantana1492/sonner-ssr/tree/5757c06104ff4f97022d05743389e7bd484af533) contains 12 commits in February 2025. The toast renderer, animations, icons, observer and types closely follow [Sonner](https://github.com/emilkowalski/sonner/tree/main/src). Its MIT attribution is retained. The server register, observer removal and browser bootstrap through self.__toasts were the distinctive bridge. The README imported a missing provider and omitted the register. The server read a process-wide mutable list during rendering, emptied it and interpolated serialized data into JavaScript. Concurrent requests could share state. A render could drain the wrong messages. The client read the bootstrap once on mount. No tests in that tree established isolation or post-redirect delivery.

## Why these choices

- [Next.js cookies](https://nextjs.org/docs/app/api-reference/functions/cookies) allow reads during rendering and writes in actions and handlers. [redirect](https://nextjs.org/docs/app/api-reference/functions/redirect) interrupts control flow. Finish the write first.
- [React useActionState](https://react.dev/reference/react/useActionState) already transports a form result. Use that for same-page feedback. For redirects a signed cookie survives a separate request and avoids an application database. A unique name per event avoids one action overwriting another. Browser expiration avoids a second HTTP request to acknowledge delivery. The cost is shared-tab semantics, cookie size and dynamic reads.
- [React Router sessions](https://reactrouter.com/explanation/sessions-and-cookies) already support flash values. The framework-neutral core and adapters are enough for an experiment. A separate Remix or Router adapter needs demand and tests.
- [Build UI](https://buildui.com/posts/toast-messages-in-react-server-components), [Stack Overflow](https://stackoverflow.com/questions/76393897/how-to-call-a-notification-toast-after-a-server-action-in-nextjs13), [Reddit](https://www.reddit.com/r/nextjs/comments/1cl0boc/) and [Next.js discussion 49843](https://github.com/vercel/next.js/discussions/49843) illustrate redirects, repeated submissions and cleanup. [next-flash-message](https://www.npmjs.com/package/next-flash-message) is another temporary transport. These references demonstrate use cases, not market size.
- Use a server-side verification step before transport data crosses the React boundary. This removes the custom script context entirely. The browser only gets the validated message and the cookie name. This now applies only to messages with a scope. Reading cookies on the server made every page of the layout dynamic, so the browser reads the public ones, whose `__Host-` cookies only the site itself can write. Deletion is a delivery attempt, without an atomic cross-tab guarantee. Signed data is readable and replayable until expiry.

## Community requests reviewed

The following issues and proposals informed independent implementation in this package. These are not upstream fixes or promises of compatibility with unpublished changes.

| Source in emilkowalski/sonner | Status when reviewed | Scope here |
| --- | --- | --- |
| [#747](https://github.com/emilkowalski/sonner/issues/747), [#654](https://github.com/emilkowalski/sonner/issues/654), [PR #751](https://github.com/emilkowalski/sonner/pull/751) | Open | Left or right close control on the optional styled viewport, using existing CSS variables |
| [#376](https://github.com/emilkowalski/sonner/issues/376) | Open | A configurable breakpoint switches viewport props. Sonner still controls its base CSS breakpoint. |
| [PR #820](https://github.com/emilkowalski/sonner/pull/820) | Open | Defaults per notification kind, with explicit duration taking priority |
| [#759](https://github.com/emilkowalski/sonner/issues/759), [PR #776](https://github.com/emilkowalski/sonner/pull/776) | Open | Receiver-level delivery and duplicate events. No monkey-patching. |
| [PR #686](https://github.com/emilkowalski/sonner/pull/686) | Closed, unmerged | Optional short window for matching content, disabled by default |
| [#238](https://github.com/emilkowalski/sonner/issues/238), [#450](https://github.com/emilkowalski/sonner/issues/450) | Closed | Explicit typed error results with useActionState |
| [#786](https://github.com/emilkowalski/sonner/issues/786), [PR #787](https://github.com/emilkowalski/sonner/pull/787) | Open | Keep one renderer mounted and check for consumed cookies. Renderer-level replay behavior remains upstream. |

The strongest visible issue signals among these were #747 (10 reactions) and #376 (7). Lower-volume requests were included for their fit with the transport. No demand estimate has been extrapolated. Maintain a small adapter and report reproducible rendering issues upstream. Prefer eventual upstream APIs for styling over maintaining a fork.
