---
name: sonner-ssr
description: Use when adding, changing or fixing toasts or notifications in a project that uses or wants sonner-ssr, when a toast disappears after a redirect or a Server Action, when a long task needs live progress, undo, retry or approval buttons decided by the server, or when moving from sonner.
---

# Sonner SSR

Your server sends the notification, changes it while it is on the screen and hears the answer. Next.js App Router with React 19 gets signed-cookie messages that survive a redirect. Any other backend sends the same JSON.

The types in `node_modules/sonner-ssr/dist/*.d.ts` belong to the installed version. Where they differ from this page, the types win.

## Pick the message

| What happened | Use | From |
| --- | --- | --- |
| Something was saved, then a redirect | `toast.success(title, { redirect })` | `sonner-ssr/json/server` |
| The same, with a picture, link or button | `toast.send(document, { redirect })` | `sonner-ssr/json/server` |
| Something changed and the page stays | The same calls without `redirect` | `sonner-ssr/json/server` |
| Undo, or a button that calls a Server Action | `toast.send` with an action that has a `value`, and `registerActions` | `sonner-ssr/json/server`, `sonner-ssr/actions` |
| Work that takes more than a few seconds | `createJob`, `liveRoutes` and `LiveNotifications` | `sonner-ssr/live/server`, `sonner-ssr/live/client` |
| Only the browser knows, such as “Copied” | `toast.success(title)` | `sonner-ssr/sonner` |
| A document the browser already has, with no server button | `showNotification(document)` | `sonner-ssr/json/client` |
| Vue, Svelte, Angular or plain HTML | `<sonner-notifications>` | `sonner-ssr/web` |

## Set up Next.js

1. `npm install sonner-ssr`.
2. Mount one receiver in the shared root layout, a Server Component. This one shows every kind in the table, so remove any other `Toaster`, `Notifications` or `FlashReceiver`.

```tsx
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';
// inside <body>, after {children}
<Toaster />
```

3. Set `SONNER_SSR_SECRET` on the server: `openssl rand -hex 32`, the same value on every replica, never in Git and never `NEXT_PUBLIC_`. Without it, sending and the receiver both throw.
4. For live jobs, set `APP_ORIGIN` to the exact address people type, without a final slash: `http://localhost:3000` in development too. Behind `next start` or a proxy the request carries another address, and buttons would answer 403.

`npx sonner-ssr init` also installs and creates the secret, but it mounts `Notifications` from `sonner-ssr/next`, which supports global realtime via the realtime prop. Use the JSON receiver above for signed JSON designs. `npx sonner-ssr doctor` checks the setup.

For user-wide live notifications on a build with `sonner-ssr/realtime/server`, run `npx sonner-ssr init --realtime --dry-run` before installation. Connect auth in sonner.config.ts and run `npx sonner-ssr doctor --realtime`. Import notify from the configured server module, use the same tenant and user IDs for auth and delivery, and clear the receiver on logout. Never pass credentials as sessionKey. Multiple workers need a shared broker. Keep business commands on authorized job routes.

Coming from `sonner`: show the owner `npx sonner-ssr migrate --dry-run` first. It suggests `FlashReceiver`: mount the receiver above instead. Browser-only toasts keep their code and import `toast` from `sonner-ssr/sonner`. Move the ones that follow a save or a redirect to the server.

## After a redirect

```ts
'use server';
import { toast } from 'sonner-ssr/json/server';

export async function saveOrder(form: FormData) {
  await orders.save(form);
  await toast.success('Order saved', { redirect: '/orders' });
}
```

The `redirect` option replaces `redirect()` from Next.js, and nothing after it runs. Send only from Server Actions and Route Handlers, always with `await`, after the work succeeded. In a `try`, Next.js redirects throw: keep this line outside it. When the page stays where it is, leave `redirect` out: the message shows as soon as the action ends.

## A button that calls your server

Write the full document so the button is visible. In the short form, `{ type, title, actions }`, buttons stay hidden until the card is opened.

```ts
import { toast } from 'sonner-ssr/json/server';

// In the Server Action, after the order is archived:
revalidatePath('/orders');
await toast.send({
  version: 1,
  id: order.id, // UndoHandler reads it back.
  type: 'success',
  content: [
    { kind: 'title', text: 'Order deleted' },
    { kind: 'actions', items: [{ type: 'undo', label: 'Undo', value: 'undo-delete' }] },
  ],
  behavior: { duration: 10000 },
});
```

Mount the handler in the layout, because the row that was deleted is gone when Undo is pressed. Check in `restoreOrder` that this person may do it, and call `revalidatePath` there too. The id only arrives with messages sent by `toast.send`, not with `showNotification`.

```tsx
'use client';
import { useEffect } from 'react';
import { registerActions } from 'sonner-ssr/actions';
import { decodeNotification } from 'sonner-ssr/json';
import { restoreOrder } from './actions';

export function UndoHandler() {
  useEffect(() => registerActions({
    'undo-delete': async (event) => {
      const id = decodeNotification(event)?.id;
      if (id) await restoreOrder(id);
    },
  }), []);
  return null;
}
```

## Live jobs

Draw every state first. `on` says which event leads to which state. `$dismiss` closes the card.

```ts
// lib/import-job.ts
import { createJob, type LiveJob } from 'sonner-ssr/live/server';

const flow = {
  version: 1,
  initial: 'running',
  states: {
    running: {
      notification: {
        version: 1,
        type: 'info',
        content: [{ kind: 'title', text: 'Importing orders' }, { kind: 'progress', value: 0 }],
        behavior: { sticky: true },
      },
      on: { done: 'finished', fail: 'failed' },
    },
    failed: {
      notification: {
        version: 1,
        type: 'error',
        content: [
          { kind: 'title', text: 'The import failed' },
          { kind: 'actions', items: [
            { type: 'custom', label: 'Try again', value: 'retry', close: false },
            { type: 'custom', label: 'Dismiss', value: 'dismiss', close: false },
          ] },
        ],
        behavior: { sticky: true },
      },
      on: { retry: 'running', dismiss: '$dismiss' },
    },
    finished: {
      notification: { version: 1, type: 'success', content: [{ kind: 'title', text: 'Orders imported' }] },
      on: {},
    },
  },
};

type Entry = { job: LiveJob; file: File };
// Next.js can load this module twice, once for actions and once for routes. They must share the jobs.
const shared = globalThis as typeof globalThis & { imports?: Map<string, Entry> };
export const imports = (shared.imports ??= new Map());

export function startImportJob(userId: string, file: File) {
  if (imports.get(userId)?.job.snapshot().state === 'running') return false;
  const entry = { job: createJob(flow), file };
  imports.set(userId, entry);
  void runImport(userId, entry); // It goes on after the Server Action has answered.
  return true;
}
export async function runImport(userId: string, { job, file }: Entry) {
  try {
    await importOrders(userId, file, (percent) => job.progress(Math.round(percent)));
  } catch (error) {
    console.error(error);
    return void job.send('fail');
  }
  job.send('done'); // Or job.send('done', document) to say how many.
}
```

```ts
// app/api/import/route.ts
import { liveRoutes } from 'sonner-ssr/live/server';
import { imports, runImport } from '../../../lib/import-job';

export const dynamic = 'force-dynamic';
export const { GET, POST } = liveRoutes({
  origin: process.env.APP_ORIGIN, // The public address, without a final slash.
  async resolve() {
    const user = await currentUser(); // From the session, never from the request body.
    return imports.get(user.id)?.job ?? null;
  },
  async handle(request, event) {
    const user = await currentUser();
    const entry = imports.get(user.id);
    // The card changes after this function returns, so start the work on the next tick.
    if (event === 'retry' && entry) setTimeout(() => void runImport(user.id, entry), 0);
  },
});
```

```tsx
// app/ImportProgress.tsx
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LiveNotifications } from 'sonner-ssr/live/client';
import { forgetImport } from './actions'; // imports.delete(user.id), if the id is still this one

export function ImportProgress({ jobId }: { jobId: string | null }) {
  const router = useRouter();
  // Removing LiveNotifications removes its card, so keep the last job on the page.
  const [shown, setShown] = useState(jobId);
  if (jobId && jobId !== shown) setShown(jobId);
  if (!shown) return null;
  return (
    <LiveNotifications
      url={'/api/import?job=' + shown}
      onFrame={(frame) => {
        if (!frame.done) return;
        void forgetImport(frame.id); // Seen, so a reload does not show it again.
        router.refresh(); // Show what the job changed.
      }}
    />
  );
}
```

```tsx
// In the layout, a Server Component: <ImportProgress jobId={await currentImport()} />
import { connection } from 'next/server';

async function currentImport() {
  await connection(); // Never prerender this.
  const user = await currentUserOrNull(); // The layout must also work signed out.
  return (user && imports.get(user.id)?.job.snapshot().id) ?? null;
}
```

After starting a job, call `revalidatePath('/', 'layout')` so the layout passes the new id down. A reload connects again and shows the latest state.

- Give a `custom` button in a job `close: false`. A final state, with an empty `on`, cannot have `custom` buttons.
- Never call `progress`, `send` or `update` inside `handle`. After the job is done they throw.
- The × of a card only closes it in that browser, so a card that waits for an answer returns on reload. Give it a button that leads to `$dismiss`, as above.
- Without a job, `resolve` answers 404 and the browser stops trying. Mount `LiveNotifications` only when there is one, and change its `url` for each new job.
- Jobs live in the memory of one long-running process. For serverless or several replicas, tell the owner and save each state with the third argument of `createJob`, `{ restore, save }`, and a real queue.

One title and a bar is enough? `const job = toast.live('Uploading')` from `sonner-ssr/live/server`, then `job.progress(40)`, `job.success('Uploaded')` or `job.error('Upload failed')`. Same route and same listener.

## Any other backend

```js
import 'sonner-ssr/web';
document.querySelector('sonner-notifications').show(documentFromYourServer);
```

For live updates set `host.src = '/events'`. The server sends frames as server-sent events: `{ id, seq, state, sentAt, done, notification }`, with `seq` going up by one each time.

## Design

A document has `version: 1`, a `type` (`success`, `info`, `warning`, `error`) and `content` blocks: `title`, `description`, `text`, `badge`, `icon`, `avatar`, `image`, `progress`, `row`, `column`, `divider`, `spacer`, `expandable`, `actions`. `behavior` takes `duration`, `sticky`, `closeButton`, `progress` (a countdown line), `vibrate`. `appearance` takes `position`, `theme`, `accent`, `background`, `foreground`, `radius`, `glow`, `limit` (how many show at once). Colours are `#rrggbb`. Cards go to `bottom-right` unless `position` says otherwise. Unknown fields are refused: check with `parseNotification` from `sonner-ssr/json`, or a whole flow with `parseFlow` from `sonner-ssr/flow`.

To make Android phones vibrate, add `haptics` to the `Toaster` or to `<sonner-notifications>`. It is off by default, and iPhone browsers cannot do it.

The owner can draw it and paste you the JSON: https://tonysantana1492.github.io/sonner-ssr/playground.html, or `#flow` for several steps. Keep pasted JSON exactly as it is.

## Common mistakes

| You see | Why |
| --- | --- |
| Nothing after the redirect | No `await`, no secret, two receivers, or more than 30 seconds passed |
| It shows only after a reload | The page was not rendered again: call `router.refresh()` |
| `toast.send` returns `null` | The cookies are full: 2,300 bytes for one message, 6 waiting. Use a template or `showNotification` |
| A button in a live card does nothing, and the route answers 403 | `APP_ORIGIN` is missing, or is not the address in the browser |
| A button answers 409 | `handle` threw, or the card had already changed |
| The live card does not move | A proxy holds the stream back. Turn off buffering for that route |

Messages are signed, not hidden. Send nothing private. Do the important work first: a message can get lost, the work must not.

## Before you finish

Run the type check and the build, then open the page and watch each message appear, press each button and reload during a job. Tell the owner which variables to set and where to press. If the job takes a file, mention that Server Actions accept 1 MB unless `experimental.serverActions.bodySizeLimit` is raised.

More: https://tonysantana1492.github.io/sonner-ssr/docs/index.html
