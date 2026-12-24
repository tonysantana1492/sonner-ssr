# User-wide realtime notifications

One authenticated SSE connection per mounted receiver (normally one per browser tab) carries all the user's notifications, independent of the page or task. No polling, socket server or runtime dependency is required. This is separate from the signed redirect transport and individual live job routes.

## Next.js App Router

In the authenticated shared layout, replace the existing notification host with the JSON Next Toaster. Keep only one host.

```tsx
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';

// Inside the authenticated layout:
<Toaster realtime />
```

Create `app/api/sonner-ssr/realtime/route.ts` once:

```ts
import { notifications } from 'sonner-ssr/realtime/server';
import { authenticatedUser } from '@/lib/auth'; // Your existing authentication helper

export const { GET } = notifications.routes({
  async authorize(request) {
    const user = await authenticatedUser(request);
    return user ? JSON.stringify([user.tenantId, user.id]) : null;
  },
});
```

Use your actual session implementation. The recipient is derived server-side; the browser does not supply a user ID. Use the identical unambiguous tenant/user key when sending. In a single-tenant application the trusted user ID alone is sufficient.

From a server action, webhook handler or background worker in the same runtime:

```ts
import { notifications } from 'sonner-ssr/realtime/server';

await notifications.send(recipient, {
  type: 'success',
  title: 'Your report is ready',
});
```

Use `<Toaster realtime={{ url: '/api/notifications', sessionKey }} />` for a custom same-origin endpoint or an opaque session version. Never put tokens or secrets in that prop. Unmount the receiver immediately at logout and remount with a different key on account changes. A public layout should enable realtime only while authenticated.

## Long-running updates

```ts
const card = await notifications.start(recipient, {
  type: 'info', title: 'Preparing report', behavior: { sticky: true },
});
await card.update({ type: 'info', title: 'Uploading report', behavior: { sticky: true } });
await card.finish({ type: 'success', title: 'Report ready' });
// Or await card.dismiss() to close it.
```

Each call sends a full validated snapshot with the same ID and an increasing sequence. Calls on one handle are serialized. For a cross-process worker, use a shared broker and one authoritative writer per notification. Advanced publishers can use `notifications.publish(recipient, frame)` with their own stable IDs, sequence and state. Native links, copy and other local actions are supported; custom business actions must still use the authorized per-job flow routes in [flows.md](flows.md). This global endpoint is read-only.

## React (without Next.js)

```tsx
import 'sonner-ssr/presets.css';
import { RealtimeToaster } from 'sonner-ssr/realtime/client';

<RealtimeToaster />
```

If you already mount `JsonHost`, add only `<RealtimeNotifications />` from the same entry. Both accept an optional `url` and opaque `sessionKey`. For a non-React client integration, use the standalone Web Component.

## Vue, Svelte, Angular and HTML

Import `sonner-ssr/web` once in the browser entry and mount:

```html
<sonner-notifications realtime></sonner-notifications>
```

The default endpoint is `/api/sonner-ssr/realtime`. Override it with the `src` attribute. Vue and Angular require the existing custom-element configuration described in [web.md](web.md). The connection automatically closes when the element is removed. Remount the element on account changes; do not keep an old user's receiver mounted. Without `realtime`, `src` retains its original single-job semantics.

## Backend outside Next.js

Node frameworks that adapt Fetch Request/Response can mount `notifications.routes({ authorize }).GET` on the default path (or a custom same-origin path) using their usual streaming response adapter. Do not buffer or collect the response body. The default broker is scoped to one JavaScript runtime.

PHP, Python, Java, Go and other servers can implement the same wire protocol: authenticate the connection using your existing session, subscribe the trusted recipient to your application's event bus and return an unbuffered SSE response with `Content-Type: text/event-stream` and `Cache-Control: private, no-store, no-transform`. Send one UTF-8 data line followed by a blank line for each event:

```text
data: {"id":"rt_123","seq":1,"state":"message","sentAt":1797753600000,"done":true,"notification":{"version":1,"type":"success","content":[{"kind":"title","text":"Report ready"}]}}

```

A terminal frame closes a card's lifecycle, not the global stream. Heartbeats are SSE comments. Reusing an ID with an increasing sequence updates the same card; `done:true, notification:null` dismisses it. Use globally unique IDs, and authorize the recipient on every connection. Keep credentials on the backend; put the SSE endpoint behind the application's same-origin reverse proxy.

## Multiple processes and serverless

The default memory broker is useful for development and a single long-lived process. It cannot connect Next.js serverless invocations or independent workers by itself. Configure a distributed broker once and import that same configured instance everywhere instead of the default singleton:

```ts
import { createRealtime, redisBroker } from 'sonner-ssr/realtime/server';
import { publisher, subscriber } from './redis'; // Connected node-redis clients; dedicated subscriber

export const notifications = createRealtime(redisBroker(publisher, subscriber, console.error));
```

Use your own `RealtimeBroker` implementation for other message buses. With Redis or an equivalent broker, the publisher and SSE gateway share the same channel namespace. Configure Redis authentication, isolation and a trusted application-wide namespace/environment; separate applications should not share the same broker namespace.

The route sends keepalive comments every 15 seconds and ends connections after 60 seconds by default (configurable 1–300 seconds via `maxConnectionMs`) so reconnects recheck the session. Adapt this to host streaming duration limits. Receivers use existing bounded EventSource retry logic. Slow clients are disconnected rather than buffering an unlimited queue. The application must apply its own rate and connection limits and revoke sessions. A stream already authorized can remain open until its configured expiration; immediate client-side logout requires unmounting it.

Delivery is **best effort to currently connected clients**, not a persistent inbox or exactly-once delivery. Offline messages, subscribe/reconnect gaps and broker failures may lose events. Redis pub/sub does not replay. Use application-owned durable storage and a replay-capable gateway when every event must be delivered. `send` confirms publication, not that a browser displayed it; use your existing job protocol for business acknowledgments. Static hosting alone cannot run the SSE server.
