# Match a project's design system

Use the optional `sonner-ssr/theme` module in a browser. It reads computed CSS variables on the supplied element, including inherited tokens. By default it reads the document root. It works with the Web Component and React JSON renderer. It adds no code to the standalone web entry.

```ts
import 'sonner-ssr/web';
import { themeNotification, themeFlow } from 'sonner-ssr/theme';

const host = document.querySelector('sonner-notifications')!;
const doc = await fetch('/notification').then(r => r.json());
host.show(themeNotification(doc, host));

// When the server sends a full flow, resolve the theme once across its states.
const flow = await fetch('/flow.json').then(r => r.json());
host.play(themeFlow(flow, host));
```

For React, pass the result of `themeNotification(doc)` to `showNotification` from `sonner-ssr/json/client`. Call the helper when showing a new notification so it picks up theme switches. For a burst of updates read the tokens once with `readTheme(host)`, reuse the result as the second argument and refresh it when the app changes theme. Existing cards retain their snapshot. The built-in SSE subscription uses the supplied document as delivered. For client-side styling of SSE frames, read the event with EventSource, apply the helper to each non-null frame.notification and pass the frame to host.receive. Forward any authorized server actions through the sonner-action handler described in [Web Component delivery](web.md).

## Token mapping

| JSON key | CSS variables in priority order |
| --- | --- |
| accent | --sonner-accent, --primary, --color-primary, --brand, --accent |
| background | --sonner-background, --card, --background, --color-background, --surface, --bg |
| foreground | --sonner-foreground, --card-foreground, --foreground, --color-foreground, --text, --ink |
| radius | --sonner-radius, --radius, --radius-lg, --border-radius |
| font | --sonner-font, --font-sans, --font-family, --font-body |

Only detected fields override appearance. Blocks, explicit block colors, action handlers, layout and transitions remain intact. Use aliases such as `--sonner-accent: var(--company-brand)` to adapt custom names. Theme helpers validate documents before and after merging. They never modify the input.

On the server pass CSS declarations for one theme or a flat object. Plain JSON keys take precedence over CSS aliases. Hex colors, numeric radii, px, rem and font categories work without a browser. A rem defaults to 16 pixels on the server. In a browser, opaque RGB, HSL, OKLCH, OKLab, Lab and LCH values can also be converted to sRGB hex. Fonts map to system, serif, mono or rounded. No font files are fetched. Only supported declarations are read. Pasted CSS is never installed.

```ts
const themed = themeNotification(doc, { accent: '#2459d3', radius: 12, font: 'mono' });
```

## Playground

In **Notification → Match design system** or **Flow Studio → Global styles**, paste one theme's CSS variables or flat JSON. **Read page theme** detects variables on the current playground page. To read another project, run `copy(JSON.stringify(readTheme()))` in its browser console with the imported helper available, or paste its CSS directly. Review the preview and select **Apply theme**. Flow Studio applies one undoable change across all states. Copy for AI, JSON and shared links keep the resolved appearance.
