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
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16">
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
    <td align="center" valign="top" width="33%"><h3>7.6 kB</h3><sub>gzip for <code>toast</code> and <code>Toaster</code></sub></td>
    <td align="center" valign="top" width="33%"><h3>0</h3><sub>required runtime dependencies</sub></td>
    <td align="center" valign="top" width="33%"><h3>Any backend</h3><sub>that can answer with JSON</sub></td>
  </tr>
</table>

## Quick start

From a Next.js 16 App Router project with React 19:

```sh
npx sonner-ssr init
```

This installs the package, adds one receiver to your layout and creates a local signing secret. Restart Next.js, then send a message from any Server Action. It waits for the next page and shows there.

```ts
'use server';
import { toast } from 'sonner-ssr/server';

export async function save(form: FormData) {
  await updateProfile(form);
  await toast.success('Profile saved', { redirect: '/profile' });
}
```

> [!TIP]
> No install needed to try it: the [playground](https://tonysantana1492.github.io/sonner-ssr/playground.html) sends, changes and takes back messages in your browser, then gives you the code.

Prefer to do it by hand, or not using Next.js? See [Install](#install) and [Vue, Svelte, Angular and plain HTML](#vue-svelte-angular-and-plain-html).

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

## Whatever your server needs to say

<p align="center">
  <a href="https://tonysantana1492.github.io/sonner-ssr/playground.html"><img src="docs/assets/cards.webp" width="900" alt="A wall of notifications: status messages, progress, photos, a courier map, boarding details, approvals and custom designs"></a>
</p>

- 🔁 **Messages that survive a redirect.** Save, redirect, and the next page shows the message. Signed, short-lived cookies carry it. [Redirects](#redirects-and-async-work)
- 📡 **Live jobs on one card.** Update, fail, retry or cancel the same notification over SSE or WebSockets. [Live notifications](#live-notifications-and-flows)
- 🎨 **Designs as JSON.** Images, avatars, progress, columns and buttons in a validated document that any backend can send. [JSON notifications](#server-designed-json-notifications)
- 💬 **Answers that come back.** Reply, approve or fill in a form from the notification. [Agents, forms and Inbox](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/agents.md)
- ✨ **Motion included.** State changes animate by default. [Motion](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/motion.md)
- 🤖 **Ready for AI agents.** Install the skill, or let an agent design and validate flows through MCP. [Set up with AI](#let-your-ai-do-it)

<p align="center">
  <img src="docs/assets/answers.webp" width="900" alt="Notifications with Reply, Approve, Accept, Call back and star rating controls">
</p>

## Choose your integration

| What you need | Start here |
| --- | --- |
| React toasts, promises, custom JSX and keyboard controls | [React renderer](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/renderer-2.2.md) · `sonner-ssr/sonner` |
| Next.js Server Actions, signed cookies, redirects and form results | [Next.js setup](#manual-setup) · `sonner-ssr/next` |
| Vue, Svelte, Angular or plain HTML | [Web Component](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/web.md) · `sonner-ssr/web` |
| JSON from any backend, including icons, avatars and expandable actions | [Notification schema](#server-designed-json-notifications) · [Backend examples](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/examples/backends/README.md) |
| Live jobs, retries and cancellation over SSE or WebSockets | [Flows and transport](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flows.md) · `sonner-ssr/live/server` |
| Smart queues, offline recovery, cross-tab deduplication, Redis and delivery channels | [Optional features](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flows.md#optional-features) |
| CSS variables or JSON design tokens | [Theme matching](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/themes.md) · `sonner-ssr/theme` |
| Animated state changes for JSON notifications | [Motion](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/motion.md) · on by default |
| Client updates, session history and diagnostics | [Notification center](#updating-a-client-toast) · `sonner-ssr/devtools` |

## Size

| A toast and its viewport | Minified | gzip |
| --- | ---: | ---: |
| **Sonner SSR** (`main`, unreleased) | **19.0 kB** | **7.6 kB** |
| Sonner SSR 2.5.1 | 16.8 kB | 6.8 kB |
| React Toastify 11.0.5 | 31.1 kB | 9.5 kB |
| Sonner 2.0.8 | 34.3 kB | 9.8 kB |

Browser ESM with esbuild and code splitting, React excluded. A `Toaster` with `realtime` loads another 18.1 kB after the page, with the cards and their styles. This measures download size only, not speed or feature parity. [Method and full table](https://github.com/tonysantana1492/sonner-ssr/blob/main/docs/benchmark.md)

## Install

[Documentation](https://tonysantana1492.github.io/sonner-ssr/docs/) · [Interactive playground](https://tonysantana1492.github.io/sonner-ssr/playground.html)

From a Next.js 16 App Router project with React 19, run automatic setup.

```sh
npx sonner-ssr init
```

This installs the library, configures a shared server layout and generates a local signing secret if missing. Restart Next.js. Set a private secret separately in production and share it across replicas.

Coming from Sonner? Preview with `npx sonner-ssr migrate --dry-run`, then run `npx sonner-ssr migrate`. It moves every import of `sonner` in the project, with the `Toaster` of shadcn/ui, and your theme stays. Review reported redirects, custom wrappers and 1.x bootstrap code manually. Run `npx sonner-ssr doctor` to check package versions, the secret and possible duplicate receivers. These checks inspect conventional layouts and named JSX tags under app or src/app.

### Manual setup

```sh
npm install sonner-ssr
```

The renderer has no runtime dependencies beyond your framework peers. [Copy setup or migration instructions for your agent](https://tonysantana1492.github.io/sonner-ssr/docs/set-up-with-ai.html).

For signed redirects, generate a secret once.

```sh
openssl rand -hex 32
```

Save the random output as `SONNER_SSR_SECRET` in your server environment. Keep it consistent across replicas and private. Never prefix it with `NEXT_PUBLIC_` or pass it to a client component.

Add one component to a shared layout. Static pages stay static.

```tsx
// app/layout.tsx
import { Toaster } from 'sonner-ssr/next';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster richColors closeButton defaults={{ error: { duration: 8000 } }} />
      </body>
    </html>
  );
}
```

Already have a client toaster? Switch its import and all client toast calls to `sonner-ssr/sonner`, then put `<FlashReceiver />` from `sonner-ssr/next` after it in the server layout. Use only one of these two setups.

Write before redirecting. This example uses a public message suitable for anyone sharing the same browser.

```ts
// app/actions.ts
'use server';
import { toast } from 'sonner-ssr/server';

export async function finishTutorial() {
  await toast.success('Tutorial complete', { redirect: '/dashboard' });
}
```

Attach the action to a form with `<form action={finishTutorial}><button type="submit">Finish</button></form>`. The receiver reads the cookie in the browser, so the layout and its pages can stay static. It expires each cookie before handing the message to your adapter. With a [scope](#redirects-and-async-work), the server verifies the message first, and that makes the page dynamic.

## Vue, Svelte, Angular and plain HTML

Import `sonner-ssr/web` in your client and render `<sonner-notifications></sonner-notifications>`. The standalone Web Component includes styles and JSON validation. It works without React or Next.js. Any HTTP backend can return JSON.

```js
import 'sonner-ssr/web';
const host = document.querySelector('sonner-notifications');
host.show({ version: 1, type: 'success', content: [{ kind: 'title', text: 'Saved' }] });
```

Use `host.src = '/api/jobs/receipt'` for server-sent events and action POSTs, or pass WebSocket messages to `host.receive(message.data)`. For plain HTML, serve `dist/web.js` as a browser module. [Framework examples and protocol](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/web.md)

### Themes and backend demos

To match your application automatically, import `themeNotification` from `sonner-ssr/theme` and call `host.show(themeNotification(doc, host))`. [Supported CSS and JSON tokens](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/themes.md)

Try the [Python, PHP, Go and Laravel examples](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/examples/backends/README.md). Each serves the same Web Component with JSON, SSE progress and expandable actions. From the source checkout, run `npm run build` and `npm run example:backend -- python`, or download the [ready-to-run ZIP](https://tonysantana1492.github.io/sonner-ssr/backends.zip).

## Redirects and async work

```ts
await toast.redirect('/dashboard', { success: 'Saved' });

// Or run a mutation and redirect on success.
await toast.promise(saveProfile(), {
  success: 'Saved', error: 'Could not save', redirect: '/profile',
});
```

Use local paths starting with a single slash. The promise helper returns the operation result when no redirect is requested. It queues a failure message and rethrows ordinary errors. Handle expected failures in your action so a response reaches the browser. Next.js control-flow errors propagate. Use `sonner-ssr/actions` for live loading indicators.

## Global realtime notifications (unreleased)

In a Next.js App Router project using this branch, run `npx sonner-ssr init --realtime`, connect your session in `sonner.config.ts`, then run `npx sonner-ssr doctor --realtime`. The generated route denies requests until you implement authentication. The CLI keeps one host and enables realtime on supported layouts.

```ts
import { notify } from './sonner.config';

await notify(userId).success('Report ready');
const job = await notify(userId).loading('Exporting');
await job.progress(60);
await job.success('Export complete');
```

For [optional Amazon SES email and SNS delivery](docs/aws.md), configure destinations and preferences once on the server. Then use the defaults or choose channels per call.

```ts
await notify(userId).via('realtime', 'email', 'sms').success('Report ready');
```

React and Next.js can use `<Toaster realtime />`. Vue, Svelte, Angular and HTML can use `<sonner-notifications realtime></sonner-notifications>`. All need an authenticated streaming endpoint. Use a verified public session version to share a connection across tabs.

[Setup, tenant isolation, groups, reconnection and brokers](docs/realtime.md). Memory replay is bounded and local to one runtime. For distributed deployments, use Redis Streams, PostgreSQL, your own broker or live-only Redis Pub/Sub.

## Live notifications and flows

Use React 19 with or without Next.js. Any backend can send the JSON documents and SSE frames over HTTP. See [other backends](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flows.md#other-backends) for the wire format. The Next.js cookie and Server Action helpers are optional.

[Flow designer](https://tonysantana1492.github.io/sonner-ssr/playground.html#flow) · [Integration guide](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flows.md) · [Export example](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flow.json)

In the playground, choose **Flow**. Start from an example, drag in blocks, and connect each button to the message that follows it. **Send it** plays the flow, and the file below the canvas is the JSON your server runs. A worker can update the same notification through an authorized SSE endpoint.

```ts
import { createJob } from 'sonner-ssr/live/server';
import flow from './flow.json';

const report = createJob(flow);
// Register the job for this task and owner before publishing updates.
report.progress(63);
report.send('complete');
```

The optional entries cover WebSocket delivery, smart queues, channel adapters, an AI design adapter and development diagnostics. The built-in job runs in a single process. See the guide for authorization and shared storage.

## Server-designed JSON notifications

<details>
<summary>Mount the receiver, send a JSON document and register templates</summary>

[Guide to your own designs](https://tonysantana1492.github.io/sonner-ssr/docs/your-own-design.html) · [Example](https://tonysantana1492.github.io/sonner-ssr/example.json) · [JSON Schema](https://tonysantana1492.github.io/sonner-ssr/notification.schema.json)

Mount the JSON receiver once in a shared server layout. It handles ordinary server messages too. Replace any previous Notifications or Studio receiver in that layout.

```tsx
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';

// Inside the layout after children
<Toaster />
```

In a Server Action use a downloaded file or construct the notification at runtime.

```ts
'use server';
import { toast } from 'sonner-ssr/json/server';
import notification from './notification.json';

export async function publish() {
  // Authenticate, authorize and publish first.
  await toast.send(notification, { redirect: '/projects' });
}

export async function confirm() {
  await toast.send({
    type: 'success',
    title: 'Published',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6" stroke="green" fill="none"/></svg>',
    actions: [
      { type: 'link', label: 'Open', url: '/projects' },
      { type: 'copy', label: 'Copy', value: 'https://example.com/projects' },
    ],
  }, { redirect: '/projects' });
}
```

Set `behavior.startExpanded` to `true` to show the `expanded` blocks immediately. The user can still collapse and reopen the card independently of the stack. The default is collapsed. Set `behavior.pauseOnExpand` to `false` to keep the timer running while open.

The full v1 format has ordered `content` and optional `expanded` blocks. Combine title, description, text, badge, icon, image, avatar, progress, divider, spacer, row, column, expandable and actions. Use `appearance` for preset, colors, radius, position and mobile overrides. Use `behavior` for duration, grouping, countdown, touch gestures and pause on expand. The schema is also exported as `sonner-ssr/notification.schema.json`. The runtime validates nesting, URLs, SVG and the 64 KiB JSON limit before rendering.

Use public data only. The transport signs messages but does not encrypt them. Direct designs use reserved metadata chunks (up to 1,760 UTF-16 code units before escaping). The entire serialized event must fit 2,300 bytes. The shared queue can still return null when full. For large designs or long SVG, register the same server-only template map in the layout and writer.

```ts
// notifications.ts
import { createJsonServer } from 'sonner-ssr/json/server';
import release from './release.json';
export const templates = { release };
export const { toast } = createJsonServer({ templates });
```

Mount `<Toaster templates={templates} />` from `sonner-ssr/json/next`. Templates stay on the server, so the pages of this layout are dynamic. In the Server Action call `await toast.template('release', { name: 'Ana', projectId: 42 }, { redirect: '/projects' })`. Only the template reference, variables and normal flash fields travel through the signed cookie. Use placeholders like `Hello {{name}}` and `/projects/{{projectId}}` in the file. URL variables are encoded as components. Missing variables are rejected.

For an action that returns state without redirecting, return the validated object from `parseNotification` in `sonner-ssr/json` and call `showNotification(result)` from `sonner-ssr/json/client` on the client. This uses the mounted JSON receiver and avoids the cookie size limit. A client-only app can mount `JsonHost` from the same client module.

Icons accept `{"url":"/logo.svg"}` or `{"svg":"<svg ...>...</svg>"}`. Inside an icon block put url or svg alongside kind. Use static shapes and presentation attributes. SVG is rendered as an image, with no inline markup injection. Scripts, embedded HTML, external references and style attributes are rejected. Allow data: images in your image CSP only if appropriate. Use trusted public image hosts. Never use URLs, custom handler IDs or values supplied by untrusted users without application-specific validation. Custom actions use the client registry described below.

</details>

## Design a notification

1. Open the [playground](https://tonysantana1492.github.io/sonner-ssr/playground.html) and start from an example.
2. Write on the card. Add a picture, buttons, a progress bar or more steps, and choose its colour, position, glow and close button.
3. Press **Send it** to see the real notification, then **Copy** the code for your server.

For a notification with several answers, choose [Flow](https://tonysantana1492.github.io/sonner-ssr/playground.html#flow) and connect the blocks. Agents can also use `npx sonner-ssr mcp` to design and validate flows. [Model and MCP setup](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flows.md)

## Presets

<details>
<summary>Give every message the same preset</summary>

To use a preset for every message, replace the layout toaster with this component. Import the optional stylesheet once.

```tsx
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/studio';

<Toaster preset="glass" theme="dark" position="bottom-right"
  mobile="top-center" grouping limit={3} radius={18} />
```

Presets include native, glass, solid, minimal, compact, outline, monochrome, progress, spotlight, pressjet and interactive. Grouping uses an 800 ms window. The interactive preset stays open until dismissed. Listen for the `sonner-ssr:open` event on window to connect the Open details button. Pass transport options via `server={{ scope }}`. Use the same scope on the writer.

</details>

## Vibrate the phone

Add `haptics` and a phone vibrates when a card arrives and when its news changes. A progress number that ticks stays quiet. Good news is short, an error is three long beats.

```tsx
<Toaster haptics />
```

It is off by default and works with the `Toaster` of `sonner-ssr/next`, `sonner-ssr/json/next` and `sonner-ssr/sonner`. In plain HTML write `<sonner-notifications haptics>`. One card can decide for itself: `behavior: { vibrate: true }` in a document, or `toast.error('Payment declined', { haptics: false })` in the browser.

It uses the [Vibration API](https://developer.mozilla.org/docs/Web/API/Navigator/vibrate), so it works in Chrome and other Chromium browsers on Android, once the person has touched the page. Safari does not offer vibration to web pages, so on an iPhone nothing happens. Never make it the only signal.

## Quick actions

<details>
<summary>Buttons, gestures, handlers and client updates</summary>

In Studio choose a template or enable Quick actions. Rearrange up to six buttons with drag and drop or the arrow controls. Tap the message, hold it or swipe down to expand. Swipe up to collapse or sideways to dismiss. Preview actions are simulated. The exported component executes the configured actions in your application.

```tsx
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/studio';

<Toaster preset="glass" quick={{
  id: 'published', layout: 'expandable', gestures: true, pause: true,
  actions: [
    { type: 'link', label: 'Open', value: '/project' },
    { type: 'copy', label: 'Copy', value: 'https://example.com/project', close: false },
    { type: 'share', label: 'Share', value: '/project' }
  ]
}} />
```

Send the matching ID from a Server Action. Only messages with matching metadata receive those controls.

```ts
await toast.success('Project published', { metadata: { studio: 'published' } });
```

Use `inline`, `icons`, `bottom` or `expandable` for layout. Set `progress` for a countdown, `sticky` for manual dismissal or `image` for a public thumbnail. Vibration depends on browser support. Sharing falls back to clipboard copy when native sharing is unavailable. Downloads depend on browser origin and response headers.

For application actions, use a client component with registered handlers. The action value selects the handler. For example, configure an undo button with value `undo-delete`.

```tsx
useEffect(() => registerActions({
  'undo-delete': async event => { await restoreItem(event.metadata?.itemId); }
}), []);
```

Import `registerActions` from `sonner-ssr/actions`. Implement restoreItem in your application. Authenticate and authorize every mutation on the server, check expiry and validate identifiers. Client events and stored history are untrusted. Never include secrets in share links or flash messages.

### Updating a client toast

```ts
import { toast } from 'sonner-ssr/actions';

const id = toast.loading('Publishing');
toast.progress(id, 'Publishing', 45);
toast.update(id, {
  type: 'success', title: 'Published',
  actions: [{ type: 'share', value: '/project', label: 'Share' }],
});
```

Supply progress from your own operation. Mount `NotificationCenter` from `sonner-ssr/center` in the shared layout before the Studio toaster to track Studio deliveries and client updates. Include the presets stylesheet. History defaults to memory. An optional user-specific `storageKey` enables sessionStorage in this tab. Clear it on sign-out. Pass the same `design` to replay the matching controls. History is local and does not synchronize across devices.

</details>

## Pick the delivery path

<details>
<summary>Compare the paths: form state, sessions, viewports and your own UI</summary>

| Situation | API | Trade-off |
| --- | --- | --- |
| Client click | `sonner-ssr/sonner` | No transport needed |
| Form stays on the same page | Return `createFlash()` and call `useFlash()` | No cookie or secret needed |
| Action or POST handler redirects | `await toast.success(...)` then `redirect()` in an action or return HTTP 303 in a POST handler | Short-lived browser cookie. Static pages stay static |
| Background worker or strict once-only requirement | Use a durable server queue | Outside this package's guarantees |

### Same-page form state

```tsx
// app/validate.ts
'use server';
import { createFlash, type Flash } from 'sonner-ssr';

export async function validate(_: Flash | null, form: FormData) {
  return String(form.get('name') ?? '').trim()
    ? createFlash('success', 'Ready')
    : createFlash('error', 'Enter a name');
}
```

```tsx
// app/form.tsx
'use client';
import { useActionState } from 'react';
import { useFlash } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import { validate } from './validate';

export function Editor() {
  const [state, action] = useActionState(validate, null);
  useFlash(state, sonnerAdapter());
  return <form action={action}><input name="name" /><button type="submit">Check</button></form>;
}
```

### Tenant and session binding

Derive `scope` from **trusted server-side** authentication on both sides of the redirect. Use the same stable, unambiguous value in the action and layout. Never take it from an unchecked form field. Set the scope for the destination session when logging in. Use generic messages for anonymous transitions.

```tsx
// In your server action, after authenticating and authorizing
const scope = JSON.stringify([tenant.id, session.id]);
const { toast } = createServer({ scope, ttl: 20 });
await toast.info('Changes saved', { toasterId: 'dashboard' });

// In the destination layout, derive scope again and render
<>
  <Toaster id="dashboard" />
  <FlashToaster scope={scope} />
</>
```

Import `createServer` from `sonner-ssr/server`. Scope is covered by the signature and stays server-side. A receiver with a scope reads cookies on the server, so its page is dynamic. The default scope is public, and the browser reads those messages by itself. Cookies are **readable**, including by other tabs and scripts on your origin. Only send non-sensitive display text.

### Community options

```tsx
import { FlashViewport } from 'sonner-ssr/sonner';
import { FlashToaster } from 'sonner-ssr/next';

export function Notifications() {
  return <>
    <FlashViewport closeButton closeButtonPosition="right"
      mobileBreakpoint={740} mobile={{ position: 'top-center', visibleToasts: 2 }} />
    <FlashToaster durations={{ error: 8000, success: 3000 }} dedupeMs={800} />
  </>;
}
```

FlashViewport switches the specified props at the configured breakpoint. The viewport uses mobileOffset up to 600px. Per-event duration overrides per-kind defaults. Content grouping is off by default. Within the configured window it compares type, title, description, metadata in insertion order and toaster ID. Separate submissions get separate delivery IDs.

### Your UI, translations and lifecycle hooks

In a Server Component call `const deliveries = await readFlashes()` from `sonner-ssr/server` or use `createServer({ scope }).read()`. Pass just these deliveries to a Client Component.

```tsx
'use client';
import { FlashReceiver } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import type { Delivery } from 'sonner-ssr/transport';

const labels: Record<string, string> = { 'settings.saved': 'Ajustes guardados' };
export function Receiver({ deliveries }: { deliveries: Delivery[] }) {
  return <FlashReceiver deliveries={deliveries}
    adapter={sonnerAdapter({ translate: key => labels[key] ?? key })}
    onEvent={(event, status) => console.debug(status, event.type)} />;
}
```

For public messages, leave `deliveries` out: the receiver reads them in the browser and the page stays static. In development pass `secure={false}`, because cookies have no `__Host-` prefix there.

Any synchronous `(event: Flash) => void` can replace the adapter. Render strings as text. Hooks report delivery to the adapter or suppression as a duplicate. They do not observe unrelated Sonner calls, animation completion or actual user attention.

</details>

## API and limits

<details>
<summary>Exports, sizes and defaults</summary>

| Export | Contract |
| --- | --- |
| `sonner-ssr` or `/core` | `createFlash(type, title, options?, ttlSeconds?)`, `isFlash(value, now?)`, plain types. No React dependency. |
| `/transport` | `createTransport({ secret, scope, ttl?, secure? })` returns async `write(jar, type, title, options?)` and `read(jar)`. Cookie jars must expose pending writes through getAll. |
| `/server` | `createServer(config?)`, `readFlashes()`, `toast.success/error/info/warning(title, options?)` resolving to the toast ID or null if full. Next.js only. |
| `/next` | `Notifications` mounts the viewport and receiver. `FlashToaster` alone accepts server config, durations and dedupeMs. |
| `/client` | `FlashReceiver`, `useFlash(event, adapter, options?)` and `createInbox()` for manual consumption. |
| `/sonner` | `toast`, `Toaster`, `useSonner`, `sonnerAdapter`, `SonnerReceiver` and optional `FlashViewport`. |

- Titles up to 240 JS string units, descriptions up to 480. Duration 1–120,000 ms. IDs and toaster IDs use letters, digits, underscores or hyphens, up to 64 characters.
- Metadata accepts up to 12 scalar entries with identifier keys. Strings are limited to 160 characters. No callbacks, JSX, nested objects or HTML rendering.
- TTL defaults to 30 seconds, range 1–300. Each request sees up to six pending flash cookies and a 3,200-byte aggregate budget. A full queue returns null, so the business action can still redirect. Individual messages over 2,300 serialized UTF-8 bytes throw RangeError. Parallel HTTP responses cannot coordinate this limit. Avoid large batches.
- Client deduplication stores up to 128 keys per receiver. The grouping window is 0–60,000 ms. For action state use fresh IDs for separate submissions.
- Production defaults to Secure, host-only cookies with Path=/ and SameSite=Lax. Use HTTPS. Custom transport defaults to secure even in development.

</details>

## Delivery, caching and troubleshooting

<details>
<summary>What delivery guarantees, and what to check when a message is missing</summary>

Delivery is best effort. Each event gets its own cookie. Tabs share cookies. Usually the first active receiver consumes the event. Concurrent tabs can race, and a failed adapter can lose a consumed message. Expired and invalid messages are ignored. The adapter needs browser JavaScript. Cookies can be replayed until expiry. See [Security](SECURITY.md).

- **Missing toast** — mount one viewport before the receiver, check the same host, secret, scope, HTTPS and expiry on both requests. Await the write before redirecting. Only write inside Server Actions or Route Handlers.
- **Static and dynamic pages** — public messages keep a page static. A `scope`, a `secret` of its own or JSON `templates` on the receiver read cookies on the server and make it dynamic. The receiver looks for messages when the page loads, when the address changes and when an action ends. After a background fetch to a Route Handler, call router.refresh(). Do not cache personalized results.
- **Two messages** — use a single receiver. Keep the viewport mounted across navigation. Repeated text may represent distinct actions. Enable dedupeMs only where grouping is desirable.
- **Strict CSP** — the bridge emits no script tags. Your framework and renderer still control their own script and style policy.

</details>

## Compatibility

The main test suite uses Node 24, TypeScript 7.0.2, Next.js 16.5.3 App Router and React 19.3.1. See [CI](https://github.com/tonysantana1492/sonner-ssr/actions) for browser results per commit. The demo exercises Node Server Actions and a separate Edge route handler for session writes. Next.js 16.5 flags its Edge runtime as deprecated. Prefer the default Node runtime for new projects. Hosted deployments, other versions and other Edge providers require separate validation.

## Upgrading to 2.2

<details>
<summary>Moving from the external Sonner package</summary>

The `sonner-ssr/sonner` path now exposes our own client renderer. It does not share a store with the external Sonner package. `npx sonner-ssr migrate` updates the viewport, the publishers and the shadcn/ui wrapper. Remove the old dependency once no imports remain. Review custom Sonner APIs before migrating. For example, the client promise helper returns the operation result and rethrows failures.

[Renderer options and regression report](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/renderer-2.2.md)

The React client entry supports Sonner 2.0.8 method names, custom JSX, action and cancel buttons, per-toast positions, class slots, swipe directions and keyboard shortcuts. The global viewport follows an open modal so its polite live region stays accessible. Use `hotkey={[]}` to disable Alt+T.

The theme variables of Sonner work here, such as `--normal-bg`, `--normal-text`, `--normal-border`, `--border-radius` and `--success-bg`. An update by id keeps what it does not mention. Pass `replace: true` to start clean. `onDismiss` runs when the toast is closed or dismissed, not when its action or cancel button is pressed.

`toast.promise` returns an awaitable handle with `.id` and `.unwrap()`. Dismissal callbacks receive the toast object. `toast.getHistory()` keeps the last 100 ID, type and text summaries and excludes JSX and callbacks. Use `toast.getToasts()` for full active entries. Stacks start collapsed. Hover or tap to open them. Set `expand={true}` to keep the visible stack open. Mouse drags select text.

</details>

## Migrating from 1.x

Replace the old `Toaster`, client `toast` and `useSonner` imports with imports from `sonner-ssr/sonner`. Remove `ToasterServerRegister`, bundled styles and references to `self.__toasts`. Add the server receiver and move redirect notifications to awaited calls from `/server`. Version 2 ships ESM only. See [changelog](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/CHANGELOG.md) and [contributing](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/CONTRIBUTING.md).

## Run the playground

<details>
<summary>Run the editor and the Next.js demo from a checkout</summary>

[Open the hosted playground](https://tonysantana1492.github.io/sonner-ssr/playground.html) or run the live editor locally. From a checkout of this repository with dependencies installed, check out the website beside it and serve it on loopback.

```sh
git worktree add --detach ../sonner-ssr-pages origin/gh-pages
npm run build
npm run studio:live
```

For the standalone Studio file, run `node scripts/portable-studio.mjs` after the build. See [local vision setup](https://github.com/tonysantana1492/sonner-ssr/blob/v2.5.1/docs/flows.md#local-vision-and-visual-regression-checks).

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
