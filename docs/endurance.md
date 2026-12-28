# Browser endurance

The Browser endurance workflow runs a short test on pull requests and a full test every day at 07:17 UTC on the default branch. Manual runs use the full profile. The nightly run is separate from pull request checks.

| Profile | Chromium tabs | Notifications | Pacing |
| --- | ---: | ---: | --- |
| Pull request | 3 | 180 | As fast as the UI confirms each batch |
| Nightly | 20 | 100,000 | One hour of traffic |
| Local accelerated | 20 | 100,000 | As fast as the UI confirms each batch |

Each tab consumes the installed tarball and opens a real SSE connection for each renderer. A separate loopback port per tab avoids the browser's HTTP/1 connection limit. These tabs exercise concurrent rendering with independent origins. The recovery matrix tests shared storage across same-origin tabs separately in Chromium, Firefox and WebKit.

Both renderers receive the same five IDs per batch, followed by updates, sequence restarts, duplicates and late messages. Each ID counts once. The next batch retires its predecessors. Every batch checks the rendered IDs and titles in React and the shadow DOM, plus the number of frames accepted by React. The server closes selected connections and verifies their resume cursors before sending the next batch. The seed controls the choice of restarted tasks and disconnected tabs.

## Replay a run

Install the locked dependencies, then run the following commands from the repository root. Replace the sample seed with the one recorded in the failed run.

```sh
npm run pack:demo
pnpm exec playwright install chromium
node scripts/test-endurance.mjs
SOAK_SEED=20261228 node scripts/test-endurance.mjs --full --accelerated
SOAK_SEED=20261228 node scripts/test-endurance.mjs --full
```

For 14 days, each run keeps an `endurance.json` artifact with the seed, profile, notifications, reconnect count, errors and post-GC samples per tab. The full run samples every 100 rounds. The first sample allows ten percent of the run for warmup. The final sample must stay within 16 MiB of JS heap, 1,500 DOM nodes and 500 event listeners of that baseline in every tab. These thresholds flag large regressions. Slow leaks may need longer observation. Browser scheduling and network timing vary across machines even with the same seed.
