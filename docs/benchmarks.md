# Measuring the bridge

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
