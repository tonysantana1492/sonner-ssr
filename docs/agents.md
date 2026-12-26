# Agents and Inbox

An application can use the same request while a visitor moves between routes, hides a card and returns from the Inbox. The application owns the worker, identity, permissions, retention and execution. A toast library alone is enough for short status messages.

## Design and try it

Use the matching site checkout and run `npm run studio:live`, then [open Agents & Inbox](http://127.0.0.1:3181/#playground?agent=1). The static editor uses simulation. On the local server **Run live task** creates a ten-minute SSE session with a simulated worker. Choose a branch, approve, hide the card, open it from the Inbox, reload and try failure and retry. The demo sends answers to your local process. Use sample data only.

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

For standalone views, import `mountAgent` from `sonner-ssr/agent/client`, `mountInbox`, `notifyInbox` and `clearInbox` from `sonner-ssr/inbox`, or the React component `NotificationInbox` from `sonner-ssr`. Mount one account per page. Standard delivered and live events are page-wide. Use a separate opaque scope per authenticated account. Call clearInbox(scope) on logout. The optional local history retains titles, metadata, status and timestamps for up to 200 entries. It does not save answer values. Avoid sensitive titles or disable persistence. The Inbox cannot serve as an authorization record.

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

Job IDs accept up to 64 letters, digits, underscores or hyphens, so a UUID or a row number works as it is. Over Redis, pass a namespace of the tenant and the environment, because a row number repeats between them. Replace application functions with real identity checks, authorization and an idempotent queue. Resolve an existing task from the authenticated session and URL. Bind the reviewed tool arguments and revision to that task. Never let form input choose a tool, entitlement, owner or next state. For sensitive actions verify the reviewed revision is still current before enqueueing. A handler error keeps the request pending and goes to `onError`, which is `console.error` by default. The handler runs before the state commit. Deduplicate effects using owner, task ID and sequence across interruptions. Begin reporting progress after the running frame is committed. Workers call job.progress(67), job.complete(), job.fail() or job.cancel(). No equivalent worker commands are exposed via the production POST route.

The optional store implements synchronous load(id) and save(frame,previousSeq). Save must reject stale writes. See [a runnable SQLite example](../examples/agents/sqlite.mjs) for Node 24. Use one authoritative writer per task. Restore with the same ID, owner store and design. Keep your queue, original design, decision audit and job registry separately. This adapter does not provide distributed locking or cross-device Inbox sync.

## Reproduce the checks

Run `npm test`, then `npm run test:agent` with the local Studio running and Chromium installed. The browser test also compiles a standalone consumer and exercises hiding and reopening a task. Set STUDIO_URL to override the local URL.

## Ask the local agent

Run `npm run studio:vision` with the [local model setup](flows.md) and select Agents & Inbox. Enter a free-form task of up to 2,400 characters, then press **Send task**, Ctrl+Enter or Cmd+Enter. **Try a task** fills the editor with an example. The local Qwen model chooses how to handle each independent request.

* Drafts, translations, summaries of supplied text and other text answers require no approval. **Copy response** copies the result. The editor's **Copy for AI** exports the design separately.
* Measuring web.js, inspecting the package manifest and creating a plain text note require explicit approval. Notes are previewed before creation. The server chooses a new unique file inside `~/Sonner-Studio/` and never overwrites an existing file.
* The local agent cannot browse, send messages, run arbitrary commands or access arbitrary files. Review the action shown before granting access. A generated response is not evidence of a performed action.

The local Studio holds requests and replies in memory for ten minutes. Saved files remain after that. The Inbox stores titles and job identifiers when persistence is enabled. Open an item to resume it. The local server and model must remain running. Reloading during planning, before the server issues an ID, will not recover that request.

Run `npm run test:agent:local` with Studio running to test routing, approval, refusal, reconnect, measurement integrity, note creation and clipboard isolation. The test creates and removes its own uniquely named note.
