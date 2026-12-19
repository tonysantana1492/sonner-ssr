import { cpus } from 'node:os';
import { createFlash } from 'sonner-ssr';
import { createTransport } from 'sonner-ssr/transport';
import { createInbox } from 'sonner-ssr/client';
import assert from 'node:assert/strict';
const bus = createTransport({ secret: 'benchmark-only-key-never-use-in-production', scope: 'bench' });
const N = 10000;
console.log(process.version, process.platform, process.arch, cpus()[0].model);
const e = createFlash('success', 'Saved');
for (const [name, run] of [
  [
    'manual JSON',
    () => JSON.stringify({ id: crypto.randomUUID(), type: 'success', title: 'Saved', expiresAt: Date.now() + 30000 }),
  ],
  ['validated JSON', () => JSON.stringify(createFlash('success', 'Saved'))],
  ['encode existing object', () => JSON.stringify(e)],
]) {
  const samples = [];
  for (let round = 0; round < 6; round++) {
    const start = performance.now();
    let length = 0;
    for (let i = 0; i < N; i++) length += run().length;
    assert(length > 0);
    if (round) samples.push(((performance.now() - start) * 1000) / N);
  }
  console.log(name, 'median µs/op', samples.sort((a, b) => a - b)[2].toFixed(2));
}
async function request(count) {
  const queue = [];
  const jar = { getAll: () => queue, set: (name, value) => queue.push({ name, value }) };
  const start = performance.now();
  for (let i = 0; i < count; i++) await bus.write(jar, 'info', 'Saved');
  const messages = await bus.read(jar);
  const inbox = createInbox();
  let displayed = 0;
  for (const { event, cookie } of messages) inbox(event, () => displayed++, {}, cookie);
  assert.equal(displayed, count);
  return performance.now() - start;
}
await request(1);
for (const count of [1, 3, 6])
  for (const parallel of [1, 20]) {
    global.gc?.();
    const before = process.memoryUsage().heapUsed;
    const samples = [];
    for (let i = 0; i < 200 / parallel; i++)
      samples.push(...(await Promise.all(Array.from({ length: parallel }, () => request(count)))));
    samples.sort((a, b) => a - b);
    global.gc?.();
    console.log({
      count,
      parallel,
      p50ms: +samples[99].toFixed(3),
      p95ms: +samples[189].toFixed(3),
      heapDeltaBytes: process.memoryUsage().heapUsed - before,
    });
  }
