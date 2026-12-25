import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createRealtime, redisBroker } from 'sonner-ssr/realtime/server';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `import { createRoot } from 'react-dom/client';
      import { RealtimeToaster } from 'sonner-ssr/realtime/client';
      import { Toaster } from 'sonner-ssr/sonner';
      createRoot(document.querySelector('main')).render(location.pathname==='/shared'?<Toaster realtime={{sessionKey:'login-1'}}/>:<RealtimeToaster />);`,
  },
  jsx: 'automatic',
  bundle: true,
  write: false,
  minify: true,
});
const api = createRealtime();
const active = new Set();
let connections = 0;
const routes = api.routes({
  authorize: (request) =>
    request.headers.get('cookie') === 'session=alice' ? { userId: 'alice', sessionKey: 'login-1' } : null,
});
// Pub/Sub stores nothing, so any moment without a subscription loses a message.
const topics = new Map();
const live = createRealtime(
  redisBroker(
    {
      async publish(topic, value) {
        for (const fn of topics.get(topic) ?? []) fn(value);
      },
    },
    {
      async subscribe(topic, fn) {
        await new Promise((r) => setTimeout(r, 30));
        topics.set(topic, (topics.get(topic) ?? new Set()).add(fn));
      },
      async unsubscribe(topic, fn) {
        topics.get(topic).delete(fn);
      },
    },
    console.error,
  ),
);
const rotating = live.routes({ authorize: () => 'alice', maxConnectionMs: 2000 });
const server = createServer(async (req, res) => {
  if (req.url === '/web.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(readFileSync('dist/web.js'));
  } else if (req.url.startsWith('/api/sonner-ssr/realtime')) {
    const abort = new AbortController();
    res.on('close', () => {
      active.delete(abort);
      abort.abort();
    });
    const response = await (req.headers.referer?.endsWith('/rotate') ? rotating : routes).GET(
      new Request('http://localhost' + req.url, { headers: req.headers, signal: abort.signal }),
    );
    if (response.status === 200 && !req.url.includes('check=')) {
      active.add(abort);
      connections++;
    }
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } else {
    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Set-Cookie', 'session=alice; Path=/; HttpOnly; SameSite=Lax');
    res.end(
      req.url === '/web'
        ? '<sonner-notifications realtime></sonner-notifications><script type="module" src="/web.js"></script>'
        : '<main></main>',
    );
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
try {
  browser = await chromium.launch();
  const origin = 'http://127.0.0.1:' + server.address().port;
  for (const mode of ['react', 'web']) {
    const page = await browser.newPage();
    page.setDefaultTimeout(9000);
    await page.goto(origin + '/' + mode);
    if (mode === 'react') await page.addScriptTag({ content: outputFiles[0].text });
    // Wait for the server subscription before publishing.
    for (let attempt = 0; !active.size && attempt < 100; attempt++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(active.size, 1);
    const card = await api.start('alice', { type: 'info', title: 'Working', behavior: { sticky: true } });
    await page.getByText('Working', { exact: true }).waitFor();
    await card.update({ type: 'info', title: 'Updated', behavior: { sticky: true } });
    await page.getByText('Updated', { exact: true }).waitFor();
    // End the connection while the card is sticky. The result must survive the gap.
    const count = connections;
    for (const abort of active) abort.abort();
    await new Promise((r) => setTimeout(r, 100));
    await card.finish({ type: 'success', title: 'Done' });
    await page.getByText('Done', { exact: true }).waitFor();
    assert.ok(connections > count);
    await api.send('alice', { type: 'success', title: 'Another message' });
    await page.getByText('Another message', { exact: true }).waitFor();
    assert.equal(active.size, 1, 'Terminal frames must not close the global stream');
    await page.close();
    for (let attempt = 0; active.size && attempt < 100; attempt++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(active.size, 0);
  }
  {
    const page = await browser.newPage();
    await page.goto(origin + '/rotate');
    await page.evaluate(() => {
      window.received = [];
      window.addEventListener('sonner-ssr:frame', (e) => window.received.push(e.detail.id));
    });
    const before = connections;
    await page.addScriptTag({ content: outputFiles[0].text });
    while (!topics.get([...topics.keys()][0])?.size) await new Promise((r) => setTimeout(r, 20));
    const sent = [];
    for (const end = Date.now() + 9000; Date.now() < end; await new Promise((r) => setTimeout(r, 15)))
      sent.push(await live.send('alice', { type: 'info', title: 'Message ' + sent.length }));
    await new Promise((r) => setTimeout(r, 300));
    const received = await page.evaluate(() => window.received);
    assert.ok(connections - before >= 4, 'Expected several rotations');
    assert.deepEqual(received.toSorted(), sent.toSorted());
    await page.close();
    for (let i = 0; active.size && i < 100; i++) await new Promise((r) => setTimeout(r, 50));
    console.log('Pub/Sub delivered', sent.length, 'messages once each over', connections - before, 'connections.');
  }
  const context = await browser.newContext();
  context.setDefaultTimeout(8000);
  const open = async () => {
    const page = await context.newPage();
    await page.goto(origin + '/shared');
    const check = page.waitForResponse((r) => r.url().includes('check=1') && r.status() === 204);
    await page.addScriptTag({ content: outputFiles[0].text });
    await check;
    return page;
  };
  const before = connections;
  const first = await open();
  for (let i = 0; !active.size && i < 100; i++) await new Promise((r) => setTimeout(r, 50));
  const second = await open();
  await new Promise((r) => setTimeout(r, 250));
  const job = await api.notify('alice').loading('Shared');
  for (const page of [first, second]) await page.getByText('Shared', { exact: true }).waitFor();
  assert.equal(connections, before + 1);
  await first.close();
  await job.success('Recovered');
  await second.getByText('Recovered', { exact: true }).waitFor();
  assert.equal(connections, before + 2);
  await api.invalidate('alice');
  await second.getByText('Recovered', { exact: true }).waitFor({ state: 'detached' });
  await second.close();
  await context.close();
  console.log('React and Web Component reconnect, recover a missed finish, share a session and invalidate it.');
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
}
