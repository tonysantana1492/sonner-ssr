// Run after npm run pack:demo. Exercise public exports from the installed tarball.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';

const engine = process.env.BROWSER || 'chromium';
const driver = { chromium, firefox, webkit }[engine];
const { outputFiles, metafile } = await build({
  metafile: true,
  stdin: {
    resolveDir: resolve('demo'),
    loader: 'jsx',
    contents: `
import { createRoot } from 'react-dom/client';
import { Toaster, NotificationCenter, LiveNotifications, createQueue, disconnectRealtime } from 'sonner-ssr';
import { mountInbox, notifyInbox } from 'sonner-ssr/inbox';
import 'sonner-ssr/web';

const scope = 'account';
const root = document.querySelector('main');
if (location.search === '?queue') {
  const queue = createQueue({
    scope, persist: true, delay: 30000, retryMs: 30000,
    deliver(doc) {
      const receipt = document.createElement('li');
      receipt.textContent = doc.content.map(block => block.text).join(' ');
      root.append(receipt);
    },
  });
  window.send = title => queue.send({type:'info', title}, {group:'file'});
  window.flush = () => queue.flush();
  document.querySelector('#cancel').onclick = queue.clear;
  document.querySelector('#logout').onclick = () => disconnectRealtime();
} else if (location.search === '?inbox') {
  mountInbox(root, undefined, {scope});
  window.update = ([seq, sentAt, percent]) =>
    notifyInbox({id:'report', title:'Import ' + percent + '%', active:true, seq, sentAt}, scope);
} else {
  createRoot(root).render(<>
    <Toaster/>
    {location.search === '?center' && <NotificationCenter/>}
    <LiveNotifications url="/events"/>
  </>);
  if (location.search === '?both') document.querySelector('sonner-notifications').src = '/web';
}
`,
  },
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  bundle: true,
  write: false,
  platform: 'browser',
});
// Fail if a workspace self-reference bypasses the tarball.
assert.ok(
  Object.keys(metafile.inputs).some((file) => resolve(file) === resolve('demo/node_modules/sonner-ssr/dist/index.js')),
  'Expected the installed package',
);

const browser = await driver.launch();
const button = (page, name) => page.getByRole('button', { name, exact: true });
const card = (page) => page.locator('[data-toast-id="report"]');
const frame = (seq, sentAt, text, state = 'working') => ({
  id: 'report',
  seq,
  sentAt,
  state,
  done: false,
  notification: {
    version: 1,
    type: 'info',
    behavior: { sticky: true },
    content: [
      { kind: 'title', text },
      { kind: 'actions', items: [{ type: 'custom', value: 'submit', label: 'Submit', close: false }] },
    ],
  },
});

async function scenario(name, view, check) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  context.setDefaultTimeout(10000);
  const errors = [];
  const streams = new Map();
  const commands = [];
  const server = createServer(async (req, res) => {
    if (req.method === 'POST') {
      let body = '';
      for await (const part of req) body += part;
      commands.push({ body: JSON.parse(body), res });
    } else if (req.url === '/events' || req.url === '/web') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      res.write(': ready\n\n');
      streams.set(req.url, res);
    } else if (req.url === '/app.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(outputFiles[0].contents);
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        '<!doctype html><meta charset=utf-8><button id=cancel>Cancel</button><button id=logout>Logout</button><main></main><sonner-notifications></sonner-notifications><script src="/app.js"></script>',
      );
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  async function tab() {
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/?' + view);
    return page;
  }
  const publish = (...frames) => {
    const batch = frames.map((item) => 'data: ' + JSON.stringify(item) + '\n\n').join('');
    for (const stream of streams.values()) stream.write(batch);
  };
  try {
    const page = await tab();
    if (['live', 'center', 'both'].includes(view)) await waitFor(() => streams.size === (view === 'both' ? 2 : 1));
    await check({ page, tab, publish, commands });
    assert.deepEqual(errors, []);
    console.log(engine, name, 'passed');
  } catch (e) {
    throw new Error(engine + ' ' + name + ' ' + errors.join(', '), { cause: e });
  } finally {
    await context.close();
    server.closeAllConnections();
    server.close();
  }
}

async function waitFor(condition) {
  const end = Date.now() + 10000;
  while (!condition()) {
    assert.ok(Date.now() < end, 'Timed out waiting for the browser request');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function action(seq, state, status, continuing) {
  return async ({ page, publish, commands }) => {
    publish(frame(5, 1000, 'Before'));
    const submit = button(card(page), 'Submit');
    await submit.click();
    await waitFor(() => commands.length > 0);
    assert.deepEqual(commands[0].body, { id: 'report', seq: 5, event: 'submit' });
    publish(frame(seq, 2000, 'After', state));
    await card(page).getByText('After', { exact: true }).waitFor();
    assert.equal(await submit.isEnabled(), !continuing);
    const response = page.waitForResponse((r) => r.request().method() === 'POST');
    commands[0].res.writeHead(status).end();
    assert.equal((await response).status(), status);
    if (continuing) await card(page).getByText('Submit ✓', { exact: true }).waitFor();
    else {
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))),
      );
      assert.doesNotMatch(await card(page).textContent(), /✓|Action declined or expired/);
      assert.ok(await submit.isEnabled());
    }
    assert.equal(commands.length, 1);
  };
}

async function center({ page, publish }) {
  const summary = page.locator('summary');
  await summary.click();
  const count = (value) => summary.getByText(value, { exact: true }).waitFor();
  publish(frame(5, 1000, 'Import 50%'));
  await count('1');
  await button(page, 'Mark all read').click();
  await count('0');
  publish(frame(6, 1100, 'Import 60%'));
  await page.locator('details').getByText('Import 60%', { exact: true }).waitFor();
  assert.equal(await summary.locator('span').textContent(), '0');
  publish(frame(1, 2000, 'Import 1%'));
  await count('1');
  await page.locator('details').getByText('Import 1%').waitFor();
}

async function ordering({ page, publish }) {
  // Replay a fixed seed so a failed batch can be reproduced without timing assumptions.
  let seed = 731;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  let seq = 0;
  let time = 1000;
  for (let i = 0; i < 12; i++) {
    const batch = [];
    let current;
    for (let j = 0; j < 10; j++) {
      seq = random() % 5 === 0 ? 1 : seq + 1;
      time += 2;
      current = frame(seq, time, 'Current ' + time, random() % 3 ? 'working' : 'review');
      batch.push(current, frame(seq, time, 'Duplicate'), frame(seq + 30, time - 1, 'Late'));
    }
    publish(...batch);
    for (const host of [card(page), page.locator('sonner-notifications')]) {
      await host.getByText('Current ' + time, { exact: true }).waitFor();
      assert.equal(await host.getByText(/Duplicate|Late/).count(), 0);
      assert.equal(await button(host, 'Submit').count(), 1);
    }
  }
}

const update = (page, ...tick) => page.evaluate((args) => window.update(args), tick);
async function inbox({ page }) {
  await update(page, 5, 1000, 50);
  await button(page, 'Mark read Import 50%').click();
  await update(page, 6, 1100, 60);
  await button(page, 'Mark unread Import 60%').waitFor();
  await button(page, 'Unread').click();
  assert.equal(await page.locator('article').count(), 0);
  await update(page, 1, 2000, 1);
  await button(page, 'Mark read Import 1%').waitFor();
  await page.reload();
  await button(page, 'Mark read Import 1%').waitFor();
}

async function shared({ page, tab }) {
  await update(page, 1, 1000, 10);
  const other = await tab();
  await button(other, 'Mark read Import 10%').waitFor();
  // Hold the deferred write in the sender until the other tab has saved its edit.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 5000));
  await update(page, 2, 2000, 20);
  await button(other, 'Mark read Import 10%').click();
  await button(page, 'Mark unread Import 20%').waitFor();
  await page.clock.fastForward(1100);
  await button(other, 'Mark unread Import 20%').waitFor();
  await page.reload();
  await button(page, 'Mark unread Import 20%').waitFor();
  await update(page, 3, 3000, 30);
  await button(other, 'Clear').click();
  await page.locator('article').waitFor({ state: 'detached' });
  await page.clock.fastForward(1100);
  await page.reload();
  assert.equal(await page.locator('article').count(), 0);
}

const send = (page, text) => page.evaluate((title) => window.send(title), text);
async function flush(page) {
  await page.bringToFront();
  await page.evaluate(() => window.flush());
  return page.locator('li').allTextContents();
}
async function interrupted(page) {
  await page.evaluate(async () => {
    const read = Storage.prototype.getItem;
    try {
      Storage.prototype.getItem = function (key) {
        if (key.startsWith('sonner-ssr:pending:')) throw Error('read interrupted');
        return read.call(this, key);
      };
      document.querySelector('#cancel').click();
      await Promise.resolve();
    } finally {
      Storage.prototype.getItem = read;
    }
  });
  assert.ok(await page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith('sonner-ssr:pending:'))));
}

async function reload({ page }) {
  await send(page, 'Cancelled');
  await interrupted(page);
  await page.reload();
  assert.deepEqual(await flush(page), []);
  await send(page, 'Next');
  assert.deepEqual(await flush(page), ['Next']);
}

async function replacement({ page, tab }) {
  await send(page, 'Old');
  const other = await tab();
  await interrupted(page);
  assert.deepEqual(await flush(other), []);
  await send(other, 'Replacement');
  await page.reload();
  assert.deepEqual(await flush(page), ['Replacement']);
  assert.deepEqual(await flush(other), []);
}

async function supersede({ page, tab }) {
  const other = await tab();
  await send(page, 'Old');
  await interrupted(page);
  await send(other, 'Newer');
  await page.reload();
  assert.deepEqual(await flush(page), ['Newer']);
  assert.deepEqual(await flush(other), []);
}

async function failedWrite({ page }) {
  await send(page, 'Old');
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    try {
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('sonner-ssr:pending:')) throw new DOMException('Full', 'QuotaExceededError');
        return write.call(this, key, value);
      };
      window.send('Latest');
    } finally {
      Storage.prototype.setItem = write;
    }
  });
  assert.deepEqual(await flush(page), ['× 2 Latest']);
  await page.reload();
  assert.deepEqual(await flush(page), []);
}

async function offline({ page }) {
  await page.context().setOffline(true);
  await page.evaluate(() => {
    for (let i = 1; i <= 100; i++) window.send('Revision ' + i);
  });
  assert.deepEqual(await flush(page), []);
  await page.context().setOffline(false);
  await page.reload();
  assert.deepEqual(await flush(page), ['× 100 Revision 100']);
  await page.reload();
  assert.deepEqual(await flush(page), []);
}

async function logout({ page }) {
  await send(page, 'Old');
  await interrupted(page);
  await button(page, 'Logout').click();
  assert.deepEqual(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => /^sonner-ssr:(pending|cancelled):/.test(k))),
    [],
  );
  await page.reload();
  assert.deepEqual(await flush(page), []);
}

try {
  await scenario('action during progress', 'live', action(6, 'working', 204, true));
  await scenario('late success after restart', 'live', action(1, 'working', 204, false));
  await scenario('late rejection after restart', 'live', action(1, 'working', 409, false));
  await scenario('same sequence restarted', 'live', action(5, 'working', 204, false));
  await scenario('state transition', 'live', action(6, 'review', 204, false));
  await scenario('center read state', 'center', center);
  await scenario('React and Web Component ordering', 'both', ordering);
  await scenario('inbox read state', 'inbox', inbox);
  await scenario('cross-tab edit and clear during progress', 'inbox', shared);
  await scenario('reload during cancellation retry', 'queue', reload);
  await scenario('cross-tab cancellation and replacement', 'queue', replacement);
  await scenario('replace before cancellation retry', 'queue', supersede);
  await scenario('failed persistence of a replacement', 'queue', failedWrite);
  await scenario('offline grouping across navigation', 'queue', offline);
  await scenario('logout during cancellation retry', 'queue', logout);
} finally {
  await browser.close();
}
