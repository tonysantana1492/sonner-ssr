<p align="center">
  <a href="https://tonysantana1492.github.io/sonner-ssr/">
    <img src="docs/assets/icon.png" width="104" height="104" alt="Sonner SSR">
  </a>
</p>

<h1 align="center">Sonner SSR</h1>

<p align="center">
  <strong>Notifications your server controls.</strong><br>
  One line on your server puts a message on the screen. Your server can change it,<br>
  take it back and hear the answer. For Next.js, React, Vue, Svelte, Angular and plain HTML.
</p>

<p align="center">
  <a href="https://tonysantana1492.github.io/sonner-ssr/playground.html"><img src="https://img.shields.io/badge/Playground-Try_it_in_your_browser-1f7cf2?style=for-the-badge&labelColor=14171c" alt="Try Sonner SSR in the browser playground"></a>
  <a href="https://tonysantana1492.github.io/sonner-ssr/docs/"><img src="https://img.shields.io/badge/Docs-Quick_start-1f7cf2?style=for-the-badge&labelColor=14171c" alt="Read the documentation"></a>
  <a href="https://www.npmjs.com/package/sonner-ssr"><img src="https://img.shields.io/npm/v/sonner-ssr?style=for-the-badge&label=Install&labelColor=14171c&color=1f7cf2" alt="Install sonner-ssr from npm"></a>
</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#let-your-ai-do-it"><b>Set up with AI</b></a> ·
  <a href="https://tonysantana1492.github.io/sonner-ssr/"><b>Website</b></a> ·
  <a href="https://tonysantana1492.github.io/sonner-ssr/docs/"><b>Documentation</b></a> ·
  <a href="https://tonysantana1492.github.io/sonner-ssr/playground.html"><b>Playground</b></a> ·
  <a href="#size"><b>Size</b></a> ·
  <a href="https://github.com/tonysantana1492/sonner-ssr/blob/main/CHANGELOG.md"><b>Changelog</b></a> ·
  <a href="#contributing"><b>Contributing</b></a>
</p>

<p align="center">
  <a href="https://github.com/tonysantana1492/sonner-ssr/actions/workflows/ci.yml"><img src="https://github.com/tonysantana1492/sonner-ssr/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status on main"></a>
  <a href="https://github.com/tonysantana1492/sonner-ssr/releases"><img src="https://img.shields.io/github/v/release/tonysantana1492/sonner-ssr?label=release&color=1f7cf2" alt="Latest release"></a>
  <a href="https://www.npmjs.com/package/sonner-ssr"><img src="https://img.shields.io/npm/dm/sonner-ssr?logo=npm&label=downloads&color=cb3837" alt="npm downloads per month"></a>
  <br>
  <img src="https://img.shields.io/badge/Next.js-15%20%7C%2016-000000?logo=nextdotjs&logoColor=white" alt="Next.js 15 and 16">
  <img src="https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Web_Component-any_framework-29abe2?logo=webcomponentsdotorg&logoColor=white" alt="Web Component for any framework">
  <img src="https://img.shields.io/badge/TypeScript-types_included-3178c6?logo=typescript&logoColor=white" alt="TypeScript types included">
  <br>
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/sonner-ssr?color=245741" alt="MIT license"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-21a953" alt="Pull requests welcome"></a>
  <a href="https://github.com/sponsors/tonysantana1492"><img src="https://img.shields.io/badge/sponsor-%E2%9D%A4-db61a2?logo=githubsponsors&logoColor=white" alt="Sponsor Sonner SSR"></a>
</p>

<p align="center">
  <a href="https://tonysantana1492.github.io/sonner-ssr/"><img src="docs/assets/hero.webp" width="900" alt="A Server Action sends one message, and it appears in the browser and on the phone with Reply, Like and Mark as read buttons"></a>
</p>

<table align="center">
  <tr>
    <td align="center" valign="top" width="33%"><h3>10.5 kB</h3><sub>gzip for <code>toast</code> and <code>Toaster</code></sub></td>
    <td align="center" valign="top" width="33%"><h3>0</h3><sub>required runtime dependencies</sub></td>
    <td align="center" valign="top" width="33%"><h3>Any backend</h3><sub>that can answer with JSON</sub></td>
  </tr>
</table>

## What it does

A Server Action saves something and redirects, and the toast is lost. Sonner SSR carries it to the next page, and lets your server change it, take it back and hear the answer.

<p align="center">
  <a href="https://tonysantana1492.github.io/sonner-ssr/playground.html"><img src="docs/assets/cards.webp" width="900" alt="A wall of notifications: status messages, progress, photos, a courier map, boarding details, approvals and custom designs"></a>
</p>

- 🔁 **Messages that survive a redirect.** Signed, short-lived cookies carry them, and static pages stay static. [Quick start](#quick-start)
- 🧩 **The API of Sonner in the browser.** Change the package name and keep your code. [Coming from Sonner](#coming-from-sonner)
- 🎨 **Designs as JSON.** Images, avatars, progress, columns and buttons in a validated document that any backend can send. [Cards](#cards)
- 📡 **Live updates on one card.** Progress, failure, retry and cancel over server-sent events or WebSockets. [Realtime](#realtime)
- 💬 **Answers that come back.** Reply, approve or fill in a form from the notification. [Agents, forms and Inbox](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/agents.md)
- 🤖 **Ready for AI agents.** Install the skill, or let an agent design and validate flows through MCP. [Set up with AI](#let-your-ai-do-it)

<p align="center">
  <img src="docs/assets/answers.webp" width="900" alt="Notifications with Reply, Approve, Accept, Call back and star rating controls">
</p>

## Quick start

You need the App Router of Next.js 15 or 16 with React 19.

```sh
npx sonner-ssr init
```

It installs the package, adds the `Toaster` to your layout and creates a private `SONNER_SSR_SECRET` in `.env.local`. Restart Next.js. In production, set another secret as an environment variable of the server, the same for every replica. Never give it the `NEXT_PUBLIC_` prefix.

By hand it is three steps: `npm install sonner-ssr`, a secret from `openssl rand -hex 32` in `SONNER_SSR_SECRET`, and one `Toaster` in the root layout. There is no stylesheet to import.

```tsx
// app/layout.tsx
import { Toaster } from 'sonner-ssr/next';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
```

Send a message from any Server Action. It waits for the next page and shows there.

```ts
// app/profile/actions.ts
'use server';
import { toast } from 'sonner-ssr/server';

export async function saveProfile(formData: FormData) {
  await updateProfile(formData);
  await toast.success('Profile saved', { redirect: '/profile' });
}
```

In the browser it works like Sonner.

```tsx
// app/profile/copy-link.tsx
'use client';
import { toast } from 'sonner-ssr';

export function CopyLink({ profileUrl }: { profileUrl: string }) {
  async function copyProfileLink() {
    await navigator.clipboard.writeText(profileUrl);
    toast.success('Link copied');
  }

  return <button onClick={copyProfileLink}>Copy link</button>;
}
```

That is all most projects need: `toast` and `Toaster`. The import says where the code runs. `sonner-ssr` is the browser, and `sonner-ssr/server` is a Server Action or a Route Handler.

> [!TIP]
> No install needed to try it: the [playground](https://tonysantana1492.github.io/sonner-ssr/playground.html) sends, changes and takes back messages in your browser, then gives you the code. Every method, option and prop is in the [browser reference](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/toast.md).

## Let your AI do it

Teach your assistant this library once. The [skill](https://github.com/tonysantana1492/sonner-ssr/blob/main/skills/sonner-ssr/SKILL.md) tells it which message fits each moment, how to send it from your server and what to avoid. It lives in this repository, next to the code it describes.

In Claude Code, type both lines:

```text
/plugin marketplace add tonysantana1492/sonner-ssr
/plugin install sonner-ssr@sonner-ssr
```

In Cursor, Codex and other assistants, run this in your project:

```sh
npx skills add tonysantana1492/sonner-ssr
```

Then ask for what you want: “show a message after an order is saved”. To get a newer version, run `/plugin update sonner-ssr@sonner-ssr` or `npx skills update`. Prefer not to install anything? [Copy a ready message](https://tonysantana1492.github.io/sonner-ssr/docs/set-up-with-ai.html) and paste it into your assistant.

## Coming from Sonner

```sh
npx sonner-ssr migrate --dry-run
npx sonner-ssr migrate
```

It changes `sonner` to `sonner-ssr` in the whole project: components, hooks, tests and the `Toaster` of shadcn/ui. Your calls and your theme stay as they are. When it cannot tell where the messages of the server go, as with one `Toaster` in each group of routes, it changes the imports and prints the line to add by hand. It also lists what still names `sonner`, such as a stylesheet, or a file in another package of your workspace. If a Server Action imports `toast` from `sonner`, it changes nothing and names the file, because server code needs `sonner-ssr/server`. A file that an action only reaches through its imports is changed and listed, for you to check. It also names the settings that list the package, such as `optimizePackageImports`. Then `npx sonner-ssr doctor` checks the versions, the secret and that each page has one `Toaster` and one receiver. It ends with `Ready`, or with what is left to do.

Without the App Router, as in Vite or the Pages Router, `migrate` changes the imports and leaves your `Toaster` where it is. It also names each `toast.promise` that your code waits for, because of the first difference below.

It has the names of Sonner 2.0.8 ([full reference](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/toast.md)), with custom JSX, action and cancel buttons, positions, class slots, swipes and keyboard shortcuts. Its theme variables work too, such as `--normal-bg`, `--border-radius` and `--success-bg`. These things differ:

**In your code**

- `toast.promise` returns the result of the operation, and rejects when it fails, after showing the error. Catch it where you wait for it. A newer toast with the same id wins over its result, unless it is `toast.loading`. An already aborted signal leaves the current toast alone. The operation still settles and `finally` still runs.
- A `Toaster` that leaves the page takes its toasts with it. Keep it in the layout.
- The toasts have fewer `data-*` attributes, and the `ref` of the `Toaster` is its list. Check the CSS and the tests that select them.
- It does not share toasts with the `sonner` package. Remove it when nothing imports it.
- `Toaster` of `sonner-ssr/next` is a Server Component. In a file with `'use client'`, mount `Toaster` from `sonner-ssr`, and `FlashReceiver` from `sonner-ssr/next` in the layout. `doctor` names those files.
- In the types, `onClick` of an `Action` is optional, so code that calls the one of a stored toast needs `action.onClick?.(event)`. The `type` of a plain toast is `'message'`.

**On the screen**

- The title is bolder, the toasts are 6 pixels apart instead of 14, and the close button sits inside the toast and shows on hover or focus. `closeOnHover={false}` keeps it in sight.
- `richColors` colors the background and the icon, and keeps the text neutral for contrast.
- A toast that waits behind the visible ones keeps its whole time, so ten at once take longer to go.
- Escape closes the toast that has the focus, or the front one when the shortcut has focused the list. Each press of the shortcut goes to the next position with toasts. A loading toast can have a close button.
- While a menu or a dialog hides the page from screen readers, the toasts stay in sight, below it.

A dialog of Radix or shadcn/ui takes a press on a toast for a press outside, and closes, as with Sonner. To keep it open:

```tsx
<DialogContent
  onPointerDownOutside={(event) => {
    if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault();
  }}
>
```

## Cards

A card has a picture, buttons, progress or your own layout. The same call works on both sides, and the `Toaster` you already have shows it.

```ts
// In a Server Action
import { toast } from 'sonner-ssr/server';

await toast.send(
  {
    type: 'success',
    title: 'Order shipped',
    description: 'It arrives on Thursday',
    icon: '/images/parcel.svg',
    actions: [{ type: 'link', label: 'Track order', url: '/orders/42' }],
    behavior: { startExpanded: true }, // Without it, the button shows when the card opens.
  },
  { redirect: '/orders' },
);
```

```ts
// In a Client Component
import { toast } from 'sonner-ssr';

await toast.send({ type: 'info', title: 'New version available' });
```

Draw one in the [playground](https://tonysantana1492.github.io/sonner-ssr/playground.html): write on the card, add pictures, buttons or more steps, press **Send it**, then copy the code or the JSON. A card with the `id` of one that is on the screen updates it, and [the change is animated](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/motion.md).

### The full document

The full document decides everything: `content` blocks in order, optional `expanded` blocks, `appearance` and `behavior`.

```ts
import type { NotificationJSON } from 'sonner-ssr';

export const reviewCard: NotificationJSON = {
  version: 1,
  id: 'review-42',
  type: 'info',
  content: [
    {
      kind: 'row',
      children: [
        { kind: 'avatar', url: '/avatars/ana.png', alt: 'Ana' },
        { kind: 'title', text: 'Ana asked for your review' },
      ],
    },
    {
      kind: 'actions',
      items: [
        { type: 'link', label: 'Open', url: '/reviews/42' },
        { type: 'custom', label: 'Approve', value: 'approve-review' },
      ],
    },
  ],
  behavior: { sticky: true },
};
```

The blocks are `title`, `description`, `text`, `badge`, `icon`, `avatar`, `image`, `progress`, `row`, `column`, `divider`, `spacer`, `expandable` and `actions`. An SVG icon drawn only with `currentColor` takes the color of the words around it. Unknown fields, unsafe URLs, active SVG and documents over 64 KiB are refused. Check one with `parseNotification` from `sonner-ssr/json`, or in your editor with the [JSON Schema](https://tonysantana1492.github.io/sonner-ssr/notification.schema.json), also at `sonner-ssr/notification.schema.json`.

### Buttons that call your code

`link`, `share` and `download` take a `url`, `copy` takes the text in `value`, and `dismiss` closes the card. They work by themselves. Give any other button a `value`, and register what it does.

```tsx
'use client';
import { useEffect } from 'react';
import { registerActions } from 'sonner-ssr';
import { approveReview } from './actions';

export function ReviewActions() {
  useEffect(
    () =>
      registerActions({
        'approve-review': (event) => approveReview(event.id), // The id of the card.
      }),
    [],
  );
  return null;
}
```

Mount it in the layout, so the button works on every page. The browser can send anything, so `approveReview` must check on the server who is asking. Cards of [realtime](#realtime) cannot have a `custom` button. They need a [job](#jobs-with-buttons).

### Look

What a card leaves out comes from its `Toaster`, however the card arrives: theme, position, how many show at once and the close button. `appearance` on the `Toaster` gives a design to the messages of the server and to the cards that bring none. Toasts of `toast.success()` in the browser keep the ordinary look.

```tsx
<Toaster theme="system" closeButton appearance={{ preset: 'glass', accent: '#0ea5e9' }} />
```

The presets are `native`, `glass`, `solid`, `minimal`, `compact`, `outline`, `monochrome`, `progress`, `spotlight`, `pressjet` and `interactive`. To take the colors, radius and font of your site, see [themes](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/themes.md).

### Cards that do not fit in a cookie

A card of the server travels in a cookie. As JSON it can have up to 1,760 characters, and the whole message 2,300 bytes, so a drawing or many blocks may not fit. For a larger card, keep it on the server and send its name and variables.

```ts
// lib/notifications.ts
import { createServer } from 'sonner-ssr/server';
import releaseCard from './release-card.json';

export const templates = { release: releaseCard };
export const { toast } = createServer({ templates });
```

Give the same map to the layout, `<Toaster templates={templates} />`, and send with `await toast.template('release', { name: 'Ana', projectId: 42 }, { redirect: '/projects' })`. The file uses `{{name}}` in texts and `/projects/{{projectId}}` in URLs. A missing variable is an error. Pages under this layout are dynamic.

## Realtime

Send to a person on any page and in any tab, from any part of your server.

```sh
npx sonner-ssr init --realtime
```

It adds `realtime` to the `Toaster`, an endpoint and this file, where you connect your session. Until you do, it refuses everyone. `npx sonner-ssr doctor --realtime` checks the setup. The page connects when it loads and, if nobody has signed in, stops trying after some seconds. After a sign-in without a full page load, reload it, or pass `realtime={{ sessionKey: session.publicVersion }}` from the layout: it connects again when that value changes.

```ts
// sonner.config.ts
import { defineConfig } from 'sonner-ssr/realtime';
import { getSession } from './lib/session';

export const notifications = defineConfig({
  async auth(request) {
    const session = await getSession(request);
    return session ? { userId: session.userId, sessionKey: session.publicVersion } : null;
  },
});

export const notify = notifications.notify;
```

```ts
import { notify } from '../sonner.config'; // The path from this file to the root of the project.

const exportJob = await notify(userId).loading('Exporting orders');
await exportJob.progress(60);
await exportJob.success('Export ready');
```

Messages stay in the memory of one process by default. With several replicas use Redis Streams, PostgreSQL or a broker of your own. On Vercel, follow [this guide](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/vercel.md). Email, SMS and push can go out with the same call. [Sessions, tenants, groups and brokers](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/realtime.md) · [Amazon SES and SNS](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/aws.md)

### Jobs with buttons

When a button of the card must run something on your server, such as retry, approve or cancel, describe the states and serve the job from a route.

```ts
import { createJob } from 'sonner-ssr/realtime';
import exportFlow from './export-flow.json';

const exportJob = createJob(exportFlow);
exportJob.progress(63);
exportJob.send('complete');
```

Draw the states in the [flow designer](https://tonysantana1492.github.io/sonner-ssr/playground.html#flow). The [guide](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/flows.md) has the route, the permissions and the browser side. For approvals and forms of an AI agent, with a panel that remembers them, see [agents and Inbox](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/agents.md).

## shadcn/ui, or a wrapper of your own

The wrapper is a Client Component, so it uses the `Toaster` of `sonner-ssr`. One more line in the layout receives the messages of the server.

```tsx
// components/ui/sonner.tsx
'use client';
import { useTheme } from 'next-themes';
import { Toaster as SonnerToaster, type ToasterProps } from 'sonner-ssr';

export function Toaster(toasterProps: ToasterProps) {
  const { theme = 'system' } = useTheme();
  return <SonnerToaster theme={theme as ToasterProps['theme']} {...toasterProps} />;
}
```

```tsx
// app/layout.tsx
import { FlashReceiver } from 'sonner-ssr/next';
import { Toaster } from '@/components/ui/sonner';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
        <FlashReceiver />
      </body>
    </html>
  );
}
```

Use this pair or the `Toaster` of `sonner-ssr/next`, never both.

## Every entry

| Entry | Runs in | What it is for |
| --- | --- | --- |
| `sonner-ssr` | Browser, React | Toasts, cards, live updates, history |
| `sonner-ssr/next` | Next.js Server Components | The `Toaster` of the layout |
| `sonner-ssr/server` | Next.js Server Actions and Route Handlers | Sending messages |
| `sonner-ssr/realtime` | Any server | Realtime messages and [live jobs](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/flows.md) |
| `sonner-ssr/channels` | Any server | Email, SMS, push, Slack, Discord |
| `sonner-ssr/json` | Anywhere | Validating and building cards and flows |
| `sonner-ssr/transport` | Any server | Signed cookies for other frameworks |
| `sonner-ssr/web` | Browser, no framework | The [custom element](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/web.md) |
| `sonner-ssr/inbox` | Browser, no framework | The inbox panel |
| `sonner-ssr/agent` | Any server | Approvals and forms of [AI agents](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/agents.md) |
| `sonner-ssr/agent/client` | Browser, no framework | The agent panel |
| `sonner-ssr/devtools` | Browser, React | Diagnostics and card previews |

`sonner-ssr/notification.schema.json` and `sonner-ssr/flow.schema.json` are the JSON Schemas.

## Other frameworks

### Vue, Svelte, Angular and plain HTML

Render `<sonner-notifications></sonner-notifications>` and import `sonner-ssr/web` in the browser. It brings its styles and the validation, and needs neither React nor Next.js.

```js
import 'sonner-ssr/web';

const notifications = document.querySelector('sonner-notifications');
notifications.show({ version: 1, type: 'success', content: [{ kind: 'title', text: 'Saved' }] });
```

Any backend that answers with JSON can send the document. For live updates, set `notifications.src = '/api/jobs/receipt'` or pass each WebSocket message to `notifications.receive(message.data)`. Without a bundler, serve `dist/web.js` as a module. [Each framework and the protocol](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/web.md) · [Python, PHP, Go and Laravel examples](https://github.com/tonysantana1492/sonner-ssr/blob/main/examples/backends/README.md)

### React without Next.js

Mount `Toaster` from `sonner-ssr`. `toast`, `toast.send`, `LiveNotifications` and `<Toaster realtime />` work with any backend. For messages after a redirect, write a signed cookie before you redirect, and add `<FlashReceiver />` from `sonner-ssr` beside the `Toaster`.

```ts
import { createTransport, type Writer } from 'sonner-ssr/transport';

const transport = createTransport({
  secret: process.env.SONNER_SSR_SECRET ?? '',
  scope: 'public',
  secure: process.env.NODE_ENV === 'production',
});

export async function sendSavedMessage(cookieJar: Writer) {
  await transport.write(cookieJar, 'success', 'Profile saved');
}
```

`cookieJar` is a small object over the cookies of your framework. `getAll()` returns `{ name, value }` for each one, including those that you have just set, and `set(name, value, options)` adds one to the response. `secure` must be the same on both sides: over plain HTTP in development, write `<FlashReceiver secure={false} />` too. With a `scope` of your own, read the messages on the server with `transport.read(cookieJar)` and pass them as `deliveries`.

## API and limits

### Which one to use

| What happened | Use |
| --- | --- |
| Only the browser knows, such as “Copied” | `toast` from `sonner-ssr` |
| A Server Action or a Route Handler finished, with or without a redirect | `toast` from `sonner-ssr/server` |
| A form shows its result on the same page | `createFlash` and `useFlash`. No cookie and no secret |
| Another part of your server has news for a person | `notify` from your `sonner.config` |
| It must arrive exactly once | A durable queue of your own. This package does not promise it |

On the server, pass a function to `toast.promise` so it can check the redirect, cookie lifetime and size of both messages before the operation starts. Passing an already running promise cannot delay that work.

```ts
await toast.promise(() => saveProfile(), { success: 'Saved', error: 'Could not save', redirect: '/profile' })
```

On success it returns the result or redirects to a local path starting with one slash. If the operation throws, it sends the error message and rethrows the original error. Catch the failures you expect in your action. If writing the cookie throws after the operation, the server logs the delivery error and preserves the outcome and any successful redirect.

### A form that stays on the page

```ts
// app/settings/actions.ts
'use server';
import { createFlash, type Flash } from 'sonner-ssr';

export async function checkName(previousFlash: Flash | null, formData: FormData) {
  return String(formData.get('name') ?? '').trim()
    ? createFlash('success', 'Ready')
    : createFlash('error', 'Enter a name');
}
```

```tsx
// app/settings/name-form.tsx
'use client';
import { useActionState } from 'react';
import { useFlash } from 'sonner-ssr';
import { checkName } from './actions';

export function NameForm() {
  const [flash, submitName] = useActionState(checkName, null);
  useFlash(flash);
  return (
    <form action={submitName}>
      <input name="name" />
      <button type="submit">Check</button>
    </form>
  );
}
```

### Messages of one session

By default a message is public: anyone who uses the same browser can see it. Give it a `scope`, and only a page with the same scope shows it. Take it from a session that the server has checked, never from the form.

```ts
// In the Server Action
import { createServer } from 'sonner-ssr/server';

const { toast } = createServer({ scope: JSON.stringify([tenant.id, session.id]) });
await toast.info('Changes saved');
```

In the layout of the destination, write the same value: `<Toaster scope={JSON.stringify([tenant.id, session.id])} />`. The server checks the signature of these messages, so the page is dynamic. That `Toaster` shows only the messages of its scope: those of the plain `toast` of `sonner-ssr/server` stay hidden, so export this one from a file of your own and use it everywhere. Cookies are signed, not hidden: send only text that is not sensitive.

### Your own UI, or another language

`FlashReceiver` of `sonner-ssr` takes an `adapter` to draw the messages yourself, or a `translate` function to change their text.

```tsx
'use client';
import { FlashReceiver } from 'sonner-ssr';

const spanish: Record<string, string> = { 'settings.saved': 'Ajustes guardados' };

export function TranslatedMessages({ secure }: { secure: boolean }) {
  return <FlashReceiver secure={secure} translate={(message) => spanish[message] ?? message} />;
}
```

Mount it in place of the one of `sonner-ssr/next`, beside a `Toaster` of `sonner-ssr`. `secure` is false in development, where the cookies have another name. For messages with a scope, read them in a Server Component with `readFlashes()` or `createServer({ scope }).read()`, and pass only the result as `deliveries`.

### More for the Toaster

- **Your language.** `labels={{ 'Close toast': 'Cerrar aviso' }}` translates [what the library writes](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/toast.md#your-language).
- **Time of each kind.** `durations={{ error: 8000 }}`. The time of a message wins, then `toastOptions.duration`, the one of its kind and `duration`, 4 seconds by default.
- **Small screens.** `mobile={{ position: 'top-center', visibleToasts: 2 }}` below `mobileBreakpoint`, 600 pixels by default.
- **Several places.** `<Toaster id="dashboard" />` shows what is sent with `toasterId: 'dashboard'`.
- **Repeated messages.** `dedupeMs={800}` of `sonner-ssr/next` shows equal messages once in that time. It is off by default.
- **Vibration.** `haptics` makes a phone vibrate when a card arrives and when its news changes. It is off by default. A card can decide with `behavior: { vibrate: true }`, and a toast with `{ haptics: false }`. It uses the [Vibration API](https://developer.mozilla.org/docs/Web/API/Navigator/vibrate), which works in Chromium browsers on Android once the person has touched the page, and not on iPhone. Never make it the only signal.

### History and queues

`NotificationCenter` from `sonner-ssr` lists the messages of the server, the cards and the realtime updates. It is for Client Components, so give it a file of its own and mount that in the layout, before the `Toaster`.

```tsx
'use client';
import { NotificationCenter } from 'sonner-ssr';

export function MessageHistory({ userId }: { userId: string }) {
  return <NotificationCenter storageKey={'history-' + userId} />;
}
```

The list stays in memory unless you pass a `storageKey`, which keeps it in this tab. Give each account its own key, or the next person to sign in on that tab reads the list of the one before. Call `disconnectRealtime()` from `sonner-ssr` when someone signs out. It closes the realtime connection, deletes the lists of that tab, and deletes every Inbox and persisted queue in this browser. Pending in-memory queues in other tabs of the same origin are cleared too, via BroadcastChannel or a storage event. This applies to all scopes, even without a shared realtime connection. If both mechanisms are unavailable, call it in each tab. Already started application callbacks can still finish. `NotificationInbox` keeps its list in this browser. It needs a `scope`, an opaque name for each account, and `clearInbox(scope)` from `sonner-ssr/inbox` deletes only that one. If the browser refuses to delete an entry, the Inbox retries it once, continues with the others and reports any persistent failure through `onError`. Toasts of `toast.success()` in the browser stay out of both.

`createQueue({ scope })` groups messages, and holds them while the person types, looks at another tab or has no connection. [More about queues](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/flows.md#optional-features)

### Limits

- From the server, a title longer than 240 characters or a description longer than 480 is cut with `…`. A duration can be `Infinity`, which stays until someone closes it. IDs have up to 64 characters, without spaces.
- `metadata` takes up to 12 plain values, with texts of up to 160 characters. No callbacks, JSX or HTML.
- A message waits 30 seconds for its page. Change it with `createServer({ ttl })`, from 1 to 300 seconds.
- One message has room for 2,300 bytes, and a card for 1,760 characters of JSON. A larger card throws. A description that does not fit, as a long one in Chinese, is cut with `…`. Up to six wait at once, 3,200 bytes in total. When they are full, sending returns `null` and your action goes on.
- In production, cookies are `Secure`, only for this host and `SameSite=Lax`, so the site needs HTTPS.

## Size

| A toast and its viewport | Minified | gzip |
| --- | ---: | ---: |
| **Sonner SSR (this revision)** | **26.6 kB** | **10.5 kB** |
| Sonner SSR 2.5.1 | 16.8 kB | 6.8 kB |
| React Toastify 11.0.5 | 31.1 kB | 9.5 kB |
| Sonner 2.0.8 | 34.3 kB | 9.8 kB |

Browser ESM with esbuild and code splitting, React excluded. In Next.js, the `Toaster` of `sonner-ssr/next` also receives the messages of the server, and both are 12.0 kB. The first card loads another 17.7 kB with its styles, after the page. A `Toaster` with `realtime` loads 20.4 kB, cards included. A bundler that writes a single file includes all of it from the start, about 31.6 kB in total. This measures download size only, not speed or features. [Method and full table](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/benchmark.md)

## When a message is missing

Delivery is best effort. Tabs share cookies, so usually the first one that is active shows the message. The browser needs JavaScript. See [Security](https://github.com/tonysantana1492/sonner-ssr/blob/main/SECURITY.md).

| You see | What to check |
| --- | --- |
| `toast from 'sonner-ssr' runs in the browser` | Server code imports it from `sonner-ssr/server` |
| `Set a random SONNER_SSR_SECRET of at least 32 bytes` | The server does not have the secret. Run `npx sonner-ssr init` on your computer, and add the variable in the settings of your host |
| `sonner-ssr/server works on the server` | A file with `'use client'` imports it. Use `toast` from `sonner-ssr` there |
| `the messages of the server need HTTPS` in the console | The page is open over plain HTTP, as with `next start` and the address of your computer in the network. Browsers accept these cookies only over HTTPS or on `localhost` |
| `Action not connected` on a button | Nothing is registered for its `value`. See [buttons that call your code](#buttons-that-call-your-code) |
| `401` from `/api/sonner-ssr/realtime` in the console | Nobody has signed in, or `auth` returned `null` |
| Realtime stops at once, without an error | The `sessionKey` of the `Toaster` is not the one that `auth` returns. In development the log of your server says so |
| Nothing after the redirect | `await` the call. Check the secret, the scope, the host, HTTPS and that less than 30 seconds passed |
| It shows only after a reload | The page did not render again. After a `fetch` to a Route Handler, call `router.refresh()` |
| Every message shows twice | `npx sonner-ssr doctor` says where. Mount one `Toaster`, and no `FlashReceiver` beside the one of `sonner-ssr/next` |
| `toast.send` on the server throws `Design too large for a cookie` or `Notification exceeds 2300 bytes` | Use [a template](#cards-that-do-not-fit-in-a-cookie) |
| The title and the description show without the design | The code of the cards did not load in five seconds. The page sends a `sonner-ssr:diagnostic` event. For the short form, `toast.send` validates the message and keeps its duration, sticky setting and `onClose`. The plain toast stays out of NotificationCenter and Inbox. A full document, an invalid message or an unavailable validator causes `toast.send` to reject |
| `async Client Component` in the console of `next dev`, or a page that never loads | A file with `'use client'` imports from `sonner-ssr/next`. Mount `Toaster` from `sonner-ssr` there, and `FlashReceiver` from `sonner-ssr/next` in the layout |
| A page became dynamic | `scope`, `secret` and `templates` read cookies on the server. Without them the page stays static |

A strict content security policy needs no option. When `style-src` refuses the `<style>` elements, the library adds the same styles from its code, which a policy allows. The browser still reports the refused element in the console. There the styles come after yours, so your own classes need a higher specificity or `!important`. An SVG icon is a `data:` image, and needs `img-src data:`.

## Compatibility

The main test suite uses Node 24, TypeScript 7.1.2, Next.js 16.5.3 App Router and React 19.3.1. See [CI](https://github.com/tonysantana1492/sonner-ssr/actions) for browser results per commit. Another check installs the package in new applications with Next.js 15.0, 15.5 and 16, under a strict content security policy. The demo exercises Node Server Actions and a separate Edge route handler for session writes. Next.js 16.5 flags its Edge runtime as deprecated. Prefer the default Node runtime for new projects. Hosted deployments, other versions and other Edge providers require separate validation.

Coming from 2.5.1 or older? The [changelog](https://github.com/tonysantana1492/sonner-ssr/blob/main/CHANGELOG.md) has a table with the old names and their replacements. `npx sonner-ssr@2.6.0 doctor` lists the old imports and components in your project, and the type check finds the rest.

### Tests

Components that use `toast` work in Vitest with jsdom without stubs. The package is ESM, so Jest needs `NODE_OPTIONS=--experimental-vm-modules`, or a mock of `sonner-ssr`.

## Run the playground

<details>
<summary>Run the editor and the Next.js demo from a checkout</summary>

[Open the hosted playground](https://tonysantana1492.github.io/sonner-ssr/playground.html) or run the live editor locally. From a checkout of this repository with dependencies installed, check out the website beside it and serve it on loopback.

```sh
git worktree add --detach ../sonner-ssr-pages origin/gh-pages
npm run build
npm run studio:live
```

For the standalone Studio file, run `node scripts/portable-studio.mjs` after the build. See [local vision setup](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/studio.md#local-vision-model).

### Next.js redirect demo

From the repository root, run `pnpm install --frozen-lockfile --ignore-scripts` with pnpm 12.23.0, export a random server secret and run `npm run demo`. For a production build run `npm run build:demo` then `npm run start:demo`. The demo installs the packed artifact in its own node_modules. It simulates one user and a session using short-lived browser cookies. To deploy, use a Node host with the repository root as working directory, build with `npm run build:demo`, set a private secret, enable HTTPS and start with `npm run start:demo`.

</details>

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), or pick a [good first issue](https://github.com/tonysantana1492/sonner-ssr/labels/good%20first%20issue). Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The independent renderer was inspired by [Sonner](https://github.com/emilkowalski/sonner) by Emil Kowalski.

---

<p align="center">
  <strong>Sonner SSR is a project by <a href="https://www.tonysantana.dev/">Tony Santana</a>.</strong><br>
  <sub>See more of my work at <a href="https://www.tonysantana.dev/">tonysantana.dev</a></sub>
</p>
