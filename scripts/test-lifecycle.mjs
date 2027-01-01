// Exercise the installed package, including the gap between mounting and loading the realtime chunk.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { basename, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';

const engine = process.env.BROWSER || 'chromium';
const { outputFiles, metafile } = await build({
  metafile: true,
  stdin: {
    resolveDir: resolve('demo'),
    loader: 'jsx',
    contents: `
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { Toaster, NotificationCenter, createFlash, useFlash, toast, disconnectRealtime, createQueue } from 'sonner-ssr';
import { mountInbox, notifyInbox, clearInbox } from 'sonner-ssr/inbox';
window.connections=()=>import('sonner-ssr');
window.loadWeb=()=>import('sonner-ssr/web');
const settings = location.search === '?burst' ? {title:'Inbox',persist:true,limit:200,groupBy:'none'} : undefined;
window.delivered = [];
window.changes = [];
window.exits = 0;
window.translations = [];
const signOutAt = new URLSearchParams(location.search).get('translate');
addEventListener('sonner-ssr:logout',()=>window.exits++);
window.errors = [];
addEventListener('sonner-ssr:delivered', e => delivered.push(e.detail.id));
function App() {
  const [flash, send] = useState(null);
  const [url, change] = useState(['?live','?bare'].includes(location.search) ? '/first' : '');
  const [scope, switchTo] = useState('team');
  useFlash(flash, signOutAt ? {
    translate(text) {
      translations.push(text);
      if (signOutAt === text) disconnectRealtime();
      return text;
    },
    onEvent: (_, status) => changes.push(status),
  } : location.search==='?logout'?{onEvent(){
    disconnectRealtime();
    window.signedOut=true;
  }}:location.search==='?group'?{dedupeMs:60000,onEvent:(_,status)=>changes.push(status)}:{});
  useEffect(()=>{window.currentUrl=url},[url]);
  useEffect(() => {
    if(location.search==='?bare')return;
    const unmount = mountInbox(document.querySelector('aside'), settings, {scope,onError:e=>errors.push(e.name)});
    window.account = scope;
    return unmount;
  }, [scope]);
  useEffect(() => {
    Object.assign(window, { toast, disconnectRealtime, createQueue, notifyInbox, clearInbox,
      privateFlash:()=>send(createFlash('info','title',{id:'private',description:'description'})),
      notice:id=>send(createFlash('info','Completed',{id,duration:60000})),
      login: () => change('/second'), stopLive: () => change(''), switchTo,
      flash: id => send(createFlash('info', 'Record ' + id, {id, duration:Infinity})) });
  }, []);
  return <>{location.search!=='?bare'&&<NotificationCenter storageKey={scope}/>}<Toaster duration={location.search==='?text'?1000:undefined} key={scope} appearance={location.search==='?rich'?{preset:'glass'}:undefined} closeButton realtime={url && {url}}/></>;
}
if(['?standalone','?job'].includes(location.search)){
  window.loadWeb().then(()=>{
    const view=document.createElement('sonner-notifications');
    view.src='/first';
    view.realtime=location.search==='?standalone';
    document.body.append(view);
  });
} else createRoot(document.querySelector('main')).render(<App/>);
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
// Fail if a workspace self-reference bypasses the tarball.
assert.ok(
  Object.keys(metafile.inputs).some((file) => resolve(file) === resolve('demo/node_modules/sonner-ssr/dist/index.js')),
  'Expected the installed package',
);
const assets = new Map(outputFiles.map((file) => ['/' + basename(file.path), file.contents]));
const chunk = [...assets.keys()].find((path) => path.startsWith('/realtime-connect-'));
const cards = [...assets.keys()].find((path) => path.startsWith('/cards-'));
assert.ok(chunk);
assert.ok(cards);
const streams = new Set();
async function waitForClose(closed) {
  let timer;
  try {
    await Promise.race([
      closed,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Stream did not close')), 5000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (assets.has(path)) {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(assets.get(path));
  } else if (path === '/first' || path === '/second') {
    streams.add(res);
    res.on('close', () => streams.delete(res));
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
async function queueFirstCard(page, interrupt, fail = false) {
  let intercepted = false;
  await page.route(
    origin + cards,
    async (route) => {
      intercepted = true;
      await interrupt();
      if (fail) await route.abort();
      else await route.continue();
    },
    { times: 1 },
  );
  await page.evaluate(async () => {
    window.queue = createQueue({ scope: 'team', persist: true });
    await queue.send(
      { type: 'info', id: 'receipt', title: 'Private receipt', behavior: { sticky: true } },
      { critical: true },
    );
  });
  assert.ok(intercepted);
}
async function seedLegacy(page) {
  await page.evaluate(() => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      id: String(39 - i).padStart(2, '0'),
      title: 'Record ' + (39 - i),
      time: 12345678,
      read: i > 4,
      active: false,
      seq: 0,
      app: '',
      category: 'Notes',
      sender: '',
    }));
    localStorage.setItem('sonner-ssr:inbox:team', JSON.stringify(rows));
  });
}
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
  for (const field of ['title', 'description']) {
    await scenario('logout while translating the ' + field + ' stops delivery', async (page) => {
      await page.goto(origin + '/?translate=' + field);
      await page.waitForFunction(() => !!window.privateFlash);
      await page.evaluate(() => privateFlash());
      await page.waitForFunction(() => exits === 1);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(
        await page.evaluate(() => [translations, toast.getHistory(), toast.getToasts(), changes, delivered]),
        [field === 'title' ? ['title'] : ['title', 'description'], [], [], [], []],
      );
      assert.equal(await page.locator('li[data-toast-id], aside article, .ssr-center > button').count(), 0);
      await page.evaluate(() => toast.success('Signed in', { id: 'private', duration: Infinity }));
      await page.locator('[data-toast-id=private]').getByText('Signed in').waitFor();
    });
  }
  await scenario('a loading observer can abort synchronously without closing the next owner', async (page) => {
    const result = await page.evaluate(async () => {
      const stopped = [];
      for (const replace of [false, true]) {
        const controller = new AbortController();
        const off = toast.subscribe((type, id) => {
          if (type !== 'loading' || id !== 'save') return;
          if (replace) toast.success('New owner', { id, duration: Infinity });
          controller.abort();
        });
        try {
          await toast.promise(Promise.resolve(1), {
            id: 'save',
            loading: 'Saving',
            success: 'Old result',
            signal: controller.signal,
          });
          stopped.push(toast.getToasts().map((t) => t.title));
        } finally {
          off();
        }
      }
      return stopped;
    });
    assert.deepEqual(result, [[], ['New owner']]);
    await page.locator('[data-toast-id=save]').getByText('New owner').waitFor();
    assert.equal(await page.locator('[data-type=loading]').count(), 0);
  });
  for (const persistent of [false, true]) {
    await scenario(
      'clearInbox isolates ' + (persistent ? 'persistent' : 'transient') + ' row deletion errors',
      async (page) => {
        await page.evaluate((persistent) => {
          for (let i = 0; i < 3; i++) notifyInbox({ id: 'row' + i, title: 'Row ' + i }, 'team');
          localStorage.setItem('sonner-ssr:inbox-row:"team2":other', 'keep');
          const prefix = 'sonner-ssr:inbox-row:"team":';
          const target = Object.keys(localStorage).find((key) => key.startsWith(prefix));
          if (!target) throw Error('Missing row fixture');
          window.attempts = 0;
          const remove = Storage.prototype.removeItem;
          Storage.prototype.removeItem = function (key) {
            if (key === target && (++attempts === 1 || persistent)) throw Error('Busy');
            return remove.call(this, key);
          };
          try {
            clearInbox('team');
          } finally {
            Storage.prototype.removeItem = remove;
          }
        }, persistent);
        assert.deepEqual(
          await page.evaluate(() => [attempts, errors, localStorage.getItem('sonner-ssr:inbox-row:"team2":other')]),
          [2, persistent ? ['Error'] : [], 'keep'],
        );
        const left = persistent ? 1 : 0;
        assert.equal(await page.locator('aside article').count(), left);
        await page.reload();
        await page.waitForFunction(() => !!window.flash);
        assert.equal(await page.locator('aside article').count(), left);
      },
    );
  }
  await scenario('a missing card module still rejects invalid short messages', async (page) => {
    await page.route(origin + cards, (route) => route.abort());
    const rejected = await page.evaluate(async () => {
      const invalid = [{ type: 'unknown' }, { title: ' ' }, { behavior: { duration: -1 } }];
      return Promise.all(
        invalid.map((bad, i) =>
          toast.send({ type: 'info', id: 'invalid' + i, title: 'Notice', ...bad }).then(
            () => false,
            (e) => e instanceof TypeError,
          ),
        ),
      );
    });
    assert.deepEqual(rejected, [true, true, true]);
    assert.deepEqual(await page.evaluate(() => [toast.getHistory(), delivered]), [[], []]);
    assert.equal(await page.locator('[data-toast-id]').count(), 0);
  });
  await scenario('plain fallback keeps sticky, duration and onClose without recording a card', async (page) => {
    await page.goto(origin + '/?text');
    await page.waitForFunction(() => !!window.flash);
    await page.route(origin + cards, (route) => route.abort());
    await page.evaluate(async () => {
      window.closedIds = [];
      const show = (id, behavior) =>
        toast.send({ type: 'info', title: id, id, behavior }, { onClose: () => closedIds.push(id) });
      await Promise.all([
        show('brief', { duration: 300 }),
        show('long', { duration: 60000 }),
        show('sticky', { sticky: true }),
      ]);
    });
    const sticky = page.locator('[data-toast-id=sticky]');
    await sticky.waitFor();
    await page.locator('[data-toast-id=brief]').waitFor({ state: 'detached' });
    // Outlast the Toaster default, including when the short message expires first.
    await page.waitForTimeout(1400);
    assert.equal(await sticky.isVisible(), true);
    assert.equal(await page.locator('[data-toast-id=long]').isVisible(), true);
    await page.evaluate(() => toast.dismiss('long'));
    await page.locator('[data-toast-id=long]').waitFor({ state: 'detached' });
    await sticky.hover();
    await sticky.locator('[data-close-button]').click();
    await page.locator('[data-toast-id]').first().waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => [closedIds, delivered]), [['long', 'sticky'], []]);
    assert.equal(await page.locator('.ssr-center > button,aside article').count(), 0);
  });
  for (const action of ['logout', 'replace', 'dismiss', 'fail']) {
    await scenario('a pending fallback respects ' + action, async (page) => {
      await page.route(origin + cards, (route) => route.abort());
      const text = [...assets.keys()].find((path) => path.startsWith('/card-text-'));
      assert.ok(text);
      const requested = page.waitForRequest(origin + text);
      const gate = Promise.withResolvers();
      await page.route(origin + text, async (route) => {
        await gate.promise;
        if (action === 'fail') await route.abort();
        else await route.continue();
      });
      await page.evaluate(() => {
        window.pending = toast.send({ id: 'save', type: 'success', title: 'Private' }).then(
          () => 'done',
          () => 'failed',
        );
      });
      await requested;
      await page.evaluate((action) => {
        if (action === 'logout') disconnectRealtime();
        if (action === 'replace') toast.success('New', { id: 'save', duration: Infinity });
        if (action === 'dismiss') toast.dismiss('save');
      }, action);
      gate.resolve();
      const state = await page.evaluate(async () => [
        await window.pending,
        toast.getToasts().map((t) => t.title),
        delivered,
      ]);
      assert.deepEqual(state, [action === 'fail' ? 'failed' : 'done', action === 'replace' ? ['New'] : [], []]);
    });
  }

  for (const change of ['remove src', 'invalid src', 'change account', 'another tab', 'local replacement']) {
    await scenario('a completed job respects sign-out after losing its source: ' + change, async (page, tab) => {
      await page.evaluate(async () => {
        await loadWeb();
        const view = document.createElement('sonner-notifications');
        view.src = '/first';
        document.body.append(view);
        view.show({
          version: 1,
          id: 'mine',
          type: 'info',
          content: [{ kind: 'title', text: 'Local' }],
          behavior: { sticky: true },
        });
      });
      const view = page.locator('sonner-notifications');
      await view.getByText('Connected /first').waitFor();
      const closed = Promise.all([...streams].map((res) => once(res, 'close')));
      const result = {
        id: 'job',
        seq: 2,
        sentAt: 2,
        done: true,
        state: 'done',
        notification: {
          version: 1,
          type: 'success',
          content: [{ kind: 'title', text: 'Private result' }],
          behavior: { sticky: true },
        },
      };
      for (const res of streams) res.write('data: ' + JSON.stringify(result) + '\n\n');
      const privateResult = view.getByText('Private result');
      await privateResult.waitFor();
      await waitForClose(closed);
      await view.evaluate((el, change) => {
        el.src = change === 'invalid src' ? 'https://other.invalid/job' : '';
      }, change);
      // Removing src ends the job, but its result stays until the account changes.
      assert.equal(await privateResult.count(), 1);
      if (change === 'local replacement') {
        await view.evaluate((el) =>
          el.show({
            version: 1,
            id: 'job',
            type: 'info',
            content: [{ kind: 'title', text: 'Replacement' }],
            behavior: { sticky: true },
          }),
        );
      }
      if (change === 'change account') await view.evaluate((el) => el.setAttribute('session-key', 'next'));
      else {
        const sender = change === 'another tab' ? await tab() : page;
        await sender.evaluate(() => disconnectRealtime());
      }
      await privateResult.waitFor({ state: 'detached' });
      assert.equal(await view.getByText('Local', { exact: true }).count(), 1);
      if (change === 'local replacement') assert.equal(await view.getByText('Replacement').count(), 1);
    });
  }
  for (const remote of [false, true]) {
    await scenario(
      'a new session starts without the previous search and filters after ' + (remote ? 'remote' : 'local') + ' logout',
      async (page, tab) => {
        const search = page.locator('aside input');
        await search.fill('Previous person');
        await page.getByRole('button', { name: 'Active', exact: true }).click();
        await page.locator('.ssr-center summary').click();
        const filter = page.locator('.ssr-center select');
        await filter.selectOption('error');
        const sender = remote ? await tab() : page;
        await sender.evaluate(() => disconnectRealtime());
        await page.waitForFunction(
          () => window.exits > 0 && document.querySelector('.ssr-center select').value === 'all',
        );
        assert.equal(await search.inputValue(), '');
        assert.equal(
          await page.locator('aside').getByRole('button', { name: 'All', exact: true }).getAttribute('aria-pressed'),
          'true',
        );
        await page.evaluate(() => toast.send({ id: 'account2', type: 'info', title: 'Next notification' }));
        await page.locator('aside article').getByText('Next notification', { exact: false }).waitFor();
        await page.locator('.ssr-center>button').filter({ hasText: 'Next notification' }).waitFor();
      },
    );
  }
  await scenario('progress updates searchable metadata and keeps omitted fields', async (page) => {
    await page.evaluate(() => {
      const tick = (seq, metadata) =>
        notifyInbox({ id: 'doc', title: 'Report ' + seq + '%', active: true, seq, sentAt: seq, ...metadata }, 'team');
      tick(1, { sender: 'Team A', app: 'Old app', category: 'Old group' });
      tick(2, { sender: 'Team B', app: 'New app', category: 'New group' });
      tick(3, {});
    });
    const search = page.locator('aside input');
    const row = page.locator('aside article');
    await search.fill('Team A');
    assert.equal(await row.count(), 0);
    await search.fill('Team B');
    assert.match(await row.textContent(), /Report 3%.*Team B.*New app/);
    assert.equal(await page.locator('aside h4').textContent(), 'New group');
  });
  await scenario('reload flushes pending progress without losing the read mark', async (page) => {
    await page.evaluate(() => notifyInbox({ id: 'doc', title: 'Report 1%', active: true, seq: 1, sentAt: 1 }, 'team'));
    await page.locator('aside article button').first().click();
    await page.evaluate(() => notifyInbox({ id: 'doc', title: 'Report 2%', active: true, seq: 2, sentAt: 2 }, 'team'));
    await page.reload();
    await page.locator('aside').getByRole('button', { name: 'Mark unread Report 2%' }).waitFor();
  });
  await scenario('a leftover logout signal cannot silence the next sign-out in another tab', async (page, tab) => {
    await page.evaluate(() => localStorage.setItem('sonner-ssr:logout', '1'));
    const other = await tab();
    await other.evaluate(() => toast('Private', { duration: Infinity }));
    const card = other.getByText('Private', { exact: true });
    await card.waitFor();
    await page.evaluate(() => disconnectRealtime());
    await card.waitFor({ state: 'detached' });
    assert.deepEqual(await other.evaluate(() => [window.exits, toast.getHistory().length]), [1, 0]);
  });
  await scenario('a transient failure deleting one history key does not interrupt logout', async (page) => {
    const keys = await page.evaluate(() => {
      const original = Storage.prototype.removeItem;
      const stores = [localStorage, sessionStorage];
      const first = new Set(stores);
      for (const store of stores) {
        store.setItem('unrelated', 'keep');
        for (const id of ['a', 'b', 'c'])
          store.setItem((store === localStorage ? 'sonner-ssr:inbox:' : 'sonner-ssr:history:') + id, '[]');
      }
      Storage.prototype.removeItem = function (key) {
        if (key !== 'sonner-ssr:logout' && first.delete(this)) throw Error('temporary');
        return original.call(this, key);
      };
      try {
        disconnectRealtime();
      } finally {
        Storage.prototype.removeItem = original;
      }
      return stores.map((store) => Object.keys(store).filter((key) => key === 'unrelated' || /:[abc]$/.test(key)));
    });
    assert.deepEqual(keys, [['unrelated'], ['unrelated']]);
  });
  for (const realtime of [false, true]) {
    await scenario('raw SSE documents expire at logout with realtime=' + realtime, async (page) => {
      await page.evaluate(async (realtime) => {
        await loadWeb();
        const view = document.createElement('sonner-notifications');
        view.realtime = realtime;
        view.src = '/first';
        document.body.append(view);
        view.show({
          version: 1,
          id: 'mine',
          type: 'info',
          content: [{ kind: 'title', text: 'My note' }],
          behavior: { sticky: true },
        });
      }, realtime);
      const view = page.locator('sonner-notifications');
      await view.getByText('Connected /first').waitFor();
      for (const res of streams)
        res.write(
          'data: ' +
            JSON.stringify({
              version: 1,
              type: 'info',
              content: [{ kind: 'title', text: 'Private SSE' }],
              behavior: { sticky: true },
            }) +
            '\n\n',
        );
      await view.getByText('Private SSE').waitFor();
      await page.evaluate(() => disconnectRealtime());
      await view.getByText('Connected /first').waitFor({ state: 'detached' });
      assert.equal(await view.getByText('Private SSE').count(), 0);
      assert.equal(await view.getByText('My note').count(), 1);
    });
  }
  for (const logout of [true, false]) {
    await scenario(
      'a live observer can ' + (logout ? 'sign out' : 'replace a card') + ' during publication',
      async (page) => {
        const state = await page.evaluate(async (logout) => {
          const { connectSocket } = await connections();
          const socket = new EventTarget();
          let frames = 0;
          const stop = connectSocket(socket, { onFrame: () => frames++ });
          const unwatch = toast.subscribe((type, id) => {
            if (id !== 'job' || type === 'dismiss') return;
            unwatch();
            if (logout) disconnectRealtime();
            else toast.success('Local', { id, replace: true, duration: Infinity });
          });
          socket.dispatchEvent(
            new MessageEvent('message', {
              data: JSON.stringify({
                id: 'job',
                seq: 1,
                sentAt: 1,
                done: false,
                state: 'running',
                notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Private task' }] },
              }),
            }),
          );
          stop();
          return [frames, toast.getToasts().map((t) => t.title)];
        }, logout);
        assert.deepEqual(state, logout ? [0, []] : [1, ['Local']]);
      },
    );
  }
  await scenario('two queues without Web Locks serialize the same scope', async (page) => {
    const log = await page.evaluate(async () => {
      Object.defineProperty(navigator, 'locks', { value: undefined });
      Object.defineProperty(crypto, 'subtle', { value: undefined });
      const events = [],
        started = Promise.withResolvers(),
        release = Promise.withResolvers();
      const first = createQueue({
        scope: 'plain',
        async deliver() {
          started.resolve();
          await release.promise;
          events.push('first');
        },
      });
      const second = createQueue({
        scope: 'plain',
        deliver() {
          events.push('second');
        },
      });
      const a = first.send({ type: 'info', title: 'First' }, { critical: true });
      await started.promise;
      const b = second.send({ type: 'info', title: 'Second' }, { critical: true });
      await Promise.resolve();
      release.resolve();
      await Promise.all([a, b]);
      first.dispose();
      second.dispose();
      return events;
    });
    assert.deepEqual(log, ['first', 'second']);
  });
  await scenario('a nested delivery keeps both receipts for another queue', async (page) => {
    const log = await page.evaluate(async () => {
      const events = [];
      const opts = { critical: true },
        a = { type: 'info', title: 'Parent' },
        b = { type: 'info', title: 'Child' };
      const child = createQueue({
        scope: 'siblings',
        deliver() {
          events.push('child');
        },
      });
      const first = createQueue({
        scope: 'siblings',
        async deliver() {
          events.push('parent');
          await child.send(b, opts);
        },
      });
      await first.send(a, opts);
      const other = createQueue({
        scope: 'siblings',
        deliver(doc) {
          events.push(doc.content[0].text);
        },
      });
      await other.send(b, opts);
      await other.send(a, opts);
      first.dispose();
      child.dispose();
      other.dispose();
      return events;
    });
    assert.deepEqual(log, ['parent', 'child']);
  });
  await scenario('a captured sender can await work before the nested critical send', async (page) => {
    await page.evaluate(() => {
      window.events = [];
      const q = createQueue({
        scope: 'async',
        async deliver(doc) {
          const title = doc.content[0].text;
          events.push(title);
          if (title === 'Parent') {
            const { send } = q;
            await new Promise((resolve) => requestAnimationFrame(resolve));
            await send({ type: 'info', title: 'Child' }, { critical: true });
          }
        },
      });
      q.send({ type: 'info', title: 'Parent' }, { critical: true }).then(() => {
        events.push('done');
        q.dispose();
      });
    });
    await page.waitForFunction(() => events.includes('done'));
    assert.deepEqual(await page.evaluate(() => events), ['Parent', 'Child', 'done']);
  });
  await scenario('logout revokes a captured sender while its parent is awaiting data', async (page) => {
    const events = await page.evaluate(async () => {
      const log = [];
      const entered = Promise.withResolvers(),
        gate = Promise.withResolvers();
      const q = createQueue({
        scope: 'session',
        persist: true,
        async deliver(doc) {
          log.push(doc.content[0].text);
          if (log.length !== 1) return;
          const { send } = q;
          entered.resolve();
          await gate.promise;
          await send({ type: 'info', title: 'Old result' }, { critical: true });
        },
      });
      const task = q.send({ type: 'info', title: 'Before' }, { critical: true });
      await entered.promise;
      disconnectRealtime();
      gate.resolve();
      await task;
      await q.send({ type: 'info', title: 'After' }, { critical: true });
      q.dispose();
      return log;
    });
    assert.deepEqual(events, ['Before', 'After']);
  });
  await scenario('nested siblings finish before the next independent delivery', async (page) => {
    await page.evaluate(() => {
      const started = Promise.withResolvers(),
        release = Promise.withResolvers();
      window.log = [];
      const q = createQueue({
        scope: 'sequence',
        async deliver(doc) {
          const name = doc.content[0].text;
          if (name === 'First') {
            started.resolve();
            await release.promise;
          }
          log.push(name);
          if (name === 'Parent') {
            const { send } = q;
            await Promise.resolve();
            for (const title of ['First', 'Second']) void send({ type: 'info', title }, { critical: true });
          }
        },
      });
      const first = q.send({ type: 'info', title: 'Parent' }, { critical: true });
      started.promise.then(async () => {
        const latest = q.send({ type: 'info', title: 'Latest' }, { critical: true });
        release.resolve();
        await Promise.all([first, latest]);
        q.dispose();
        log.push('done');
      });
    });
    await page.waitForFunction(() => log.includes('done'));
    assert.deepEqual(await page.evaluate(() => log), ['Parent', 'First', 'Second', 'Latest', 'done']);
  });
  await scenario('replacing a raw stream card transfers ownership in both directions', async (page) => {
    await page.evaluate(async () => {
      await loadWeb();
      window.view = document.createElement('sonner-notifications');
      view.src = '/first';
      document.body.append(view);
      window.note = (id, text) => ({
        version: 1,
        type: 'info',
        id,
        content: [{ kind: 'title', text }],
        behavior: { sticky: true },
      });
      view.show(note('external', 'Original'));
    });
    const view = page.locator('sonner-notifications');
    await view.getByText('Connected /first').waitFor();
    const lines = await page.evaluate(() => [note('external', 'From stream'), note('manual', 'From server')]);
    for (const res of streams) for (const doc of lines) res.write('data: ' + JSON.stringify(doc) + '\n\n');
    await view.getByText('From stream').waitFor();
    await view.getByText('From server').waitFor();
    await page.evaluate(() => {
      window.view.show(note('manual', 'Replacement'));
      disconnectRealtime();
    });
    await view.getByText('From stream').waitFor({ state: 'detached' });
    await view.getByText('Replacement').waitFor();
  });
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
  for (const fail of [false, true]) {
    await scenario('account switch during ' + (fail ? 'failed' : 'successful') + ' card import', async (page) => {
      await queueFirstCard(
        page,
        async () => {
          await page.evaluate(() => {
            queue.dispose();
            toast.dismiss();
            disconnectRealtime();
            switchTo('second');
          });
          await page.waitForFunction(() => window.account === 'second');
        },
        fail,
      );
      assert.deepEqual(await page.evaluate(() => delivered), []);
      assert.equal(await page.locator('article, li[data-sonner-toast], .ssr-center > button').count(), 0);
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
      assert.deepEqual(
        await page.evaluate(() => JSON.parse(sessionStorage.getItem('sonner-ssr:history:second') || '[]')),
        [],
      );
    });
  }
  await scenario('clear during card import cancels the delivery', async (page) => {
    await queueFirstCard(page, () => page.evaluate(() => queue.clear()));
    assert.deepEqual(await page.evaluate(() => delivered), []);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  });
  await scenario('dispose during card import leaves exactly one delivery across navigation', async (page) => {
    await queueFirstCard(page, () => page.evaluate(() => queue.dispose()));
    const first = await page.evaluate(() => delivered);
    await page.reload();
    await page.waitForFunction(() => !!window.flash);
    const next = await page.evaluate(async () => {
      const restored = createQueue({ scope: 'team', persist: true, delay: 60000 });
      await restored.flush();
      restored.dispose();
      return delivered;
    });
    assert.deepEqual([...first, ...next], ['receipt']);
    assert.equal(
      await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('sonner-ssr:pending:'))),
      false,
    );
  });
  await scenario('a newer card beats a promise while its code is in flight', async (page) => {
    await page.route(origin + cards, async (route) => {
      await page.evaluate(async () => {
        finish(1);
        await job;
      });
      await route.continue();
    });
    await page.evaluate(async () => {
      const task = Promise.withResolvers();
      window.finish = task.resolve;
      window.job = toast.promise(task.promise, { id: 'task', loading: 'Saving', success: 'Obsolete' });
      await toast.send({ id: 'task', type: 'error', title: 'New result', behavior: { sticky: true } });
    });
    await page.locator('li[data-sonner-toast]').getByText('New result', { exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => delivered), ['task']);
  });
  await scenario('stopping realtime leaves a local replacement with the same ID', async (page) => {
    await page.evaluate(() => login());
    const list = page.locator('li[data-sonner-toast]');
    await list.getByText('Connected /second', { exact: true }).waitFor();
    await page.evaluate(() => {
      toast.success('Local result', { id: 'job', duration: Infinity, replace: true });
    });
    await list.getByText('Local result', { exact: true }).waitFor();
    await page.evaluate(() => stopLive());
    await page.waitForFunction(() => window.currentUrl === '');
    assert.deepEqual(await page.evaluate(() => toast.getToasts().map((t) => t.title)), ['Local result']);
  });
  await scenario('card IDs containing joined emoji survive reload in both histories', async (page) => {
    const ids = ['code😀', 'team👩‍💻', 'user👨‍👩‍👧'];
    await page.evaluate(async (ids) => {
      for (const id of ids) await toast.send({ version: 1, id, type: 'info', content: [{ kind: 'title', text: id }] });
    }, ids);
    await page.locator('.ssr-center > button').nth(2).waitFor({ state: 'attached' });
    await page.reload();
    await page.locator('.ssr-center summary').click();
    await page.locator('.ssr-center > button').nth(2).waitFor();
    for (const id of ids) {
      await page.locator('.ssr-center > button').filter({ hasText: id }).waitFor();
      await page.locator('article').filter({ hasText: id }).waitFor();
    }
  });
  await scenario('legacy ties preserve order across reload and eviction', async (page) => {
    await seedLegacy(page);
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await page.locator('article').nth(39).waitFor();
      assert.match(await page.locator('article').first().textContent(), /^Record 39/);
    }
    await page.evaluate(() => notifyInbox({ id: 'new', title: 'Latest' }, 'team'));
    await page.reload();
    await page.locator('article').nth(39).waitFor();
    await page.getByRole('button', { name: 'Mark read Record 39', exact: true }).waitFor();
    assert.equal(await page.locator('article').filter({ hasText: 'Record 0' }).count(), 0);
  });
  await scenario('clearing a partial Inbox migration survives reload', async (page) => {
    await seedLegacy(page);
    // Fail after the first two copies, then free the quota. Exercise the actual Clear button.
    await page.addInitScript(() => {
      const write = Storage.prototype.setItem;
      let rows = 0;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('sonner-ssr:inbox-row:') && ++rows === 3) {
          Storage.prototype.setItem = write;
          throw new DOMException('Full', 'QuotaExceededError');
        }
        return write.call(this, key, value);
      };
    });
    await page.reload();
    await page.locator('article').nth(39).waitFor();
    assert.deepEqual(await page.evaluate(() => window.errors), ['QuotaExceededError']);
    await page.locator('aside').getByRole('button', { name: 'Clear', exact: true }).click();
    await page.reload();
    await page.waitForFunction(() => !!window.flash);
    assert.equal(await page.locator('article').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  });
  await scenario('a burst reads only changed Inbox rows in the other tab', async (page, tab) => {
    const other = await tab();
    const count = 200;
    await Promise.all(
      [page, other].map(async (p) => {
        await p.goto(origin + '/?burst');
        await p.waitForFunction(() => !!window.flash);
      }),
    );
    await other.evaluate(() => {
      const get = Storage.prototype.getItem;
      window.reads = 0;
      window.writesSeen = 0;
      Storage.prototype.getItem = function (key) {
        if (key.startsWith('sonner-ssr:inbox')) window.reads++;
        return get.call(this, key);
      };
      window.addEventListener('storage', (e) => {
        if (e.key?.startsWith('sonner-ssr:inbox-row:')) window.writesSeen++;
      });
    });
    await page.evaluate((n) => {
      for (let i = 0; i < n; i++) notifyInbox({ id: String(i), title: 'Batch ' + i }, 'team');
    }, count);
    await other.waitForFunction((n) => window.writesSeen === n, count, { timeout: 30000 });
    await other
      .locator('article')
      .nth(count - 1)
      .waitFor({ timeout: 30000 });
    assert.ok((await other.evaluate(() => window.reads)) <= count * 2);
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
  await scenario('logout in another tab releases the stream and clears only library history', async (page, tab) => {
    const other = await tab();
    await page.evaluate(() => {
      sessionStorage.setItem('app', 'keep');
      login();
    });
    await page.locator('.ssr-center > button').first().waitFor({ state: 'attached' });
    await other.evaluate(() => disconnectRealtime());
    await page.locator('.ssr-center > button, li[data-sonner-toast], article').first().waitFor({ state: 'detached' });
    await page.waitForFunction(() => !JSON.stringify({ ...sessionStorage }).includes('Connected'));
    assert.equal(await page.evaluate(() => sessionStorage.getItem('app')), 'keep');
    assert.deepEqual(await page.evaluate(() => toast.getHistory()), []);
    await page.evaluate(() => flash('again'));
    await page.locator('article').getByText('Record again').first().waitFor();
  });
  await scenario('logout cancels a direct card pending in a different tab', async (page, tab) => {
    const other = await tab();
    await page.route(origin + cards, async (route) => {
      await other.evaluate(() => disconnectRealtime());
      await page.waitForFunction(() => window.signedOut);
      await route.continue();
    });
    await page.evaluate(async () => {
      window.addEventListener(
        'sonner-ssr:logout',
        () => {
          window.signedOut = true;
        },
        { once: true },
      );
      await toast.send({ id: 'pay', type: 'info', title: 'First account' });
    });
    assert.equal(await page.evaluate(() => window.signedOut), true);
    assert.deepEqual(await page.evaluate(() => delivered), []);
    assert.equal(await page.locator('article, .ssr-center > button, li[data-sonner-toast]').count(), 0);
  });
  await scenario('an old promise cannot write into a new session', async (page) => {
    const result = await page.evaluate(async () => {
      const old = Promise.withResolvers();
      const job = toast.promise(old.promise, { id: 'work', loading: 'Saving', success: 'Private result' });
      toast.dismiss();
      disconnectRealtime();
      toast.success('New account', { id: 'new' });
      old.resolve(1);
      await job;
      return [toast.getToasts().map((i) => i.id), toast.getHistory().map((i) => i.id)];
    });
    assert.deepEqual(result, [['new'], ['new']]);
  });
  for (const fail of [false, true]) {
    await scenario(
      'history replay stops on logout during ' + (fail ? 'failed' : 'successful') + ' import',
      async (page) => {
        await page.evaluate(() => flash('salary'));
        await page.waitForFunction(() => JSON.stringify({ ...sessionStorage }).includes('Record salary'));
        await page.reload();
        await page.locator('summary').click();
        let intercepted = false;
        await page.route(origin + cards, async (route) => {
          intercepted = true;
          await page.evaluate(() => disconnectRealtime());
          if (fail) await route.abort();
          else await route.continue();
        });
        const finished = page.waitForEvent(fail ? 'requestfailed' : 'requestfinished', {
          predicate: (req) => req.url() === origin + cards,
        });
        await page.locator('.ssr-center > button').click();
        await finished;
        await page.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
        );
        assert.ok(intercepted);
        assert.deepEqual(await page.evaluate(() => toast.getToasts().map((t) => t.id)), []);
        assert.equal(await page.locator('.ssr-center > button').count(), 0);
      },
    );
  }
  await scenario('Clear invalidates a frame being formatted for history', async (page) => {
    await page.locator('summary').click();
    let cleared = false;
    await page.route(origin + cards, async (route) => {
      await page.locator('.ssr-center').getByRole('button', { name: 'Clear', exact: true }).click();
      cleared = true;
      await route.continue();
    });
    await page.evaluate(async (url) => {
      const detail = {
        id: 'pay',
        seq: 1,
        sentAt: 100,
        state: 'ready',
        done: true,
        notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Delayed' }] },
      };
      window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail }));
      await import(url);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
    }, origin + cards);
    assert.ok(cleared);
    assert.equal(await page.locator('.ssr-center > button').count(), 0);
    assert.equal(await page.locator('article').count(), 1);
  });
  await scenario('a dismissed frame does not reappear after the card import', async (page) => {
    await page.evaluate(async (url) => {
      const frame = {
        id: 'pay',
        seq: 1,
        sentAt: 100,
        state: 'work',
        done: false,
        notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Old job' }] },
      };
      for (const detail of [frame, { ...frame, seq: 2, done: true, notification: null }])
        window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail }));
      await import(url);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
    }, origin + cards);
    assert.equal(await page.locator('article, .ssr-center > button').count(), 0);
  });
  await scenario('a rejected replacement cannot leave a permanent spinner', async (page) => {
    const result = await page.evaluate(async () => {
      const task = Promise.withResolvers();
      const job = toast.promise(task.promise, { id: 'a', loading: 'Saving', success: 'Obsolete' });
      const rejected = await toast.send({ version: 1, id: 'a', type: 'info', content: [] }).then(
        () => false,
        () => true,
      );
      task.resolve(1);
      await job;
      return [rejected, toast.getToasts().map((t) => t.id)];
    });
    assert.deepEqual(result, [true, []]);
  });
  await scenario('a group counts messages arriving during its first import', async (page) => {
    await page.route(origin + cards, async (route) => {
      await page.evaluate(() => {
        window.second = queue.send({ id: 'b', type: 'info', title: 'Second' }, { group: 'same', critical: true });
      });
      await route.continue();
    });
    await page.evaluate(async () => {
      window.queue = createQueue({ scope: 'team', persist: true });
      await queue.send({ id: 'a', type: 'info', title: 'First' }, { group: 'same', critical: true });
      await window.second;
      queue.dispose();
    });
    await page.locator('li[data-sonner-toast]').getByText('× 2', { exact: true }).waitFor();
    assert.deepEqual(await page.evaluate(() => delivered), ['b']);
  });
  await scenario('synchronous sign-out inside useFlash cancels its pending history event', async (page) => {
    await page.goto(origin + '/?logout');
    await page.waitForFunction(() => !!window.flash);
    await page.evaluate(() => flash('old'));
    await page.waitForFunction(() => window.signedOut);
    assert.deepEqual(await page.evaluate(() => delivered), []);
    assert.equal(await page.locator('article, li[data-sonner-toast], .ssr-center > button').count(), 0);
  });
  await scenario('a rich Flash queued for the previous session is discarded', async (page) => {
    const request = page.waitForRequest(origin + cards);
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(origin + cards, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto(origin + '/?rich', { waitUntil: 'domcontentloaded' });
    await request;
    await page.waitForFunction(() => !!window.flash);
    await page.evaluate(() => flash('old'));
    await page.waitForFunction(() => delivered.length === 1);
    await page.evaluate(() => disconnectRealtime());
    release();
    await page.evaluate(async (url) => {
      await import(url);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
    }, origin + cards);
    assert.equal(await page.locator('article, li[data-sonner-toast], .ssr-center > button').count(), 0);
  });
  await scenario('a terminal frame keeps a local replacement and its Inbox record', async (page) => {
    await page.evaluate(() => login());
    const list = page.locator('li[data-sonner-toast]');
    await list.getByText('Connected /second', { exact: true }).waitFor();
    await page.evaluate(async () => {
      await toast.send({ id: 'job', type: 'info', title: 'Local replacement', behavior: { sticky: true } });
      addEventListener('sonner-ssr:frame', (e) => {
        if (e.detail.seq === 2) window.finished = true;
      });
    });
    for (const res of streams)
      res.write(
        'data: ' +
          JSON.stringify({ id: 'job', seq: 2, sentAt: 2, done: true, state: 'done', notification: null }) +
          '\n\n',
      );
    await page.waitForFunction(() => window.finished);
    await list.getByText('Local replacement', { exact: true }).waitFor();
    assert.match(await page.locator('article').textContent(), /Local replacement/);
  });
  await scenario('a socket owned by the app stops feeding the library after logout', async (page) => {
    const observed = await page.evaluate(async () => {
      const { connectSocket } = await connections();
      const socket = new EventTarget();
      let frames = 0;
      const stop = connectSocket(socket, { onFrame: () => frames++ });
      const send = (seq) =>
        socket.dispatchEvent(
          new MessageEvent('message', {
            data: JSON.stringify({
              id: 'job',
              seq,
              sentAt: seq,
              done: false,
              state: 'running',
              notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'File progress' }] },
            }),
          }),
        );
      send(1);
      disconnectRealtime();
      send(2);
      stop();
      return frames;
    });
    assert.equal(observed, 1);
    assert.equal(await page.locator('article').count(), 0);
  });
  await scenario('logout during a toast observer cannot recreate private history', async (page) => {
    const state = await page.evaluate(async () => {
      const stop = toast.subscribe((type, id) => {
        if (type === 'dismiss' || id !== 'save') return;
        stop();
        disconnectRealtime();
      });
      await toast.send({ id: 'save', type: 'info', title: 'Private receipt' });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const history = JSON.parse(sessionStorage.getItem('sonner-ssr:history:team') || '[]');
      return [window.exits, window.delivered, history, toast.getToasts().length];
    });
    assert.deepEqual(state, [1, [], [], 0]);
    assert.equal(await page.locator('.ssr-center > button').count(), 0);
  });
  await scenario('logout closes a dedicated Web Component stream in the same tab', async (page) => {
    await page.evaluate(async () => {
      await loadWeb();
      const view = document.createElement('sonner-notifications');
      view.src = '/first';
      document.body.append(view);
    });
    const card = page.locator('sonner-notifications').getByText('Connected /first');
    await card.waitFor();
    assert.ok(streams.size);
    const closed = Promise.all([...streams].map((res) => once(res, 'close')));
    await page.evaluate(() => disconnectRealtime());
    await waitForClose(closed);
    await card.waitFor({ state: 'detached' });
  });
  for (const position of ['bottom-right', 'top-left']) {
    await scenario('Escape restores typing after Alt+T with reduced motion at ' + position, async (page) => {
      await page.evaluate((position) => {
        const field = document.body.appendChild(document.createElement('input'));
        field.id = 'search';
        field.focus();
        toast('Saved', { position, duration: Infinity });
      }, position);
      const card = page.locator('[data-sonner-toast]');
      await card.waitFor();
      await page.keyboard.press('Alt+t');
      await page.locator('.ssr-live > ol:focus').waitFor();
      await page.keyboard.press('Escape');
      await card.waitFor({ state: 'detached' });
      await page.keyboard.type('x');
      assert.equal(await page.locator('#search').inputValue(), 'x');
    });
  }
  await scenario('a dedicated live connection is closed on logout', async (page) => {
    await page.evaluate(async () => {
      const { connectLive } = await connections();
      window.cleanup = connectLive('/first');
    });
    await page.locator('li[data-sonner-toast]').getByText('Connected /first').waitFor();
    const closed = Promise.all([...streams].map((res) => once(res, 'close')));
    await page.evaluate(() => disconnectRealtime());
    await page.locator('li[data-sonner-toast]').waitFor({ state: 'detached' });
    await waitForClose(closed);
    await page.evaluate(() => cleanup());
  });
  await scenario('a server dismissal preserves an independent Web Component card', async (page) => {
    await page.evaluate(async () => {
      await loadWeb();
      const view = document.createElement('sonner-notifications');
      document.body.append(view);
      const frame = {
        id: 'job',
        seq: 1,
        sentAt: 1,
        state: 'work',
        done: false,
        notification: {
          version: 1,
          type: 'info',
          behavior: { sticky: true },
          content: [{ kind: 'title', text: 'Job' }],
        },
      };
      view.receive(frame);
      view.show({ ...frame.notification, id: 'job', content: [{ kind: 'title', text: 'Local' }] });
      view.receive({ ...frame, seq: 2, done: true, notification: null });
    });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
    );
    await page.locator('sonner-notifications').getByText('Local', { exact: true }).waitFor();
  });
  await scenario('a cross-tab logout precedes loading a bare realtime Toaster', async (other) => {
    const page = await other.context().newPage();
    const requests = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'eventsource') requests.push(new URL(r.url()).pathname);
    });
    await page.route(origin + chunk, async (route) => {
      await other.evaluate(() => disconnectRealtime());
      await page.waitForFunction(() => window.exits === 1);
      await route.continue();
    });
    await Promise.all([
      page.waitForResponse(origin + chunk),
      page.goto(origin + '/?bare', { waitUntil: 'domcontentloaded' }),
    ]);
    await page.evaluate(async (url) => {
      await import(url);
      window.login();
    }, origin + chunk);
    await page.getByText('Connected /second', { exact: true }).waitFor();
    assert.deepEqual(requests, ['/second']);
  });
  for (const blocked of [false, true]) {
    for (const kind of ['bare', 'standalone', 'job']) {
      const standalone = kind !== 'bare';
      const label = standalone ? kind + ' Web Component' : 'bare realtime Toaster';
      await scenario(label + ' receives logout via ' + (blocked ? 'channel' : 'storage'), async (other) => {
        // Start a fresh document without previously accessing storage in this tab.
        const page = await other.context().newPage();
        await page.goto(origin + '/?' + kind);
        await page.getByText('Connected /first', { exact: true }).waitFor();
        if (!standalone)
          await page.evaluate(() => {
            const task = Promise.withResolvers();
            window.finish = task.resolve;
            window.result = toast.promise(task.promise, { loading: 'Saving', success: 'Old account' });
          });
        assert.ok(streams.size);
        const closed = Promise.all([...streams].map((res) => once(res, 'close')));
        await other.evaluate((blocked) => {
          const original = Storage.prototype.setItem;
          if (blocked)
            Storage.prototype.setItem = function (key, value) {
              if (key === 'sonner-ssr:logout') throw new DOMException('quota', 'QuotaExceededError');
              return original.call(this, key, value);
            };
          try {
            disconnectRealtime();
          } finally {
            Storage.prototype.setItem = original;
          }
        }, blocked);
        await waitForClose(closed);
        await page.getByText('Connected /first', { exact: true }).waitFor({ state: 'detached' });
        if (!standalone) {
          const state = await page.evaluate(async () => {
            finish(1);
            await result;
            return [window.exits, toast.getToasts().length, toast.getHistory().length];
          });
          assert.deepEqual(state, [1, 0, 0]);
        }
      });
    }
  }
  await scenario('deduplication is local to the signed-in account', async (page) => {
    await page.goto(origin + '/?group');
    await page.waitForFunction(() => window.account === 'team');
    await page.evaluate(() => window.notice('first'));
    await page.locator('li[data-sonner-toast]').getByText('Completed').waitFor();
    await page.evaluate(() => window.notice('repeat'));
    await page.waitForFunction(() => window.changes.length === 2);
    await page.evaluate(() => {
      disconnectRealtime();
      switchTo('second');
    });
    await page.waitForFunction(() => window.account === 'second');
    await page.evaluate(() => window.notice('other'));
    await page.locator('[data-toast-id="other"]').getByText('Completed').waitFor();
    assert.deepEqual(await page.evaluate(() => window.changes), ['delivered', 'duplicate', 'delivered']);
  });
  for (const mode of ['invalid', 'silent', 'aborted', 'pre-aborted']) {
    await scenario('a pending card and a replacement that is ' + mode, async (page) => {
      const state = await page.evaluate(async (mode) => {
        const task = Promise.withResolvers();
        const id = 'work';
        const old = toast.promise(task.promise, { id, loading: 'Saving', success: 'Obsolete' });
        const card = toast.send({ id, type: 'info', title: 'Intermediate' });
        const abort = new AbortController();
        if (mode === 'pre-aborted') abort.abort();
        const next =
          mode === 'invalid'
            ? toast.send({ id, version: 1, type: 'info', content: [] })
            : toast.promise(Promise.resolve(2), { id, signal: abort.signal });
        if (mode === 'aborted') abort.abort();
        task.resolve(1);
        const results = await Promise.allSettled([old, card, next]);
        return [results.map((r) => r.status), toast.getToasts().length, window.delivered];
      }, mode);
      // A pre-aborted operation never owns the pending card or its spinner.
      if (mode === 'pre-aborted') {
        assert.deepEqual(state, [['fulfilled', 'fulfilled', 'fulfilled'], 1, ['work']]);
        await page.getByText('Intermediate', { exact: true }).waitFor();
        return;
      }
      assert.deepEqual(state, [['fulfilled', 'fulfilled', mode === 'invalid' ? 'rejected' : 'fulfilled'], 0, []]);
      await page.locator('[data-toast-id="work"]').waitFor({ state: 'detached' });
    });
  }
  await scenario('replacements retire only the spinner they inherited', async (page) => {
    const states = await page.evaluate(async () => {
      const states = [];
      for (const mode of ['silent', 'abort', 'loading', 'progress', 'success', 'external', 'pre-abort']) {
        const old = Promise.withResolvers();
        const previous = toast.promise(old.promise, { id: mode, loading: 'Saving', success: 'Original' });
        const run = Promise.withResolvers();
        const controller = new AbortController();
        const next = toast.promise(run.promise, {
          id: mode,
          ...(mode === 'abort' && { signal: controller.signal, success: 'Ignored' }),
          ...(mode === 'pre-abort' && { signal: AbortSignal.abort(), success: 'Ignored' }),
          ...((mode === 'loading' || mode === 'progress') && { loading: 'New' }),
          ...(mode === 'success' && { success: 'Done' }),
        });
        if (mode === 'abort') controller.abort();
        if (mode === 'progress') toast.loading('Uploading 90%', { id: mode });
        if (mode === 'external') toast.loading('Independent', { id: mode });
        old.resolve(1);
        run.resolve(2);
        await Promise.all([previous, next]);
        states.push(toast.getToasts().find((t) => t.id === mode)?.title ?? null);
      }
      return states;
    });
    assert.deepEqual(states, [null, null, null, null, 'Done', 'Independent', 'Original']);
    await page.getByText('Independent', { exact: true }).waitFor();
    assert.equal(await page.getByText('Saving', { exact: true }).count(), 0);
  });
  await scenario('generated IDs skip active, pending and reserved identifiers', async (page) => {
    const state = await page.evaluate(async () => {
      const ids = [toast('Explicit', { id: 'auto-2', duration: Infinity })];
      const first = Promise.withResolvers();
      const run = toast.promise(first.promise, { id: 'auto-3', success: 'Promise' });
      const card = toast.send({ type: 'info', id: 'auto-4', title: 'Card' });
      ids.push(toast('Generated', { duration: Infinity }));
      first.resolve(1);
      await run;
      ids.push(run.id, await card);
      return [new Set(ids).size, toast.getToasts().length, toast.getHistory().length];
    });
    assert.deepEqual(state, [4, 4, 4]);
    await page.getByText('Generated', { exact: true }).waitFor();
    // The first toast is below the default three-item viewport until a slot opens.
    await page.evaluate(() => toast.dismiss('auto-3'));
    await page.getByText('Explicit', { exact: true }).waitFor();
    const web = await page.evaluate(async () => {
      await window.loadWeb();
      const element = document.body.appendChild(document.createElement('sonner-notifications'));
      const show = (text, id) =>
        element.show({ version: 1, type: 'info', ...(id && { id }), content: [{ kind: 'title', text }] });
      return [show('One', 'web_1'), show('Two')];
    });
    assert.notEqual(web[0], web[1]);
  });
  for (const pause of ['typing', 'offline', 'critical offline', 'critical typing', 'none']) {
    await scenario('first card rechecks ' + pause, async (page) => {
      await page.evaluate(() => {
        document.body.append(document.createElement('textarea'));
        window.q = createQueue({ scope: 'first', persist: true, delay: 60000 });
      });
      let intercepted = false;
      await page.route(
        origin + cards,
        async (route) => {
          intercepted = true;
          if (pause.endsWith('typing')) await page.locator('textarea').fill('Draft');
          if (pause.endsWith('offline')) {
            await page.context().setOffline(true);
            await page.waitForFunction(() => !navigator.onLine);
            await route.abort();
          } else await route.continue();
        },
        { times: 1 },
      );
      const state = await page.evaluate(async (critical) => {
        const result = q.send(
          { type: 'info', id: 'notice', title: 'Incoming', behavior: { sticky: true } },
          { critical },
        );
        await (result ?? q.flush());
        return [toast.getToasts().length, Object.keys(localStorage).some((k) => k.startsWith('sonner-ssr:pending:'))];
      }, pause.startsWith('critical'));
      assert.ok(intercepted);
      assert.deepEqual(state, pause === 'none' || pause === 'critical typing' ? [1, false] : [0, true]);
      await page.context().setOffline(false);
      await page.waitForFunction(() => navigator.onLine);
      await page.evaluate(async () => {
        document.querySelector('textarea').blur();
        await q.flush();
      });
      await page.locator('[data-toast-id="notice"]').waitFor();
      assert.deepEqual(
        await page.evaluate(() => [
          toast.getToasts().length,
          Object.keys(localStorage).some((k) => k.startsWith('sonner-ssr:pending:')),
        ]),
        [1, false],
      );
    });
  }
  for (const critical of [true, false]) {
    await scenario(
      'an independent ' + (critical ? 'send' : 'flush') + ' waits for the older delivery',
      async (page) => {
        await page.evaluate(async (critical) => {
          const entered = Promise.withResolvers();
          const release = Promise.withResolvers();
          window.log = [];
          const queue = createQueue({
            scope: 'ordering',
            delay: 60000,
            async deliver(doc) {
              const title = doc.content[0].text;
              if (title === 'Older') {
                entered.resolve();
                await release.promise;
              }
              log.push(title);
              toast(title, { id: doc.id, duration: Infinity });
            },
          });
          const send = (title, critical) => queue.send({ type: 'info', id: 'record', title }, { critical });
          const first = send('Older', true);
          await entered.promise;
          const second = send('Newer', critical);
          const pending = Promise.all([first, second, critical || queue.flush()]);
          window.finish = async () => {
            release.resolve();
            await pending;
            queue.dispose();
            return log;
          };
        }, critical);
        // Wait for contention or the erroneous early delivery, without sleeping.
        await page.waitForFunction(
          async () =>
            log.length || (await navigator.locks.query()).pending.some((lock) => lock.name.endsWith(':ordering')),
        );
        assert.deepEqual(await page.evaluate(() => finish()), ['Older', 'Newer']);
        await page.locator('[data-toast-id="record"]').getByText('Newer', { exact: true }).waitFor();
      },
    );
  }
  for (const mode of ['another scope', 'the same scope', 'its own queue']) {
    await scenario('critical delivery can await a send on ' + mode, async (page) => {
      await page.evaluate((mode) => {
        const log = [];
        window.log = log;
        const second = createQueue({
          scope: mode === 'the same scope' ? 'same' : 'other',
          deliver: (doc) => log.push(doc.content[0].text),
        });
        const send = (q, title) => q.send({ type: 'info', title }, { critical: true });
        const queue = createQueue({
          scope: 'same',
          async deliver(doc) {
            const title = doc.content[0].text;
            log.push(title);
            if (title === 'A') await send(mode === 'its own queue' ? queue : second, 'B');
          },
        });
        send(queue, 'A').then(() => {
          log.push('done');
          queue.dispose();
          second.dispose();
        });
      }, mode);
      await page.waitForFunction(() => window.log.includes('done'));
      assert.deepEqual(await page.evaluate(() => window.log), ['A', 'B', 'done']);
    });
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
