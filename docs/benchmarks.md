# Measurements of earlier versions

The figures on this page belong to 2.0 and 2.5.1, with the names of those versions. The [bundle comparison](benchmark.md) has the ones of today.

## Version 2.0

Local sample on Linux x64, Intel Core i7-1265U, Node 24.22.1, TypeScript 5.9.3, esbuild 0.28.2, source code at 55d051d. Run `npm run build && npm run size && npm run bench`. Results vary with hardware and scheduling.

Each entry is bundled separately with external packages excluded. Gzip sizes are not additive. The App Router also splits the client and server graphs.

| Entry | Minified bytes | Gzip bytes |
| --- | ---: | ---: |
| Core | 1379 | 746 |
| Transport | 3050 | 1603 |
| Next server API | 3471 | 1807 |
| Client | 2284 | 1217 |
| Next receiver graph | 5805 | 2846 |
| Sonner adapter | 3163 | 1609 |
| 1.0.3 index, including its renderer and CSS | 32517 | 9498 |

To reproduce the last row, extract the old src tree from commit 5757c06 and run `LEGACY_ENTRY=/path/to/old/src/index.tsx npm run size`. The original includes a renderer. Version 2 needs a peer renderer. The difference is not a claim of end-user savings.

Median of five 10,000-operation rounds after one warm-up: manual ID/time plus JSON 2.41 µs, validated event creation plus JSON 5.58 µs, serializing an existing event 1.93 µs. The manual variant does less work. These figures exclude signing, React and HTTP.

An in-memory cookie jar simulates 200 independent requests per row. Each request writes events in order, verifies them and feeds a fresh inbox. Timing includes Web Crypto scheduling. The key is imported once for this microbenchmark. Next.js also resolves cookies and constructs a transport for each API call.

| Events | Concurrent requests | p50 ms | p95 ms | Heap delta after GC, bytes |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 0.594 | 1.030 | 130888 |
| 1 | 20 | 4.282 | 7.384 | 61936 |
| 3 | 1 | 1.359 | 2.617 | 69848 |
| 3 | 20 | 11.116 | 13.663 | 432 |
| 6 | 1 | 1.922 | 4.193 | 7192 |
| 6 | 20 | 9.228 | 19.936 | 16000 |

Heap deltas are noisy snapshots, not peak memory or evidence of leak freedom. The browser test separately logs batch click-to-visible time and counts POSTs. It expects one action POST and no extra acknowledgement POST. No network latency or throughput claim is derived from the table. A fair comparison with another flash package needs the same signing, scope, redirect, renderer and cleanup contract. No such external benchmark has been verified yet.

## Browser entry points in the 2.5.1 release

Use a local Sonner 2.0.8 ESM entry as the reference. After building, run `SONNER_REFERENCE_ENTRY=/path/to/sonner/dist/index.mjs npm run size`. The comparison bundles the same two public React exports with React and React DOM external. The standalone entry registers a browser custom element and includes its own shadow styles, JSON validator and local flow player.

| Entry | Minified bytes | Gzip bytes |
| --- | ---: | ---: |
| Sonner 2.0.8 · toast and Toaster | 34,339 | 9,754 |
| Sonner SSR 2.5.1 · toast and Toaster | 16,797 | 6,842 |
| `sonner-ssr/web` · standalone registration | 39,929 | 15,173 |
| React · JSON host, live updates and presets | 63,425 | 23,012 |

These are separate browser builds. The complete npm tarball, the editor, development dependencies and optional model weights are outside this measurement. The React JSON measurement includes JsonHost, showNotification, LiveNotifications, connectSocket and presets.css. It sums the individually compressed JS and CSS files with React and React DOM external. The two React configurations and the custom element cover different APIs.

The 2.4.0 custom element measured 37,039 bytes minified and 14,178 bytes gzip under the same settings. Vibration, the light on progress bars and the fixes to live cards account for the difference. Direct static delivery skips the second bundling pass. The [static export](web.md#static-compression) produces a 39,944-byte module, a 15,188-byte gzip file and a 13,718-byte Brotli file. These three files encode the same module. The server selects one per request.
