// Run after npm run pack:demo. The scheduled run and the PR smoke test use the same browser path.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const full = process.argv.includes('--full');
const seconds = full && !process.argv.includes('--accelerated') ? 3600 : 0;
const tabs = full ? 20 : 3;
const rounds = full ? 1000 : 12;
const batch = 5;
const interval = (seconds * 1000) / rounds;
const seed = Number(process.env.SOAK_SEED || new Date().toISOString().slice(0, 10).replaceAll('-', ''));
assert.ok(Number.isSafeInteger(seed));
let state = seed;
function random(n) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state % n;
}
const report = { seed, tabs, rounds, batch, seconds, completed: 0, reconnects: 0, memory: [], errors: [] };
console.log('Endurance', report);
const { outputFiles, metafile } = await build({
  metafile: true,
  stdin: {
    resolveDir: resolve('demo'),
    loader: 'jsx',
    contents: `
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner-ssr';
import 'sonner-ssr/web';
window.accepted = 0;
window.addEventListener('sonner-ssr:frame', () => window.accepted++);
const web = document.createElement('sonner-notifications');
web.addEventListener('sonner-error', e => {
  if (e.detail?.message !== 'Live stream disconnected') throw e.detail;
});
web.setAttribute('src','/web');
web.setAttribute('realtime','');
document.body.append(web);
createRoot(document.querySelector('main')).render(<Toaster realtime={{url:'/react'}} visibleToasts={5}/>);
`,
  },
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  bundle: true,
  write: false,
});
// Fail if a workspace self-reference bypasses the tarball.
assert.ok(
  Object.keys(metafile.inputs).some((file) => resolve(file) === resolve('demo/node_modules/sonner-ssr/dist/index.js')),
  'Expected the installed package',
);

const browser = await chromium.launch();
const context = await browser.newContext({ reducedMotion: 'reduce' });
context.setDefaultTimeout(15000);
const servers = [];
const readers = [];
async function connected(streams) {
  const end = performance.now() + 15000;
  while (!streams.has('/react') || !streams.has('/web')) {
    assert.ok(performance.now() < end, 'SSE connection timeout');
    await sleep(25);
  }
}

// A loopback port per tab keeps two real EventSources per page below the HTTP/1 origin limit.
async function openTab(index) {
  const streams = new Map();
  const cursors = new Map();
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const key = url.pathname;
    if (key === '/react' || key === '/web') {
      const after = req.headers['last-event-id'] || url.searchParams.get('after');
      if (cursors.has(key) && after !== cursors.get(key))
        report.errors.push({ index, key, expected: cursors.get(key), after });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      res.write('retry: 75\nevent: ready\ndata: 0\n\n');
      streams.set(key, res);
      res.on('close', () => {
        if (streams.get(key) === res) streams.delete(key);
      });
    } else if (key === '/app.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(outputFiles[0].contents);
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><meta charset=utf-8><main></main><script src="/app.js"></script>');
    }
  });
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const page = await context.newPage();
  page.on('pageerror', (e) => report.errors.push({ index, error: e.message }));
  page.on('crash', () => report.errors.push({ index, error: 'page crashed' }));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await connected(streams);
  const session = await context.newCDPSession(page);
  let cursor = 0;
  let accepted = 0;
  let previous = [];
  async function run(round, restart, disconnect) {
    if (disconnect) {
      for (const [key, res] of streams) {
        cursors.set(key, String(cursor));
        streams.delete(key);
        res.end();
      }
      await connected(streams);
      cursors.clear();
      report.reconnects += 2;
    }
    const frames = [];
    function push(id, seq, sentAt, text, valid = true) {
      const notification = text
        ? {
            version: 1,
            type: 'info',
            behavior: { sticky: true },
            appearance: { limit: batch },
            content: [{ kind: 'title', text }],
          }
        : null;
      const frame = { id, seq, sentAt, state: 'working', done: !notification, notification };
      frames.push('id: ' + ++cursor + '\ndata: ' + JSON.stringify(frame) + '\n\n');
      if (valid) accepted++;
    }
    for (const id of previous) push(id, 4, 5000, null);
    const ids = [];
    for (let j = 0; j < batch; j++) {
      const id = 'task_' + index + '_' + round + '_' + j;
      ids.push(id);
      push(id, 2, 1000, 'Starting ' + id);
      const seq = restart === j ? 1 : 3;
      push(id, seq, 2000, 'Ready ' + id);
      push(id, seq, 2000, 'Duplicate ' + id, false);
      push(id, seq + 5, 1500, 'Stale ' + id, false);
    }
    previous = ids;
    const wire = frames.join('');
    assert.equal(streams.size, 2);
    for (const res of streams.values()) res.write(wire);
    await page.waitForFunction(
      ({ ids, accepted }) => {
        if (window.accepted !== accepted) return false;
        const react = document.querySelectorAll('[data-toast-id]');
        const web = document.querySelector('sonner-notifications').shadowRoot.querySelectorAll('[data-id]');
        const matches = (nodes, key) =>
          nodes.length === ids.length &&
          ids.every((id) =>
            Array.from(nodes).some((n) => n.dataset[key] === id && n.textContent.includes('Ready ' + id)),
          );
        return matches(react, 'toastId') && matches(web, 'id');
      },
      { ids, accepted },
      { polling: 30 },
    );
    report.completed += ids.length;
  }
  async function memory() {
    await session.send('HeapProfiler.collectGarbage');
    const { usedSize } = await session.send('Runtime.getHeapUsage');
    const { nodes, jsEventListeners } = await session.send('Memory.getDOMCounters');
    return { heap: usedSize, nodes, listeners: jsEventListeners };
  }
  return { run, memory };
}

const start = performance.now();
try {
  for (let i = 0; i < tabs; i++) readers.push(await openTab(i));
  const ready = performance.now();
  const period = full ? 100 : 4;
  for (let round = 0; round < rounds; round++) {
    const drop = round % period === 1 ? random(tabs) : -1;
    await Promise.all(readers.map((reader, index) => reader.run(round, random(batch), index === drop)));
    assert.deepEqual(report.errors, []);
    if ((round + 1) % period === 0) {
      const sample = {
        round: round + 1,
        elapsed: Math.round((performance.now() - ready) / 1000),
        tabs: await Promise.all(readers.map((r) => r.memory())),
      };
      report.memory.push(sample);
      console.log(
        'Progress',
        report.completed,
        'reconnects',
        report.reconnects,
        'max heap',
        Math.max(...sample.tabs.map((t) => t.heap)),
      );
    }
    const delay = ready + (round + 1) * interval - performance.now();
    if (delay > 0) await sleep(delay);
  }
  assert.equal(report.completed, tabs * batch * rounds);
  assert.ok(report.reconnects > 0);
  // Compare post-GC measurements after warmup. Allow caches, reject sustained unbounded growth.
  const first = report.memory[0].tabs;
  const last = report.memory.at(-1).tabs;
  for (const [i, t] of last.entries()) {
    assert.ok(t.heap - first[i].heap < 16 * 1024 * 1024, 'Heap growth in tab ' + i);
    assert.ok(t.nodes - first[i].nodes < 1500, 'DOM growth in tab ' + i);
    assert.ok(t.listeners - first[i].listeners < 500, 'Listener growth in tab ' + i);
  }
  console.log('Endurance passed', report.completed);
} catch (e) {
  report.errors.push(String(e));
  throw e;
} finally {
  report.elapsedSeconds = (performance.now() - start) / 1000;
  writeFileSync('endurance.json', JSON.stringify(report, null, 2));
  await browser.close();
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
}
