# Realtime notifications

Send multiple notifications and progress updates over one authenticated server-sent event (SSE) stream. Each recipient can have several tasks in flight. Use [live jobs](flows.md) when a button must run a business operation on your server.

## Next.js App Router

Use a package build that includes this feature. From your application root, preview the changes and run setup.

```sh
npx sonner-ssr init --realtime --dry-run
npx sonner-ssr init --realtime
```

The CLI adds the receiver and stylesheet, sets up the existing flash secret if missing, creates `sonner.config.ts` and adds `app/api/sonner-ssr/realtime/route.ts`. It also supports `src/app` and JavaScript layouts. It leaves existing config and route contents intact. It follows the `Toaster` of shadcn/ui to its wrapper, which must pass its props on. Review other wrappers and layouts it cannot identify.

**Connect your session.** The generated callback returns null until you edit it. Derive the recipient from a verified session, never query parameters. Here `getSession` is your application's server-side function.

```ts
// sonner.config.ts
import { defineConfig } from 'sonner-ssr/realtime/server';
import { getSession } from './lib/auth';

export const notifications = defineConfig({
  async auth(request) {
    const session = await getSession(request);
    return session ? session.userId : null;
  },
});
export const notify = notifications.notify;
```

Run `npx sonner-ssr doctor --realtime` to check the local package, layout, endpoint, config and unedited auth stub. These are static checks. Verify real sessions on the running site. Keep the receiver inside the authenticated UI. If the layout is public, enable it only while signed in and remount on login.

For manual installation, mount one existing `<Toaster realtime />` or `<Notifications realtime />` from `sonner-ssr/next`, import `sonner-ssr/presets.css` and export `const GET = notifications.GET` from the route. The Next.js flash receiver also needs the [signing secret](../README.md#manual-setup). The JSON Next Toaster accepts the same flag. For an SSE-only app without flash cookies, mount the React client below.

## Send, update and dismiss

```ts
import { notify } from './sonner.config';

await notify(userId).success('Report ready');
await notify([userA, userB]).info('New document available');

const job = await notify(userId).loading('Generating PDF');
try {
  await job.progress(25);
  await generateReport();
  await job.success('PDF ready');
} catch (error) {
  await job.error('Could not generate PDF');
  throw error;
}
```

If a group send cannot reach someone, the others still get it. The call rejects with an `AggregateError`, and each `ChannelError` in `.errors` names its `recipient`. Send again to those recipients only. A send to one recipient rejects with the error of the broker. When `loading` rejects, the cards that did arrive are dismissed.

The returned handle supports `progress`, `update`, `finish`, `success`, `error` and `dismiss`. Keep one writer per handle. Updates are serialized and the last state closes the card lifecycle. For custom designs, use `notify(userId).send(doc)` or `notifications.start(userId, doc)`. Local quick actions work. Custom business actions require authorization through [live job routes](flows.md). Global SSE uses GET only.

The default in-process sender is also available as `notify` from `sonner-ssr/server` in Next.js or `sonner-ssr/realtime/server` in other server runtimes. **Import the configured sender everywhere when using a custom broker or directory.** Never expose it as an unauthenticated server action.

## Optional email, SMS and mobile push

[Configure SES and SNS](aws.md) on the server to enable `notify(userId).via('realtime', 'email', 'sms').success('Report ready')` or set defaults. The browser needs no AWS settings. Only terminal job messages use external channels. Handle errors from the final send separately from errors in the underlying task to avoid sending a second result after partial delivery.

## Appearance

Under `<Toaster realtime />` and `<Notifications realtime />`, a message without `appearance` looks like the other toasts of the page: the same theme variables, rich colors, position and icons. A running job shows the loading icon. Add `appearance` to give one message its own design. The JSON hosts, `RealtimeToaster` and the Web Component keep the design of the JSON cards.

## Tenants, groups and sessions

Use structured tenant and user IDs on both sides. Provide authorized directory lookups for groups and organizations. They must check the caller's permissions and return only allowed recipients. The list is deduplicated and resolved when a notification starts. Stop an ongoing task if its audience changes.

```ts
const notifications = defineConfig({
  async auth(request) {
    const session = await getSession(request);
    if (!session) return null;
    return { tenantId: session.tenantId, userId: session.userId, sessionKey: session.publicVersion };
  },
  organization: id => authorizedOrganizationMembers(id),
  group: id => authorizedGroupMembers(id),
});
await notifications.notify({ tenantId, userId }).info('New document');
await notifications.notify.organization(tenantId).warning('Maintenance tonight');
await notifications.notify.group(teamId).success('Export ready');
```

Use an opaque, **non-secret** session version unique to each login and tenant to share a connection between tabs. Never use an access token, cookie, session credential or raw user ID. The version is visible in the URL and browser channel name. Supply the same version in `auth` and `<Toaster realtime={{ sessionKey: publicVersion }} />`. The server checks the current session for each joining tab. Web Locks elects one tab. BroadcastChannel forwards frames and the latest cursor. Another tab takes over when the leader closes. Without the version or supported browser APIs, use one stream per mounted receiver.

On sign-out, revoke the application session first. Call `notifications.invalidate(recipient)` to close all connected streams for that recipient, including other devices. This does not revoke application credentials. For local sign-out, unmount or change the receiver key. `disconnectRealtime()` from `sonner-ssr/realtime/client` clears all realtime receivers in this window and their sharing peers. Remount to reconnect. Web clients can dispatch `window.dispatchEvent(new Event('sonner-ssr:logout'))`.

The server calls `auth(request)` on connect and every 15 seconds by default. The original request still has its initial cookies. Check current revocation state in your session store. A stateless token check alone cannot detect a later logout. The server rotates the connection after 60 seconds to obtain fresh credentials. The page opens the next connection before the current one closes, so no message falls in between. A page that was connected keeps trying after an outage, at most every 38 seconds, and at once when the network returns or the tab becomes visible. Configure `revalidateMs` and `maxConnectionMs` from 1000 to 300000 ms. Match hosting limits, disable proxy buffering, and enforce your application's connection and rate limits.

**Serve the site over HTTP/2 or newer.** With HTTP/1.1 a browser opens [six connections per site](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) across all its tabs, and each stream holds one. A few open tabs then block every other request. HTTP/2 shares one connection, 100 streams by default. Most hosts and CDNs enable it with HTTPS. Check that your own proxy does. Run `curl -sI -o /dev/null -w '%{http_version}\n' https://app.example.org`: it should print 2 or 3. If you must stay on HTTP/1.1, use a [session version](#tenants-groups-and-sessions) so the tabs share one stream.

## React and other clients

```tsx
import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/sonner';

<Toaster realtime />
```

Alternatively use `<RealtimeToaster />` from `sonner-ssr/realtime/client` for the JSON host, or add only `<RealtimeNotifications />` alongside an existing JsonHost. Both accept `url` and `sessionKey`. Use `realtime={{url: '/api/notifications'}}` on the ordinary Toaster to change the endpoint.

Vue, Svelte, Angular and HTML use the existing [Web Component](web.md). Import `sonner-ssr/web` once and mount:

```html
<sonner-notifications realtime></sonner-notifications>
```

Optional attributes are `src` and `session-key`. Remove the element on logout. Without `realtime`, `src` keeps its single-job behavior. The standalone web bundle includes the transport. The regular React Toaster dynamically imports realtime when enabled. Bundlers without code splitting may include it up front.

## Brokers and recovery

| Broker | Setup | Recovery window |
| --- | --- | --- |
| Memory | Default, one runtime | 64 frames per recipient, two minutes, 8 MiB estimated serialized data across recipients |
| Redis Pub/Sub | Connected publisher and dedicated subscriber | None. A message sent while a page is offline or reconnects after a failure is lost |
| Redis Streams | Connected command client and dedicated subscriber | 128 frames per recipient, key expires after five idle minutes |
| PostgreSQL | Query client, dedicated LISTEN connection and migration | 64 frames per recipient, ignored after five idle minutes |
| Custom | Implement RealtimeBroker | Depends on adapter |

Memory cannot bridge isolated workers, serverless instances or restarts. Configure the same broker namespace for senders and gateways in each deployment. Give different applications and environments distinct namespaces. Use trusted stores with access controls. The library adds no database driver dependency.

```ts
import { redisStreamsBroker, defineConfig } from 'sonner-ssr/realtime/server';
import { publisher, subscriber } from './redis';

export const notifications = defineConfig({
  auth: getAuthenticatedRecipient,
  broker: redisStreamsBroker(publisher, subscriber, 'app-production'),
});
export const notify = notifications.notify;
```

The Streams adapter uses node-redis string replies and an atomic Lua append, TTL and wake-up. For ephemeral delivery, use `redisBroker(publisher, subscriber, console.error, namespace)`. For PostgreSQL, apply the exported `postgresSchema` in a migration, then use `await postgresBroker(pool, listener, namespace)` with a dedicated connected node-postgres listener. Keep the listener connected and recreate the adapter on connection loss. Call `await broker.close()` at shutdown. Schedule deletion of expired rows according to your retention policy, and keep them longer than your longest quiet job. Idle expiry only limits replay. Never place secrets in frames or identifiers.

PostgreSQL commits transactions that use `NOTIFY` one at a time, for the whole server. The adapter therefore writes one batch at a time and groups what arrives meanwhile, up to 500 recipients per transaction. A lone notification does not wait for others. Because a stalled query holds back the next batch, set `query_timeout` on the node-postgres pool. A custom broker that groups its writes can set `concurrency` to receive more than 64 recipients of a group at once.

Fresh subscriptions begin at the current tail. Automatic reconnects use the SSE Last-Event-ID header or an `after` cursor when creating a new EventSource. The server coalesces missed progress into the latest snapshot per card. A quiet period is not a gap: a page that already saw the last update keeps its cards after the stored ones expire, for up to a day with Redis Streams, and while the row exists with PostgreSQL. If updates were lost or the cursor is unknown, a reset clears the cards and the stored updates follow. A full page reload starts fresh. Delivery is bounded and best effort. A successful send confirms publication only. For durable inboxes, audit trails or guaranteed delivery use an application-owned persistent queue.

## Backends outside Next.js

Mount the Fetch-compatible `notifications.GET(request)` behind an authenticated, unbuffered same-origin route at `/api/sonner-ssr/realtime`. Other languages can serve the same protocol with `Content-Type: text/event-stream` and `Cache-Control: private, no-store, no-transform`. Each event ends with a blank line.

```text
id: stream-42
data: {"id":"report","seq":1,"state":"message","sentAt":1797753600000,"done":true,"notification":{"version":1,"type":"success","content":[{"kind":"title","text":"Report ready"}]}}

```

Use a distinct stream cursor and a monotonically increasing per-card sequence. A terminal frame keeps the global connection open. To dismiss a card, send `done:true` with `notification:null`. Named SSE events `ready` and `reset` carry the cursor, and `revoked` clears the UI and disconnects. Send `ready` once the subscription is active, without an `id` if there is no journal. Before a planned close, send `rotate` and keep delivering for a few seconds while the page opens its next connection. Include a data line such as `data: 1` for each control event. For cross-tab sharing, authorize the public session version on every request, including the probe with `check=1`, which returns status 204 and `X-Sonner-Session: ok` only for a verified matching session.
