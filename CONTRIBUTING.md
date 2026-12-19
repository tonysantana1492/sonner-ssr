# Contributing

Use Node 24 and pnpm 12.23.0. Run `pnpm install --frozen-lockfile --ignore-scripts`, then `npm test`, `npm run typecheck`, `npm run lint`, `npm run size` and `npm run coverage`. Run `npm run bench` for local timings. Run `pnpm exec playwright install chromium` and set SONNER_SSR_SECRET to a fresh random test value. Run the playground on port 3100 using `PORT=3100 npm run demo`, then `npm run test:e2e` in a second shell. Repeat with `npm run build:demo` and `PORT=3100 npm run start:demo`.

Open a focused PR with the affected version, expected delivery semantics and a regression test. Preserve client directives and keep renderer-specific behavior behind adapters. Review tarballs can be prepared manually in Actions. Publishing requires a separate maintainer decision.
