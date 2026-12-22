# Motion

JSON notifications animate without any configuration. The same rules apply to `sonner-ssr/json/client`, `sonner-ssr/json/next`, `sonner-ssr/live/client` and `sonner-ssr/web`.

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

In React, pass an event with a stable ID to `showNotification`. Live flows already do this.

## Arrival and departure

Web Component cards arrive from the edge where they are placed. Set `appearance.motion` to `slide`, `fade` or `pop` to choose another entrance. A dismissed card fades for 260 ms while the stack closes the gap. In React, the existing stack handles arrivals and departures.

## Light the border

Set `appearance.glow` to `true` for a notification that should not go unnoticed. It works like a flash. Light touches the edge that faces the page, runs round both sides of the card and is gone in about half a second.

```ts
await toast.send({
  version: 1,
  type: 'success',
  appearance: { glow: true },
  content: [{ kind: 'title', text: 'Payment received' }],
});
```

The light uses the color of the type, or `appearance.accent` if you set one. It runs once per card. Updating the same ID does not repeat it. In the Studio presets, pass `glow: true` in `design`. Older browsers without `mask-clip: no-clip` show the card with no light.

## Turn it off

Set `appearance.still` to `true` for one notification. The reduced motion preference of the operating system disables these animations for every notification. Both keep the final content and the timers. Browsers and test environments without the Web Animations API update instantly.

## Checks

Run `node scripts/test-motion.mjs` after a build. Set `BROWSER` to `firefox` or `webkit` to repeat it in another engine.
