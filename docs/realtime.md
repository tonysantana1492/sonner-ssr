# Realtime notifications

Send multiple notifications and progress updates over one authenticated server-sent event (SSE) stream. Each recipient can have several tasks in flight. Use [live jobs](flows.md) when a button must run a business operation on your server.

## Next.js App Router

From your application root, preview the changes and run setup.

```sh
npx sonner-ssr init --realtime --dry-run
npx sonner-ssr init --realtime
```

The CLI adds `realtime` to the `Toaster` of your layout, sets up the existing flash secret if missing, creates `sonner.config.ts` and adds `app/api/sonner-ssr/realtime/route.ts`. It also supports `src/app` and JavaScript layouts. It leaves existing config and route contents intact. It follows the `Toaster` of shadcn/ui to its wrapper, which must pass its props on. Review other wrappers and layouts it cannot identify.

**Connect your session.** The generated callback returns null until you edit it. Derive the recipient from a verified session, never query parameters. Here `getSession` is your application's server-side function.

```ts
// sonner.config.ts
import { defineConfig } from 'sonner-ssr/realtime';
import { getSession } from './lib/session';

export const notifications = defineConfig({
  async auth(request) {
    const session = await getSession(request);
    return session ? session.userId : null;
  },
});
export const notify = notifications.notify;
```

Run `npx sonner-ssr doctor --realtime` to check the local package, layout, endpoint, config and unedited auth stub. These are static checks. Verify real sessions on the running site. Keep the receiver inside the authenticated UI. If the layout is public, enable it only while signed in and remount on login.

By hand, add `realtime` to the `Toaster` of `sonner-ssr/next` that you already have, and write `export const GET = notifications.GET` in the route. Messages after a redirect also need the [secret](../README.md#quick-start). An app that only uses realtime does not, and can mount the [Toaster of `sonner-ssr`](#react-and-other-clients).

## Send, update and dismiss

```ts
import { notify } from './sonner.config';

await notify(userId).success('Report ready');
await notify([userA, userB]).info('New document available');

const reportJob = await notify(userId).loading('Generating PDF');
try {
  await reportJob.progress(25);
  await generateReport();
} catch (error) {
  await reportJob.error('Could not generate PDF');
  throw error;
}
await reportJob.success('PDF ready');
```

`success` is outside the `try`. Inside it, a failure of the delivery would tell the person that the report failed.

If a group send cannot reach someone, the others still get it. The call rejects with an `AggregateError`, and each `ChannelError` in `.errors` names its `recipient`. Send again to those recipients only. A send to one recipient rejects with the error of the broker. When `loading` rejects, the cards that did arrive are dismissed.

The returned handle supports `progress`, `update`, `finish`, `success`, `error` and `dismiss`. Keep one writer per handle. Each `send` is a new card, whatever the `id` of its document. Updates are serialized and the last state closes the card lifecycle. For custom designs, use `notify(userId).send(doc)` or `notifications.start(userId, doc)`. Local quick actions work. Custom business actions require authorization through [live job routes](flows.md). Global SSE uses GET only.

**Import `notify` from your `sonner.config` everywhere.** It knows your broker and your users, and the package has no other one. Never expose it as an unauthenticated server action.

## Optional email, SMS and mobile push

[Configure SES and SNS](aws.md) on the server to enable `notify(userId).via('realtime', 'email', 'sms').success('Report ready')` or set defaults. The browser needs no AWS settings. Only terminal job messages use external channels. Handle errors from the final send separately from errors in the underlying task to avoid sending a second result after partial delivery.

## Appearance

A message without `appearance` looks like the other toasts of its `Toaster`: the same theme variables, rich colors, position and icons. A running job shows the loading icon. Give one message its own design with `appearance` in the card, or all of them with `appearance` on the `Toaster`:

```tsx
<Toaster realtime appearance={{ preset: 'glass' }} />
```

The Web Component keeps the design of the JSON cards.

## Tenants, groups and sessions

Use structured tenant and user IDs on both sides. Provide authorized directory lookups for groups and organizations. They must check the caller's permissions and return only allowed recipients. The list is deduplicated and resolved when a notification starts. Stop an ongoing task if its audience changes.

```ts
import { defineConfig } from 'sonner-ssr/realtime';

export const notifications = defineConfig({
  async auth(request) {
    const session = await getSession(request);
    if (!session) return null;
    return { tenantId: session.tenantId, userId: session.userId, sessionKey: session.publicVersion };
  },
  organization: (organizationId) => authorizedOrganizationMembers(organizationId),
  group: (groupId) => authorizedGroupMembers(groupId),
});

await notifications.notify({ tenantId, userId }).info('New document');
await notifications.notify.organization(tenantId).warning('Maintenance tonight');
await notifications.notify.group(teamId).success('Export ready');
```

Use an opaque, **non-secret** session version unique to each login and tenant to share a connection between tabs. Never use an access token, cookie, session credential or raw user ID. The version is visible in the URL and browser channel name. Supply the same version in `auth` and `<Toaster realtime={{ sessionKey: publicVersion }} />`. When the page has one and `auth` returns none or another, the server ends the stream and the page stops. In development the log of your server says why, once. The server checks the current session for each joining tab. Web Locks elects one tab. BroadcastChannel forwards frames and the latest cursor. Another tab takes over when the leader closes. Without the version or supported browser APIs, use one stream per mounted receiver.

On sign-out, revoke the application session first. Then call `notifications.invalidate(recipient)`. Every connected page of that recipient, on all devices, asks `auth` again at once. The ones whose session ended clear their cards and stop, and the others come back. With memory, Redis Streams or PostgreSQL they lose no messages. Redis Pub/Sub stores nothing, so a message sent in that instant can be lost. This does not revoke application credentials. For local sign-out, unmount or change the receiver key. `disconnectRealtime()` from `sonner-ssr` clears all realtime receivers in this window and their sharing peers, the lists of `NotificationCenter`, every Inbox and the messages that a queue kept in this browser. Remount to reconnect. Web clients can dispatch `window.dispatchEvent(new Event('sonner-ssr:logout'))`, which reaches the receivers, Inboxes and queues that are on the page. For an Inbox that is not there, call `clearInbox(scope)`.

The server calls `auth(request)` on connect and every 15 seconds by default. The original request still has its initial cookies. Check current revocation state in your session store. A stateless token check alone cannot detect a later logout. The server rotates the connection after 60 seconds to obtain fresh credentials. The page opens the next connection before the current one closes, so no message falls in between. A page that was connected keeps trying after an outage, at most every 38 seconds, and at once when the network returns or the tab becomes visible. It also replaces a connection that stays open but silent, as after a computer sleeps. Configure `revalidateMs` and `maxConnectionMs` from 1000 to 300000 ms. Match hosting limits, disable proxy buffering, and enforce your application's connection and rate limits.

**Serve the site over HTTP/2 or newer.** With HTTP/1.1 a browser opens [six connections per site](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) across all its tabs, and each stream holds one. A few open tabs then block every other request. HTTP/2 shares one connection, 100 streams by default. Most hosts and CDNs enable it with HTTPS. Check that your own proxy does. Run `curl -sI -o /dev/null -w '%{http_version}\n' https://app.example.org`: it should print 2 or 3. If you must stay on HTTP/1.1, use a [session version](#tenants-groups-and-sessions) so the tabs share one stream.

## React and other clients

```tsx
import { Toaster } from 'sonner-ssr';

<Toaster realtime />
```

To change the endpoint, write `realtime={{ url: '/api/notifications' }}`. It must be on the same origin. `sessionKey` goes there too.

Vue, Svelte, Angular and HTML use the existing [Web Component](web.md). Import `sonner-ssr/web` once and mount:

```html
<sonner-notifications realtime></sonner-notifications>
```

Optional attributes are `src` and `session-key`. Remove the element on logout. Without `realtime`, `src` keeps its single-job behavior. The standalone web bundle includes the transport. In React, the code of realtime loads after the page, and only with `realtime`. Bundlers that write a single file include it from the start.

A page without a signed-in person gets a `401`, which the browser writes in its console. It is harmless. To avoid it, turn `realtime` on only for people who have signed in.

## Brokers and recovery

| Broker | Setup | Recovery window |
| --- | --- | --- |
| Memory | Default, one runtime | 64 frames per recipient, two minutes, 8 MiB estimated serialized data across recipients |
| Redis Pub/Sub | Connected publisher and dedicated subscriber | None. A message sent while a page is offline or reconnects after a failure is lost |
| Redis Streams | Connected command client and dedicated subscriber | 128 frames per recipient, key expires after five idle minutes |
| PostgreSQL | Query client, dedicated LISTEN connection and migration | 64 frames per recipient, ignored after five idle minutes |
| Custom | Implement RealtimeBroker | Depends on adapter |

The window counts frames, not cards, and each step of a progress is one. A page that was away while a job sent more than that gets a `reset`, clears its cards and shows what is still stored. Send progress when it changes something for the person, not for each byte.

On Vercel, follow [its own guide](vercel.md). Memory cannot bridge isolated workers, serverless instances or restarts. Configure the same broker namespace for senders and gateways in each deployment. The Redis and PostgreSQL brokers require it. Give different applications and environments distinct namespaces. Use trusted stores with access controls. The library adds no database driver dependency.

```ts
import { redisStreamsBroker, defineConfig } from 'sonner-ssr/realtime';
import { publisher, subscriber } from './redis';

export const notifications = defineConfig({
  auth: getAuthenticatedRecipient,
  broker: redisStreamsBroker({ client: publisher, subscriber, namespace: 'app-production' }),
});
export const notify = notifications.notify;
```

To change the limits of the memory broker, keep your own on `globalThis`. Next.js can load `sonner.config` once for its actions and once for its routes, and each copy would have a broker that the other one cannot reach. The default broker already does this.

```ts
import { defineConfig, memoryBroker, type RealtimeBroker } from 'sonner-ssr/realtime';

const store = globalThis as typeof globalThis & { notificationBroker?: RealtimeBroker };

export const notifications = defineConfig({
  auth: getAuthenticatedRecipient,
  broker: (store.notificationBroker ??= memoryBroker({ limit: 256 })),
});
```

It also takes `ttlMs`, `maxBytes` and `maxRecipients`, which is how many people it remembers, 10,000 by default.

The Streams adapter uses node-redis string replies and an atomic Lua append, TTL and wake-up. For ephemeral delivery, use `redisBroker({ client: publisher, subscriber, namespace })`. After a lost connection, the subscriber of node-redis subscribes again and the open pages receive what was stored meanwhile.

For PostgreSQL, apply the exported `postgresSchema` in a migration. `connect` is a function that opens the connection for LISTEN:

```ts
import pg from 'pg';
import { postgresBroker } from 'sonner-ssr/realtime';

const connectionString = process.env.DATABASE_URL;
const pool = new pg.Pool({ connectionString, query_timeout: 10_000 });
pool.on('error', console.error);

export const broker = await postgresBroker({
  pool,
  async connect() {
    const listener = new pg.Client({ connectionString, keepAlive: true });
    await listener.connect();
    return listener;
  },
  namespace: 'app-production',
});
```

The broker owns that connection. When it is lost, the broker reports it to `onError`, `console.error` by default, opens another one and delivers what was stored meanwhile. It does the same when the database does not answer while your server starts. LISTEN needs a direct connection or a pooler in session mode. Call `await broker.close()` at shutdown. Schedule deletion of expired rows according to your retention policy, and keep them longer than your longest quiet job. Idle expiry only limits replay. Never place secrets in frames or identifiers.

PostgreSQL commits transactions that use `NOTIFY` one at a time, for the whole server. The adapter therefore writes one batch at a time and groups what arrives meanwhile, up to 500 recipients per transaction. A lone notification does not wait for others. Because a stalled query holds back the next batch, set `query_timeout` on the node-postgres pool. A custom broker that groups its writes can set `concurrency` to receive more than 64 recipients of a group at once.

Fresh subscriptions begin at the current tail. Automatic reconnects use the SSE Last-Event-ID header or an `after` cursor when creating a new EventSource. The server coalesces missed progress into the latest snapshot per card. A quiet period is not a gap: a page that already saw the last update keeps its cards after the stored ones expire, for up to a day with Redis Streams, and while the row exists with PostgreSQL. If updates were lost or the cursor is unknown, a reset clears the cards and the stored updates follow. A full page reload starts fresh. Delivery is bounded and best effort. A successful send confirms publication only. For durable inboxes, audit trails or guaranteed delivery use an application-owned persistent queue.

## Backends outside Next.js

Mount the Fetch-compatible `notifications.GET(request)` behind an authenticated, unbuffered same-origin route at `/api/sonner-ssr/realtime`. Other languages can serve the same protocol with `Content-Type: text/event-stream` and `Cache-Control: private, no-store, no-transform`. Each event ends with a blank line.

```text
id: stream-42
data: {"id":"report","seq":1,"state":"message","sentAt":1797753600000,"done":true,"notification":{"version":1,"type":"success","content":[{"kind":"title","text":"Report ready"}]}}

```

Use a distinct stream cursor and a monotonically increasing per-card sequence. A terminal frame keeps the global connection open. To dismiss a card, send `done:true` with `notification:null`. Named SSE events `ready` and `reset` carry the cursor, `recheck` makes the page connect again at once with its current cookies, and `revoked` clears the UI and disconnects. Send `recheck` when an open stream loses its authorization, because its cookies may only be old, and answer the next request with `revoked` if it has none. The data of `ready` and `reset` can be a number of milliseconds: the time between two signs of life of the stream. Then send at least a `ping` event that often, also with a data line. A page that hears nothing for two and a half times that long opens another connection, because a network that changes can leave the old one open and silent. With other data, such as `1`, it does not check. A second data line in `ready` and `reset` can stand for the person, such as a hash of the id. When it changes, someone else signed in on the same page, which clears its cards. Send `ready` once the subscription is active, without an `id` if there is no journal. Before a planned close, send `rotate` and keep delivering for a few seconds while the page opens its next connection. Include a data line such as `data: 1` for each control event. For cross-tab sharing, authorize the public session version on every request, including the probe with `check=1`, which returns status 204 and `X-Sonner-Session: ok` only for a verified matching session.
