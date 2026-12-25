# Motion

JSON notifications animate without any configuration. The same rules apply to `toast.send` in the browser, to messages of the server, to live jobs and to the Web Component.

## Updates

Send another notification with the same ID, or let a flow change state. The card compares both versions:

| Part | What happens |
| --- | --- |
| Card | Its height, background and corner radius continue from the current value |
| Unchanged block | Glides to its new position. Images and icons also change size |
| Changed block | The old content fades out and the new content fades in |
| Number inside a text | Changes in place |
| Progress bar | Fills from the previous value |

Blocks are matched by kind and order. A second update during the animation continues from what is on screen. If updates arrive less than 400 ms apart, text changes without a fade. Buttons in the new state work immediately. The outgoing copy is inert, hidden from assistive technology and removed after 200 ms.

```ts
host.show({ version: 1, id: 'order', type: 'info', content: [{ kind: 'title', text: 'Order received' }] });
host.show({ version: 1, id: 'order', type: 'success', content: [{ kind: 'title', text: 'Out for delivery' }] });
```

In React, call `toast.send` from `sonner-ssr` twice with the same `id`. Live flows already do this.

```ts
import { toast } from 'sonner-ssr';

await toast.send({ id: 'order', type: 'info', title: 'Order received' });
await toast.send({ id: 'order', type: 'success', title: 'Out for delivery' });
```

## Arrival and departure

Web Component cards arrive from the edge where they are placed. Set `appearance.motion` to `slide`, `fade` or `pop` to choose another entrance. A dismissed card fades for 260 ms while the stack closes the gap. In React, the existing stack handles arrivals and departures.

## Light the border

Set `appearance.glow` to `true` for a notification that should not go unnoticed. Threads of light run round the outline of the card from the side that faces the page. A halo swells where they meet, and the card comes into focus inside. The light is gone in less than a second.

```ts
import { toast } from 'sonner-ssr/server';

await toast.send({
  version: 1,
  type: 'success',
  appearance: { glow: true },
  content: [{ kind: 'title', text: 'Payment received' }],
});
```

The light uses the color of the type, or `appearance.accent` if you set one. It follows `appearance.radius` and any of the six positions. It runs once per card. Updating the same ID does not repeat it, and an update in the first moments keeps the light on the new card. With `appearance.motion`, the card keeps that entrance and the light runs around it. `<Toaster appearance={{ glow: true }} />` lights the messages of the server that bring no `appearance`. They get the glass preset with it, unless you add another one.

The light is a canvas next to the card. It removes itself, takes no clicks and is hidden from assistive technology. Browsers without `roundRect` on canvas, and pages in the background, show the card with its usual entrance.

## Turn it off

Set `appearance.still` to `true` for one notification. The reduced motion preference of the operating system disables these animations for every notification. Both keep the final content and the timers. Browsers and test environments without the Web Animations API update instantly.

## Checks

Run `node scripts/test-motion.mjs` after a build. Set `BROWSER` to `firefox` or `webkit` to repeat it in another engine.
