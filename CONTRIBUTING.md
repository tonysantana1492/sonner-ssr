# Contributing to Sonner SSR

Thanks for helping. Bug reports, ideas, documentation and code are all welcome. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Before you start

- **Bugs and ideas:** search the [open issues](https://github.com/tonysantana1492/sonner-ssr/issues) first, then open a new one.
- **Small fixes:** go straight to a pull request.
- **New features or API changes:** open an issue first, so we agree on the approach before you spend time on it.
- **Security problems:** never open a public issue. Follow [SECURITY.md](SECURITY.md).

New here? Look for [good first issues](https://github.com/tonysantana1492/sonner-ssr/labels/good%20first%20issue).

## Set up

You need Node 24 and pnpm 12.23.0. [Fork the repository](https://github.com/tonysantana1492/sonner-ssr/fork), then:

```sh
git clone https://github.com/YOUR-USER/sonner-ssr.git
cd sonner-ssr
git switch -c my-change
pnpm install --frozen-lockfile --ignore-scripts
```

## Check your change

```sh
npm run lint
npm test
npm run typecheck
npm run size
```

`npm test` builds the package first. It also checks the documentation: every entry and every name in the README, the guides and the skill must exist, and the examples use names that say what they hold, never one letter. Also useful: `npm run coverage` and `npm run bench` for local timings.

### Browser tests

Run these when you change delivery, the renderer or the demo.

```sh
pnpm exec playwright install chromium
export SONNER_SSR_SECRET=$(openssl rand -hex 32)
PORT=3100 npm run demo
```

In a second shell, run `npm run test:e2e`. Repeat against a production build with `npm run build:demo` and `PORT=3100 npm run start:demo`.

After `npm run pack:demo`, `npm run test:bundle` builds a small app with webpack and with Turbopack and checks the first download of its page: the code of the server and of the cards must stay out of it. Run it when you change what an entry exports or imports.

After `npm run pack:demo`, run `BROWSER=firefox node scripts/test-boundaries.mjs` to exercise the installed package across windows, failed downloads, session changes and gestures. Use `chromium` or `webkit` for the other engines. Pass part of a case name as an argument to isolate it.

## Open the pull request

1. Keep it to one change, and explain what users will notice.
2. Add a regression test for a fix, or a test for new behavior.
3. State the affected version and the expected delivery semantics where they apply.
4. Preserve client directives, and keep renderer-specific behavior behind adapters.
5. Target `main`. Changes to the website and playground target `gh-pages`.

`main` is protected. Every change arrives through a pull request, all CI checks must pass and review conversations must be resolved before merging. If this is your first contribution, a maintainer has to approve the CI run before it starts.

A maintainer merges pull requests and decides separately when to publish to npm. By contributing, you agree that your work is released under the [MIT license](LICENSE).
