# Measuring the bridge

Local sample on Linux x64, Intel Core i7-1265U, Node 24.22.1, TypeScript 5.9.3, esbuild 0.28.2, beta code at 3c7ce83. Run `npm run build && npm run size && npm run bench`. Results vary with hardware and scheduling.

Each entry is bundled separately with external packages excluded. Gzip sizes are not additive. The App Router also splits the client and server graphs.

| Entry | Minified bytes | Gzip bytes |
| --- | ---: | ---: |
| Core | 1257 | 706 |
| Transport | 2949 | 1566 |
| Next server API | 3370 | 1771 |
| Client | 2044 | 1109 |
| Next receiver graph | 4933 | 2410 |
| Sonner adapter | 2979 | 1525 |
| 1.0.3 index, including its renderer and CSS | 32517 | 9498 |

To reproduce the last row, extract the old src tree from commit 5757c06 and run `LEGACY_ENTRY=/path/to/old/src/index.tsx npm run size`. The original includes a renderer. The beta needs a peer renderer. The difference is not a claim of end-user savings.

Median of five 10,000-operation rounds after one warm-up: manual ID/time plus JSON 1.03 µs, validated event creation plus JSON 1.38 µs, serializing an existing event 0.42 µs. The manual variant does less work. These figures exclude signing, React and HTTP.

An in-memory cookie jar simulates 200 independent requests per row. Each request writes events in order, verifies them and feeds a fresh inbox. Timing includes Web Crypto scheduling. The key is imported once for this microbenchmark. Next.js also resolves cookies and constructs a transport for each API call.

| Events | Concurrent requests | p50 ms | p95 ms | Heap delta after GC, bytes |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 0.233 | 0.427 | 129464 |
| 1 | 20 | 2.162 | 2.901 | 35728 |
| 3 | 1 | 0.566 | 1.228 | -280536 |
| 3 | 20 | 3.267 | 7.690 | 1240 |
| 6 | 1 | 1.072 | 2.215 | 7144 |
| 6 | 20 | 16.285 | 17.790 | -272544 |

Heap deltas are noisy snapshots, not peak memory or evidence of leak freedom. The browser test separately logs batch click-to-visible time and counts POSTs. It expects one action POST and no extra acknowledgement POST. No network latency or throughput claim is derived from the table. A fair comparison with another flash package needs the same signing, scope, redirect, renderer and cleanup contract. No such external benchmark has been verified yet.
