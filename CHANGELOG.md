# 2.2.0

- Added ten editable demo templates, including two timed AI jobs. The agent handoff includes the design, styles and a React reference renderer.
- Added `behavior.startExpanded`, independent touch and hover stack controls, swipe dismissal, and an inset countdown glow. Fixed rich color precedence and preserved spacing around filled action buttons.

- Added a searchable template gallery, compressed editable links, optional design token matching, visual regression checks and four runnable backend examples.

- Added flow documents, live SSE jobs, WebSocket integration, smart queues, channel adapters, DevTools and optional agent tooling.

- Added global modal live-region routing, heap regression tests, Sonner client API coverage, custom JSX, cancel actions, async promise formatters and bounded text history. Dismissal callbacks receive the toast object.

- Added optional JSON server notifications, a v1 schema, SVG and URL icons, template variables and playground import/export.

- Replaced the external Sonner dependency with a React renderer, bounded queue and scoped viewports. Existing client imports must use the same store as the viewport.
- Added Studio presets, expandable actions, design sharing, client updates and optional session history.
- Added setup, migration and diagnostics commands, local redirect helpers and promise notifications.
- See the [renderer report](docs/renderer-2.2.md) for the compatibility changes, browser coverage and manual checks.

# 2.0.0

- Breaking: removed the embedded renderer, global queue, inline script, CommonJS entry and bundled stylesheet.
- Added signed flash cookies, optional tenant/session binding, form state, custom adapters and Next.js integration.
- Added opt-in duplicate grouping, delivery hooks, per-kind durations and responsive Sonner viewport options.
- Added a single Notifications layout component and direct npm installation from Git.
- A full pending queue now returns null. Coalesced events stay consumed and the client uses server timestamps for verified messages.
- Updated test dependencies to Next.js 16.5.3 and Sonner 2.0.8.
- Included a packed-consumer demo and CI checks.
