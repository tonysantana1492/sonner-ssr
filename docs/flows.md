# Flows and live delivery

A flow is one card with several states, such as a report that is running, fails and starts again. Your server moves it from one state to the next, and the browser shows the current one. Design it in the [Flow Studio](https://tonysantana1492.github.io/sonner-ssr/studio.html#playground?flow=1) and use **Copy for AI** or **Download JSON**. The [Studio guide](studio.md) explains the editor.

Each file has version 1, an initial state name and at most 32 states. Each state has a notification v1 document and an event-to-target map named `on`. A user transition uses a custom action with `value` equal to its event name and `close: false`. Events without buttons are worker events. Use `parseFlow` to validate targets and custom actions in addition to the JSON schemas. The maximum serialized size is 256 KiB per flow and 64 KiB per notification.

## Server

```ts
import { createJob } from 'sonner-ssr/realtime';
import exportFlow from './export-flow.json';

const exportJob = createJob(exportFlow);
exportJob.progress(63);
exportJob.send('complete');
```

Create one job per authorized task and register it before notifying the client. Do not create a shared user job at module scope. Next.js can load a module twice, once for actions and once for routes, so keep the registry of jobs on `globalThis`. A plain `Map` at module scope leaves the route without the jobs that an action started. The calls above illustrate the export template. For simpler jobs use `const job = live('Preparing report')` from the same entry and finish with `job.success('Ready')` or `job.error('Unavailable')`. Full replacements use `job.update(doc)`, `job.finish(doc)` and `job.dismiss()`.

In a Next.js route, connect the application's own session and permission checks. The following names stand for application functions.

```ts
import { liveRoutes } from 'sonner-ssr/realtime';

export const { GET, POST } = liveRoutes({
  origin: process.env.APP_ORIGIN,
  async resolve(request) {
    const owner = await authenticatedUser(request);
    return owner ? lookupOwnedJob(owner.id, request) : null;
  },
  async handle(request, event, snapshot) {
    await authorizeAndExecute(request, event, snapshot.id, snapshot.seq);
  }
});
```

Set APP_ORIGIN to the trusted public origin including any port, without a trailing slash. The route rejects stale or concurrent commands, checks the active button before calling handle and transitions after success. While a stream is open, the route calls `resolve` again every 15 seconds and closes the stream when it no longer returns that job, so check the current session there. Throw to decline an action. Without an answer in 60 seconds the browser gets an error, but your operation may still be running. Until it settles, the same button waits for that answer instead of running it again, and the other buttons are refused. Updates of the job keep working. Change the limit with `timeoutMs`, and give your own calls a limit too, because an operation that never settles keeps the buttons busy. For an idempotency key use `snapshot.id`, `snapshot.seq` and `event`. That `seq` stays the same while the card waits, even if progress ticks arrive. The browser then gets a 409, and the error goes to `onError`, which is `console.error` by default. Pass your own to report it elsewhere. A click that came too late also gets a 409 and is not reported. A button stays valid while progress ticks arrive, and expires when the state or the document changes. Use idempotent business handlers. Worker updates published while handle runs wait until it settles. They apply in order to the state the action left, and are dropped if they no longer fit it. `job.update` is also dropped when the state changed. GET streams the latest full snapshot, then updates and heartbeats. A reader that falls behind skips intermediate snapshots and receives the latest one. After an answer other than 200, such as a 502 during a deploy, the browser opens the stream again with a growing delay for about nine minutes. An address that never opened gets four more tries in fifteen seconds. onError runs once per outage. On reconnect the receiver ignores older timestamps and breaks ties by sequence. A newer timestamp with the same or a lower sequence starts a new run. The new card accepts input immediately, even if the last action of the old run is still waiting for an answer. A card that someone closes stays closed until the state changes, the job restarts or it finishes. A terminal transition closes the stream. Keep a bounded lifetime for completed jobs.

The default store is an in-process object. For multiple processes or ephemeral servers, persist authorized task state and sequence numbers in your application, serialize updates per task and forward snapshots through shared pub/sub. Use `job.subscribe(frame => socket.send(JSON.stringify(frame)))` with an authorized socket, unsubscribe on disconnection and call `connectSocket(socket, { onAction })` in the browser. If your app opens a new socket after a drop, call `connectSocket` again with it. The new connection starts from the latest snapshot, so a card that someone closed and that is still running shows again. Do not deploy the unauthenticated test fixture or local controls.

## Client

```tsx
'use client';
import { LiveNotifications } from 'sonner-ssr';

export function ReportProgress({ jobUrl }: { jobUrl: string }) {
  return <LiveNotifications url={jobUrl} />;
}
```

The card shows in the `Toaster` of the layout, from `sonner-ssr/next` in Next.js or from `sonner-ssr` elsewhere. Removing `LiveNotifications` removes its card while the job runs. The URL points at the individual job's GET and POST endpoints. Mount it when there is a job and change its URL for each new one: without a job the route answers 404, and the browser stops trying after fifteen seconds. An action can return `job.snapshot().id` for that. The default client posts only id, seq and event. An optional onAction handles a different transport. Remote URLs and custom handler names must come from trusted designs.

## Optional features

- **Queues**. In the browser, `const queue = createQueue({ scope: 'opaque-session-id' })` from `sonner-ssr` shows its messages in the `Toaster` of the page. Send with `queue.send({ type: 'info', title: 'New reply' }, { group: 'messages' })`, and call `queue.dispose()` when leaving the session. Only this queue groups messages. Live frames keep their original ordering. Ordinary messages wait while the person types, is offline or looks at another tab, even if this happens during the first card download. With `critical: true` they wait only for the connection. Pending messages stay in memory by default. See opt-in persistence below. Each pending message gets up to six retries, starting after one second and doubling the wait each time. A temporary failure to read a persisted entry also triggers a retry, including on startup. Other readable entries continue to load. Clearing the queue cancels recovery. If a stored copy cannot be removed immediately, the queue tries to save a cancellation marker for that revision. This protects a reload during retries and leaves later replacements alone. Recovery across navigation requires writable storage. An earlier delivery that is already running can finish, but it cannot change a new group after the clear. A custom `deliver` callback can await a critical send on its own queue. Avoid sending the same event recursively. Change the first wait with `retryMs`. Once retries run out, call `queue.flush()` to try again. Replacing a group starts a fresh retry count. The same message from another tab in the next moments shows once. Tab deduplication uses Web Locks, Web Crypto and local storage when available.
- **Delivery channels**. Configure `createNotifier({email: email(sendMail), push: push(sendPush), slack: webhook('slack', secretUrl)})` from `sonner-ssr/channels`. Call the returned function with a notification, or its short form `{ type, title }`, and an array of destination names. Pass `{base: 'https://your.site'}` as the second argument of `createNotifier` so that relative links work outside the browser. Email and push callbacks provide the application transport and recipients. Discord uses webhook('discord', url), and shows the text without its Markdown. A webhook fails after 15 seconds. Keep credentials on the server. In the browser, use `toast: ({ notification }) => toast.send(notification)` and `inbox: inboxChannel`, both from `sonner-ssr`. The second one adds the message to the history without showing it. Inspect per-channel results for failures.
- **DevTools**. Mount `NotificationDevTools` from `sonner-ssr/devtools` in development only. Inspect live JSON, replay with simulated handlers, check contrast, compare titles with the DOM and investigate stale updates or disconnections. Latency includes clock skew.
- **MCP**. Run `npx sonner-ssr mcp` in a project with this build installed. The stdio tools are design_flow, validate_notification, validate_flow, preview_flow and implement_flow, and for human approvals design_agent and implement_agent. Preview links open the public Studio, with the design after the `#` of the address. The tools return data and never edit the consuming project.

- A progress update that only changes digits in an active title keeps the read mark in the inbox and notification center. A restart appears as unread. When another tab marks an earlier tick as read, the inbox keeps the newer progress. Clearing the list in another tab also clears pending progress.
- Call `disconnectRealtime()` on sign-out before rendering the next account. It clears the React toast store, stops pending notification updates and detaches library subscriptions. The app still owns its WebSocket, requests and custom callbacks. Use a fresh account scope and session key for the next login.
- Open tabs listen for logout while a notification center, Inbox, queue or live subscription is mounted. A realtime Toaster listens even while its connection module loads. Logout discards the rest of an in-progress flash batch and resets the mounted receiver’s deduplication window. If the browser blocks storage, listeners use BroadcastChannel where available. Keep server-side authorization and session revalidation enabled. A suspended or disconnected tab may receive the signal late.
- Cancelling a live task removes its active progress. A completed result remains in the notification center, and a later local replacement with the same ID keeps its own card and Inbox row.
- A persistent Inbox stores each message separately in local storage so tabs can add different IDs at the same time. On first use it imports the previous list for that scope, including read marks and the order of messages with identical timestamps. If the browser runs out of space during the upgrade, Clear removes both the old list and any imported rows for that scope. Use an opaque scope per account and avoid sensitive content. Call `clearInbox(scope)` to clear one account or `disconnectRealtime()` at logout to clear all stored inboxes, queued messages and delivery receipts.
- For opt-in offline recovery, use `createQueue({ scope, persist: true })`. This stores full pending documents in localStorage. Avoid sensitive content. Use an opaque scope unique to the session. `disconnectRealtime()` on sign-out deletes what every queue of the site kept, and `queue.clear()` only its own. Up to 100 pending groups are restored per scope, discarding entries older than 24 hours on restore.
- While the code for the first card is loading, `queue.clear()` and sign-out cancel pending display, including the plain text fallback. On navigation, `queue.dispose()` leaves unshown persisted entries available to the next page. If you supply a custom `deliver` callback, your application controls any work it has already started.
- For Redis pub/sub, await `redisSubscriber({ jobId, subscriber, receive, namespace })` before calling `redisPublisher({ job, client, namespace })` from `sonner-ssr/realtime` with connected node-redis clients. The namespace is required, such as `'production:' + tenantId`. Two applications, environments or tenants that share a Redis can then use the same job id without reading each other. Both return cleanup functions. Use one writer per job and maintain your own durable snapshot for reconnects. Redis pub/sub alone cannot recover missed frames.
- Bind configured clients with `createNotifier({email: resend(resendClient, from, to), push: webPush(webpush, subscription, 'https://app.example.org/')})` from `sonner-ssr/channels`. Configure VAPID and trusted destinations on the server. The third argument is the page to open when the notification has no link. With it, browsers with [declarative push](https://www.w3.org/TR/push-api/) show the notification without a service worker, and do not call yours for it. Other browsers send the JSON to your service worker, which reads title, body and optional url. Without it, only the service worker receives the push. Keep this URL short. If the encoded payload still exceeds 3993 bytes after trimming the body and dropping the optional link, the adapter throws `RangeError` before calling the provider.

## Other backends

The React 19 client can run without Next.js. A Python, PHP, Java or Go server can send SSE messages to LiveNotifications with a JSON frame containing id, seq, state, sentAt (epoch milliseconds), done and notification. Send each frame as a data line followed by a blank line. Increment seq for each update and keep sentAt nondecreasing. When reusing an id for a new run, use a later sentAt than the previous run. Live receivers, the Inbox and NotificationCenter compare timestamps first and use seq to break ties. For a new run, prefer a new id. If the id is reused, reset seq and make sentAt strictly later than all messages from the previous run. Keep the original timestamp when retrying. Each live receiver remembers the latest 256 active and 256 completed tasks separately. The default POST body has id, seq and event. Authenticate and authorize both endpoints. The server must check that the event is a permitted user action in the current state. Only the Next-specific helpers depend on Next.js. The standalone core, JSON parser and flow validation are independent of React. For Vue, Svelte, Angular or plain HTML, import [the standalone Web Component](web.md) from `sonner-ssr/web`. Select the target frontend before using Copy for AI.
