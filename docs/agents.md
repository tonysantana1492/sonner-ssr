# Agents and Inbox

An application can use the same request while a visitor moves between routes, hides a card and returns from the Inbox. The application owns the worker, identity, permissions, retention and execution. A toast library alone is enough for short status messages.

## Design and try it

Open [Agents & Inbox](https://tonysantana1492.github.io/sonner-ssr/studio.html#playground?agent=1). The worker is simulated. Choose a branch, approve, hide the card, open it from the Inbox, reload and try failure and retry. Use sample data only. To run it against a real SSE session, [start the Studio on your computer](studio.md#run-it-on-your-computer).

Edit Content, Fields, Style and Inbox. **Copy for AI** embeds the complete design and target framework. **Edit JSON** can import a previous export. A share URL contains the design, never a live task ID or response. Keep sensitive details out of templates. For MCP use `design_agent` and `implement_agent`. Neither tool grants authorization.

## Browser

The browser APIs use native DOM with isolated styles. Call once in a client mount hook, then call the returned function on unmount. An authorized application endpoint must supply the current user's tasks, including any that were pending when they left.

```js
import { mountWorkspace } from 'sonner-ssr/agent/client'
import { parseAgent } from 'sonner-ssr/agent'

const response = await fetch('/api/my-tasks', { cache: 'no-store' })
if (!response.ok) throw Error('Cannot load tasks')
const { scope, jobs, design } = await response.json()
const unmount = mountWorkspace(document.querySelector('#tasks'), {
  scope, design: parseAgent(design), jobs
})
```

Each job has an id, a same-origin SSE/POST url and optionally its own design. Pass the original immutable design for each job. The workspace opens one EventSource per task. Limit the list to a few pending jobs, especially on HTTP/1.1. Refresh the list when new jobs arrive. Hiding a card keeps its subscription. A full reload re-requests the authoritative list and latest frames. This does not restart a stopped worker.

For standalone views, import `mountAgent` from `sonner-ssr/agent/client`, `mountInbox`, `notifyInbox` and `clearInbox` from `sonner-ssr/inbox`, or the React component `NotificationInbox` from `sonner-ssr`. Mount one account per page. Two Inboxes with the same scope show the same. The workspace has a button that shows the cards that someone hid, also when the Inbox is empty. Standard delivered and live events are page-wide. Use a separate opaque scope per authenticated account. Use `clearInbox(scope)` to erase a single history while keeping the current tasks live. On logout, revoke the session on the server and call `disconnectRealtime()` from `sonner-ssr`. Listening tabs unmount agent cards and workspaces and close their subscriptions. Mount a fresh view after sign-in. The optional local history retains titles, metadata, status and timestamps for up to 200 entries. It does not save answer values. Avoid sensitive titles or disable persistence. The Inbox cannot serve as an authorization record.

## Server

```ts
import { createAgentJob, agentRoutes } from 'sonner-ssr/agent'

// At task creation or restoration, once per owned task.
const job = createAgentJob(design, taskId, ownerStore)
registerOwnedJob(ownerId, job)

// In the authenticated task route.
export const { GET, POST } = agentRoutes({
  origin: applicationOrigin,
  resolve: async request => resolveOwnedJob(request),
  async handle(request, event, answers, frame) {
    await authorizeDecision(request, frame.id, frame.seq, event)
    if (event === 'reject') return recordRejection(frame)
    if (event === 'retry') return // Return to the review form
    if (event === 'approve' || event === 'submit')
      await enqueueOnce(frame.id, frame.seq, answers)
  }
})
```

Job IDs accept up to 64 letters, digits, underscores or hyphens, so a UUID or a row number works as it is. Over Redis, pass a namespace of the tenant and the environment, because a row number repeats between them. Replace application functions with real identity checks, authorization and an idempotent queue. Resolve an existing task from the authenticated session and URL. Bind the reviewed tool arguments and revision to that task. Never let form input choose a tool, entitlement, owner or next state. For sensitive actions verify the reviewed revision is still current before enqueueing. While an approval is handled, another one is refused with 409. After `timeoutMs`, the same answers wait for the first approval, and other ones are still refused. A handler error keeps the request pending and goes to `onError`, which is `console.error` by default. The handler runs before the state commit. Deduplicate effects using owner, task ID and sequence across interruptions. Begin reporting progress after the running frame is committed. Workers call job.progress(67), job.complete(summary), which cuts a summary at 2,400 characters, job.fail() or job.cancel(). No equivalent worker commands are exposed via the production POST route.

The optional store implements synchronous load(id) and save(frame,previousSeq). Save must reject stale writes. See [a runnable SQLite example](../examples/agents/sqlite.mjs) for Node 24. Use one authoritative writer per task. Restore with the same ID, owner store and design. Keep your queue, original design, decision audit and job registry separately. This adapter does not provide distributed locking or cross-device Inbox sync.
