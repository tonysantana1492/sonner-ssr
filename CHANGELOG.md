# 2.6.0

One `toast` and one `Toaster`. The import says where the code runs: `sonner-ssr` is the browser, `sonner-ssr/next` the layout and `sonner-ssr/server` your Server Actions. Twelve entries replace 29, and the names of 2.5.1 are gone. `npx sonner-ssr@2.6.0 doctor` lists the old entries and components that your project still imports, and the type check finds the rest.

This is a minor version that breaks the API. A range such as `^2.5.1` installs it, so stay on `2.5.1` exactly until you change the imports.

```tsx
// Before
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';
import { toast } from 'sonner-ssr/json/server';

// Now
import { Toaster } from 'sonner-ssr/next';
import { toast } from 'sonner-ssr/server';
```

**What moved**

| In 2.5.1 | In 2.6 |
| --- | --- |
| `sonner-ssr/sonner`, `/client`, `/core`, `/actions`, `/center`, `/smart`, `/json/client`, `/live/client`, `/inbox/react` | `sonner-ssr` |
| `sonner-ssr/json/next`, `/studio` | `sonner-ssr/next` |
| `sonner-ssr/json/server` | `sonner-ssr/server` |
| `sonner-ssr/live/server` | `sonner-ssr/realtime` |
| `sonner-ssr/flow`, `/theme`, `/designer` | `sonner-ssr/json` |
| `sonner-ssr/agent/server` | `sonner-ssr/agent` |
| `NotificationPreview` from `sonner-ssr/json/client` | `sonner-ssr/devtools` |
| `createTransport`, `Delivery`, `Reader` and `Writer` from `sonner-ssr/server` | `sonner-ssr/transport` |
| The types `Options`, `Kind` and `Adapter` from `sonner-ssr` | `FlashOptions`, `FlashKind` and `FlashAdapter` |

**What goes away**

| Removed | Use instead |
| --- | --- |
| `Notifications`, `FlashToaster` | `Toaster`, `FlashReceiver` from `sonner-ssr/next` |
| `FlashViewport` | `Toaster` with `mobile` and `mobileBreakpoint` |
| `SonnerReceiver`, `sonnerAdapter` | `FlashReceiver` and `useFlash(flash)`, which show toasts by default. The adapter is now an option |
| `JsonHost` | `Toaster` |
| `showNotification`, `toastChannel`, and `show` from `/actions` | `toast.send` |
| `toast.loading`, `progress` and `update` from `/actions` | `toast.loading(title, { id })` for text, `toast.send` with the same `id` for cards |
| `createSmart`, and `Toaster` and `notify` from `/smart` | `createQueue({ scope }).send(card)` |
| `createJsonServer` | `createServer({ templates })` |
| `toast.redirect(path, { success })` | `toast.success(title, { redirect: path })` |
| `toast.live(title)` | `live(title)` from `sonner-ssr/realtime` |
| `design`, `suggest`, `template` from `/designer`, and `agentPrompt` from `/flow` | `designFlow`, `suggestFlow`, `flowTemplate` and `flowPrompt` from `sonner-ssr/json` |
| `Toaster` from `/studio` | `appearance` on the `Toaster` |
| The `design` prop of `NotificationCenter` | `appearance` |
| The `defaults` prop of the `Toaster` of `sonner-ssr/next` | `durations={{ error: 8000 }}` |
| The `viewport` prop of `Notifications`, and `server` of the `Toaster` of `/studio` | Their contents, as props of `Toaster` |
| The `ttl` prop of the receivers | `createServer({ ttl })`, where the message is sent |
| `sonner-ssr/presets.css` | Nothing. Cards bring their styles |
| `createInbox`, `createLiveReceiver`, `postAction`, `isFlash`, `actions`, `progress`, `walk`, `validId`, `validName` | Internal |

**What Studio loses.** Its `quick` actions, and the buttons that its `interactive` preset adds, are now `actions` in a card of `toast.send`. The `sonner-ssr:open` event is an action with a `value` and `registerActions`.

**Look of a card.** Each value that the `appearance` of a card leaves out comes from its `Toaster`, however the card arrives.

| Missing in the card | In 2.5.1, with `JsonHost` | In 2.6 |
| --- | --- | --- |
| The whole `appearance` | Glass | The `appearance` of the `Toaster`, or the look of its other toasts |
| `preset`, with other values present | Glass | Glass |
| `theme` | The color scheme of the system | `theme` of the `Toaster`, light by default as in Sonner |
| `position` | Bottom right | `position` of the `Toaster` |
| `limit` | 3 | `visibleToasts` of the `Toaster` |
| `behavior.closeButton` | Always shown | `closeButton` of the `Toaster` |

To keep the look of 2.5.1:

```tsx
<Toaster theme="system" closeButton appearance={{ preset: 'glass' }} />
```

New with it

- `toast.send(card)` works on both sides, with the short form `{ type, title, description, icon, actions }` or the full document. In the browser it returns a promise, because the code of the cards loads with the first one.
- The `Toaster` of `sonner-ssr/next` shows every message: of the browser, after a redirect, cards and realtime. It takes `templates`, `appearance` and `mobile`, and its `durations` now also apply to toasts sent in the browser.
- `toast` from `sonner-ssr` in a Server Action fails with a message that says what to import, and so do the other browser names.
- `disconnectRealtime()` empties `NotificationCenter` and deletes what it kept in the tab, so the next person of a tab does not read the messages of the one before. Use a `storageKey` for each account.
- Two Inboxes of one account on a page show the same after a change in one of them. A live item or an agent task that was in progress before a reload says so again only when its next update arrives.
- The agent workspace has a button that shows hidden tasks.
- `labels` translates what the library writes, in the `Toaster`, the Web Component, `NotificationCenter`, the Inbox and the agent panels. The type `Labels` lists the texts.
- A [reference](docs/toast.md) of every method, option and prop of the browser.
- `disconnectRealtime()` also deletes every Inbox and the messages that a queue kept in the browser.
- `redirect` refuses paths such as `/.//site`, which a browser reads as another site. A wrong `redirect`, secret or option of `toast.promise` is refused before the operation starts, and a failed operation always throws its own error.
- `toast.success`, `toast.error` and the others accept a blank title, such as the empty message of an error, and show the name of the kind.
- A description that does not fit in the cookie is cut in cards too.
- `sonner-ssr/server` in a Client Component says what to import instead of asking for the secret. A page over plain HTTP says once in the console why the messages of the server do not arrive, and in development two Toasters that show the same toasts are named.
- The errors of a card name the field that you wrote, such as `notification.actions[0].url`, and what it accepts. An unknown template is named next to the ones that exist.
- The types ask for the `url` of a link, and options accept `undefined` under `exactOptionalPropertyTypes`.
- `doctor` ends with `Ready` or with what is left to do, and finds two Toasters on one page. A warning that means that nothing shows, or a secret that Git keeps, counts as something to do. `init` and `migrate` follow the quotes and semicolons of the project, leave a complete `.gitignore` alone, and `migrate` names the settings that list `sonner`.
- The history of `NotificationCenter` and `NotificationInbox` has every message of the server and every card. Before, only Studio and live jobs reached it.

Realtime and delivery

- Add optional [SES and SNS adapters](docs/aws.md), per-recipient preferences, delivery defaults and `notify(userId).via(...)`. AWS clients stay in the server application.
- Add `init --realtime`, `doctor --realtime` and `notify(recipient)` for authenticated SSE notifications, progress, groups and tenant-aware delivery. The app supplies authentication and audience permissions.
- Recover recent updates after reconnect, invalidate sessions, and share a connection across compatible tabs with an explicit public session version. Add optional Redis Streams and PostgreSQL adapters alongside memory and Redis Pub/Sub.
- `webPush(client, subscription, page)` also sends a declarative push message. Browsers that support it show the notification without a service worker, and the others keep working.
- Add an `sms` adapter for AWS End User Messaging with a maximum price, a lifetime and a trial run. SNS keeps working.
- The PostgreSQL adapter groups recipients in one transaction, because `NOTIFY` commits them one at a time.
- `postgresBroker` takes a function that opens its LISTEN connection. It opens another one when it is lost, and the pages receive what was stored meanwhile. Before, a lost connection left them without live messages until the server restarted. With Redis Streams, a message sent while the subscriber reconnects no longer waits for the next one.
- The streams of `liveRoutes` and `agentRoutes` call `resolve` every 15 seconds and end when it no longer returns the job, for example after a sign-out.
- An action whose `handle` does not answer in 60 seconds fails, and its job goes on. Before, the job stayed frozen. Change it with `timeoutMs`.
- When the credentials of an open stream stop being valid, the page connects again at once with its current ones instead of leaving for good. `invalidate` does the same for every page of a person, so the devices that are still signed in come back.
- After an action runs out of time, the same button waits for its answer instead of running it again, and the other buttons are refused until it settles. The `seq` that `handle` receives stays the same while the card waits, so it works as an idempotency key.
- A stream closes when `auth` stops answering, and a stalled reader holds 2 MiB at most. An old `invalidate` no longer closes a session that began after it, and a recipient with `tenantId: undefined` throws.
- PostgreSQL stores texts with characters that its JSON refuses.
- Discord shows the text of a message without its Markdown, the subject of an email is one line, and webhooks fail after 15 seconds. A webhook with an invalid address throws when you create it, without repeating the address.
- `doctor --realtime` and the guide explain why the site needs HTTP/2.
- The Redis and PostgreSQL functions take one object: `redisStreamsBroker({ client, subscriber, namespace })`, `postgresBroker({ pool, connect, namespace })`, `redisPublisher({ job, client, namespace })`, `redisSubscriber({ jobId, subscriber, receive, namespace })`.
- An unreadable entry in the store no longer stops the ones after it. Redis Streams recovers when Redis lost its last writes. The memory broker forgets people beyond `maxRecipients`, 10,000 by default.
- In development, the server says once when the `sessionKey` of the page and the one of `auth` differ.
- `createNotifier` takes the short form of a card. A webhook refuses an address with a user and password, and `webPush` drops a link too long for its limit.
- A queue tries again when a message fails (`retryMs`), and an urgent message no longer brings the others with it. A count that grows while its message shows is not lost, also when that message fails or is stored.
- `connectSocket` reports what it cannot read, and takes its running card away when it stops.
- Under the ordinary `Toaster`, a realtime message without `appearance` follows its theme, rich colors and icons, and a running job shows the loading icon.
- `init --realtime` recognizes the `Toaster` of shadcn/ui.
- A guide for [realtime on Vercel](docs/vercel.md), with Redis, time limits and costs.
- `redisBroker`, `redisStreamsBroker`, `postgresBroker`, `redisPublisher` and `redisSubscriber` require a namespace, such as the environment and the tenant. Before, two applications that shared a Redis and used the same job id read each other.
- `liveRoutes` and `agentRoutes` report what `handle` throws to `onError`, which is `console.error` by default. Before, the error was lost. A bug in the handler of an agent no longer answers 400.
- A page notices a stream that stays open but silent, as after a computer sleeps or changes network, and opens another. The server now says how often it speaks, in `ready`, `reset` and a new `ping` event.
- A page without a cursor also learns that its session is over, instead of trying forever.
- `redisPublisher` sends the newest state when Redis is slower than the job, instead of every step in between.
- An action that fails after its time limit reaches `onError`.
- An update without a valid percentage or text is refused where it is sent. One that a page cannot read is reported to `onError` and left out, and no longer cuts that person off from what comes after.
- When another person signs in on the same page, the cards of the one before go away with every broker, also without a `sessionKey`.
- The stream checks the session while updates never stop.
- A page that was opened during an outage tries again when the person comes back to it or the network does. The stream of a live job also notices a connection that went silent.
- `email` and `resend` repeat the title in the text of a message that has nothing else.
- A webhook that answers with a redirect counts as a failure. A long message for Discord is cut to its 2,000 characters and keeps the title and the links, and a web push to the 4 kB that push services take.
- A live action or an approval that ends at a sign-in page fails, instead of counting as done.
- An update that a job refuses, such as a result with a blank title, leaves the job open. A progress that arrives when the state already changed no longer puts an old card back. What fails to be stored during a late action reaches `whenIdle`.
- `postgresBroker` starts when the database does not answer yet, and tries again.
- An approval that is sent again with other answers is refused, instead of taking the result of the first one. The summary of `complete` is cut at 2,400 characters, and a blank one counts as none.
- The code of realtime loads after the page, and only with `realtime`. The first download of `toast` and `Toaster` is 10 kB gzip, and a check keeps it there. Bundlers that write a single file include the optional code from the start. See [delivery limits and setup](docs/realtime.md).

JSON cards

- In high contrast, every button shows its words, and the error icon and the progress show too.
- A button with a color has black or white text, whichever reads better. A plain button shows its ✓, and tinted buttons, badges and icons keep their color in cards without a design.
- Selecting the words of a card does not open it.
- In the Web Component a finger moves the card, and closes it with the distance or the speed that React asks for.
- A press on the Inbox works while a job updates the list, and the list stays where it was.
- A long plain toast scrolls inside when the screen is small or enlarged, also when the window changes with the toast open. Dragging a scrollbar no longer moves or closes a toast. Your own JSX and unstyled toasts take the font of the page.
- `readTheme` no longer mixes the dark variables of a stylesheet into the light theme. A rule for both, such as `:root, .dark`, counts.
- A toast can be used over a Headless UI dialog whose panel has an `id` of its own.
- The code of JSON cards, about 18 kB gzip with its styles, loads with the first card. It used to be in the first download. Messages that arrive while it loads wait and show in order. If it does not load in five seconds, the title and the description show as text, and `sonner-ssr:diagnostic` reports it.
- Cards and `NotificationCenter` bring their own styles.
- An SVG icon drawn only with `currentColor` takes the color of the words. Before, it was always black.
- Badges and tinted buttons have more contrast in both themes.
- `themeNotification` takes the short form of a card too, and a flow can have a `$schema`. The published schemas refuse blank text, as the validator does, and both count characters in the same way, so an emoji is not two.
- `duration={0}` on the `Toaster` means the default for cards too, as for toasts.
- The Web Component updates a card in place when `notification` receives a document with the same `id`, keeps its open section, and gives the focus back when a card changes or closes.
- The Web Component keeps its cards when it moves in the page, does not bring a closed one back, and holds a second press while an action runs, also when its card changes. A wrong `src` or `notification` is a `sonner-error` event and leaves the rest working.
- A card taller than the screen scrolls inside, also with a finger. A card waits while its details are open.
- A card that brings its `appearance` keeps it under `toastOptions={{ unstyled: true }}`.
- A solid button of a card without a design has the contrast of its text in both themes. Icons of one color stay visible in the high contrast of Windows.
- An icon exported from Figma with a clip path takes the color of the words.
- `readTheme` reads `hsl(222deg 47% 11%)`, `rgb(17 34 51 / 1)` and the names of colors.
- The published schemas refuse the addresses and the state names that the validators refuse.
- A card takes the ids that a toast takes.
- The glass card is more opaque, so its text can be read over any page. Icons and soft buttons have more contrast in dark cards, and a card has an edge in the high contrast of Windows.
- A button is as wide as its words need, and long labels no longer break inside a word. `icon: "none"` always shows the label.
- `readTheme` reads `!important` and the value that `var(--name, value)` brings for when the variable is missing. A long text without colors no longer holds the page.
- In the Web Component an update stays in its place and keeps the open section, a result stays when `src` changes or goes, and a card that waited gets its whole reading time. The keyboard, or a finger, on one card holds its neighbors.
- The MCP server says what is wrong with a call, and refuses a design that is too long for a link.
- The `arrange` prop of the renderer is gone. Each card carries its place.

Next.js and security

- Next.js 15 works as well as 16. The package used to refuse to install there.
- `toast` in a Route Handler builds with Turbopack.
- `toast` on the server cuts a title or a description that is too long with `…`, and takes `duration: Infinity`, an empty description and ids that are numbers or have characters such as `:`. Before, they threw after the action did its work.
- `toast.promise` on the server takes a function too, as in the browser.
- `useFlash` shows a second result that has the same id.
- A description that does not fit in a cookie is cut, instead of failing after the action did its work.
- Toasts, cards, `NotificationCenter`, the inbox, the agent panel and the Web Component keep their styles and their place under a strict `style-src`, without an option. Before, they lost both.

Moving from Sonner

- `init`, `migrate` and `doctor` follow the `Toaster` into another package of a workspace and through the `paths` of TypeScript, and stop when they cannot find it. They ignore a `</body>` or a `realtime` that is in a comment or belongs to another component.
- `npx sonner-ssr migrate` moves the whole project: the `Toaster` of shadcn/ui, components, hooks, dynamic imports, test mocks, type declarations and Storybook, inside or outside `src`. It finds a `Toaster` loaded with `dynamic` or `lazy`, and a layout inside `[locale]`. When it cannot place the receiver, it changes the imports and prints the line to add. It lists the files that still name `sonner`. Before, it stopped at `components/ui/sonner.tsx`. It changes nothing when a Server Action imports `toast` from `sonner`, and names the file.
- Cards follow the theme variables of Sonner: `--normal-bg`, `--normal-text`, `--normal-border`, `--border-radius`, `--width`, and `--success-bg`, `--success-text`, `--success-border` and the same for the other types. A shadcn/ui theme works without changes.
- The receiver of Next.js no longer makes every page dynamic. The browser reads public messages by itself. A `scope`, a `secret` on the receiver or JSON `templates` still need the server.
- Action and cancel buttons have a style. They carry `data-button`.
- When another package brings the original Sonner, its stylesheet no longer hides or moves our cards.
- `toast.promise` shows its result when someone closed the loading toast, and when `toast.loading` with the same id reported the progress. `error: (error) => error.message` passes the type check.
- An action or cancel button without `onClick` closes the toast instead of breaking the page, and `toast.dismiss(null)` closes them all.
- An option that is `undefined` leaves the one of `toastOptions`, and the type of `toastOptions` has only what applies to every toast.
- `init`, `migrate` and `doctor` work in projects of Yarn without `node_modules`.
- The types of every entry are found with `moduleResolution: node`.
- `theme="light"`, the default, is light on a dark page too.
- `init` and `doctor` no longer count a `<Toaster />` in a comment or in a text.
- `migrate` works in projects without the App Router, removes the import of the stylesheet of Sonner, names the helpers that a Server Action calls and lists each `toast.promise` that your code waits for.
- `unstyled`, `toast.custom`, `classNames`, `duration: 0`, `icons`, the swipes, the drag with a mouse and the width on phones match Sonner. A callback of `toast.promise` that throws shows the error toast.
- Components render in Vitest and Jest without `ResizeObserver` or `matchMedia`.
- More of the API agrees with Sonner: the result of a `promise` whose response is not `ok`, the order of `getToasts`, `useSonner` without the toasts that leave, the description, the icon and the buttons of `toast.custom`, the width of each toast, an empty `id`, and "Close toast" as the name of the close button.
- `init` and `doctor` see a `FlashReceiver` inside a component of the project, and name the files with `'use client'` that import from `sonner-ssr/next`. `init` keeps the indentation of the layout, and `doctor` warns when Git has the secret.
- `migrate` names the files of the other packages of a workspace that use `sonner`, and finds a Server Action written in one line.
- `init` recognizes a `Toaster` that loads on demand, has another name or is passed on by a file, several root layouts, `baseUrl` without `paths`, and the secret that Next.js really reads. It keeps Windows line endings and never writes `realtime` twice.
- `migrate` goes on when an action only reaches a file with a toast, and names that file.

Keyboard, touch and dialogs

- Alt+T reaches the toasts of every position, one after another, and Escape closes the front one. It holds the toasts while the list has the focus. When a toast closes, the focus returns to where it was.
- Screen readers announce the first toast too, because the live region is there before it. Buttons keep the focus while their action runs.
- Alt+T also goes through the toasts of every `Toaster`. Escape on a toast leaves the dialog around it open.
- Toasts stay when the dialog that holds them draws its content again.
- On a touch screen, a stack that a tap opened waits until it is closed.
- An agent panel keeps the focus, and what a person typed, while its job goes on. The inbox keeps the focus on its item when another arrives.
- The focus stays on the same button when a card changes, moves to a dialog or goes to another position, and the toast in use is not pushed out by newer ones. When its button goes away, the focus goes to one that does no harm, or back to where it was.
- A toast can be used over the dialogs of Headless UI and MUI without closing them.
- The right button of the mouse no longer opens or drags a card.
- The close button is at least 24 pixels wide.
- Touch screens show the close button, also in the Web Component.
- `gestures: false` keeps a card where it is when a finger drags it.
- A slow drag no longer opens a card.
- A toast that closes no longer moves the focus to a field that the person left before.
- The Web Component keeps a card with `startExpanded` folded when it is sent again, as React does.
- A toast that comes back from the queue is not announced again.
- Toasts have the `z-index` of Sonner, 999999999, above what a page puts on top.
- `mobileOffset` takes a margin for each side, also with a toast in the center. `offset="0"` is a margin of zero.
- Toasts stay in sight above the modals of React Aria, and below a menu that hides the page from screen readers, as those of MUI do.
- A toast that takes the id of one that was just swiped away shows on the screen.
- An update of a card keeps its open section and the focus, and starts without the result of the last action.
- Half of an emoji in an SVG icon no longer breaks the page.
- A stack with toasts of different heights no longer raises a `ResizeObserver` error in Safari.
- React content of `toast.custom` keeps its state while newer toasts push it out. It still starts again when a modal dialog takes the toasts.

**Also breaking**

- An update with the id of a visible toast keeps what it does not mention, such as the description, the action and the duration, and keeps its place in the stack. Pass `replace: true` to start clean. Messages from the server and JSON cards always do.
- `onDismiss` no longer runs when someone presses the action or cancel button. An Undo button does not trigger the final step anymore.
- `richColors` leaves plain and loading toasts neutral. The attribute is now `data-rich-colors`.
- The browser shows public messages without checking their signature. In production their `__Host-` cookies can only come from your own site. Give the message a `scope` to verify it on the server. See [Security](SECURITY.md).
- Cookies of messages with a scope have a new name, `ssrflash-s-…`.
- `toast.custom` no longer sets `unstyled` on the stored toast.

[Website](https://tonysantana1492.github.io/sonner-ssr/) · [npm](https://www.npmjs.com/package/sonner-ssr/v/2.6.0)

# 2.5.1

- On phones, a button of a notification no longer shows the colored square of the browser when a finger presses it. It dims inside its own shape, in React, in the Web Component, in the agent panel and in the Inbox. Your own JSX keeps what your page decides.

[Website](https://tonysantana1492.github.io/sonner-ssr/) · [npm](https://www.npmjs.com/package/sonner-ssr/v/2.5.1)

# 2.5.0

Live jobs and server

- A button on a live card works while progress ticks arrive. It expires only when the state or the document changes.
- Worker updates published while an action is handled wait for it instead of throwing.
- A burst of updates no longer closes the stream. A slow reader skips to the latest snapshot.
- `job.progress` rounds fractions. Values outside 0–100 are still rejected.
- Job IDs can be UUIDs or numbers. `complete(summary)` accepts any spacing.
- `liveRoutes` limits the body of a command to 64 KiB, as `agentRoutes` did.
- `toast.promise` on the server keeps `toasterId`, `duration`, `description` and `metadata` when the operation fails.
- Slack text is escaped. `createNotifier(adapters, { base })` turns relative links into absolute ones.
- `cancel()` and `complete(summary)` on an agent job wait while an approval is handled. Before, the tool ran although the app had cancelled it.
- A live result stays on screen when `LiveNotifications` unmounts. `onError` runs once per outage while the server refuses connections.
- Agent messages hold up to 480 characters, as their card does. Spaces in an optional answer count as no answer.

Cards

- `haptics` on any `Toaster` and on `<sonner-notifications>` vibrates Android phones when a card arrives or its news changes, with a pattern for each type. Off by default. `behavior.vibrate` and the `haptics` option of a toast decide for one card.
- Light runs along the filled part of a progress bar while the work goes on, so a job that takes long between two numbers never looks finished. It rests at 100, on errors and warnings, and with reduced motion.
- When the global `Toaster` follows a dialog that is transformed or animated, such as a side drawer, its toasts keep their place on the screen. They no longer leave with the drawer, and enter once when it closes.
- A card that follows a dialog goes on where it was: its reading time and countdown, the open section, the message of its last action and an action that is still running. A stack opened with a tap stays open.
- An action that ends while its card waits behind the visible limit closes that card.
- A `Toaster` mounted inside the open dialog keeps its place on the screen too.
- A dialog closed with CSS alone, with `display` or `visibility`, no longer hides the toasts it holds, and one that stays hidden in the page no longer attracts them.
- JSON cards and plain toasts share one stack per position, whatever their theme, limit or mobile position. They no longer cover each other.
- The `id` of a document names its card in React too, so sending it again updates the card.
- A live card that someone closes stays closed until the next state or the result.
- A tick keeps the Web Component card in place, with its focus, its clicks and its open section.
- An updated card gets its own reading time. Cards wait while the tab is hidden, and the whole stack waits while the pointer is on it.
- An action that updates its own card no longer closes the new one.
- Live streams recover after a 502 or 503.
- Cards work on plain HTTP pages.
- A tap on a button of a JSON card in React no longer presses the page below it too.
- A phone vibrates once per card. It stays quiet when the card returns from the queue or a dialog opens, and the Web Component also vibrates for new words in the same state.
- Escape folds an open Web Component card before it closes it. Closing the share sheet shows no error, and copying without HTTPS says why it cannot.
- A `duration` longer than 24 days no longer closes the toast at once.

Queue, Inbox and performance

- The smart queue delivers different messages of one group that arrive close together, keeps critical ones when it is full and reports each discarded message through `onError`.
- The smart queue shows urgent messages once on plain HTTP pages, and with `persist` no longer loses a message that two tabs receive.
- The Inbox shows a new run of a task that reuses its ID.
- A progress tick keeps an Inbox item read and is stored at most once a second. `NotificationInbox` keeps its search when the parent renders.
- The renderer no longer searches the page for dialogs on every DOM change.

Command line

- `init` recognises the `Toaster` of another library and mounts `Notifications` next to it. It follows a `Toaster` of your project to the library behind it.
- `init` and `doctor` find the package and the lockfile of a workspace. `init` does not edit a layout with `use cache`.

[Motion guide](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.0/docs/motion.md) · [Website](https://tonysantana1492.github.io/sonner-ssr/) · [npm](https://www.npmjs.com/package/sonner-ssr/v/2.5.0)

# 2.4.0

- `appearance.glow` lights a notification as it arrives. Threads of light run round the outline from the side that faces the page, a halo swells where they meet, and the card comes into focus inside. It uses the color of the type or your `accent`, works in React and in the Web Component, and runs once per card. An update that arrives in the middle keeps the light on the new card.
- The light adds no dependency. It is a canvas that removes itself after 920 ms, is hidden from assistive technology and never takes a click. `appearance.still` and the reduced motion preference turn it off.
- `divider: true` on an `actions` block draws a line between the content and the buttons. Without it there is no line, as before.
- The coding agent prompt no longer names an old package version.

[Motion guide](https://github.com/tonysantana1492/sonner-ssr/blob/v2.4.0/docs/motion.md) · [Website](https://tonysantana1492.github.io/sonner-ssr/) · [npm](https://www.npmjs.com/package/sonner-ssr/v/2.4.0)

# 2.3.0

- JSON notifications now move between states. When an update arrives with the same ID, the card grows from its previous height, unchanged parts glide to their new place and only changed content crossfades. This applies to React and to the Web Component, including flows, SSE and WebSocket updates.
- Numbers and progress bars update in place, so a live percentage stays readable. Updates that arrive less than 400 ms apart swap their text without a fade.
- Web Component cards arrive from their screen edge and fade out when dismissed. A swiped card leaves in the direction of the swipe, and the rest of the stack closes the gap.
- Expanded sections settle one after another. A quick action with `close: false` confirms on the button itself.
- `appearance.still` and the reduced motion preference turn all of this off. No JSON changes are required.
- The Web Component keeps a dismissed card in its shadow root for 260 ms while it fades. The card is inert, hidden from assistive technology and no longer matches `[data-sonner-toast]`.

[Motion guide](https://github.com/tonysantana1492/sonner-ssr/blob/v2.3.0/docs/motion.md) · [Website](https://tonysantana1492.github.io/sonner-ssr/) · [npm](https://www.npmjs.com/package/sonner-ssr/v/2.3.0)

# 2.2.5

- Design interactive notifications with text fields, choices, ratings and checkboxes. Export JSON or copy the design to your coding agent.
- Approve or reject a task, follow progress over SSE and reopen it from the searchable Inbox. Restore checkpoints with the optional store interface and SQLite example.
- Use the local Qwen Studio to ask free-form questions, request measurements or review a new note before saving it. GitHub Pages hosts the interactive editor and simulation. Real model inference runs locally.
- Compare browser entry sizes with `npm run bench:compare`. The agent and Inbox modules are optional.

[Playground](https://tonysantana1492.github.io/sonner-ssr/#playground?agent=1) · [Integration and local setup](https://github.com/tonysantana1492/sonner-ssr/blob/v2.2.5/docs/agents.md) · [npm](https://www.npmjs.com/package/sonner-ssr/v/2.2.5)

# 2.2.0

- Added ten editable demo templates, including two timed AI jobs. The agent handoff includes the design, styles and a React reference renderer.
- Added `behavior.startExpanded`, independent touch and hover stack controls, swipe dismissal, and an inset countdown glow. Fixed rich color precedence and preserved spacing around filled action buttons.

- Added a searchable template gallery, compressed editable links, optional design token matching, visual regression checks and four runnable backend examples.

- Added flow documents, live SSE jobs, WebSocket integration, smart queues, channel adapters, DevTools and optional agent tooling.

- Added global modal live-region routing, heap regression tests, Sonner client API coverage, custom JSX, cancel actions, async promise formatters and bounded text history. Dismissal callbacks receive the toast object.

- Added optional JSON server notifications, a v1 schema, SVG and URL icons, template variables and playground import/export.

- Replaced the external Sonner dependency with a React renderer, bounded queue and scoped viewports. Existing client imports must use the same store as the viewport.
- Added Studio presets, expandable actions, design sharing, client updates and optional session history.
- Added setup, migration and diagnostics commands, local redirect helpers and promise notifications.
- See the [renderer report](docs/renderer-2.2.md) for the compatibility changes, browser coverage and manual checks.

# 2.0.0

- Breaking: removed the embedded renderer, global queue, inline script, CommonJS entry and bundled stylesheet.
- Added signed flash cookies, optional tenant/session binding, form state, custom adapters and Next.js integration.
- Added opt-in duplicate grouping, delivery hooks, per-kind durations and responsive Sonner viewport options.
- Added a single Notifications layout component and direct npm installation from Git.
- A full pending queue now returns null. Coalesced events stay consumed and the client uses server timestamps for verified messages.
- Updated test dependencies to Next.js 16.5.3 and Sonner 2.0.8.
- Included a packed-consumer demo and CI checks.
