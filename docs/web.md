# Standalone Web Component

The optional `sonner-ssr/web` entry registers `<sonner-notifications>` in browsers. Importing it during SSR is safe. Import it in the client bundle too. It includes its own styles and has no React, Next.js or other runtime imports. Use one host per independent notification area. The component uses Shadow DOM. Style the host with `--sonner-z-index` or use `::part(stack)` and `::part(notification)`.

## HTML

Copy `node_modules/sonner-ssr/dist/web.js` into the site's static directory. Use a module script.

```html
<sonner-notifications></sonner-notifications>
<script type="module">
  import '/web.js';
  const host = document.querySelector('sonner-notifications');
  const id = host.show({
    version: 1, type: 'success',
    content: [{kind: 'title', text: 'Saved'}]
  });
</script>
```

The playground's **HTML · Web Component** button downloads a local simulation with the runtime, styles and validated design embedded. External links, image URLs and clipboard actions still depend on browser permissions and network availability. For the agent prompt select your frontend beside **Copy for AI**.

A modal dialog, such as `<dialog>` with `showModal()`, blocks what is outside of it. While it is open, the cards of a component outside of the dialog can be seen but not used. Put a component inside of the dialog if its cards have buttons.

## Static compression

For static hosting with precompressed assets, run this from a project with the package installed. Choose a new directory. The command leaves existing directories untouched.

```sh
npx sonner-ssr web public/notifications
```

Load `/notifications/web.js` as a module. Configure the server to select `web.js.br`, `web.js.gz` or the original file according to `Accept-Encoding`. Serve JavaScript with `Vary: Accept-Encoding` and the matching `Content-Encoding` for compressed responses. If your CDN compresses JavaScript automatically, the original module is sufficient.

For pages where notifications are rare, you can defer the entire import until you have a document. This delays the first notification by the module load time. For an SSE subscription, import the component on page load so it connects immediately.

```js
async function showOnDemand(doc) {
  await import('sonner-ssr/web');
  return document.querySelector('sonner-notifications').show(doc);
}
```

## Frameworks

Import `sonner-ssr/web` once from the browser entry point. Bind a notification object or a serialized notification to the notification property. Assign a new object for an update. Set it to null to remove it. The notification attribute also accepts serialized JSON. Avoid concatenating untrusted JSON into markup.

### Vue 3

Configure the Vue template compiler's `isCustomElement` option for the tag. With the Vue Vite plugin use `vue({ template: { compilerOptions: { isCustomElement: tag => tag === 'sonner-notifications' } } })`. Vue render functions can use the tag directly with `h('sonner-notifications', {notification: doc})`.

```vue
<script setup>
import 'sonner-ssr/web';
defineProps(['doc']);
</script>
<template><sonner-notifications :notification.prop="doc" /></template>
```

### Svelte 5

```svelte
<script>
  import 'sonner-ssr/web';
  let { doc } = $props();
</script>
<sonner-notifications notification={doc}></sonner-notifications>
```

### Angular

```ts
import 'sonner-ssr/web';
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

@Component({
  standalone: true,
  selector: 'app-alerts',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: '<sonner-notifications [notification]="doc"></sonner-notifications>'
})
export class Alerts {
  doc = {version: 1, type: 'info', content: [{kind: 'title', text: 'Ready'}]};
}
```

## HTTP, SSE and WebSocket

The backend can use any language. HTTP can return a single notification JSON document.

```js
const response = await fetch('/api/receipt');
if (response.ok) host.show(await response.json());
```

For a server-owned flow, set `host.src = '/api/jobs/receipt'`. The component opens EventSource on that same-origin route. Set the response content type to text/event-stream and terminate each data line with a blank line.

```text
data: {"id":"receipt","seq":1,"state":"ready","sentAt":1797753600000,"done":false,"notification":{"version":1,"type":"success","content":[{"kind":"title","text":"Receipt ready"},{"kind":"actions","items":[{"type":"custom","label":"Open","value":"open","close":false}]}]}}

```

The component sends the selected custom action as an application/json POST to the same URL with body `{"id":"receipt","seq":1,"event":"open"}`. Authenticate and authorize both requests. Validate the Origin, job ownership, sequence and permitted event before performing work. Publish a new frame after success. Use a single job per src. A terminal frame closes EventSource. A null notification in a terminal frame dismisses the card. If the server answers with an error such as 502, the component opens the stream again with a growing delay for about nine minutes. An address that never opened gets four more tries in fifteen seconds. Remove src or unmount to disconnect. Use a separate host if multiple jobs need independent SSE connections.

For WebSocket, let the app own its connection and use the same frames. The app must close the socket on teardown.

```js
socket.addEventListener('message', event => host.receive(event.data));
host.addEventListener('sonner-action', event => {
  if (!event.detail.command) return;
  event.preventDefault();
  socket.send(JSON.stringify(event.detail.command));
});
```

Both streaming paths also accept standalone v1 notification documents. Only framed updates carry sequence checks and an action command. To override an action, call preventDefault synchronously and optionally assign a promise to event.detail.result. Event detail also has id and action. Listen for sonner-error on the host to diagnose invalid attributes, malformed SSE frames and connection errors. Imperative methods throw on invalid documents. Treat designed actions and URLs as data. Use trusted destinations.

## Local flows and lifecycle

- `host.show(notification)` returns an ID. Reuse the document's id field to update in place.
- `host.play(flow)` returns an ID and starts at the initial state. Custom buttons follow the flow automatically. `host.send(id, event)` simulates a worker event. `host.progress(id, 55)` updates a progress block.
- `host.dismiss(id)` removes one card. Omit the argument to clear the host.
- `host.receive(frame)` accepts JSON strings and objects. It returns false for stale frames.
- A frame in the same state that changes only words or percentages updates the card in place. Focus, clicks and the open section survive. A card that someone closes returns with the next state or the result.
- Reading time stops while the tab is hidden and while the pointer is on any card of the stack.
- The standalone bundle favors compact error messages. Use `parseNotification` and `parseFlow` from `sonner-ssr/json` for detailed authoring errors. Standard status marks use compact vector paths. Custom SVG artwork is preserved.

Run `npm run build`, `npm ci --prefix tests/web --ignore-scripts` and `npm run test:web` with Chromium installed for Playwright. The test packs the library, typechecks a clean consumer and mounts HTML, Vue, Svelte and Angular clients.
