# Flow Studio and live delivery

[Open Flow Studio](http://127.0.0.1:3181/#playground?flow=1) after starting the portable file with `node flow-studio.mjs` (Node 20.19+). The source command `npm run studio:live` reads the matching site in `../sonner-ssr-pages`. To regenerate the standalone file run `node scripts/portable-studio.mjs` after building both repositories. Static hosting simulates events locally. The portable server binds to loopback and runs real SSE sessions for up to ten minutes. Its controls simulate worker events and never perform business operations.

1. Choose Report export, Approval or Star rating. Click a state and change blocks, icons, progress, expanded actions, timing or animation. Drag within each list, or use its arrows. **Use notification design** replaces the selected state's notification with the current design from the Notification tab.
2. Add a named state. Select the source state, type an event and choose its destination. Add the transition, then click ＋ beside the new event to attach a button. The special destination `$dismiss` closes the notification.
3. Run the flow. For the export example choose 50%, fail, Retry, then complete. DevTools shows the latest snapshot and approximate latency. The preview simulates external actions so that testing a download or link never leaves the page.
4. **Copy for AI** includes implementation instructions and the validated flow. Download JSON for a file backup. Share links embed the flow in the fragment. Keep sensitive data out of links, prompts and tests.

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

Set APP_ORIGIN to the trusted public origin including any port, without a trailing slash. The route rejects stale or concurrent commands, checks the active button before calling handle and transitions after success. While a stream is open, the route calls `resolve` again every 15 seconds and closes the stream when it no longer returns that job, so check the current session there. Throw to decline an action. Without an answer in 60 seconds the browser gets an error, but your operation may still be running. Until it settles, the same button waits for that answer instead of running it again, and the other buttons are refused. Updates of the job keep working. Change the limit with `timeoutMs`, and give your own calls a limit too, because an operation that never settles keeps the buttons busy. For an idempotency key use `snapshot.id`, `snapshot.seq` and `event`. That `seq` stays the same while the card waits, even if progress ticks arrive. The browser then gets a 409, and the error goes to `onError`, which is `console.error` by default. Pass your own to report it elsewhere. A click that came too late also gets a 409 and is not reported. A button stays valid while progress ticks arrive, and expires when the state or the document changes. Use idempotent business handlers. Worker updates published while handle runs wait until it settles. They apply in order to the state the action left, and are dropped if they no longer fit it. `job.update` is also dropped when the state changed. GET streams the latest full snapshot, then updates and heartbeats. A reader that falls behind skips intermediate snapshots and receives the latest one. After an answer other than 200, such as a 502 during a deploy, the browser opens the stream again with a growing delay for about nine minutes. An address that never opened gets four more tries in fifteen seconds. onError runs once per outage. On reconnect the receiver skips repeated sequence numbers. A card that someone closes stays closed until the state changes or the job finishes. A terminal transition closes the stream. Keep a bounded lifetime for completed jobs.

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

- **Queues**. In the browser, `const queue = createQueue({ scope: 'opaque-session-id' })` from `sonner-ssr` shows its messages in the `Toaster` of the page. Send with `queue.send({ type: 'info', title: 'New reply' }, { group: 'messages' })`, and call `queue.dispose()` when leaving the session. Only this queue groups messages. Live frames keep their original ordering. Ordinary messages wait while the person types, is offline or looks at another tab. With `critical: true` they wait only for the connection. Pending messages stay in memory by default. See opt-in persistence below. Tab deduplication uses Web Locks, Web Crypto and local storage when available.
- **Delivery channels**. Configure `createNotifier({email: email(sendMail), push: push(sendPush), slack: webhook('slack', secretUrl)})` from `sonner-ssr/channels`. Call the returned function with a notification and an array of destination names. Pass `{base: 'https://your.site'}` as the second argument so that relative links work outside the browser. Email and push callbacks provide the application transport and recipients. Discord uses webhook('discord', url), and shows the text without its Markdown. A webhook fails after 15 seconds. Keep credentials on the server. In the browser, use `toast: ({ notification }) => toast.send(notification)` and `inbox: inboxChannel`, both from `sonner-ssr`. The second one adds the message to the history without showing it. Inspect per-channel results for failures.
- **DevTools**. Mount `NotificationDevTools` from `sonner-ssr/devtools` in development only. Inspect live JSON, replay with simulated handlers, check contrast, compare titles with the DOM and investigate stale updates or disconnections. Latency includes clock skew.
- **Designer**. The default local helper selects templates and colors by keyword. To enable model-based design, start the studio with SONNER_DESIGN_URL pointing to a trusted POST endpoint that accepts `{description, image?, example}` and returns a complete flow object. SONNER_DESIGN_TOKEN is optional and stays on the server. Clicking Generate sends the selected image as a data URL. A custom page can provide window.sonnerFlowDesigner instead. Without a provider, use the screenshot prompt with your own agent.
- **MCP**. Run `npx sonner-ssr mcp` in a project with this build installed. The stdio tools are design_flow, validate_notification, validate_flow, preview_flow and implement_flow. Preview links point to the local studio. The tools return data and never edit the consuming project.

## Node editor and screenshot matching

Open **Nodes**. Drag a header to move a state, drag an event to another card to redirect it, or drag **＋ Quick action** to create both a button and a transition. For touch or keyboard input select the event and use **Connect destination**. Choose **Arrange** to reset layout. Optional state coordinates live in `position: {x, y}` and survive export and undo. They do not affect delivery.

With Flow Studio active, paste an image with Ctrl/⌘ V or open **Design from a prompt** to choose or drop one. Crop to a single notification and remove private information first. Use a PNG, JPEG or WebP up to 4 MB and 24 megapixels. **Generate with AI** is the only step that sends the reference to a configured provider. Compare the editable result side by side and click pixels in the reference to sample accent, background or foreground. The generated flow replaces the current one after validation. Undo restores the previous design. Review actions and destinations before integration. The image itself is excluded from exports.

- For a full vision flow, set `OPENAI_API_KEY` in the studio server environment before running `node build/flow-studio.mjs`. Optionally set `SONNER_DESIGN_MODEL` to a compatible image-capable Responses model. The default is `gpt-4.1`. A configured `SONNER_DESIGN_URL` takes precedence. Do not place keys in site files. The built-in remote adapter disallows generated remote assets and links. Add trusted URLs manually.
- Without a server provider, browsers offering the multimodal LanguageModel API can extract a single card locally. The browser may download a model on first use. Buttons initially dismiss the card. Rewire them in Nodes. Other browsers offer a prompt to copy to an agent alongside the screenshot.
- **Templates** includes ten editable demo cards, three workflow examples, eight product examples and personal designs stored in this browser. **Global styles** applies the edited property to every state and exports it in each notification. Animation options include motionMs, distance in pixels and easing. The React export mounts a `Toaster` and a live receiver. If your layout has a `Toaster` already, keep only the receiver. Supply your authorized SSE route as url and initialize the server job with the matching exported flow.
- For opt-in offline recovery, use `createQueue({ scope, persist: true })`. This stores full pending documents in localStorage. Avoid sensitive content. Use an opaque scope unique to the session and call queue.clear() on logout before disposal. Up to 100 pending groups are restored per scope, discarding entries older than 24 hours on restore.
- For Redis pub/sub, await `redisSubscriber(jobId, dedicatedSubscriber, receive, onError, namespace)` before calling `redisPublisher(job, publisher, onError, namespace)` from `sonner-ssr/realtime` with connected node-redis clients. The namespace is required, such as `'production:' + tenantId`. Two applications, environments or tenants that share a Redis can then use the same job id without reading each other. Both return cleanup functions. Use one writer per job and maintain your own durable snapshot for reconnects. Redis pub/sub alone cannot recover missed frames.
- Bind configured clients with `createNotifier({email: resend(resendClient, from, to), push: webPush(webpush, subscription, 'https://app.example.org/')})` from `sonner-ssr/channels`. Configure VAPID and trusted destinations on the server. The third argument is the page to open when the notification has no link. With it, browsers with [declarative push](https://www.w3.org/TR/push-api/) show the notification without a service worker, and do not call yours for it. Other browsers send the JSON to your service worker, which reads title, body and optional url. Without it, only the service worker receives the push.

### Local vision and visual regression checks

From the repository, `npm run studio:vision` starts the standalone Studio build and a local llama.cpp server on loopback. This requires the portable build, an installed llama-server executable and model weights. The tested configuration uses [llama.cpp b13526](https://github.com/ggml-org/llama.cpp/releases/tag/b13526) and [Qwen3-VL-2B-Instruct Q8_0 with the matching vision projector](https://huggingface.co/ggml-org/Qwen3-VL-2B-Instruct-GGUF/tree/ea6a11058182570be6436b9a2e4ee7f7b49f908d). Place the two GGUF files under `~/.cache/sonner-ssr` as `model.gguf` and `mmproj-model.gguf`. Set LLAMA_SERVER to the binary path if it is outside `~/.cache/sonner-ssr/llama-b13526/`. SONNER_MODEL_DIR and SONNER_MODEL_PORT override the cache directory and port. The weights are separate from the package. Ctrl+C stops both processes.

For an existing local model with a compatible Chat Completions endpoint, set SONNER_VISION_URL to its full loopback URL, including /v1/chat/completions, and optionally SONNER_VISION_TOKEN and SONNER_DESIGN_MODEL. The custom SONNER_DESIGN_URL provider has priority. The local adapter uses a constrained visual schema for one editable notification. Add additional states and wire up the generated actions in Nodes.

For best matching, paste a tightly cropped card and leave the instruction field empty. On flat backgrounds the browser estimates text size, padding, colors and corner radius from the reference after inference. Entering design preferences skips those measurements. Custom logos, photos, wrapped text, multiple cards, gradients and unusual fonts require review. You can supply trusted SVG icons or images manually. Set an action icon to `none` to remove its default symbol. The appearance.padding and behavior.closeButton fields control inset and dismissal.

With the local server running, use `npm run test:vision` for a real inference test. This generates four independent HTML fixtures, pastes their PNG screenshots using the browser clipboard and compares the new preview with the original. It also validates the copied agent JSON. The check requires matching image dimensions and fewer than 5% of pixels differing by more than 12 levels in any RGBA channel. The page behind rounded corners can differ. Outputs are under build/vision. Results depend on the model, fonts and browser.

### Other backends

The React 19 client can run without Next.js. A Python, PHP, Java or Go server can send SSE messages to LiveNotifications with a JSON frame containing id, seq, state, sentAt (epoch milliseconds), done and notification. Send each frame as a data line followed by a blank line. Increment seq for each update. The default POST body has id, seq and event. Authenticate and authorize both endpoints. The server must check that the event is a permitted user action in the current state. Only the Next-specific helpers depend on Next.js. The standalone core, JSON parser and flow validation are independent of React. For Vue, Svelte, Angular or plain HTML, import [the standalone Web Component](web.md) from `sonner-ssr/web`. Select the target frontend before using Copy for AI.

### Sharing and reusing designs

Open **Gallery** or append `#playground?templates=1` to the Studio URL. Filter built-in workflows, product examples or saved designs. Search by name, message or action. Each card can copy JSON, copy instructions for the selected framework, or load into the editor. Gallery copies leave your current draft intact. Up to 30 flows can be saved in this browser, subject to local storage space. Avoid storing private content.

**Share link** saves an editable snapshot. Notifications retain the visual or JSON editor. Flows retain state positions, transitions, selected node, target framework and preview size. Use **Global styles** to [match the project theme](themes.md) first. The link contains the design itself in the URL fragment. It omits screenshots, live sessions, prompts and undo history. It is readable by anyone with the URL. Use a Studio origin accessible to the recipient. A localhost link requires Studio on the recipient's machine at the same address.

Current browsers use gzip and URL-safe base64 for larger designs. Older uncompressed links remain supported. If the URL exceeds 32,000 characters, use Download JSON. Some messengers impose shorter limits.

### Visual regression checks

Run `npm run build`, install Playwright Chromium, then run `npm run test:visual` on Linux with DejaVu Sans installed. The suite compares the Web Component presets in light and dark mode, React previews and a narrow collapsed card. It disables animations, fixes the device scale and compares decoded pixel values. Dimensions must match and at most 0.2% of pixels may differ by more than 18 RGB levels. The production CI job uploads failures from test-results/visual. Inspect actual, expected and diff files. For intentional changes regenerate with `npm run test:visual -- --update`, review the PNG changes under tests/visual and commit them with the UI changes.
