// Exercise the installed package, including the gap between mounting and loading the realtime chunk.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { basename, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';

const engine = process.env.BROWSER || 'chromium';
const { outputFiles } = await build({
  stdin: {
    resolveDir: resolve('demo'),
    loader: 'jsx',
    contents: `
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { Toaster, NotificationCenter, createFlash, useFlash, toast, disconnectRealtime, createQueue } from 'sonner-ssr';
import { mountInbox, notifyInbox, clearInbox } from 'sonner-ssr/inbox';
function App() {
  const [flash, send] = useState(null);
  const [url, change] = useState(location.search === '?live' ? '/first' : '');
  useFlash(flash);
  useEffect(() => {
    Object.assign(window, { toast, disconnectRealtime, createQueue, notifyInbox, clearInbox,
      login: () => change('/second'),
      flash: id => send(createFlash('info', 'Record ' + id, {id, duration:Infinity})) });
  }, []);
  return <><NotificationCenter storageKey="history"/><Toaster closeButton realtime={url && {url}}/></>;
}
mountInbox(document.querySelector('aside'), undefined, {scope:'team'});
createRoot(document.querySelector('main')).render(<App/>);
`,
  },
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: 'out',
  write: false,
});
const assets = new Map(outputFiles.map((file) => ['/' + basename(file.path), file.contents]));
const chunk = [...assets.keys()].find((path) => path.startsWith('/realtime-connect-'));
assert.ok(chunk);
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (assets.has(path)) {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(assets.get(path));
  } else if (path === '/first' || path === '/second') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const frame = {
      id: 'job',
      seq: 1,
      sentAt: 1,
      done: false,
      state: 'working',
      notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Connected ' + path }] },
    };
    res.write('data: ' + JSON.stringify(frame) + '\n\n');
  } else {
    res.setHeader('Content-Type', 'text/html');
    res.end(
      '<!doctype html><meta name="viewport" content="width=device-width"><main></main><aside></aside><script type="module" src="/stdin.js"></script>',
    );
  }
});
const browser = await { chromium, firefox, webkit }[engine].launch();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
async function scenario(name, run) {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  const errors = [];
  context.setDefaultTimeout(10000);
  context.on('weberror', (error) => errors.push(error.error().message));
  const tab = async () => {
    const page = await context.newPage();
    await page.goto(origin);
    await page.waitForFunction(() => !!window.flash);
    return page;
  };
  try {
    await run(await tab(), tab);
    assert.deepEqual(errors, []);
    console.log(engine, name, 'passed');
  } finally {
    await context.close();
  }
}
try {
  await scenario('logout while importing, then login', async (page) => {
    const requests = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'eventsource') requests.push(new URL(r.url()).pathname);
    });
    await page.route(origin + chunk, async (route) => {
      await page.evaluate(() => disconnectRealtime());
      await route.continue();
    });
    await Promise.all([
      page.waitForResponse(origin + chunk),
      page.goto(origin + '/?live', { waitUntil: 'domcontentloaded' }),
    ]);
    await page.waitForFunction(() => !!window.flash);
    // Import the very same module to observe completion of the previous import.
    await page.evaluate(async (url) => {
      await import(url);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      window.login();
    }, origin + chunk);
    await page.getByText('Connected /second', { exact: true }).waitFor();
    assert.deepEqual(requests, ['/second']);
    await page.evaluate(() => disconnectRealtime());
    await page.locator('li[data-sonner-toast]').waitFor({ state: 'detached' });
  });
  await scenario('concurrent Inbox writers and reload', async (page, tab) => {
    const pages = [page, await tab()];
    for (let round = 0; round < 4; round++) {
      await page.evaluate(() => clearInbox('team'));
      await Promise.all(pages.map((p) => p.locator('article').first().waitFor({ state: 'detached' })));
      const at = Date.now() + 100;
      await Promise.all(
        pages.map((p, i) =>
          p.evaluate(
            async ({ at, i, round }) => {
              await new Promise((resolve) => setTimeout(resolve, at - Date.now()));
              for (let j = 0; j < 5; j++) {
                const id = 'item-' + round + '-' + i + '-' + j;
                notifyInbox({ id, title: id }, 'team');
              }
            },
            { at, i, round },
          ),
        ),
      );
      await Promise.all(pages.map((p) => p.locator('article').nth(9).waitFor()));
    }
    await page.reload();
    await page.locator('article').nth(9).waitFor();
    const titles = await page
      .locator('article button:first-child')
      .evaluateAll((buttons) => buttons.map((b) => b.firstChild.textContent));
    assert.deepEqual(
      titles.sort(),
      Array.from({ length: 10 }, (_, i) => 'item-3-' + Math.floor(i / 5) + '-' + (i % 5)),
    );
  });
  await scenario('legacy Inbox migration, independent scopes and logout', async (page) => {
    await page.evaluate(() => {
      const item = {
        id: 'old',
        title: 'Archived',
        time: 1,
        read: true,
        active: false,
        seq: 0,
        app: '',
        category: 'Notes',
        sender: '',
      };
      localStorage.setItem('sonner-ssr:inbox:team', JSON.stringify([item]));
      localStorage.setItem('sonner-ssr:inbox:team:other', JSON.stringify([item]));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Mark unread Archived' }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Mark unread Archived' }).waitFor();
    await page.evaluate(() => clearInbox('team'));
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), ['sonner-ssr:inbox:team:other']);
    await page.evaluate(() => disconnectRealtime());
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  });
  await scenario('accepted IDs survive history restoration and the summary is tappable', async (page) => {
    const ids = ['plain', 'order:42', 'café', 'a/b', 'a.b', 'last'];
    const toggle = page.locator('.ssr-center summary');
    assert.ok((await toggle.boundingBox()).height >= 24);
    await toggle.click();
    for (const id of ids) {
      await page.evaluate((id) => window.flash(id), id);
      await page
        .locator('.ssr-center > button')
        .filter({ hasText: 'Record ' + id })
        .waitFor();
    }
    await page.reload();
    await toggle.click();
    await page
      .locator('.ssr-center > button')
      .nth(ids.length - 1)
      .waitFor();
    assert.deepEqual(
      await page.locator('.ssr-center > button').allTextContents(),
      ids.reverse().map((id) => '● Record ' + id),
    );
  });
  await scenario('a dismissed replacement still supersedes the older promise', async (page) => {
    await page.evaluate(() => {
      const task = Promise.withResolvers();
      window.finish = task.resolve;
      window.job = toast.promise(task.promise, { id: 'report', loading: 'Waiting', success: 'Obsolete' });
    });
    await page.getByText('Waiting', { exact: true }).waitFor();
    await page.evaluate(() => {
      toast.error('New result', { id: 'report', duration: Infinity });
    });
    await page.getByText('New result', { exact: true }).waitFor();
    const item = page.locator('li[data-sonner-toast]');
    await item.hover();
    await page.getByRole('button', { name: 'Close toast' }).click();
    await item.waitFor({ state: 'detached' });
    const history = await page.evaluate(async () => {
      window.finish(1);
      await window.job;
      return toast.getHistory().map((t) => t.title);
    });
    assert.deepEqual(history, ['New result']);
    assert.equal(await item.count(), 0);
  });
  await scenario('grouping near the document limit and clearing queue receipts', async (page) => {
    const result = await page.evaluate(async () => {
      const doc = {
        version: 1,
        type: 'info',
        behavior: { sticky: true },
        content: [
          { kind: 'title', text: 'Batch' },
          ...Array.from({ length: 44 }, () => ({ kind: 'text', text: '文'.repeat(480) })),
          { kind: 'text', text: '' },
        ],
      };
      const size = () => new TextEncoder().encode(JSON.stringify(doc)).length;
      doc.content.at(-1).text = '文'.repeat(Math.floor((65530 - size()) / 3));
      const errors = [];
      const queue = createQueue({
        scope: 'session',
        persist: true,
        delay: 60000,
        onError: (e) => errors.push(e.message),
      });
      for (let i = 0; i < 2; i++) queue.send(doc, { group: 'files' });
      await queue.flush();
      queue.dispose();
      return { errors, bytes: size() };
    });
    assert.deepEqual(result, { errors: [], bytes: 65528 });
    await page.locator('li[data-sonner-toast]').getByText('Batch', { exact: true }).waitFor();
    const claims = () =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sonner-ssr:claims:')).length);
    assert.equal(await claims(), 1);
    await page.evaluate(() => disconnectRealtime());
    assert.equal(await claims(), 0);
    await page.evaluate(async () => {
      const started = Promise.withResolvers();
      const finish = Promise.withResolvers();
      const queue = createQueue({
        scope: 'leaving',
        deliver() {
          started.resolve();
          return finish.promise;
        },
      });
      const delivered = queue.send({ type: 'info', title: 'Last message' }, { critical: true });
      await started.promise;
      queue.dispose();
      disconnectRealtime();
      finish.resolve();
      await delivered;
    });
    assert.equal(await claims(), 0);
  });
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
