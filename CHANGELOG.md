# 2.0.0-beta.1 (unreleased)

- Breaking: removed the embedded renderer, global queue, inline script, CommonJS entry and bundled stylesheet.
- Added signed flash cookies, optional tenant/session binding, form state, custom adapters and Next.js integration.
- Added opt-in duplicate grouping, delivery hooks, per-kind durations and responsive Sonner viewport options.
- Added a single Notifications layout component and direct npm installation from Git.
- A full pending queue now returns null. Coalesced events stay consumed and the client uses server timestamps for verified messages.
- Updated test dependencies to Next.js 16.5.3 and Sonner 2.0.8.
- Included a packed-consumer demo and CI checks. No npm release has been made by this branch.
