// Each case reproduced a bug. Run after npm run build.
import { chromium, firefox, webkit } from 'playwright';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { appendFileSync } from 'node:fs';
import { basename } from 'node:path';
import assert from 'node:assert/strict';
import { agentFlow, agentTemplate } from 'sonner-ssr/agent';

const jar =
  'const jar=(globalThis.jar=[]);export const cookies=async()=>({getAll:()=>jar,set:(name,value)=>jar.push({name,value})});';
const next = {
  name: 'next',
  setup(b) {
    b.onResolve({ filter: /^#?next\// }, ({ path }) => ({ path, namespace: 'next' }));
    b.onLoad({ filter: /.*/, namespace: 'next' }, () => ({
      contents: jar + 'export const redirect=()=>{};export const unstable_rethrow=()=>{};',
    }));
  },
};
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import 'sonner-ssr/web';
import { createElement as h, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as root from 'sonner-ssr';
import { createJob, live } from 'sonner-ssr/realtime';
import { createServer } from 'sonner-ssr/server';
import { mountInbox, clearInbox } from 'sonner-ssr/inbox';
import { mountAgent, mountWorkspace } from 'sonner-ssr/agent/client';
import { agentFlow, agentTemplate } from 'sonner-ssr/agent';
import { defaultInbox } from 'sonner-ssr/agent';
import { flowTemplate, readTheme } from 'sonner-ssr/json';
import { showCard } from './dist/cards.js';
import { createLiveReceiver } from './dist/live-receiver.js';
import { deliver } from './dist/delivery.js';
import { createFlash } from './dist/create-flash.js';
const { toast, Toaster, useSonner, FlashReceiver, useFlash, NotificationCenter, NotificationInbox, createQueue, LiveNotifications, connectLive, registerActions } = root;
// Cards in the glass design, with the scheme of the system.
const GlassToaster = (props) => h(Toaster, { theme: 'system', closeButton: true, appearance: { preset: 'glass' }, ...props });
function App() {
  const [n, setN] = useState(0);
  window.rerender = () => setN(n + 1);
  useEffect(() => { window.inboxRevision = n; }, [n]);
  return h(NotificationInbox, { scope: 'v', settings: { ...defaultInbox }, onOpen: (item) => window.opened.push(item.id + n) });
}
function Form() {
  const [flash, setFlash] = useState(null);
  window.change = setFlash;
  useFlash(flash, { durations: { success: 60000 } });
  return h(Toaster);
}
function Reply() {
  useState(() => window.mounts++);
  return h('input', { 'aria-label': 'Reply' });
}
function Themed() {
  const [theme, setTheme] = useState('light');
  window.change = setTheme;
  return h(Toaster, { theme });
}
function Talk() {
  const [text, setText] = useState('one');
  window.change = setText;
  return h('div', null, h(Toaster), text && h('div', { role: 'dialog', 'aria-modal': true }, text));
}
function AfterMount({ ready, children }) {
  useEffect(() => ready(), [ready]);
  return children;
}
Object.assign(window, { h, AfterMount, createRoot, Talk, Reply, Form, Themed, App, GlassToaster, showCard, toast, Toaster, registerActions, LiveNotifications,
  createLiveReceiver, connectLive, createJob, live, createServer, createQueue, mountInbox, clearInbox, mountAgent, mountWorkspace, readTheme, useSonner, agentFlow, agentTemplate, NotificationInbox, defaultInbox, flowTemplate,
  deliver, createFlash, FlashReceiver, NotificationCenter, root,
  // What a browser keeps after the server answers.
  arrive() { for (const { name, value } of jar.splice(0)) document.cookie = name + '=' + value + '; Path=/; Max-Age=30'; },
  look: (el) => ({
    classes: el.className,
    place: el.closest('ol').dataset.place,
    dark: getComputedStyle(el).colorScheme === 'dark',
    close: !!el.querySelector('[data-close-button]'),
    surface: getComputedStyle(el).getPropertyValue('--surface').trim(),
  }),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
  async until(check, timeout = 5000) {
    const end = performance.now() + timeout;
    while (!check() && performance.now() < end) await sleep(50);
    return check();
  },
  render: (node) => createRoot(document.querySelector('main')).render(node),
  mount(node) { const root = createRoot(document.querySelector('main')); root.render(node); return () => root.unmount(); },
  card: (text, more = {}, blocks = []) => ({ version: 1, type: 'info', content: [{ kind: 'title', text }, ...blocks], ...more }),
  cards: (root = document) => [...root.querySelectorAll('[data-sonner-toast]')].filter((el) => !el.inert),
  host() { const el = document.createElement('sonner-notifications'); document.body.append(el); return el; },
});`,
  },
  bundle: true,
  write: false,
  platform: 'browser',
  plugins: [next],
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.SONNER_SSR_SECRET': '"' + 'x'.repeat(32) + '"' },
});
// Here the card code is a file of its own, so a test can delay or refuse it.
const lazy = await build({
  stdin: {
    resolveDir: process.cwd(),
    sourcefile: 'app.js',
    contents: `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { createQueue, FlashReceiver, toast, Toaster } from './dist/index.js';
import { deliver } from './dist/delivery.js';
import { createFlash } from './dist/create-flash.js';
import { composeNotification, encodeNotification, notificationTitle } from './dist/json.js';
const root = createRoot(document.querySelector('main'));
root.render(h(Toaster));
window.diagnostics = [];
window.addEventListener('sonner-ssr:diagnostic', (event) => window.diagnostics.push(event.detail));
Object.assign(window, {
  deliver,
  createQueue,
  lazyToast: toast,
  lazyRender: (receives) => root.render([h(Toaster, { key: 1 }), receives && h(FlashReceiver, { key: 2, secure: false })]),
  createFlash,
  // The same event that toast.send writes on the server: only the document has the description.
  carrying(title, more) {
    const doc = composeNotification({ type: 'info', title, ...more });
    return createFlash(doc.type, notificationTitle(doc), { metadata: encodeNotification(doc) });
  },
  texts: () => [...document.querySelectorAll('[data-sonner-toast]')].map((el) => el.textContent),
});`,
  },
  bundle: true,
  write: false,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  outdir: 'lazy',
  entryNames: 'app',
  chunkNames: '[name]-[hash]',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const files = new Map(lazy.outputFiles.map((file) => ['/lazy/' + basename(file.path), file.contents]));
const cardFile = '**/lazy/cards-*.js';
assert(
  [...files.keys()].some((path) => path.startsWith('/lazy/cards-')),
  'the card code has no file of its own',
);
// No stylesheet: a card brings its own styles.
const html = '<!doctype html><main></main><div id="x"></div>';
const requests = new Map();
const review = { ...agentTemplate(), fields: [] };
const { notification: question } = agentFlow(review).states.review;
const task = JSON.stringify({ id: 'a', seq: 1, state: 'review', sentAt: 1, done: false, notification: question });
const server = createServer((req, res) => {
  if (req.url === '/gone') {
    requests.set(req.url, (requests.get(req.url) ?? 0) + 1);
    if (requests.get(req.url) === 5) res.once('finish', () => server.emit('fifth-404'));
    return res.writeHead(404).end();
  }
  if (files.has(req.url)) return res.setHeader('content-type', 'text/javascript').end(files.get(req.url));
  if (req.url === '/task') {
    if (req.method === 'POST') return res.writeHead(302, { location: '/' }).end();
    return res.writeHead(200, { 'content-type': 'text/event-stream' }).write('data: ' + task + '\n\n');
  }
  if (!req.url.startsWith('/job')) return res.setHeader('content-type', 'text/html').end(html);
  const n = (requests.get(req.url) ?? 0) + 1;
  requests.set(req.url, n);
  if (n === 2) return res.writeHead(502).end();
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const progress = { kind: 'progress', value: n === 1 ? 38 : 90 };
  const notification = {
    version: 1,
    type: 'info',
    behavior: { sticky: true },
    content: [{ kind: 'title', text: 'Uploading' }, progress],
  };
  res.write('retry: 100\n');
  res.write('data: ' + JSON.stringify({ id: 'j', seq: n, state: 'a', sentAt: 1, done: false, notification }) + '\n\n');
  if (n === 1) {
    if (req.url === '/job/react' || req.url === '/job/web') server.once('drop-streams', () => res.end());
    else res.end();
  }
}).listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port + '/';

const focusCase = 'the hotkey holds the toasts until focus leaves them';
const buttonFocusCase =
  'the focus or a press can go from one button to another of a toast that newer ones would push out';
const dragCase = 'a slow drag does not open a card';
const hoverCase = 'reading one card holds the whole stack';
const holdCase = 'keyboard focus or a finger on one card holds its neighbors';
const flickCase = 'a flick or a short drag towards the edge closes a toast, with a finger or a mouse';
const tests = {
  async 'a pressed button dims inside its own shape, without the square of the browser'(page) {
    const look = (el) => {
      const { webkitTapHighlightColor: tap, opacity } = getComputedStyle(el);
      return { tap, opacity };
    };
    const show = {
      quick: () => showCard(card('Hi', { behavior: { sticky: true } }, window.reply)),
      plain: () => toast('Plain', { duration: Infinity, action: { label: 'Reply', onClick() {} } }),
      web: () => host().show(card('Hi', { behavior: { sticky: true } }, window.reply)),
      own: () => toast.custom(() => h('button', null, 'Reply'), { duration: Infinity }),
    };
    for (const [name, run] of Object.entries(show)) {
      await page.reload();
      await page.evaluate(outputFiles[0].text);
      await page.evaluate(async () => {
        window.reply = [{ kind: 'actions', items: [{ type: 'custom', label: 'Reply', value: 'r' }] }];
        render(h(GlassToaster));
        await sleep(50);
      });
      await page.evaluate(run);
      await page.waitForTimeout(900);
      const button = page.getByRole('button', { name: 'Reply' });
      const rest = await button.evaluate(look);
      const { x, y, width, height } = await button.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      // The page may still be fading the button to its new state.
      const end = name === 'own' ? '1' : '0.6';
      const pressed = await button.evaluate(async (el, end) => {
        await until(() => getComputedStyle(el).opacity === end);
        return getComputedStyle(el).opacity;
      }, end);
      await page.mouse.up();
      // A page decides about its own JSX. Firefox has no such square.
      if (rest.tap) assert.equal(rest.tap === 'rgba(0, 0, 0, 0)', name !== 'own', name + ' ' + rest.tap);
      assert.deepEqual([rest.opacity, pressed], ['1', end], name);
    }
  },
  async 'JSON cards arrive from the cookies of a static page'(page) {
    const {
      left,
      titles,
      cards: count,
    } = await page.evaluate(async () => {
      const { toast: send } = createServer({ secure: false });
      const grouped = card('Grouped', { behavior: { sticky: true, grouping: true } }, [{ kind: 'badge', text: 'New' }]);
      for (const doc of [card('Alone', { behavior: { sticky: true } }), grouped, grouped]) await send.send(doc);
      arrive();
      render([h(Toaster, { key: 1 }), h(FlashReceiver, { key: 2, secure: false })]);
      await until(() => cards().length > 1);
      await sleep(200);
      return {
        left: document.cookie,
        titles: cards().map((el) => el.querySelector('.json-block-title').textContent),
        cards: cards().length,
      };
    });
    assert.equal(left, '');
    assert.equal(count, 2);
    assert.deepEqual(titles.toSorted(), ['Alone', 'Grouped']);
  },
  async 'FlashReceiver shows plain messages and cards'(page) {
    const result = await page.evaluate(async () => {
      const heard = [];
      window.addEventListener('sonner-ssr:delivered', (event) => heard.push(event.detail.title));
      await createServer({ secure: false }).toast.success('Plain');
      await createServer({ secure: false }).toast.send(card('Card'));
      arrive();
      render([h(Toaster, { key: 1 }), h(FlashReceiver, { key: 2, secure: false })]);
      await until(() => cards().length === 2);
      return { heard, drawn: cards().map((el) => !!el.querySelector('.json-body')) };
    });
    assert.deepEqual(result, { heard: ['Plain', 'Card'], drawn: [true, false] });
  },
  async 'the history keeps each message once'(page) {
    const result = await page.evaluate(async () => {
      await createServer({ secure: false }).toast.success('Cookie');
      arrive();
      // The receiver comes first, and what it receives must still reach the lists.
      render([
        h(Toaster, { key: 1 }),
        h(FlashReceiver, { key: 2, secure: false }),
        h(NotificationCenter, { key: 3 }),
        h(NotificationInbox, { key: 4, scope: 'reader' }),
      ]);
      const shadow = await until(() => [...document.querySelectorAll('main div')].find((el) => el.shadowRoot)?.shadowRoot);
      if (!shadow) throw Error('Inbox did not mount');
      const titles = (buttons) => [...buttons].map((el) => el.firstChild.textContent + (el.childNodes[1]?.data ?? ''));
      const lists = () => ({
        center: titles(document.querySelectorAll('.ssr-center>button')),
        inbox: titles(shadow.querySelectorAll('article button:first-child')),
      });
      // The Inbox updates its shadow root directly. The center commits through React.
      const recorded = (title) =>
        until(() => {
          const { center, inbox } = lists();
          return center[0]?.endsWith(title) && inbox[0] === title && center.length === 3 && inbox.length === 3;
        });
      const receive = createLiveReceiver();
      const frame = (seq, title, more) =>
        receive({ id: 'task', seq, state: 'a', sentAt: 1, done: false, notification: card(title), ...more });
      await toast.send({ type: 'info', title: 'Card' });
      frame(1, 'Report 1%');
      toast.success('Copied');
      await recorded('Report 1%');
      const first = lists();
      document.querySelector('.ssr-center div button').click();
      frame(2, 'Report 2%');
      await recorded('Report 2%');
      const tick = lists();
      frame(3, 'Report ready', { done: true });
      await recorded('Report ready');
      const done = lists();
      receive({ id: 'task', seq: 4, state: 'a', sentAt: 1, done: true, notification: null });
      await until(() => lists().inbox.length === 2);
      return { first, tick, done, gone: lists() };
    });
    const read = ['Report 2%', 'Card', 'Cookie'];
    assert.deepEqual(result, {
      first: { center: ['● Report 1%', '● Card', '● Cookie'], inbox: ['Report 1%', 'Card', 'Cookie'] },
      tick: { center: read, inbox: read },
      done: { center: ['● Report ready', 'Card', 'Cookie'], inbox: ['Report ready', 'Card', 'Cookie'] },
      gone: { center: ['● Report ready', 'Card', 'Cookie'], inbox: ['Card', 'Cookie'] },
    });
  },
  async 'the center shows an old message again'(page) {
    const result = await page.evaluate(async () => {
      const { toast: server } = createServer({ secure: false });
      await server.send({ type: 'success', title: 'Order', description: 'It is on its way' });
      arrive();
      render([
        h(Toaster, { key: 1 }),
        h(FlashReceiver, { key: 2, secure: false }),
        h(NotificationCenter, { key: 3, appearance: { preset: 'glass' } }),
      ]);
      const entries = () => document.querySelectorAll('.ssr-center>button');
      await until(() => entries().length && cards().length);
      toast.dismiss();
      await until(() => !cards().length);
      entries()[0].click();
      await until(() => cards().length);
      await sleep(100);
      const [shown] = cards();
      const text = [...shown.querySelectorAll('.json-block')].map((el) => el.textContent);
      return { text, glass: shown.className.includes('glass'), type: shown.dataset.type, count: entries().length };
    });
    assert.deepEqual(result, { text: ['Order', 'It is on its way'], glass: true, type: 'success', count: 1 });
  },
  async 'an adapter of the app shows the messages alone'(page) {
    const result = await page.evaluate(async () => {
      const heard = [];
      const own = [];
      window.addEventListener('sonner-ssr:delivered', (event) => heard.push(event.detail.title));
      await createServer({ secure: false }).toast.success('Plain');
      arrive();
      const adapter = (event) => own.push(event.title);
      render([h(Toaster, { key: 1 }), h(FlashReceiver, { key: 2, secure: false, adapter })]);
      await until(() => own.length);
      await sleep(100);
      return { heard, own, shown: cards().length };
    });
    assert.deepEqual(result, { heard: [], own: ['Plain'], shown: 0 });
  },
  async 'a message survives the page that received it'(page) {
    await page.reload();
    await page.evaluate(outputFiles[0].text);
    await page.route(cardFile, async (route) => {
      await new Promise((done) => setTimeout(done, 400));
      await route.continue();
    });
    await page.evaluate(async () => {
      await createServer({ secure: false }).toast.send(card('Order shipped'));
      arrive();
    });
    await page.evaluate(() => import('/lazy/app.js'));
    await page.evaluate(async () => {
      lazyRender(true);
      await until(() => !document.cookie);
      lazyRender(false);
    });
    await page.waitForFunction(() => texts().length > 0);
    assert.match((await page.evaluate(() => texts()))[0], /Order shipped/);
    assert.equal(await page.locator('.json-body').count(), 1);
  },
  async 'useFlash shows a new flash once'(page) {
    const shown = await page.evaluate(async () => {
      render(h(Form));
      await sleep(50);
      const first = createFlash('success', 'Saved');
      const counts = [];
      for (const flash of [first, null, first, createFlash('success', 'Saved')]) {
        change(flash);
        await sleep(60);
        counts.push(cards().length);
      }
      return counts;
    });
    assert.deepEqual(shown, [1, 1, 1, 2]);
  },
  async 'a new toast schedules its expiry only once per update'(page) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const counts = await page.evaluate(async () => {
      render(h(Toaster));
      await until(() => document.querySelector('.ssr-native'));
      const schedule = window.setTimeout;
      let starts = 0;
      window.setTimeout = (fn, ms, ...args) => {
        if (ms >= 59000 && ms <= 60000) starts++;
        return schedule(fn, ms, ...args);
      };
      try {
        const result = [];
        for (const text of ['Saving', 'Saved']) {
          toast(text, { id: 'save', duration: 60000 });
          await until(() => cards()[0]?.textContent.includes(text));
          await sleep(100);
          result.push(starts);
        }
        return result;
      } finally {
        window.setTimeout = schedule;
      }
    });
    assert.deepEqual(counts, [1, 2]);
  },
  async 'fractional widths follow a live change of direction and preserve earlier utility layers'(page) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(async () => {
      render(h(Toaster, { expand: true }));
      await until(() => document.querySelector('.ssr-native'));
      document.head.insertAdjacentHTML('afterbegin', '<style>@layer utilities{.fraction{width:201.375px}}</style>');
      toast('Fraction', { duration: Infinity, className: 'fraction' });
      await until(() => cards().length);
    });
    for (const dir of ['ltr', 'rtl']) {
      const [width, gap] = await page.evaluate((value) => {
        document.documentElement.dir = value;
        const card = cards()[0];
        const box = card.getBoundingClientRect();
        return [box.width, card.parentElement.getBoundingClientRect().right - box.right];
      }, dir);
      assert(Math.abs(width - 201.375) < 0.05, dir + ' width ' + width);
      assert(Math.abs(gap) < 0.05, dir + ' gap ' + gap);
    }
  },
  async 'a toast with its own width stays at its side and moves no other'(page) {
    const measure = () =>
      page.evaluate(async () => {
        const out = {};
        document.head.insertAdjacentHTML('beforeend', '<style>@layer utilities{.wide{width:500px}}</style>');
        for (const dir of ['ltr', 'rtl'])
          for (const position of ['bottom-right', 'top-left', 'bottom-center']) {
            render(h(Toaster, { position, dir, expand: true, key: dir + position }));
            await sleep(50);
            toast('Plain', { duration: Infinity });
            toast('Wide', { duration: Infinity, className: 'wide' });
            toast('Narrow', { duration: Infinity, style: { width: 200 } });
            await until(() => cards().length === 3);
            await sleep(100);
            const all = {};
            for (const card of cards()) {
              const { left, right } = card.getBoundingClientRect();
              const name = card.querySelector('[data-title]').textContent;
              all[name] = [Math.round(left), Math.round(innerWidth - right)];
            }
            out[dir + ' ' + position] = all;
            toast.dismiss();
            await until(() => !cards().length);
          }
        return out;
      });
    await page.setViewportSize({ width: 1000, height: 800 });
    const wide = await measure();
    for (const dir of ['ltr', 'rtl']) {
      assert.deepEqual(wide[dir + ' bottom-right'], { Plain: [620, 24], Wide: [476, 24], Narrow: [776, 24] });
      assert.deepEqual(wide[dir + ' top-left'], { Plain: [24, 620], Wide: [24, 476], Narrow: [24, 776] });
      assert.deepEqual(wide[dir + ' bottom-center'], { Plain: [322, 322], Wide: [250, 250], Narrow: [400, 400] });
    }
    await page.setViewportSize({ width: 375, height: 800 });
    const phone = await measure();
    for (const [name, all] of Object.entries(phone)) assert.deepEqual(all.Plain, [16, 16], name);
  },
  async 'a toast of your own keeps its description, its icon and its buttons'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster, { closeButton: true }));
      await sleep(50);
      window.mounts = 0;
      let undone = 0;
      const extras = { icon: '★', description: 'Row 5', cancel: { label: 'Keep' }, duration: Infinity };
      const id = toast.custom(() => h(Reply), { ...extras, action: { label: 'Undo', onClick: () => undone++ } });
      await until(() => cards().length === 1);
      const [card] = cards();
      const words = card.textContent;
      const names = [...card.children].map((el) => Object.keys(el.dataset)[0] ?? el.localName);
      toast.custom(() => h(Reply), { id, description: undefined });
      await sleep(50);
      const after = card.textContent;
      card.querySelector('[data-action]').click();
      return { words, names, after, undone, mounts: window.mounts };
    });
    assert.deepEqual(result, {
      words: '★Row 5KeepUndo',
      names: ['icon', 'input', 'description', 'button', 'button'],
      after: '★KeepUndo',
      undone: 1,
      mounts: 1,
    });
  },
  async 'a toast that leaves is out of useSonner at once'(page) {
    const result = await page.evaluate(async () => {
      const seen = [];
      // biome-ignore lint/correctness/noComponentHookFactories: the page of the test draws it once.
      const List = () => {
        seen.push(
          useSonner()
            .toasts.map((item) => item.id)
            .join(),
        );
        return h(Toaster, { id: '' });
      };
      render(h(List));
      await sleep(50);
      toast('One', { id: 'one', toasterId: '', duration: Infinity, description: false });
      await until(() => cards().length === 1);
      const blank = !!document.querySelector('[data-description]');
      toast.dismiss('one');
      await sleep(50);
      return { last: seen.at(-1), leaving: document.querySelectorAll('[data-removed=true]').length, blank };
    });
    assert.deepEqual(result, { last: '', leaving: 1, blank: false });
  },
  async 'a toast that reuses the id of a swiped one is on the screen'(page) {
    await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Upload 40%', { id: 'up', duration: Infinity });
      await until(() => cards().length === 1);
      await sleep(500);
    });
    const from = await page.locator('[data-sonner-toast]').boundingBox();
    await page.mouse.move(from.x + 60, from.y + 12);
    await page.mouse.down();
    await page.mouse.move(from.x + 90, from.y + 12);
    await page.mouse.move(from.x + 140, from.y + 12);
    await page.mouse.up();
    const reused = await page.evaluate(async () => {
      const leaving = document.querySelector('[data-sonner-toast]')?.dataset.removed;
      toast.success('Done', { id: 'up', duration: Infinity });
      await sleep(900);
      const { left, right } = cards()[0].getBoundingClientRect();
      return [leaving, cards().length, cards()[0].textContent, left > 0 && right <= innerWidth];
    });
    assert.deepEqual(reused, ['true', 1, '✓Done', true]);
  },
  async 'a menu that hides the page from screen readers leaves the toasts in sight and below it'(page) {
    const seen = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast.error('Payment failed', { duration: Infinity });
      await until(() => cards().length === 1);
      const list = cards()[0].parentElement;
      const look = () => [getComputedStyle(list).visibility, getComputedStyle(list).zIndex];
      const out = [look()];
      for (const [name, value] of [
        ['aria-hidden', 'true'],
        ['inert', ''],
      ]) {
        document.querySelector('main').setAttribute(name, value);
        out.push(look());
        document.querySelector('main').removeAttribute(name);
      }
      return out;
    });
    assert.deepEqual(seen[0], ['visible', '999999999']);
    for (const [visibility, zIndex] of seen.slice(1)) {
      assert.equal(visibility, 'visible');
      // Tailwind and shadcn/ui draw their menus at 50.
      assert.ok(Number(zIndex) < 50, zIndex);
    }
  },
  async 'half an emoji in an icon does not break the page'(page) {
    for (const web of [false, true]) {
      const shown = await page.evaluate(async (web) => {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg"><title>\ud83d</title><path d="M0 0h9v9z"/></svg>';
        const doc = card('Icon', { behavior: { sticky: true } }, [{ kind: 'icon', svg }]);
        if (web) {
          const el = host();
          el.show(doc);
          return cards(el.shadowRoot).length;
        }
        render(h(GlassToaster));
        await sleep(50);
        showCard(doc);
        await until(() => cards().length === 1);
        return cards().length;
      }, web);
      assert.equal(shown, 1);
    }
  },
  async 'updating a card keeps its open section and the focus'(page) {
    // The section opens at once, so the focus does not wait for a frame.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const state = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const send = (value) =>
        toast.send({
          id: 'job',
          type: 'info',
          title: 'Export ' + value,
          behavior: { sticky: true },
          actions: [{ type: 'copy', label: 'Copy', value: 'x' }],
        });
      send(10);
      await until(() => cards().length === 1);
      cards()[0].querySelector('.qa-toggle').click();
      await sleep(50);
      const button = cards()[0].querySelector('.fold button');
      button.focus();
      send(20);
      await sleep(100);
      return [
        cards()[0].textContent.includes('Export 20'),
        cards()[0].querySelector('.qa-toggle').ariaExpanded,
        document.activeElement === button,
      ];
    });
    assert.deepEqual(state, [true, 'true', true]);
  },
  async 'the hotkey reaches toasts at every position, and Escape closes them one by one'(page) {
    await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Fixed', { position: 'top-center', duration: Infinity, dismissible: false });
      toast('Older', { position: 'top-center', duration: Infinity });
      toast('Newer', { position: 'top-center', duration: Infinity });
      await until(() => cards().length === 3);
      document.querySelector('main').insertAdjacentHTML('beforebegin', '<button id="own">Own</button>');
      document.querySelector('#own').focus();
    });
    const state = () =>
      page.evaluate(() => [
        document.activeElement.dataset.place ?? document.activeElement.id,
        cards().map((el) => el.textContent),
      ]);
    await page.keyboard.press('Alt+t');
    const out = [await state()];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      out.push(await state());
    }
    assert.deepEqual(out, [
      ['top-center', ['Newer', 'Older', 'Fixed']],
      ['top-center', ['Older', 'Fixed']],
      ['top-center', ['Fixed']],
      ['top-center', ['Fixed']],
    ]);
    // With toasts at two places, the hotkey goes from one to the other.
    await page.evaluate(async () => {
      toast('Corner', { duration: Infinity });
      await until(() => cards().length === 2);
    });
    await page.keyboard.press('Alt+t');
    assert.equal((await state())[0], 'bottom-right');
    await page.keyboard.press('Alt+t');
    assert.equal((await state())[0], 'top-center');
    await page.evaluate(() => toast.dismiss());
    await page.waitForTimeout(700);
    assert.equal((await state())[0], 'own');
  },
  async 'useFlash updates a message with the same id'(page) {
    const texts = await page.evaluate(async () => {
      render(h(Form));
      await sleep(50);
      const first = createFlash('error', 'Enter a name', { id: 'name' });
      change(first);
      await until(() => cards().length === 1);
      change({ ...first, type: 'success', title: 'Ready' });
      await sleep(200);
      return cards().map((el) => el.textContent);
    });
    assert.deepEqual(texts, ['✓Ready']);
  },
  async 'one stack per position, whatever the theme and limit'(page) {
    const rects = await page.evaluate(async () => {
      render(h(GlassToaster));
      await until(() => document.querySelector('.ssr-live'));
      const sticky = { behavior: { sticky: true } };
      showCard(card('Light', { ...sticky, appearance: { theme: 'light' } }));
      showCard(card('Dark', { ...sticky, appearance: { theme: 'dark', limit: 5 } }));
      toast.success('Plain', { duration: Infinity });
      const button = () => cards().length === 3 && cards()[0].querySelector('button');
      const moving = () =>
        cards().some((el) => el.getAnimations().some((a) => a.transitionProperty === 'transform' && a.playState === 'running'));
      if (!(await until(() => button() && !moving()))) throw Error('The stack did not settle');
      button().focus();
      // Read the same rectangles that satisfied the condition. WebKit can still be painting the previous frame.
      const snapshot = () => ({
        stacks: document.querySelectorAll('ol').length,
        cards: cards().map((el) => {
          const { top, bottom } = el.getBoundingClientRect();
          return {
            top,
            bottom,
            dark: getComputedStyle(el).colorScheme === 'dark',
            text: getComputedStyle(el).getPropertyValue('--toast-text'),
          };
        }),
      });
      let state;
      await until(() => {
        state = snapshot();
        const sorted = state.cards.toSorted((a, b) => a.top - b.top);
        return sorted.length === 3 && !moving() && sorted.slice(1).every((box, i) => box.top >= sorted[i].bottom);
      });
      return state;
    });
    assert.equal(rects.stacks, 1);
    assert.deepEqual(
      rects.cards.map((c) => c.dark),
      [false, true, false],
    );
    assert.notEqual(rects.cards[1].text, rects.cards[2].text);
    const sorted = rects.cards.toSorted((a, b) => a.top - b.top);
    for (const [i, c] of sorted.slice(1).entries()) assert.ok(c.top >= sorted[i].bottom, JSON.stringify(sorted));
  },
  async 'messages that arrive together keep their order'(page) {
    await page.reload();
    await page.route(cardFile, async (route) => {
      await new Promise((done) => setTimeout(done, 300));
      await route.continue();
    });
    await page.evaluate(() => import('/lazy/app.js'));
    const early = await page.evaluate(async () => {
      deliver(carrying('First'));
      deliver(createFlash('info', 'Second'));
      await new Promise((done) => setTimeout(done, 100));
      return texts().length;
    });
    assert.equal(early, 0);
    await page.waitForFunction(() => texts().length === 2);
    const words = (list) => list.map((text) => text.match(/First|Second|Third|Fourth/)[0]);
    assert.deepEqual(words(await page.evaluate(() => texts())), ['Second', 'First']);
    const all = await page.evaluate(() => {
      // The code is here now, so nobody waits.
      deliver(carrying('Third'));
      deliver(createFlash('info', 'Fourth'));
      return new Promise((done) => setTimeout(() => done(texts()), 100));
    });
    // Three are visible at a time.
    assert.deepEqual(words(all), ['Fourth', 'Third', 'Second']);
  },
  async 'a message survives when the card code does not load'(page) {
    await page.reload();
    await page.route(cardFile, (route) => route.abort());
    await page.evaluate(() => import('/lazy/app.js'));
    await page.evaluate(() => {
      deliver(carrying('First', { description: 'With its description' }));
      deliver(carrying('Saving', { id: 'order' }));
      deliver(carrying('Second', { id: 'order' }));
    });
    await page.waitForFunction(() => texts().length === 2 && texts()[0].includes('Second'));
    const { shown, diagnostics } = await page.evaluate(() => ({ shown: texts(), diagnostics }));
    assert.match(shown[1], /First.*With its description/);
    assert.match(shown[0], /Second/);
    assert.deepEqual([...new Set(diagnostics)], ['Card code did not load']);
  },
  async 'a card code that never answers holds nobody for long'(page) {
    await page.reload();
    const held = [];
    await page.route(cardFile, (route) => held.push(route));
    await page.evaluate(() => import('/lazy/app.js'));
    await page.evaluate(() => {
      deliver(carrying('First', { description: 'With its description' }));
      deliver(createFlash('error', 'Payment declined'));
    });
    await page.waitForFunction(() => texts().length === 2, undefined, { timeout: 7000 });
    const shown = await page.evaluate(() => texts());
    assert.match(shown[0], /Payment declined/);
    assert.match(shown[1], /First.*With its description/);
    for (const route of held) await route.continue();
    // The answer came late. Cards use it from now on.
    await page.waitForFunction(() => {
      deliver(carrying('Third', { id: 'late' }));
      return document.querySelector('[data-toast-id=late] .json-body');
    });
  },
  async 'toast.send shows and updates a card'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const ids = [await toast.send({ type: 'info', title: 'Preparing', id: 'export-7' })];
      await until(() => cards().length === 1);
      const drawn = !!document.querySelector('[data-toast-id=export-7] .json-body');
      ids.push(await toast.send({ type: 'success', title: 'Ready', id: 'export-7' }));
      await until(() => cards()[0].textContent.includes('Ready'));
      return { ids, drawn, texts: cards().map((el) => el.querySelector('.json-body').textContent) };
    });
    assert.deepEqual(result, { ids: ['export-7', 'export-7'], drawn: true, texts: ['Ready'] });
  },
  async 'two sends before the code arrives leave the last content'(page) {
    await page.reload();
    await page.route(cardFile, async (route) => {
      await new Promise((done) => setTimeout(done, 300));
      await route.continue();
    });
    await page.evaluate(() => import('/lazy/app.js'));
    await page.evaluate(() =>
      Promise.all([
        lazyToast.send({ type: 'info', title: 'Preparing', id: 'export-7' }),
        lazyToast.send({ type: 'success', title: 'Ready', id: 'export-7' }),
      ]),
    );
    await page.waitForFunction(() => texts().length > 0);
    const shown = await page.evaluate(() => texts());
    assert.equal(shown.length, 1);
    assert.match(shown[0], /Ready/);
  },
  async 'a card that waits for its code leaves newer toasts alone'(page) {
    await page.reload();
    let answer;
    const asked = new Promise((resolve) => {
      answer = resolve;
    });
    await page.route(cardFile, async (route) => {
      await asked;
      await route.continue();
    });
    await page.evaluate(() => import('/lazy/app.js'));
    await page.evaluate(() => {
      const working = (id) =>
        lazyToast.send({ id, type: 'info', title: 'Working on ' + id, behavior: { sticky: true } });
      const same = { type: 'info', title: 'Sent twice', behavior: { sticky: true } };
      window.sent = [working('export'), working('upload'), lazyToast.send(same), lazyToast.send(same)];
      lazyToast.success('Export ready', { id: 'export', duration: 60000 });
      lazyToast.dismiss('upload');
    });
    answer();
    const ids = await page.evaluate(() => Promise.all(sent));
    assert.deepEqual(ids.slice(0, 2), ['export', 'upload']);
    await page.waitForFunction(() => texts().length === 3);
    await page.waitForTimeout(200);
    const shown = await page.evaluate(() => texts().sort());
    assert.match(shown[2], /Export ready/);
    assert.deepEqual(
      shown.map((text) => /Sent twice|Export ready/.exec(text)?.[0]),
      ['Sent twice', 'Sent twice', 'Export ready'],
    );
  },
  async 'the queue shows the text when the card code does not load'(page) {
    await page.reload();
    await page.route(cardFile, (route) => route.abort());
    await page.evaluate(() => import('/lazy/app.js'));
    await page.evaluate(() =>
      createQueue({ scope: 'orders', delay: 10 }).send(
        { type: 'error', title: 'Payment failed', description: 'Try another card', behavior: { sticky: true } },
        { critical: true },
      ),
    );
    await page.waitForFunction(() => texts().length === 1);
    assert.match((await page.evaluate(() => texts()))[0], /Payment failed.*Try another card/);
  },
  async 'a text that does not fit in a card still shows'(page) {
    const result = await page.evaluate(async () => {
      const { success } = createServer({ secure: false }).toast;
      await success('Saved', { description: 'a'.repeat(400) });
      arrive();
      const translate = (text) => text + 'b'.repeat(100);
      render([
        h('h1', { key: 0 }, 'My app'),
        h(Toaster, { key: 1, appearance: { preset: 'solid' } }),
        h(FlashReceiver, { key: 2, secure: false, translate }),
      ]);
      await until(() => cards().length);
      return { app: !!document.querySelector('h1'), text: cards()[0]?.textContent.includes('a'.repeat(400) + 'b') };
    });
    assert.deepEqual(result, { app: true, text: true });
  },
  async 'cards follow the duration of toastOptions'(page) {
    const left = await page.evaluate(async () => {
      render(h(Toaster, { toastOptions: { duration: 700 }, durations: { info: 60000 }, duration: 60000 }));
      await sleep(50);
      toast.info('Plain');
      await toast.send({ type: 'info', title: 'Card' });
      await until(() => cards().length === 2);
      await sleep(1450);
      return cards().length;
    });
    assert.equal(left, 0);
  },
  async 'the Toaster decides the theme of a card, not the page'(page) {
    const surfaces = await page.evaluate(async () => {
      document.documentElement.dataset.theme = 'dark';
      const found = {};
      for (const theme of ['light', 'dark'])
        for (const preset of ['solid', 'glass']) {
          const stop = mount(h(Toaster, { theme, appearance: { preset } }));
          await sleep(50);
          const own = theme === 'light' ? 'dark' : 'light';
          await toast.send({ type: 'info', title: 'Card' });
          await toast.send({ type: 'info', title: 'Own', appearance: { preset, theme: own } });
          await until(() => cards().length === 2);
          const value = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
          found[theme + ' ' + preset] = [...cards()]
            .reverse()
            .map((el) => value(el, '--surface') + value(el, '--demo-bg'));
          stop();
          toast.dismiss();
          await until(() => !toast.getToasts().length);
          await sleep(450);
        }
      delete document.documentElement.dataset.theme;
      return found;
    });
    const [light, dark] = surfaces['light solid'];
    assert.match(light, /^#fff/);
    assert.match(dark, /^#232427/);
    assert.deepEqual(surfaces['dark solid'], [dark, light]);
    const [lightGlass, darkGlass] = surfaces['light glass'];
    assert.match(lightGlass, /#ffffffe0/);
    assert.match(darkGlass, /#131328e0/);
    assert.deepEqual(surfaces['dark glass'], [darkGlass, lightGlass]);
  },
  async 'the history keeps a card whose id has a dot'(page) {
    const listed = await page.evaluate(async () => {
      await new Promise((ready) => {
        render(h(AfterMount, { ready }, h(Toaster), h(NotificationCenter)));
      });
      await toast.send({ id: 'order.42', type: 'info', title: 'Order shipped' });
      return until(() => document.querySelector('.ssr-center').textContent.includes('Order shipped'));
    });
    assert.equal(listed, true);
  },
  async 'toast.send rejects an invalid card'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const reason = await toast.send({ type: 'unknown', title: 'Order' }).catch((error) => error.message);
      await sleep(100);
      return { reason, shown: cards().length };
    });
    assert.match(result.reason, /type/);
    assert.equal(result.shown, 0);
  },
  async 'toast.send tells who closed the card'(page) {
    const closed = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const closed = [];
      const onClose = (name) => ({ onClose: () => closed.push(name) });
      await toast.send({ type: 'info', title: 'Timed', behavior: { duration: 1000 } }, onClose('time'));
      await toast.send(
        { type: 'info', title: 'Closed', id: 'closed', behavior: { closeButton: true } },
        onClose('button'),
      );
      await until(() => document.querySelector('[data-toast-id=closed] [data-close-button]'));
      document.querySelector('[data-toast-id=closed] [data-close-button]').click();
      await until(() => cards().length === 0);
      return { closed, left: cards().length };
    });
    assert.deepEqual(closed, { closed: ['button'], left: 0 });
  },
  async 'toast.send shows the text when the card code does not load'(page) {
    await page.reload();
    await page.route(cardFile, (route) => route.abort());
    await page.evaluate(() => import('/lazy/app.js'));
    const result = await page.evaluate(async () => {
      const id = await lazyToast.send({ type: 'info', title: 'New version', description: 'Reload', id: 'version' });
      const full = { version: 1, type: 'info', content: [{ kind: 'title', text: 'Whole document' }] };
      const reason = await lazyToast.send(full).catch((error) => error.constructor.name);
      return { id, reason };
    });
    assert.deepEqual(result, { id: 'version', reason: 'TypeError' });
    await page.waitForFunction(() => texts().length > 0);
    const shown = await page.evaluate(() => texts());
    assert.equal(shown.length, 1);
    assert.match(shown[0], /New version.*Reload/);
  },
  async 'a card takes what it leaves out from its Toaster'(page) {
    const show = (card, more = {}, times = 1) =>
      page.evaluate(
        async ({ card, more, times }) => {
          const stop = mount(h(Toaster, { theme: 'dark', position: 'top-left', visibleToasts: 2, ...more }));
          await sleep(50);
          for (let i = 0; i < times; i++) await toast.send({ type: 'info', title: 'Card ' + i, ...card });
          await until(() => cards().length);
          await sleep(50);
          const result = { ...look(cards()[0]), count: cards().length };
          stop();
          toast.dismiss();
          await until(() => !document.querySelector('[data-sonner-toast]') && !toast.getToasts().length);
          return result;
        },
        { card, more, times },
      );
    const plain = await show({}, {}, 3);
    assert.match(plain.classes, /ssr-themed/);
    const { classes: _, surface: __, ...rest } = plain;
    assert.deepEqual(rest, { place: 'top-left', dark: true, close: false, count: 2 });
    assert.match((await show({}, { appearance: { preset: 'solid' } })).classes, /demo-toast--solid/);
    const accent = await show({ appearance: { accent: '#0ea5e9' } });
    assert.match(accent.classes, /demo-toast--glass/);
    assert.deepEqual([accent.place, accent.dark], ['top-left', true]);
    const light = await show({ appearance: { preset: 'glass', theme: 'light' } });
    assert.deepEqual([light.surface, light.dark], ['#fff', false]);
    const placed = await show({ appearance: { position: 'bottom-center', limit: 1 } }, {}, 2);
    assert.deepEqual([placed.place, placed.count], ['bottom-center', 1]);
    assert.equal((await show({ behavior: { closeButton: true } })).close, true);
  },
  async 'cards last as long as the Toaster says'(page) {
    const left = await page.evaluate(async () => {
      render(h(Toaster, { durations: { error: 700 } }));
      await sleep(50);
      await toast.send({ type: 'error', title: 'Failed' });
      await toast.send({ type: 'info', title: 'Note' });
      await until(() => cards().length === 2);
      await sleep(1450);
      return cards().map((el) => el.dataset.type);
    });
    assert.deepEqual(left, ['info']);
  },
  async 'a card stays when the Toaster never closes'(page) {
    const left = await page.evaluate(async () => {
      render(h(Toaster, { duration: Infinity }));
      await sleep(50);
      await toast.send({ type: 'info', title: 'Note' });
      await until(() => cards().length === 1);
      await sleep(600);
      return cards().length;
    });
    assert.equal(left, 1);
  },
  async 'an open card follows a new theme of the Toaster'(page) {
    const result = await page.evaluate(async () => {
      render(h(Themed));
      await sleep(50);
      await toast.send({ type: 'info', title: 'Note', behavior: { sticky: true } });
      await until(() => cards().length === 1);
      const [card] = cards();
      const color = () => getComputedStyle(card.querySelector('.json-block-title')).color;
      const before = color();
      change('dark');
      await until(() => color() !== before);
      return { changed: color() !== before, same: cards()[0] === card };
    });
    assert.deepEqual(result, { changed: true, same: true });
  },
  async 'a plain server message takes the appearance of its Toaster'(page) {
    const classes = await page.evaluate(async () => {
      render(h(Toaster, { appearance: { preset: 'solid' } }));
      await sleep(50);
      deliver(createFlash('success', 'From the server', { description: 'Details' }));
      await until(() => cards().length === 1);
      toast.success('Saved');
      await until(() => cards().length === 2);
      return cards().map((el) => [el.textContent.includes('Details'), el.className.includes('demo-toast--solid')]);
    });
    assert.deepEqual(classes, [
      [false, false],
      [true, true],
    ]);
  },
  async 'a card goes to the Toaster that it names'(page) {
    const place = await page.evaluate(async () => {
      render([
        h(Toaster, { key: 1 }),
        h(Toaster, { key: 2, id: 'editor', position: 'top-left', appearance: { preset: 'solid' } }),
      ]);
      await sleep(50);
      deliver(createFlash('success', 'Saved', { toasterId: 'editor' }));
      await until(() => cards().length === 1);
      return { ...look(cards()[0]), id: cards()[0].closest('ol').dataset.toasterId };
    });
    assert.match(place.classes, /demo-toast--solid/);
    assert.deepEqual([place.place, place.id], ['top-left', 'editor']);
  },
  async 'a card brings its styles once'(page) {
    const styles = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      showCard(card('First', { appearance: { preset: 'outline' } }));
      showCard(card('Second', { appearance: { preset: 'solid' } }));
      await until(() => cards().length === 2);
      return {
        radius: cards().map((el) => getComputedStyle(el).borderRadius),
        sheets: document.querySelectorAll('style[data-href*="sonner-ssr-cards"]').length,
      };
    });
    assert.deepEqual(styles, { radius: ['18px', '12px'], sheets: 1 });
  },
  async 'a style of the app wins over the card'(page) {
    // Next.js marks its stylesheets, and React puts ours behind them. There the app needs one class more.
    for (const [mark, selector] of [
      ['', '.demo-toast--solid'],
      [' data-precedence="next" data-href="app"', '.demo-toast.demo-toast--solid'],
    ]) {
      await page.reload();
      await page.evaluate(
        ([mark, selector]) =>
          document.head.insertAdjacentHTML('beforeend', `<style${mark}>${selector}{--demo-bg:rgb(1, 2, 3)}</style>`),
        [mark, selector],
      );
      await page.evaluate(outputFiles[0].text);
      const background = await page.evaluate(async () => {
        render(h(GlassToaster));
        await sleep(50);
        showCard(card('Mine', { appearance: { preset: 'solid' } }));
        await until(() => cards().length === 1);
        return getComputedStyle(cards()[0]).backgroundColor;
      });
      assert.equal(background, 'rgb(1, 2, 3)', selector);
    }
  },
  async 'open cards follow the width and the color scheme'(page) {
    await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      showCard(
        card('Placed', {
          appearance: { position: 'top-right', mobile: 'bottom-center', theme: 'system' },
          behavior: { sticky: true },
        }),
      );
      await until(() => cards().length === 1);
    });
    const place = () =>
      page.evaluate(() => {
        const [notice] = cards();
        return [notice.closest('[data-place]').dataset.place, notice.dataset.sonnerTheme];
      });
    assert.deepEqual(await place(), ['top-right', 'light']);
    await page.setViewportSize({ width: 390, height: 700 });
    await page.emulateMedia({ colorScheme: 'dark' });
    // WebKit reports the new width and scheme late. A fixed wait is not enough on a busy machine.
    await page.evaluate(() =>
      until(() => cards()[0]?.closest('[data-place=bottom-center]') && cards()[0].dataset.sonnerTheme === 'dark'),
    );
    assert.deepEqual(await place(), ['bottom-center', 'dark']);
  },
  async 'a phone uses the mobile position'(page) {
    await page.setViewportSize({ width: 380, height: 700 });
    const top = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      showCard(
        card('Hi', { behavior: { sticky: true }, appearance: { position: 'bottom-right', mobile: 'top-center' } }),
      );
      await sleep(700);
      return cards()[0].getBoundingClientRect().top;
    });
    assert.ok(top < 100);
  },
  async 'the document id names the card'(page) {
    const found = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const el = host();
      for (const text of ['v1', 'v2']) {
        showCard(card(text, { id: 'order.1', behavior: { sticky: true } }));
        el.show(card(text, { id: 'order.1', behavior: { sticky: true } }));
        await sleep(100);
      }
      const texts = [cards(), cards(el.shadowRoot)].map((list) =>
        list.map((c) => c.querySelector('.json-block-title:not(.qa-ghost *)').textContent),
      );
      cards()[0].querySelector('[data-close-button]').click();
      await sleep(600);
      return { texts, left: cards().length };
    });
    assert.deepEqual(found, { texts: [['v2'], ['v2']], left: 0 });
  },
  async 'a closed live card stays closed until the next state'(page) {
    const counts = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const el = host(),
        receive = createLiveReceiver(),
        job = createJob(flowTemplate());
      job.subscribe((f) => {
        receive(f);
        el.receive(f);
      });
      await sleep(300);
      const count = () => [cards().length, cards(el.shadowRoot).length];
      cards()[0].querySelector('[data-close-button]').click();
      cards(el.shadowRoot)[0].querySelector('[data-close-button]').click();
      await sleep(500);
      const out = [count()];
      job.progress(5);
      await sleep(100);
      job.progress(6);
      await sleep(100);
      out.push(count());
      job.send('fail');
      await sleep(100);
      return [...out, count()];
    });
    assert.deepEqual(counts, [
      [0, 0],
      [0, 0],
      [1, 1],
    ]);
  },
  async 'a tick keeps the Web Component card, its click, focus and expansion'(page) {
    await page.evaluate(async () => {
      window.el = host();
      window.job = createJob(flowTemplate());
      window.clicks = 0;
      el.addEventListener('sonner-action', (e) => {
        e.preventDefault();
        clicks++;
      });
      job.subscribe((f) => el.receive(f));
      const doc = (value) =>
        card('Log', { expanded: [{ kind: 'text', text: 'Line ' + value }], behavior: { sticky: true } }, [
          { kind: 'progress', value },
        ]);
      window.tick = (seq) => el.receive({ id: 'log', seq, state: 'a', sentAt: 1, done: false, notification: doc(seq) });
      tick(1);
      await sleep(900);
    });
    const button = page.locator('sonner-notifications').getByRole('button', { name: 'Cancel' });
    await button.hover();
    await page.mouse.down();
    await page.evaluate(() => job.progress(20));
    await page.mouse.up();
    await page.waitForFunction(() => clicks === 1);
    const state = await page.evaluate(async () => {
      const root = el.shadowRoot,
        cancel = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Cancel');
      await sleep(100);
      cancel.focus();
      job.progress(30);
      const toggle = root.querySelector('.qa-toggle');
      toggle.click();
      tick(2);
      await sleep(700);
      return {
        focus: root.activeElement === cancel,
        open: root.querySelector('.qa-toggle').ariaExpanded,
        text: root.querySelector('.json-expanded').textContent,
        values: [...root.querySelectorAll('progress')].map((p) => p.value).sort(),
      };
    });
    assert.deepEqual(state, { focus: true, open: 'true', text: 'Line 2', values: [2, 30] });
  },
  async 'an update gets its own reading time'(page) {
    const left = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const el = host(),
        receive = createLiveReceiver(),
        job = live('Working');
      job.subscribe((f) => {
        receive(f);
        el.receive(f);
      });
      const frame = (seq, text) => ({
        id: 'short',
        seq,
        state: 'a',
        sentAt: 1,
        done: false,
        notification: card(text, { behavior: { duration: 1000 } }),
      });
      const both = (f) => {
        receive(f);
        el.receive(f);
      };
      both(frame(1, 'one'));
      await sleep(700);
      both(frame(2, 'two'));
      await sleep(700);
      const short = [cards().length, cards(el.shadowRoot).length];
      job.success('Ready', { behavior: { duration: 7000 } });
      await sleep(4600);
      return [short, [cards().length, cards(el.shadowRoot).length]];
    });
    assert.deepEqual(left, [
      [2, 2],
      [1, 1],
    ]);
  },
  async 'a hidden tab pauses every card'(page) {
    const counts = await page.evaluate(async () => {
      render(h(GlassToaster));
      const el = host();
      await sleep(50);
      const hide = (value) => {
        Object.defineProperty(document, 'hidden', { value, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      hide(true);
      const doc = card('Ready', { behavior: { duration: 600 } });
      showCard(doc);
      el.show(doc);
      await sleep(1300);
      const away = [cards().length, cards(el.shadowRoot).length];
      hide(false);
      await sleep(1300);
      return [away, [cards().length, cards(el.shadowRoot).length]];
    });
    assert.deepEqual(counts, [
      [1, 1],
      [0, 0],
    ]);
  },
  async [hoverCase](page) {
    await page.bringToFront();
    const duration = 3000;
    await page.evaluate(async (duration) => {
      await new Promise((ready) => render(h(AfterMount, { ready }, h(GlassToaster))));
      window.el = host();
      for (const text of ['one', 'two', 'three']) {
        toast(text, { duration });
        el.show(card(text, { behavior: { duration }, appearance: { position: 'top-left' } }));
      }
      showCard(card('json', { behavior: { duration }, appearance: { position: 'bottom-right', limit: 4 } }));
    }, duration);
    // Wait for the actual stack before taking coordinates. The two surfaces can mount in different frames.
    const point = async (web) => {
      await page.waitForFunction((web) => cards(web ? el.shadowRoot : document).length === 3, web);
      const at = await page.evaluate((web) => {
        const root = web ? el.shadowRoot : document;
        for (const a of root.getAnimations()) a.finish();
        const { left, top, width, height } = cards(root)[0].getBoundingClientRect();
        return [left + width / 2, top + height / 2];
      }, web);
      await page.mouse.move(...at);
      await page.waitForFunction((web) => cards(web ? el.shadowRoot : document).some((c) => c.matches(':hover')), web);
    };
    const count = () => page.evaluate(() => [cards().length, cards(el.shadowRoot).length]);
    await point(false);
    // Wait beyond the lifetime of every visible toast, including the unhovered control.
    await page.waitForTimeout(duration + 700);
    await page.waitForFunction(() => !cards(el.shadowRoot).length);
    assert.deepEqual(await count(), [3, 0]);
    await page.evaluate((duration) => {
      for (const text of ['one', 'two', 'three'])
        el.show(card(text, { behavior: { duration }, appearance: { position: 'top-left' } }));
    }, duration);
    await point(true);
    await page.waitForTimeout(duration + 700);
    // The fourth React card starts its timer only when the first slot opens.
    await page.waitForFunction(() => !cards().length);
    assert.deepEqual(await count(), [0, 3]);
    await page.mouse.move(500, 400);
    await page.waitForFunction(() => !cards(el.shadowRoot).length);
    assert.deepEqual(await count(), [0, 0]);
  },
  async 'closing a focused card does not hold the others'(page) {
    const left = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      toast('stays', { duration: 1200 });
      toast('closes', { duration: 1200 });
      await sleep(300);
      const button = cards()[0].querySelector('[data-close-button]');
      button.focus();
      button.click();
      await sleep(2600);
      return cards().length;
    });
    assert.equal(left, 0);
  },
  async 'an action answers no more after its cleanup'(page) {
    const seen = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const ran = [];
      const stop = registerActions({ retry: () => ran.push('retry') });
      const press = async () => {
        await toast.send({
          id: 'a',
          type: 'error',
          title: 'Failed',
          behavior: { sticky: true, startExpanded: true },
          actions: [{ type: 'custom', label: 'Retry', value: 'retry', close: false }],
        });
        await until(() => cards()[0]?.textContent.includes('Retry'));
        [...cards()[0].querySelectorAll('button')].find((button) => button.textContent === 'Retry').click();
        await sleep(200);
      };
      await press();
      stop();
      await press();
      return [ran.length, cards()[0].textContent.includes('Action not connected')];
    });
    assert.deepEqual(seen, [1, true]);
  },
  async 'an action that updates its card keeps the new one'(page) {
    const text = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      registerActions({
        retry: async (event) => {
          await sleep(50);
          await toast.send({ id: event.id, type: 'success', title: 'Retried', behavior: { duration: 20000 } });
        },
        undo: async () => {},
      });
      const press = async (value) => {
        await toast.send({
          id: value,
          type: 'error',
          title: 'Failed',
          behavior: { duration: 20000, startExpanded: true },
          actions: [{ type: 'custom', label: value, value }],
        });
        await sleep(300);
        [...document.querySelectorAll('button')].find((b) => b.textContent.includes(value)).click();
        await sleep(700);
      };
      await press('retry');
      await press('undo');
      return toast.getToasts().map((t) => t.id);
    });
    assert.deepEqual(text, ['retry']);
  },
  async 'a stream survives a 502'(page) {
    await page.evaluate(() => {
      render(h('div', null, h(GlassToaster), h(LiveNotifications, { url: '/job/react' })));
      const el = host();
      el.src = '/job/web';
      window.progressValues = () => [document, el.shadowRoot].map((root) => root.querySelector('progress')?.value);
    });
    // Drop both connections only after the first event reached both views.
    const expectProgress = async (value) => {
      const values = await page.evaluate(async (target) => {
        await until(() => progressValues().every((v) => v === target), 10000);
        return progressValues();
      }, value);
      assert.deepEqual(values, [value, value]);
    };
    await expectProgress(38);
    server.emit('drop-streams');
    await expectProgress(90);
    assert.deepEqual([requests.get('/job/react'), requests.get('/job/web')], [3, 3]);
  },
  async 'the queue delivers different messages of one group and protects critical ones'(page) {
    const got = await page.evaluate(async () => {
      const got = [],
        errors = [];
      const queue = createQueue({ scope: 'a', delay: 50, deliver: (d) => got.push(d.content[0].text) });
      queue.send(card('Ana: hi'), { group: 'chat' });
      await queue.flush();
      queue.send(card('Ana: urgent'), { group: 'chat' });
      await queue.flush();
      queue.send(card('Ana: urgent'), { group: 'chat' });
      await queue.flush();
      for (const n of [1, 2]) await queue.send(card('Payment ' + n), { group: 'pay', critical: true });
      queue.dispose();
      const online = (value) => {
        Object.defineProperty(navigator, 'onLine', { value, configurable: true });
        if (value) window.dispatchEvent(new Event('online'));
      };
      online(false);
      const many = [];
      const full = createQueue({
        scope: 'b',
        deliver: (d) => many.push(d.content[0].text),
        onError: (e) => errors.push(e),
      });
      full.send(card('Critical'), { critical: true, group: 'c' });
      for (let i = 0; i < 100; i++) full.send(card('m' + i), { group: 'g' + i });
      online(true);
      // Wait for the online event to drain the queue, including all Web Lock round trips.
      await until(() => many.length === 100, 60000);
      return { got, many: many.length, critical: many.includes('Critical'), errors: errors.length };
    });
    assert.deepEqual(got, {
      got: ['Ana: hi', 'Ana: urgent', 'Payment 1', 'Payment 2'],
      many: 100,
      critical: true,
      errors: 1,
    });
  },
  async 'a tick keeps an inbox item read, and a parent render keeps the search'(page) {
    const state = await page.evaluate(async () => {
      let writes = 0;
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (...args) {
        writes++;
        return set.apply(this, args);
      };
      const x = document.querySelector('#x'),
        stop = mountInbox(x, defaultInbox, { scope: 'u' });
      const badge = () => x.shadowRoot.querySelector('header span').textContent;
      const job = createJob(flowTemplate());
      job.subscribe((f) => window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail: f })));
      const out = [badge()];
      [...x.shadowRoot.querySelectorAll('button')].find((b) => b.textContent === 'Mark all read').click();
      out.push(badge());
      writes = 0;
      for (let i = 1; i < 99; i++) job.progress(i);
      out.push(badge(), writes);
      stop();
      const stored = JSON.parse(localStorage.getItem('sonner-ssr:inbox-row:"u":' + job.snapshot().id));
      out.push(stored.read, stored.seq === job.snapshot().seq);
      window.opened = [];
      render(h(App));
      await until(() => window.inboxRevision === 0);
      const root = document.querySelector('main div').shadowRoot;
      window.dispatchEvent(
        new CustomEvent('sonner-ssr:inbox', { detail: { scope: 'v', item: { id: 'a', title: 'Invoice' } } }),
      );
      root.querySelector('input').value = 'inv';
      rerender();
      await until(() => window.inboxRevision === 1);
      root.querySelector('article button').click();
      return { out, search: root.querySelector('input').value, opened };
    });
    assert.deepEqual(state, { out: ['1', '0', '0', 0, true, true], search: 'inv', opened: ['a1'] });
  },
  async 'page changes do not search the whole document, and dialogs still take the toasts'(page) {
    const state = await page.evaluate(async () => {
      let searches = 0;
      const query = Document.prototype.querySelectorAll;
      Document.prototype.querySelectorAll = function (s) {
        if (s.includes('dialog')) searches++;
        return query.call(this, s);
      };
      render(h(GlassToaster));
      // The initial scan is required. Measure unrelated changes only after mount.
      if (!(await until(() => searches && document.querySelector('ol')))) throw Error('Missing initial scan');
      searches = 0;
      for (let i = 0; i < 200; i++) {
        document.querySelector('#x').append(document.createElement('i'));
        await null;
        await null;
      }
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const idle = searches;
      const inside = () => !!document.querySelector('ol')?.closest('[role=dialog],dialog');
      const outside = () => !!document.querySelector('ol') && !inside();
      const out = [];
      const box = document.createElement('div');
      box.innerHTML = '<div role="dialog" aria-modal="true">Hi</div>';
      document.body.append(box);
      out.push(await until(inside));
      box.remove();
      out.push(await until(outside));
      const dialog = document.createElement('dialog');
      document.body.append(dialog);
      dialog.showModal();
      out.push(await until(inside));
      dialog.close();
      out.push(await until(outside));
      // Closed with CSS alone. The next change of the page brings the toasts back.
      document.body.append(box);
      out.push(await until(inside));
      box.style.display = 'none';
      document.querySelector('#x').append(document.createElement('i'));
      out.push(await until(outside));
      return { idle, out };
    });
    assert.deepEqual(state, { idle: 0, out: Array(6).fill(true) });
  },
  async 'a dialog that moves or clips does not take its toasts with it'(page) {
    const state = await page.evaluate(async () => {
      render(h(Toaster, { position: 'top-center' }));
      const drawer = document.createElement('section');
      drawer.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
      drawer.style.color = 'rgb(1, 2, 3)';
      const panel = drawer.firstChild;
      panel.style = 'position:fixed;inset:0 0 0 auto;width:300px;overflow:hidden;transform:translateX(0)';
      document.body.append(drawer);
      await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
      toast.success('Saved', { duration: Infinity });
      await until(() => {
        const card = cards()[0];
        return card?.getAnimations().every((a) => a.playState !== 'running') && getComputedStyle(card).opacity === '1';
      });
      const place = () => {
        const { left, width, top } = cards()[0].getBoundingClientRect();
        return [left + width / 2, width, top].map(Math.round);
      };
      const out = [place()];
      panel.style.transform = 'translateX(100%)';
      out.push(place());
      toast.custom(() => h('b', null, 'Own'), { id: 'own', duration: Infinity });
      await until(() => cards().length === 2);
      const { color } = getComputedStyle(cards()[0].querySelector('b'));
      return { out, color, inside: !!cards()[0].closest('[role=dialog]') };
    });
    assert.deepEqual(state, { out: Array(2).fill([500, 356, 24]), color: 'rgb(1, 2, 3)', inside: true });
  },
  async 'a toast enters once when its dialog closes'(page) {
    const state = await page.evaluate(async (webkit) => {
      const box = document.createElement('div');
      const run = async (wait, expand, update) => {
        const unmount = mount(h(Toaster, { position: 'top-center', expand }));
        box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
        document.body.append(box);
        await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
        toast.success('First', { id: 'first', duration: Infinity });
        toast.success('Second', { id: 'second', duration: Infinity });
        // Start the entrance clock after both nodes mount. A delayed first paint
        // must never consume the whole pre-close sample window.
        await until(() => cards().length === 2);
        const frames = [];
        const fades = new WeakMap();
        let boundary = 0;
        const start = performance.now();
        let closedAt;
        while (closedAt === undefined || performance.now() - closedAt < 600 || frames.length < boundary + 2) {
          await new Promise(requestAnimationFrame);
          if (performance.now() - start > wait + 5000) throw Error('Dialog animation did not finish');
          if (closedAt === undefined && frames.length >= 2 && performance.now() - start > wait) {
            closedAt = performance.now();
            boundary = frames.length;
            if (update) toast.success('Sent', { id: 'second', duration: Infinity });
            box.remove();
          }
          const now = cards().map((el) => {
            // A new transition on the same node, or its timeline running backwards, is a real restart.
            const fade = el.getAnimations().find((a) => a.transitionProperty === 'opacity');
            if (fade) {
              const last = fades.get(el);
              if (last && (fade !== last.fade || fade.currentTime < last.time)) throw Error('Entrance restarted');
              fades.set(el, { fade, time: fade.currentTime });
            }
            // WebKit can return a cached style while a finished transition is
            // still attached, even on a plain div. Check the settled style below.
            const expired = webkit && fade?.playState === 'finished' && fade.effect.getComputedTiming().progress === null;
            return [Number(getComputedStyle(el).opacity), el.getBoundingClientRect().top, expired, !!fade];
          });
          if (now.length) frames.push(now);
        }
        const moved = cards().length === 2 && cards().every((el) => !el.closest('[role=dialog]'));
        toast.dismiss();
        await until(() => !document.querySelector('[data-sonner-toast]'));
        unmount();
        if (!boundary || frames.length < boundary + 2) throw Error('Missing frames around the dialog change');
        const behind = (now, was) => now[0] < was[0] - 0.01 || now[1] < was[1] - 1;
        for (const n of [0, 1]) {
          const samples = frames.map((frame) => frame[n]);
          if (samples.some((sample) => !sample)) throw Error('A toast disappeared during the move');
          // A completed fade must detach, with both last samples fully visible.
          // Check the whole entrance including the time before a settled move.
          if (samples.slice(-2).some(([opacity, , , fading]) => opacity !== 1 || fading))
            throw Error('Entrance never settled');
          const paints = samples.filter(([, , expired]) => !expired);
          const at = paints.findIndex(
            (card, i) => i > 1 && [card, paints[i - 1]].every((x) => behind(x, paints[i - 2])),
          );
          if (at >= 0) throw Error(JSON.stringify({ wait, expand, update, n, at, frames: paints.slice(at - 2, at + 3) }));
        }
        return moved;
      };
      return [await run(150), await run(600), await run(600, true), await run(600, true, true)];
    }, name === 'webkit');
    assert.deepEqual(state, Array(4).fill(true));
  },
  async 'a light does not run again when its dialog closes, and a queued card still enters'(page) {
    const state = await page.evaluate(async () => {
      render(h('div', null, h(GlassToaster), h(Toaster, { id: 'one', visibleToasts: 1 })));
      const box = document.createElement('div');
      box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
      document.body.append(box);
      const inside = () => cards()[0]?.closest('[role=dialog]');
      const light = () => document.querySelectorAll('[data-light]').length;
      showCard(card('Lit', { behavior: { sticky: true }, appearance: { glow: true } }));
      const lights = [await until(light)];
      await until(() => inside() && !light());
      box.remove();
      await until(() => inside() === null);
      await sleep(50);
      lights.push(light());
      const first = () => document.querySelector('[data-toast-id=first]');
      toast('First', { id: 'first', toasterId: 'one', duration: Infinity });
      await until(first);
      await sleep(500);
      toast('Second', { id: 'second', toasterId: 'one', duration: Infinity });
      await until(() => !first());
      toast.dismiss('second');
      for (let i = 0; i < 300 && !first(); i++) await new Promise(requestAnimationFrame);
      return { lights, enters: Number(getComputedStyle(first()).opacity) < 1 };
    });
    assert.deepEqual(state, { lights: [1, 0], enters: true });
  },
  async 'reading time goes on when a dialog closes'(page) {
    const lives = await page.evaluate(async () => {
      render(h(GlassToaster));
      const box = document.createElement('div');
      box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
      document.body.append(box);
      await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
      toast('Plain', { id: 'plain', duration: 1600 });
      showCard(card('Card', { id: 'json', behavior: { duration: 1600, progress: true } }));
      await until(() => cards().length === 2);
      const start = performance.now();
      await sleep(1100);
      box.remove();
      await until(() => cards().length === 2 && !cards()[0].closest('[role=dialog]'));
      const bar = await until(() => document.querySelector('.qa-progress').getAnimations()[0].currentTime > 900);
      const lives = {};
      while (Object.keys(lives).length < 2 && performance.now() - start < 5000) {
        await sleep(20);
        for (const id of ['plain', 'json'])
          if (!lives[id] && !cards().some((el) => el.dataset.toastId === id)) lives[id] = performance.now() - start;
      }
      return { ...lives, bar };
    });
    for (const id of ['plain', 'json']) assert.ok(lives[id] > 1500 && lives[id] < 2200, JSON.stringify(lives));
    assert.ok(lives.bar, JSON.stringify(lives));
  },
  async 'a card keeps its state and its running action when a dialog closes'(page) {
    const state = await page.evaluate(async () => {
      render(h(GlassToaster));
      const box = document.createElement('div');
      box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
      const open = async () => {
        document.body.append(box);
        await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
      };
      const close = async () => {
        box.remove();
        await until(() => cards().length && !cards()[0].closest('[role=dialog]'));
      };
      const press = (label) =>
        [...document.querySelectorAll('ol button')].find((b) => b.textContent.includes(label)).click();
      const action = (label, more) => ({ type: 'custom', label, value: label, ...more });
      let finish;
      const simulate = ({ value }) => {
        if (value === 'Retry') throw Error('Card declined');
        return new Promise((done) => {
          finish = done;
        });
      };
      await open();
      showCard(
        card('Order', { behavior: { sticky: true }, expanded: [{ kind: 'text', text: 'Details' }] }, [
          { kind: 'actions', items: [action('Retry', { close: false }), action('Approve')] },
        ]),
        { simulate },
      );
      await until(() => cards().length);
      document.querySelector('.qa-toggle').click();
      press('Retry');
      await until(() => cards()[0].textContent.includes('declined'));
      await close();
      const out = [document.querySelector('.qa-toggle').ariaExpanded, cards()[0].textContent.includes('declined')];
      await open();
      press('Approve');
      await until(() => finish);
      await close();
      out.push([...document.querySelectorAll('.qa-buttons button')].every((b) => b.matches('[aria-disabled=true]')));
      finish();
      await sleep(600);
      return [...out, cards().length];
    });
    assert.deepEqual(state, ['true', true, true, 0]);
  },
  async 'a card behind the limit finishes its action'(page) {
    const left = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      let finish;
      const simulate = () =>
        new Promise((done) => {
          finish = done;
        });
      const items = [{ type: 'custom', label: 'Approve', value: 'approve' }];
      const sticky = { behavior: { sticky: true } };
      showCard(card('Order', { id: 'order', ...sticky }, [{ kind: 'actions', items }]), { simulate });
      const order = () => document.querySelector('[data-toast-id=order]');
      await until(order);
      order().querySelector('.qa-buttons button').click();
      await until(() => finish);
      for (const text of ['One', 'Two', 'Three']) {
        showCard(card(text, sticky));
        await sleep(500);
      }
      await until(() => !order());
      finish();
      await sleep(500);
      return toast.getToasts().some((t) => t.id === 'order');
    });
    assert.equal(left, false);
  },
  async 'a card buzzes once and its bar goes on when a dialog closes'(page) {
    const state = await page.evaluate(async () => {
      let buzzes = 0;
      navigator.vibrate = () => buzzes++;
      render(h(Toaster));
      const box = document.createElement('div');
      box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
      document.body.append(box);
      await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
      showCard(card('Buzz', { behavior: { vibrate: true, sticky: true } }));
      showCard(card('Bar', { behavior: { duration: 5000, progress: true } }));
      await sleep(800);
      box.remove();
      await until(() => cards().length === 2 && !cards()[0].closest('[role=dialog]'));
      const bar = document.querySelector('.qa-progress').getAnimations()[0];
      return { bar: await until(() => bar.currentTime > 700 && bar.currentTime < 5000), buzzes };
    });
    assert.deepEqual(state, { buzzes: 1, bar: true });
  },
  async 'a Toaster inside the dialog keeps its place too'(page) {
    const state = await page.evaluate(async () => {
      const style = {
        position: 'fixed',
        inset: '0 0 0 auto',
        width: 300,
        overflow: 'hidden',
        transform: 'translateX(0)',
      };
      const drawer = { id: 'drawer', role: 'dialog', 'aria-modal': true, style };
      render(h('div', drawer, h(Toaster, { position: 'top-center' })));
      await sleep(100);
      toast('Saved', { duration: Infinity });
      await sleep(600);
      const center = () => {
        const { left, width } = cards()[0].getBoundingClientRect();
        return Math.round(left + width / 2);
      };
      const out = [center()];
      document.querySelector('#drawer').style.transform = 'translateX(100%)';
      return [...out, center()];
    });
    assert.deepEqual(state, [500, 500]);
  },
  async 'a drawer closed with CSS alone does not hide the toasts'(page) {
    const state = await page.evaluate(async () => {
      render(h(Toaster));
      const seen = () => cards()[0].checkVisibility({ visibilityProperty: true });
      const out = {};
      for (const [name, value] of [
        ['display', 'none'],
        ['visibility', 'hidden'],
      ]) {
        const drawer = document.createElement('div');
        drawer.role = 'dialog';
        drawer.ariaModal = 'true';
        drawer.textContent = 'Edit';
        document.body.append(drawer);
        await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
        toast('Saved', { duration: Infinity });
        await sleep(100);
        drawer.style[name] = value;
        out[name] = [await until(() => cards().length && seen())];
        // A drawer that stays in the page is not open.
        toast('Sent', { duration: Infinity });
        await sleep(100);
        out[name].push(seen(), !!cards()[0].closest('[role=dialog]'));
        toast.dismiss();
        await until(() => !document.querySelector('[data-sonner-toast]'));
        drawer.remove();
        await sleep(100);
      }
      return out;
    });
    assert.deepEqual(state, { display: [true, true, false], visibility: [true, true, false] });
  },
  async 'a stack opened with a tap stays open when a dialog closes'() {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 380, height: 700 } });
    const phone = await context.newPage();
    await phone.goto(origin);
    await phone.evaluate(outputFiles[0].text);
    await phone.evaluate(async () => {
      render(h(Toaster));
      window.box = document.createElement('div');
      box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
      document.body.append(box);
      await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
      window.hits = 0;
      const action = { label: 'Undo', onClick: () => hits++ };
      for (const text of ['One', 'Two']) toast(text, { duration: Infinity, action });
      await sleep(600);
    });
    await phone.getByText('Two').tap();
    await phone.waitForTimeout(500);
    await phone.evaluate(async () => {
      box.remove();
      await until(() => document.querySelector('ol')?.closest('[role=dialog]') === null);
      await sleep(500);
    });
    const stacked = () => phone.evaluate(() => document.querySelector('ol').dataset.stack);
    const out = [await stacked()];
    await phone.getByText('One').tap();
    out.push(await stacked());
    await phone.getByRole('button', { name: 'Undo' }).last().tap();
    out.push(await phone.evaluate(() => hits));
    await context.close();
    assert.deepEqual(out, ['false', 'false', 1]);
  },
  async 'a clicked button does not hold the other toasts'(page) {
    await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const items = [{ type: 'custom', label: 'Pause', value: 'pause', close: false }];
      showCard(card('Upload', { behavior: { sticky: true } }, [{ kind: 'actions', items }]), {
        simulate: () => 'Paused',
      });
      await sleep(500);
    });
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.mouse.move(50, 50);
    const left = await page.evaluate(async () => {
      toast('Saved', { duration: 500 });
      return until(() => cards().length === 1);
    });
    assert.ok(left);
  },
  async 'a card sent again starts clean'(page) {
    const text = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const items = [{ type: 'custom', label: 'Retry', value: 'retry', close: false }];
      const order = (title) => card(title, { id: 'order', behavior: { sticky: true } }, [{ kind: 'actions', items }]);
      const simulate = () => {
        throw Error('Card declined');
      };
      showCard(order('v1'), { simulate });
      await sleep(400);
      [...document.querySelectorAll('ol button')].find((b) => b.textContent.includes('Retry')).click();
      const declined = await until(() => cards()[0].textContent.includes('declined'));
      showCard(order('v2'));
      await sleep(400);
      return [declined, cards().length, cards()[0].textContent.includes('declined')];
    });
    assert.deepEqual(text, [true, 1, false]);
  },
  async 'the answer of an action does not reach the card that replaced its own'(page) {
    const state = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const items = [{ type: 'custom', label: 'Retry', value: 'retry', close: false }];
      const order = (title) => card(title, { id: 'order', behavior: { sticky: true } }, [{ kind: 'actions', items }]);
      // The old look fades out over the new one for a moment.
      const retry = () => cards()[0].querySelector('[title=Retry]:not(.qa-ghost *)');
      const press = () => retry().click();
      let runs = 0;
      const simulate = async () => {
        runs++;
        await sleep(300);
        return 'Retried';
      };
      showCard(order('v1'), { simulate });
      await until(() => cards().length === 1);
      press();
      showCard(order('v2'), { simulate });
      await sleep(50);
      // The new card does not wait for the old one.
      const ready = !retry().ariaDisabled;
      await sleep(500);
      const quiet = !cards()[0].textContent.includes('Retried');
      press();
      const said = await until(() => cards()[0].textContent.includes('Retried'));
      return [ready, quiet, said, runs];
    });
    assert.deepEqual(state, [true, true, true, 2]);
  },
  async 'a mounted element forgets the pointer of its last visit'(page) {
    await page.evaluate(async () => {
      window.el = host();
      el.show(card('One', { behavior: { duration: 9000 } }));
      await sleep(600);
    });
    await page.locator('sonner-notifications [data-sonner-toast]').hover();
    await page.evaluate(() => el.remove());
    await page.mouse.move(50, 50);
    const left = await page.evaluate(async () => {
      document.body.append(el);
      el.show(card('Two', { behavior: { duration: 400 } }));
      return until(() => !cards(el.shadowRoot).length);
    });
    assert.ok(left);
  },
  async 'an address that never answers is reported once and given up'(page) {
    // Observe the fifth response on the server. WebKit can omit the response
    // event for failed EventSource requests and background timers can run late.
    const last = once(server, 'fifth-404', { signal: AbortSignal.timeout(45000) });
    await page.evaluate(() => {
      window.outages = 0;
      connectLive('/gone', { onError: () => window.outages++ });
    });
    await last;
    // A spurious sixth retry would arrive after another 16 seconds.
    await page.waitForTimeout(17500);
    assert.deepEqual([await page.evaluate(() => window.outages), requests.get('/gone')], [1, 5]);
  },
  async 'an erased inbox is not written back'(page) {
    const stored = await page.evaluate(() => {
      const stop = mountInbox(document.querySelector('#x'), defaultInbox, { scope: 'out' });
      const job = createJob(flowTemplate());
      job.subscribe((f) => window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail: f })));
      job.progress(5);
      localStorage.clear();
      stop();
      return localStorage.length;
    });
    assert.equal(stored, 0);
  },
  async 'a failed server promise keeps its settings'(page) {
    const events = await page.evaluate(async () => {
      const server = createServer({ secure: false });
      const settings = { success: 'ok', error: 'bad', toasterId: 'panel', duration: 9000 };
      await server.toast.promise(Promise.resolve(), settings);
      await server.toast.promise(Promise.reject(Error('x')), { ...settings, redirect: '/done' }).catch(() => {});
      return (await server.read()).map(({ event }) => [event.title, event.toasterId, event.duration]);
    });
    assert.deepEqual(events, [
      ['ok', 'panel', 9000],
      ['bad', 'panel', 9000],
    ]);
  },
  async 'a phone buzzes for news, never for a tick'(page) {
    const run = (haptics, touched = true) =>
      page.evaluate(
        async ([haptics, touched]) => {
          const calls = [];
          Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: touched }, configurable: true });
          navigator.vibrate = (beats) => calls.push(beats.length);
          const el = host();
          el.toggleAttribute('haptics', haptics);
          const unmount = mount(h(GlassToaster, { haptics }));
          await sleep(50);
          const seen = {};
          for (const [name, show] of [
            ['web', (doc) => el.show(doc)],
            ['react', (doc) => showCard(doc)],
          ]) {
            const id = name + haptics,
              step = async (text, more, blocks) => {
                calls.length = 0;
                show(card(text, { id, ...more }, blocks));
                await sleep(60);
                return calls.join();
              };
            seen[name] = [
              await step('Uploading 10%', {}, [{ kind: 'progress', value: 10 }]),
              await step('Uploading 40%', {}, [{ kind: 'progress', value: 40 }]),
              await step('Uploading 50%', {}, [
                { kind: 'progress', value: 50 },
                { kind: 'text', text: 'Nearly' },
              ]),
              await step('Uploaded', { type: 'success' }),
              await step('Stopped', { type: 'error', behavior: { vibrate: false } }),
              await step('Paused', { type: 'warning', behavior: { vibrate: true } }),
            ];
            el.dismiss();
            toast.dismiss();
          }
          el.remove();
          unmount();
          return seen;
        },
        [haptics, touched],
      );
    // A browser refuses until the person has touched the page. Then nothing is asked of it.
    assert.deepEqual((await run(true, false)).web, ['', '', '', '', '', '']);
    const on = ['3', '', '', '3', '', '3'],
      off = ['', '', '', '', '', '3'];
    assert.deepEqual(await run(true), { web: on, react: on });
    assert.deepEqual(await run(false), { web: off, react: off });
    const plain = await page.evaluate(async () => {
      const calls = [];
      navigator.vibrate = (beats) => calls.push(beats.length);
      render(h(Toaster, { haptics: true }));
      await sleep(50);
      toast.error('Payment declined');
      await sleep(60);
      toast('Quiet', { haptics: false });
      await sleep(60);
      return calls;
    });
    assert.deepEqual(plain, [5]);
  },
  async 'a card that comes back is not news'(page) {
    const calls = await page.evaluate(async () => {
      const calls = [],
        count = async (ms) => {
          await sleep(ms);
          return calls.splice(0).length;
        };
      Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true }, configurable: true });
      navigator.vibrate = () => calls.push(1);
      render(h(Toaster, { haptics: true, duration: Infinity }));
      await sleep(50);
      const ids = [];
      for (const text of ['one', 'two', 'three', 'four']) {
        ids.push(toast(text));
        await sleep(40);
      }
      const seen = [await count(60)];
      toast.dismiss(ids[3]);
      seen.push(await count(700));
      const dialog = document.createElement('dialog');
      document.body.append(dialog);
      dialog.showModal();
      seen.push(await count(400));
      dialog.close();
      seen.push(await count(400));
      toast.dismiss(ids[0]);
      toast('one', { id: ids[0] });
      seen.push(await count(100));
      return seen;
    });
    assert.deepEqual(calls, [4, 0, 0, 0, 1]);
  },
  async 'new words in the same state are news in both hosts'(page) {
    const seen = await page.evaluate(async () => {
      const calls = [],
        seen = [];
      Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: true }, configurable: true });
      navigator.vibrate = () => calls.push(1);
      const el = host();
      el.setAttribute('haptics', '');
      render(h(GlassToaster, { haptics: true }));
      await sleep(50);
      for (const receive of [(frame) => el.receive(frame), createLiveReceiver()]) {
        for (const [i, text] of ['Uploading 1', 'Uploading 2', 'Checking'].entries()) {
          const notification = card(text, { behavior: { sticky: true } });
          receive({ id: 'j', seq: i + 1, state: 'a', sentAt: 1, done: false, notification });
          await sleep(60);
          seen.push(calls.splice(0).length);
        }
      }
      return seen;
    });
    assert.deepEqual(seen, [1, 0, 1, 1, 0, 1]);
  },
  async 'a tap on a button never reaches the page below'() {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 380, height: 700 } });
    const phone = await context.newPage();
    for (const web of [false, true]) {
      await phone.goto(origin);
      await phone.evaluate(outputFiles[0].text);
      await phone.evaluate(async (web) => {
        const below = document.createElement('button');
        below.style.cssText = 'position:fixed;inset:0;width:100%';
        window.hits = [];
        below.onclick = () => hits.push('page');
        document.body.prepend(below);
        addEventListener('sonner-ssr:action', (e) => {
          e.preventDefault();
          hits.push('action');
        });
        const items = [{ type: 'custom', label: 'Accept', value: 'accept' }];
        const doc = card('Invite', { behavior: { sticky: true } }, [{ kind: 'actions', items }]);
        if (web) host().show(doc);
        else {
          render(h(GlassToaster));
          await sleep(50);
          showCard(doc);
        }
        await sleep(700);
      }, web);
      const at = await phone.getByRole('button', { name: 'Accept' }).boundingBox();
      await phone.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
      await phone.waitForTimeout(700);
      assert.deepEqual(await phone.evaluate(() => hits), ['action'], web ? 'web' : 'react');
    }
    await context.close();
  },
  async 'closing the share sheet is not an error'(page) {
    const texts = await page.evaluate(async () => {
      const share = () => Promise.reject(new DOMException('Share canceled', 'AbortError'));
      Object.defineProperty(navigator, 'share', { value: share, configurable: true });
      const items = [{ type: 'share', label: 'Share', url: 'https://example.com/' }];
      const doc = card('Hi', { behavior: { sticky: true, closeButton: false } }, [{ kind: 'actions', items }]);
      const el = host();
      el.show(doc);
      render(h(GlassToaster));
      await sleep(50);
      showCard(doc);
      await sleep(100);
      const found = [el.shadowRoot, document].map((root) => cards(root)[0]);
      for (const c of found) c.querySelector('.qa-buttons button').click();
      await sleep(100);
      return found.map((c) => c.textContent);
    });
    assert.deepEqual(texts, ['HiShare', 'HiShare']);
  },
  async 'Escape folds an open card before it closes it'(page) {
    for (const web of [false, true]) {
      await page.goto(origin);
      await page.evaluate(outputFiles[0].text);
      await page.evaluate(async (web) => {
        const doc = card('Hi', { behavior: { sticky: true }, expanded: [{ kind: 'text', text: 'More' }] });
        window.root = document;
        if (web) {
          const el = host();
          window.root = el.shadowRoot;
          el.show(doc);
        } else {
          render(h(GlassToaster));
          await sleep(50);
          showCard(doc);
        }
        await sleep(100);
      }, web);
      await page.locator('.qa-toggle').focus();
      const left = [];
      for (const key of ['Enter', 'Escape', 'Escape']) {
        await page.keyboard.press(key);
        await page.waitForTimeout(500);
        left.push(
          await page.evaluate(() =>
            cards(root)
              .map((c) => c.querySelector('.qa-toggle').ariaExpanded)
              .join(),
          ),
        );
      }
      assert.deepEqual(left, ['true', 'false', ''], web ? 'web' : 'react');
    }
  },
  async 'an action without onClick closes its toast and does not break the page'(page) {
    const state = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Deleted', { duration: Infinity, cancel: { label: 'Cancel' }, action: h('b', null, 'Own') });
      await sleep(100);
      const text = cards().map((el) => el.textContent);
      cards()[0]?.querySelector('[data-cancel]').click();
      await sleep(50);
      return { text, left: cards().length };
    });
    assert.deepEqual(state, { text: ['DeletedCancelOwn'], left: 0 });
  },
  async [focusCase](page) {
    await page.bringToFront();
    // The keyboard listener is installed in a passive effect after the live region appears.
    const duration = 3000;
    await page.evaluate(async () => {
      await new Promise((ready) => render(h(AfterMount, { ready }, h(Toaster))));
    });
    await page.waitForFunction(() => document.hasFocus() && document.querySelector('.ssr-live'));
    await page.evaluate((duration) => {
      toast('Plain', { duration });
      showCard(card('Card', { behavior: { duration } }));
    }, duration);
    await page.waitForFunction(() => document.hasFocus() && cards().length === 2);
    await page.keyboard.press('Alt+t');
    await page.waitForFunction(() => document.activeElement?.matches('.ssr-live > ol:focus-visible'), null, {
      timeout: 5000,
    });
    // Hold the stack longer than both durations, then let the browser report the expiry.
    await page.waitForTimeout(duration + 600);
    const count = () => page.evaluate(() => cards().length);
    const out = [await count()];
    await page.evaluate(() => document.activeElement.blur());
    await page.waitForFunction(() => cards().length === 0, null, { timeout: 5000 });
    out.push(await count());
    // A click also leaves focus on the list. That is not reading with the keyboard.
    await page.evaluate(() => toast('Again', { duration: 2000 }));
    // Let Playwright wait for the actual entrance instead of spending the click window on a fixed sleep.
    await page.getByText('Again').click({ timeout: 4000 });
    await page.mouse.move(10, 10);
    await page.waitForFunction(() => cards().length === 0, null, { timeout: 5000 });
    out.push(await count());
    assert.deepEqual(out, [2, 0, 0]);
  },
  async 'a touch screen shows the close button'(page) {
    const look = (target) =>
      target.evaluate(async () => {
        render(h(Toaster, { closeButton: true }));
        await sleep(50);
        toast('Saved', { duration: Infinity });
        await sleep(600);
        const { opacity, pointerEvents } = getComputedStyle(document.querySelector('[data-close-button]'));
        return [opacity, pointerEvents];
      });
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 380, height: 700 } });
    const phone = await context.newPage();
    await phone.goto(origin);
    await phone.evaluate(outputFiles[0].text);
    const out = [await look(phone)];
    await phone.getByRole('button', { name: 'Close toast' }).tap();
    await phone.waitForTimeout(600);
    out.push(await phone.evaluate(() => cards().length));
    await context.close();
    // With a mouse it still waits for the pointer.
    out.push(await look(page));
    assert.deepEqual(out, [['1', 'auto'], 0, ['0', 'none']]);
  },
  async 'a modal of React Aria leaves the toasts in sight'(page) {
    const state = await page.evaluate(async () => {
      render(h('div', { id: 'providers' }, h(Toaster), h('p', null, 'Page')));
      await sleep(50);
      const modal = document.createElement('div');
      modal.innerHTML = '<div role="dialog">Edit</div>';
      document.body.append(modal);
      // What its ariaHideOutside does: hide all but the dialog and what says it is on top.
      const hide = (el) => {
        if (el === modal || el.matches('[data-react-aria-top-layer=true]')) return;
        if (el.querySelector('[data-react-aria-top-layer=true]')) for (const child of el.children) hide(child);
        else el.inert = true;
      };
      for (const el of document.body.children) hide(el);
      toast.error('Not saved', { duration: Infinity });
      await sleep(600);
      const page = document.querySelector('#providers p');
      return [cards()[0].checkVisibility({ visibilityProperty: true }), !!cards()[0].closest('[inert]'), page.inert];
    });
    assert.deepEqual(state, [true, false, true]);
  },
  async 'a form in a toast keeps its text while newer toasts pass'(page) {
    const state = await page.evaluate(async () => {
      window.mounts = 0;
      window.box = () => document.querySelector('[aria-label=Reply]');
      render(h(Toaster));
      await sleep(50);
      toast.custom(() => h(Reply), { duration: 1500 });
      await until(box);
      box().value = 'On my way';
      for (const text of ['One', 'Two', 'Three']) toast(text, { duration: 600 });
      await sleep(300);
      const waiting = [cards().length, box()?.checkVisibility()];
      // It gets its whole time again, as every toast that waits for its turn.
      await sleep(1000);
      const back = [cards().length, box()?.checkVisibility(), box()?.value];
      // Wait for the exit animation and DOM cleanup after the full reading time.
      await until(() => !document.querySelector('[data-sonner-toast]'));
      return { waiting, back, left: document.querySelectorAll('[data-sonner-toast]').length, mounts };
    });
    assert.deepEqual(state, {
      waiting: [3, false],
      back: [1, true, 'On my way'],
      left: 0,
      mounts: 1,
    });
  },
  async 'toasts of different heights raise no error in the page'(page) {
    // Safari reports a card that changes its size while the stack is measured. The runner fails on any page error.
    const heights = await page.evaluate(async () => {
      render(h(Toaster, { closeButton: true }));
      await sleep(100);
      for (let round = 0; round < 4; round++) {
        toast('Tall', { duration: Infinity, description: 'With a second line' });
        await sleep(100);
        for (const text of ['One', 'Two', 'Three']) toast(text, { duration: Infinity });
        await sleep(700);
      }
      return new Set(cards().map((el) => el.offsetHeight)).size;
    });
    assert.equal(heights, 1);
  },
  async 'unstyled toasts and your own JSX keep their look and their place'(page) {
    const state = await page.evaluate(async () => {
      const style = document.createElement('style');
      style.textContent = '.plain{font-weight:400;opacity:1}';
      document.head.append(style);
      render(h(Toaster, { toastOptions: { classNames: { title: 'plain', toast: 'all' } }, position: 'bottom-right' }));
      await sleep(100);
      const seen = {};
      toast('T', {
        unstyled: true,
        description: 'D',
        classNames: { toast: 'one' },
        icon: h('svg', { width: 16, height: 16 }),
      });
      await sleep(500);
      const [plain] = cards();
      seen.title = getComputedStyle(plain.querySelector('[data-title]')).fontWeight;
      seen.description = getComputedStyle(plain.querySelector('[data-description]')).opacity;
      seen.icon = plain.querySelector('svg').getBoundingClientRect().width;
      seen.classes = [plain.classList.contains('all'), plain.classList.contains('one')];
      const gap = async (width) => {
        toast.custom(() => h('div', { id: 'own', style: { width, height: 30 } }), { id: 'own' });
        await sleep(500);
        const box = document.querySelector('#own').getBoundingClientRect();
        return [box.width, innerWidth - box.right];
      };
      seen.narrow = await gap(200);
      seen.wide = await gap(480);
      return seen;
    });
    assert.deepEqual(state, {
      title: '400',
      description: '1',
      icon: 16,
      classes: [true, true],
      narrow: [200, 24],
      wide: [480, 24],
    });
  },
  async [flickCase](page) {
    await page.bringToFront();
    const drag = async (position, x, y, wait = 0) => {
      await page.evaluate(async (position) => {
        await new Promise((ready) => render(h(AfterMount, { ready }, h(Toaster, { position }))));
        toast('Drag me', { duration: Infinity });
      }, position);
      const target = page.locator('[data-sonner-toast]');
      // Wait for a stable hit target before timing the real mouse gesture.
      await target.hover({ trial: true });
      const box = await target.boundingBox();
      await page.mouse.move(box.x + 120, box.y + box.height / 2);
      await page.mouse.down();
      // A flick needs just one move. Avoid an extra browser round trip while the pointer is down.
      const steps = wait ? 5 : 1;
      for (let i = 1; i <= steps; i++) {
        await page.mouse.move(box.x + 120 + (x * i) / steps, box.y + box.height / 2 + (y * i) / steps);
        if (wait) await page.waitForTimeout(wait);
      }
      await page.mouse.up();
      // The store changes on pointerup. React may commit the inert flag one frame later.
      await page.waitForFunction(() => cards().length === toast.getToasts().length);
      const left = await page.evaluate(() => cards().length);
      await page.evaluate(() => toast.dismiss());
      await page.reload();
      await page.evaluate(outputFiles[0].text);
      return left;
    };
    assert.equal(await drag('bottom-right', 0, 47), 0, 'down at the bottom');
    assert.equal(await drag('top-center', 0, -46), 0, 'up at the top');
    assert.equal(await drag('bottom-right', 40, 0), 0, 'a flick');
    assert.equal(await drag('bottom-right', 40, 0, 120), 1, 'a slow slip');
    assert.equal(await drag('bottom-right', 0, -60), 1, 'away from the edge');
  },
  async 'the focus goes back to where it was when a toast closes'(page) {
    await page.evaluate(async () => {
      render(h('div', null, h('input', { id: 'before' }), h(Toaster, { closeButton: true })));
      await sleep(100);
      document.querySelector('#before').focus();
      toast('One', { duration: Infinity, action: { label: 'Undo' } });
      await sleep(500);
    });
    const at = () => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    await page.evaluate(() => document.querySelector('[data-action]').focus());
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    assert.equal(await at(), 'before');
    // Also without an animation, and by the close button.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(async () => {
      toast('Two', { duration: Infinity });
      await sleep(100);
      document.querySelector('[data-close-button]').focus();
    });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    assert.equal(await at(), 'before');
  },
  async 'a strange result or a failing message of a promise never takes the page down'(page) {
    const state = await page.evaluate(async () => {
      render(h('div', null, h('p', { id: 'app' }), h(Toaster, { duration: 60000 })));
      await sleep(100);
      const logged = [];
      console.error = (error) => logged.push(error.message);
      const texts = () => cards().map((el) => el.querySelector('[data-title]').textContent);
      toast.promise(Promise.resolve({ id: 7, name: 'Ada' }), { loading: 'Wait', success: (user) => user });
      await sleep(600);
      const app = !!document.querySelector('#app');
      toast.dismiss();
      await sleep(600);
      const failing = () => {
        throw Error('broken message');
      };
      toast.promise(Promise.resolve(1), { loading: 'Wait', success: failing, error: 'Not saved' });
      await sleep(600);
      return { app, texts: texts(), logged };
    });
    assert.deepEqual(state, { app: true, texts: ['Not saved'], logged: ['broken message'] });
  },
  async 'zero is the duration by default, and a toast that does not fit tells its owner'(page) {
    const state = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Zero', { duration: 0 });
      await sleep(900);
      const left = cards().length;
      const gone = [];
      for (let i = 0; i < 66; i++) toast('n' + i, { duration: Infinity, onAutoClose: () => gone.push(i) });
      toast('Null', null);
      return { left, gone };
    });
    assert.deepEqual(state, { left: 1, gone: [0, 1, 2] });
  },
  async 'a phone fills its width and leaves room for the words'(page) {
    await page.setViewportSize({ width: 360, height: 700 });
    const [left, right, words] = await page.evaluate(async () => {
      render(h(Toaster, { closeButton: true }));
      await sleep(50);
      toast('Your changes are saved', { duration: Infinity, action: { label: 'Undo' }, cancel: { label: 'Cancel' } });
      await sleep(500);
      const box = cards()[0].getBoundingClientRect();
      return [box.left, innerWidth - box.right, document.querySelector('[data-content]').getBoundingClientRect().width];
    });
    assert.deepEqual([left, right], [16, 16]);
    assert.ok(words > 130, words + 'px');
  },
  async 'a test page without ResizeObserver or matchMedia still shows toasts'(page) {
    const count = await page.evaluate(async () => {
      window.ResizeObserver = window.matchMedia = undefined;
      render(h(Toaster, { theme: 'system' }));
      await sleep(50);
      toast('Saved', { duration: Infinity });
      await sleep(100);
      const before = cards().length;
      toast.dismiss();
      await sleep(600);
      return [before, cards().length];
    });
    assert.deepEqual(count, [1, 0]);
  },
  async 'the live region is there before the first toast of a position'(page) {
    const same = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(100);
      const region = document.querySelector('section[aria-live=polite]');
      toast('Elsewhere', { position: 'top-left', duration: Infinity });
      await sleep(200);
      return [region?.getAttribute('aria-label'), region === cards()[0].closest('section')];
    });
    assert.deepEqual(same, ['Notifications alt+T', true]);
  },
  async 'a light Toaster is light on a dark page'(page) {
    const colors = await page.evaluate(async () => {
      document.documentElement.style.colorScheme = 'dark';
      const out = [];
      const unmount = mount([h(Toaster, { key: 1 }), h(Toaster, { key: 2, id: 'dark', theme: 'dark' })]);
      await sleep(50);
      toast('Light', { duration: Infinity });
      toast('Dark', { duration: Infinity, toasterId: 'dark' });
      toast('Inverted', { duration: Infinity, invert: true });
      await sleep(600);
      for (const text of ['Light', 'Dark', 'Inverted'])
        out.push(getComputedStyle(cards().find((el) => el.textContent === text)).colorScheme);
      unmount();
      return out;
    });
    assert.deepEqual(colors, ['light', 'dark', 'dark']);
  },
  async 'a very long duration does not close at once'(page) {
    const left = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Stay', { duration: Number.MAX_SAFE_INTEGER });
      await sleep(300);
      return cards().length;
    });
    assert.equal(left, 1);
  },
  async 'urgent messages wait for each other without locks'(page) {
    await page.route('http://intranet.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<main></main>' }));
    await page.goto('http://intranet.test/');
    await page.evaluate(outputFiles[0].text);
    const got = await page.evaluate(async () => {
      Object.defineProperty(navigator, 'onLine', { value: true });
      const order = [];
      let active = 0, peak = 0;
      const deliver = async (doc) => {
        peak = Math.max(peak, ++active);
        const attempt = order.push(doc.content[0].text);
        await sleep(20);
        active--;
        if (attempt === 1) throw Error('First delivery fails');
      };
      const queue = createQueue({ scope: 'plain', deliver, retryMs: 40, onError: () => {} });
      await Promise.all(['A', 'B', 'C'].map((text) => queue.send(card(text), { critical: true })));
      // B and C do not force an early retry of A. Wait for its own timer and the last delivery.
      await until(() => order.length >= 4 && !active);
      queue.dispose();
      return { order, peak };
    });
    assert.equal(got.peak, 1);
    assert.deepEqual(got.order.slice(0, 1), ['A']);
    assert.deepEqual(got.order.slice(1).toSorted(), ['A', 'B', 'C']);
  },
  async 'a push in two tabs is shown once, in the tab on screen'(page) {
    const start = ({ hidden, scope }) => {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      Object.defineProperty(document, 'hidden', { get: () => window.away, configurable: true });
      Object.assign(window, { away: hidden, got: [] });
      const deliver = (doc) => got.push(doc.content.at(-1).text);
      window.queue = createQueue({ scope, persist: true, delay: 60000, deliver });
    };
    const other = await page.context().newPage();
    await other.goto(origin);
    await other.evaluate(outputFiles[0].text);
    const send = () => queue.send(card('New message'));
    // Either tab may be delayed. Exercise both orders without guessing the time
    // the foreground tab will take to acquire and release its Web Lock.
    for (const late of [false, true]) {
      const scope = late ? 'late' : 'early';
      await page.evaluate(start, { hidden: false, scope });
      await other.evaluate(start, { hidden: true, scope });
      await page.evaluate(send);
      if (!late) await other.evaluate(send);
      await page.evaluate(() => queue.flush());
      if (late) await other.evaluate(send);
      const state = await other.evaluate(async () => {
        const count = () => Object.keys(localStorage).filter((k) => k.startsWith('sonner-ssr:pending:')).length;
        const pending = count();
        away = false;
        document.dispatchEvent(new Event('visibilitychange'));
        await queue.flush();
        queue.dispose();
        return { pending, got, remaining: count() };
      });
      assert.deepEqual(state, { pending: Number(late), got: [], remaining: 0 });
      assert.deepEqual(
        await page.evaluate(() => {
          queue.dispose();
          return got;
        }),
        ['New message'],
      );
    }
  },
  async 'the Inbox shows a new run of the same task'(page) {
    const titles = await page.evaluate(async () => {
      render(h('div', null, h(NotificationCenter), h(NotificationInbox, { scope: 'runs' })));
      const root = await until(
        () => [...document.querySelectorAll('main div')].find((el) => el.shadowRoot)?.shadowRoot,
      );
      const titles = [];
      const socket = new EventTarget();
      const stop = window.root.connectSocket(socket);
      const send = async (seq, sentAt, text, done = false) => {
        const notification = text ? card(text) : null;
        const data = JSON.stringify({ id: '7', seq, state: 'a', sentAt, done, notification });
        socket.dispatchEvent(new MessageEvent('message', { data }));
        // The center loads the card renderer asynchronously, even for an obsolete frame.
        await sleep(30);
        const inbox = root.querySelector('article button')?.firstChild.textContent;
        const center = () => document.querySelector('.ssr-center>button')?.textContent.replace(/^● /, '');
        await until(() => center() === inbox);
        titles.push([inbox, center()]);
      };
      await send(1, 1000, 'Exporting');
      await send(5, 2000, 'Ready', true);
      await send(4, 1900, 'Late frame');
      await send(5, 2000, 'Repeated frame', true);
      await send(1, 9000, 'Exporting again');
      await send(6, 2100, 'Late result from the first run', true);
      await send(7, 2200, null, true);
      await send(2, 9000, 'Second tick');
      stop();
      return titles;
    });
    const run = [
      'Exporting', 'Ready', 'Ready', 'Ready',
      'Exporting again', 'Exporting again', 'Exporting again', 'Second tick',
    ];
    assert.deepEqual(titles, run.map((text) => [text, text]));
  },
  async 'a result stays when its connection component leaves'(page) {
    const left = await page.evaluate(async () => {
      window.EventSource = class extends EventTarget {
        constructor() {
          super();
          window.source = this;
        }
        close() {}
      };
      const push = (seq, done) =>
        source.onmessage({
          data: JSON.stringify({ id: 'j', seq, state: 'a', sentAt: 1, done, notification: card('Report ' + seq) }),
        });
      const area = document.createElement('div');
      document.body.append(area);
      render(h(GlassToaster));
      await sleep(50);
      const left = [];
      for (const done of [false, true]) {
        const unmount = connectLive('/job');
        push(1, false);
        if (done) push(2, true);
        await sleep(100);
        unmount();
        await sleep(600);
        left.push(cards().length);
      }
      return left;
    });
    assert.deepEqual(left, [0, 1]);
  },
  async 'one outage is reported once, however often the browser retries'(page) {
    const errors = await page.evaluate(async () => {
      window.EventSource = class extends EventTarget {
        readyState = 0;
        constructor() {
          super();
          window.source = this;
        }
        close() {}
      };
      const errors = [];
      let outage = 0;
      const stop = connectLive('/job', { onError: () => errors.push(outage) });
      source.onopen();
      for (outage of [1, 2]) {
        for (let i = 0; i < 4; i++) source.onerror(new Event('error'));
        source.onopen();
      }
      stop();
      return errors;
    });
    assert.deepEqual(errors, [1, 2]);
  },
  async 'cards work on a plain HTTP page'(page) {
    await page.route('http://intranet.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<main></main>' }));
    await page.goto('http://intranet.test/');
    await page.evaluate(outputFiles[0].text);
    const state = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const items = [{ type: 'copy', label: 'Copy', value: 'x' }];
      showCard(card('Hi', { behavior: { closeButton: false } }, [{ kind: 'actions', items }]));
      toast.loading('Loading');
      await sleep(100);
      document.querySelector('.qa-buttons button').click();
      await sleep(100);
      return [isSecureContext, cards().length, cards()[1].textContent];
    });
    assert.deepEqual(state, [false, 2, 'HiCopyCopying needs HTTPS']);
  },
  async 'without a policy the styles are added once'(page) {
    const sheets = await page.evaluate(async () => {
      render([h(GlassToaster, { key: 1 }), h(NotificationCenter, { key: 2 })]);
      const element = host();
      element.show(card('Web', { behavior: { sticky: true } }));
      showCard(card('Card', { behavior: { sticky: true } }));
      mountInbox(document.querySelector('#x'), { ...defaultInbox }, { scope: 'once' });
      await until(() => cards().length === 1);
      return [document, element.shadowRoot, document.querySelector('#x').shadowRoot].map(
        (root) => root.adoptedStyleSheets.length,
      );
    });
    assert.deepEqual(sheets, [0, 0, 0]);
  },
  async 'everything keeps its styles under a strict content security policy'(page) {
    const policy = "default-src 'self'; script-src 'self'; style-src 'self'";
    const body = '<!doctype html><main></main><div id="x"></div>';
    await page.route('http://strict.test/', (route) =>
      route.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': policy }, body }),
    );
    await page.goto('http://strict.test/');
    await page.evaluate(outputFiles[0].text);
    const look = await page.evaluate(async () => {
      render([h(GlassToaster, { key: 1 }), h(NotificationCenter, { key: 2 })]);
      await sleep(100);
      toast('Plain', { duration: Infinity });
      showCard(card('Card', { behavior: { sticky: true } }));
      host().show(card('Web', { behavior: { sticky: true } }));
      mountInbox(document.querySelector('#x'), { ...defaultInbox }, { scope: 'strict' });
      await until(() => cards().length === 2 && getComputedStyle(cards()[0].parentElement).position === 'fixed');
      await sleep(300);
      const style = (el) => getComputedStyle(el);
      const web = document.querySelector('sonner-notifications').shadowRoot;
      return {
        list: style(cards()[0].parentElement).position,
        row: style(document.querySelector('.json-body')).display,
        center: style(document.querySelector('.ssr-center')).maxWidth,
        web: style(web.querySelector('.demo-toast') ?? web.lastElementChild).position,
        inbox: style(document.querySelector('#x').shadowRoot.querySelector('section')).padding,
      };
    });
    assert.deepEqual(look, { list: 'fixed', row: 'flex', center: '360px', web: 'relative', inbox: '18px' });
  },
  async 'an approval that ends at a sign-in page says that it failed'(page) {
    const text = await page.evaluate(async () => {
      const el = document.querySelector('#x');
      const errors = [];
      const design = { ...agentTemplate(), fields: [] };
      mountAgent(el, design, { scope: 'v', url: '/task', onError: (error) => errors.push(String(error)) });
      await until(() => el.shadowRoot.querySelector('footer button'));
      el.shadowRoot.querySelector('footer button').click();
      await until(() => errors.length);
      return el.shadowRoot.querySelector('[role=alert]').textContent;
    });
    assert.match(text, /Unable to continue/);
  },
  async 'a new document for the same card updates it in the Web Component'(page) {
    // Without a graphics card, WebKit can stop drawing while a blur is animated, and then nothing leaves.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const result = await page.evaluate(async () => {
      const el = host();
      const more = (id) => ({ id, behavior: { sticky: true }, expanded: [{ kind: 'text', text: 'Details' }] });
      el.notification = card('Uploading', more('up'));
      await sleep(500);
      const { shadowRoot } = el;
      shadowRoot.querySelector('.qa-toggle').click();
      shadowRoot.querySelector('.qa-toggle').focus();
      el.notification = card('Almost done', more('up'));
      const now = [shadowRoot.querySelectorAll('.entry').length, shadowRoot.activeElement?.className];
      const open = shadowRoot.querySelector('.qa-toggle').ariaExpanded;
      // Another id is another card.
      el.notification = card('Other', more('other'));
      await sleep(600);
      return [...now, open, shadowRoot.querySelectorAll('.entry').length];
    });
    assert.deepEqual(result, [1, 'qa-toggle', 'true', 1]);
  },
  async 'the Web Component gives the focus back when a card changes or closes'(page) {
    await page.evaluate(async () => {
      document.querySelector('main').innerHTML = '<button id="before">Before</button>';
      const el = host();
      const buttons = (...labels) => [
        {
          kind: 'actions',
          items: labels.map((label) => ({ type: 'custom', label, value: label.toLowerCase(), close: false })),
        },
      ];
      const state = (text, blocks, on) => ({ notification: card(text, { behavior: { sticky: true } }, blocks), on });
      el.play(
        {
          version: 1,
          initial: 'one',
          states: {
            one: state('One', buttons('Next', 'Stop'), { next: 'two', stop: '$dismiss' }),
            two: state('Two', buttons('Stop', 'Next'), { next: 'three', stop: '$dismiss' }),
            three: state('Three', buttons('Undo'), { undo: 'one' }),
          },
        },
        'flow',
      );
      await sleep(500);
      document.querySelector('#before').focus();
      const focused = () => {
        const { activeElement } = el.shadowRoot;
        return activeElement?.ariaLabel ?? document.activeElement.id;
      };
      window.focused = focused;
      window.press = (name) => {
        const button = el.shadowRoot.querySelector('[aria-label="' + name + '"]');
        button.focus();
        button.click();
      };
    });
    const press = async (name) => {
      await page.evaluate((label) => press(label), name);
      await page.waitForTimeout(500);
      return page.evaluate(() => focused());
    };
    // The same button is somewhere else now.
    assert.equal(await press('Next'), 'Next');
    // It is gone, and a second press on whatever took its place would be an accident.
    assert.equal(await press('Next'), 'Dismiss notification');
    assert.equal(await press('Dismiss notification'), 'before');
  },
  async 'an icon drawn with currentColor has the color of the words'(page) {
    const looks = await page.evaluate(async () => {
      const svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 12h16"/></svg>';
      const colored = svg.replace('currentColor', '#ff0000');
      const doc = (id, source) =>
        card('Icon', { id, appearance: { theme: 'dark' }, behavior: { sticky: true } }, [
          { kind: 'icon', svg: source, alt: 'Line', size: 24 },
        ]);
      render(h(Toaster));
      await sleep(50);
      const el = host();
      const look = (root) =>
        [...root.querySelectorAll('.json-icon')].map((icon) => {
          const { backgroundColor, color, width, height } = getComputedStyle(icon);
          return [icon.tagName, backgroundColor === color, width, height, icon.alt ?? icon.ariaLabel];
        });
      showCard(doc('a', svg));
      showCard(doc('b', colored));
      el.show(doc('a', svg));
      el.show(doc('b', colored));
      await sleep(500);
      return [
        look(cards().find((x) => x.dataset.toastId === 'a')),
        look(cards().find((x) => x.dataset.toastId === 'b')),
        look(el.shadowRoot),
      ];
    });
    const drawn = ['SPAN', true, '24px', '24px', 'Line'],
      image = ['IMG', false, '24px', '24px', 'Line'];
    assert.deepEqual(looks[0], [drawn]);
    assert.deepEqual(looks[1], [image]);
    assert.deepEqual(looks[2].toSorted(), [image, drawn].toSorted());
  },
  async 'badges and tinted buttons can be read in both schemes'(page) {
    const ratios = await page.evaluate(async () => {
      const luminance = (parts) => {
        const [red, green, blue] = parts.map((part) => {
          const value = part / 255;
          return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const { canvas, ...pen } = { canvas: document.createElement('canvas') };
      canvas.width = canvas.height = 1;
      pen.context = canvas.getContext('2d', { willReadFrequently: true });
      const paint = (...colors) => {
        pen.context.clearRect(0, 0, 1, 1);
        for (const color of colors) {
          pen.context.fillStyle = color;
          pen.context.fillRect(0, 0, 1, 1);
        }
        return [...pen.context.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const contrast = (text, ...surface) => {
        const [low, high] = [luminance(paint(text)), luminance(paint(...surface))].toSorted((one, two) => one - two);
        return (high + 0.05) / (low + 0.05);
      };
      render(h(Toaster, { visibleToasts: 20, expand: true }));
      await sleep(50);
      const el = host();
      const items = ['soft', 'outline'].map((variant) => ({ type: 'dismiss', label: variant, variant }));
      const out = [];
      for (const theme of ['light', 'dark'])
        for (const type of ['success', 'info', 'warning', 'error']) {
          const doc = card(type, { type, id: theme + type, appearance: { preset: 'solid', theme } }, [
            { kind: 'badge', text: 'New' },
            { kind: 'actions', items },
          ]);
          doc.behavior = { sticky: true };
          showCard(doc);
          el.show(doc);
          await sleep(40);
          for (const root of [cards()[0], el.shadowRoot.querySelector('[data-id="' + doc.id + '"] .demo-toast')]) {
            const card = getComputedStyle(root).backgroundColor;
            for (const part of [
              root.querySelector('.json-block-badge>span'),
              ...root.querySelectorAll('.qa-buttons button'),
            ]) {
              const { color, backgroundColor } = getComputedStyle(part);
              const ratio = contrast(color, card, backgroundColor);
              if (ratio < 4.5) out.push([theme, type, part.className || 'badge', ratio.toFixed(2)].join(' '));
            }
          }
        }
      return out;
    });
    assert.deepEqual(ratios, []);
  },
  async 'a card with a design needs no matchMedia'(page) {
    const count = await page.evaluate(async () => {
      window.matchMedia = undefined;
      render(h(Toaster));
      await sleep(50);
      showCard(card('Saved', { appearance: { preset: 'glass', theme: 'system' }, behavior: { sticky: true } }));
      host().show(card('Saved', { behavior: { sticky: true } }));
      await sleep(200);
      return [cards().length, cards(document.querySelector('sonner-notifications').shadowRoot).length];
    });
    assert.deepEqual(count, [1, 1]);
  },
  async 'an option without a value leaves the one of the Toaster'(page) {
    const closes = await page.evaluate(async () => {
      render(h(Toaster, { toastOptions: { closeButton: true, closeButtonAriaLabel: 'Close it' } }));
      await sleep(50);
      toast('Saved', { closeButton: undefined, closeButtonAriaLabel: undefined, duration: Infinity });
      await sleep(100);
      return document.querySelectorAll('[aria-label="Close it"]').length;
    });
    assert.equal(closes, 1);
  },
  async 'a toast that returns from the queue is not announced again'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster, { visibleToasts: 1 }));
      await sleep(50);
      const live = (text) => {
        const found = cards().find((el) => el.textContent === text && !el.dataset.waiting);
        return found?.closest('[aria-live]').getAttribute('aria-live');
      };
      const out = [];
      toast('First', { id: 'first', duration: Infinity });
      await sleep(50);
      out.push(live('First'));
      toast('Second', { id: 'second', duration: Infinity });
      await sleep(50);
      out.push(live('First'), live('Second'));
      toast.dismiss('second');
      await sleep(600);
      out.push(live('First'));
      // New words are news.
      toast('First again', { id: 'first' });
      await sleep(50);
      out.push(live('First again'));
      // It changed while it waited, so nobody heard it.
      toast('Third', { id: 'third', duration: Infinity });
      await sleep(50);
      toast('Changed', { id: 'first' });
      await sleep(50);
      toast.dismiss('third');
      await sleep(600);
      out.push(live('Changed'));
      return out;
    });
    assert.deepEqual(result, ['polite', undefined, 'polite', 'off', 'polite', 'polite']);
  },
  async 'toasts stay above what the page puts on top'(page) {
    const above = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Saved', { duration: Infinity });
      const cover = document.createElement('div');
      cover.style.cssText = 'position:fixed;inset:0;z-index:2147483;background:red';
      document.body.append(cover);
      await sleep(600);
      const { x, y } = cards()[0].getBoundingClientRect();
      return cards()[0].contains(document.elementFromPoint(x + 20, y + 20));
    });
    assert.equal(above, true);
  },
  async 'your own toast stays yours with a haptic key'(page) {
    const own = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast.custom(() => h('p', null, 'Mine'), { hapticKey: 'mine', duration: Infinity });
      await sleep(100);
      return cards()[0].dataset.own;
    });
    assert.equal(own, 'true');
  },
  async 'each side of a phone has its own margin, also in the center'(page) {
    await page.setViewportSize({ width: 360, height: 700 });
    const sides = await page.evaluate(async () => {
      render(h(Toaster, { mobileOffset: { left: 8, right: 30 } }));
      await sleep(50);
      const out = [];
      for (const position of ['top-center', 'top-left', 'bottom-right']) {
        toast(position, { position, duration: Infinity });
        await sleep(100);
        const { left, right } = cards()
          .find((el) => el.textContent === position)
          .getBoundingClientRect();
        out.push([left, innerWidth - right]);
      }
      return out;
    });
    assert.deepEqual(sides, [
      [8, 30],
      [8, 30],
      [8, 30],
    ]);
  },
  async 'zero is the duration by default for cards too'(page) {
    const count = await page.evaluate(async () => {
      render(h(Toaster, { duration: 0, toastOptions: { duration: 0 } }));
      await sleep(50);
      showCard(card('Saved'));
      await sleep(900);
      return cards().length;
    });
    assert.equal(count, 1);
  },
  async 'a modal can replace its content while a toast is in it'(page) {
    const result = await page.evaluate(async () => {
      const out = [];
      render(h('div', null, h('p', null, 'My page'), h(Toaster)));
      await until(() => document.querySelector('.ssr-live'));
      const dialog = document.createElement('dialog');
      document.body.append(dialog);
      dialog.showModal();
      toast('First', { duration: Infinity });
      const inside = () => dialog.querySelector(':popover-open [data-sonner-toast]');
      if (!(await until(inside))) throw Error('The toast did not enter the dialog');
      for (const text of ['one', 'two']) {
        dialog.innerHTML = '<p>' + text + '</p>';
        // The mutation observer schedules the portal update on the next animation frame.
        if (!(await until(inside))) throw Error('The replacement lost the toast');
        out.push(cards().map((el) => [el.textContent, dialog.contains(el), el.parentElement.matches(':popover-open')]));
      }
      dialog.close();
      await until(() => dialog.children.length === 1 && cards().length === 1 && !dialog.contains(cards()[0]));
      const left = dialog.children.length;
      dialog.remove();
      await until(() => document.querySelector('main').textContent.includes('First'));
      return [...out, left, cards().map((el) => dialog.contains(el)), document.querySelector('main').textContent];
    });
    assert.deepEqual(result.slice(0, 4), [[['First', true, true]], [['First', true, true]], 1, [false]]);
    assert.match(result[4], /^My page.*First$/s);
  },
  async 'a dialog of React that only holds text can change it'(page) {
    const dialog = page.locator('main [role=dialog]');
    await page.evaluate(() => render(h(Talk)));
    await dialog.waitFor();
    await page.evaluate(() => toast('First', { duration: Infinity }));
    const waitForToast = () => page.waitForFunction(() => cards().length === 1 && cards()[0].textContent.includes('First'));
    await waitForToast();
    await page.evaluate(() => change('two'));
    await dialog.filter({ hasText: 'two' }).waitFor();
    await waitForToast();
    await page.evaluate(() => change(''));
    await dialog.waitFor({ state: 'detached' });
    await waitForToast();
    assert.equal(await page.evaluate(() => cards().length), 1);
  },
  async 'a stack that a tap opened waits until it is closed'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster, { duration: 700 }));
      await sleep(50);
      const out = [];
      for (const send of [(title) => toast(title), (title) => showCard(card(title))]) {
        for (const title of ['One', 'Two', 'Three']) send(title);
        await sleep(100);
        const list = document.querySelector('ol'),
          touch = (type) => new PointerEvent(type, { pointerType: 'touch', bubbles: type !== 'pointerenter' });
        list.dispatchEvent(new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true }));
        list.toggleAttribute('data-touch', true);
        cards()[0].querySelector('[data-title],.json-block-title').click();
        await sleep(1200);
        out.push(cards().length);
        document.body.dispatchEvent(touch('pointerdown'));
        await sleep(1300);
        out.push(cards().length);
      }
      return out;
    });
    assert.deepEqual(result, [3, 0, 3, 0]);
  },
  async 'a card waits while its details are open'(page) {
    for (const kind of ['react', 'web']) {
      const result = await page.evaluate(async (kind) => {
        const more = { kind: 'expandable', label: 'Details', children: [{ kind: 'text', text: 'Long' }] };
        // One in sight, and one that folds away with its section.
        const doc = card('Order', { behavior: { duration: 500, pauseOnExpand: false }, expanded: [more] }, [more]);
        let root = document;
        if (kind === 'web') {
          const element = host();
          root = element.shadowRoot;
          element.show(doc);
        } else {
          render(h(GlassToaster));
          await sleep(50);
          showCard(doc);
        }
        const count = () => root.querySelectorAll('.qa-toggle').length;
        await until(count);
        const [first, second] = root.querySelectorAll('details');
        first.open = true;
        await sleep(1000);
        const seen = [cards(root).length];
        const toggle = root.querySelector('.qa-toggle');
        toggle.click();
        second.open = true;
        first.open = false;
        await sleep(1000);
        seen.push(cards(root).length);
        toggle.click();
        // Check expiration separately from removal. WebKit can delay the exit animation under load.
        await until(() => !cards(root).length);
        seen.push(cards(root).length);
        await until(() => !count());
        return [...seen, count()];
      }, kind);
      assert.deepEqual(result, [1, 1, 0, 0], kind);
    }
  },
  async 'a solid button can be read in a card without a design'(page) {
    const ratios = await page.evaluate(async () => {
      const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const light = (color) => {
        paint.fillStyle = color;
        paint.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].map((v) =>
          v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const out = [];
      for (const theme of ['light', 'dark']) {
        const stop = mount(h(Toaster, { theme, visibleToasts: 4 }));
        await sleep(50);
        for (const type of ['success', 'info', 'warning', 'error'])
          showCard({
            version: 1,
            type,
            content: [
              { kind: 'title', text: type },
              { kind: 'actions', items: [{ type: 'dismiss', label: 'Close', variant: 'solid' }] },
            ],
          });
        await sleep(150);
        for (const button of document.querySelectorAll('.qa-solid')) {
          const { color, backgroundColor } = getComputedStyle(button);
          const [a, b] = [light(color), light(backgroundColor)].sort((x, y) => y - x);
          out.push((a + 0.05) / (b + 0.05));
        }
        toast.dismiss();
        await sleep(500);
        stop();
      }
      return out;
    });
    assert.equal(ratios.length, 8);
    assert.ok(Math.min(...ratios) >= 4.5, ratios.map((x) => x.toFixed(2)).join(' '));
  },
  async 'the longest duration keeps a card'(page) {
    const count = await page.evaluate(async () => {
      render(h(Toaster, { duration: Number.MAX_SAFE_INTEGER }));
      await sleep(50);
      showCard(card('Saved'));
      await sleep(300);
      return cards().length;
    });
    assert.equal(count, 1);
  },
  async 'a card with its own design keeps it in an unstyled Toaster'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster, { toastOptions: { unstyled: true } }));
      await sleep(50);
      showCard(card('Designed', { appearance: { preset: 'solid' } }));
      showCard(card('Plain'));
      await sleep(100);
      return cards().map((el) => [el.dataset.styled, getComputedStyle(el).paddingTop !== '0px']);
    });
    assert.deepEqual(result, [
      ['false', false],
      ['true', true],
    ]);
  },
  async 'an icon of one color is visible in high contrast'(page) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    assert.ok(await page.evaluate(() => matchMedia('(forced-colors: active)').matches));
    const colors = await page.evaluate(async () => {
      render(h(Toaster, { theme: 'light' }));
      const web = document.createElement('sonner-notifications');
      document.body.append(web);
      await sleep(50);
      const doc = card('Icon', { appearance: { preset: 'solid', theme: 'light' } }, [
        { kind: 'icon', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 2h20v20H2z"/></svg>' },
      ]);
      showCard(doc);
      web.show(doc);
      await sleep(100);
      // The shadow host can use a different color scheme from the document.
      return [document, web.shadowRoot].map((root) => {
        const icon = root.querySelector('span.json-icon');
        const ink = document.createElement('i');
        ink.style.background = 'CanvasText';
        ink.style.forcedColorAdjust = 'none';
        icon.after(ink);
        return [
          getComputedStyle(icon).backgroundColor,
          getComputedStyle(ink).backgroundColor,
          getComputedStyle(icon.closest('.demo-toast')).backgroundColor,
        ];
      });
    });
    for (const [icon, ink, surface] of colors) {
      assert.equal(icon, ink);
      assert.notEqual(icon, surface);
    }
  },
  async 'Escape on the button of a toast leaves the dialog open'(page) {
    await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const dialog = document.createElement('dialog');
      dialog.innerHTML = '<input>';
      document.body.append(dialog);
      dialog.showModal();
      toast('Saved', { duration: Infinity, action: { label: 'Undo' } });
      await sleep(200);
      document.querySelector('[data-action]').focus();
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    const result = await page.evaluate(() => [
      document.querySelector('dialog').open,
      cards().filter((el) => el.dataset.removed !== 'true').length,
    ]);
    assert.deepEqual(result, [true, 0]);
  },
  async 'a margin of "0" is a margin'(page) {
    const gaps = await page.evaluate(async () => {
      render(h(Toaster, { offset: '0', mobileOffset: { bottom: '0' } }));
      await sleep(50);
      toast('Saved', { duration: Infinity });
      await sleep(600);
      const { right, bottom } = cards()[0].getBoundingClientRect();
      return [innerWidth - right, innerHeight - bottom].map((gap) => Math.abs(Math.round(gap)));
    });
    assert.deepEqual(gaps, [0, 0]);
  },
  async 'the hotkey goes through the toasts of every Toaster'(page) {
    await page.evaluate(async () => {
      render(h('div', null, h(Toaster), h(Toaster, { id: 'panel', position: 'top-left' })));
      await sleep(50);
      toast('Main', { duration: Infinity });
      toast('Panel', { duration: Infinity, toasterId: 'panel' });
      await sleep(100);
    });
    const seen = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Alt+KeyT');
      seen.push(await page.evaluate(() => document.activeElement.textContent));
    }
    assert.deepEqual(seen, ['Main', 'Panel', 'Main', 'Panel']);
  },
  async 'a mouse only drags a card to the sides that the Toaster allows'(page) {
    const drag = async (swipeDirections, by) => {
      const box = await page.evaluate(async (swipeDirections) => {
        window.leave?.();
        window.leave = mount(h(Toaster, { swipeDirections }));
        await sleep(50);
        showCard(card('Saved', { behavior: { sticky: true } }));
        await sleep(600);
        const { x, y, width, height } = cards()[0].querySelector('.json-body').getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2 };
      }, swipeDirections);
      await page.mouse.move(box.x, box.y);
      await page.mouse.down();
      await page.mouse.move(box.x + by, box.y, { steps: 4 });
      await page.mouse.up();
      return page.evaluate(() => cards().filter((el) => el.dataset.removed !== 'true').length);
    };
    assert.deepEqual([await drag([], 120), await drag(['left'], 120), await drag(['left'], -120)], [1, 1, 0]);
  },
  async 'an empty id is no id'(page) {
    const count = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('One', { id: '' });
      toast('Two', { id: '' });
      await sleep(100);
      return cards().length;
    });
    assert.equal(count, 2);
  },
  async 'a card taller than the screen scrolls by touch, in React and in the Web Component'(page) {
    if (!hasCDP) return skip('CDP touch input');
    await page.setViewportSize({ width: 667, height: 375 });
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const text = 'A long sentence that explains the change to the person who has to approve it. '.repeat(5);
    for (const web of [false, true]) {
      const measure = () =>
        page.evaluate((web) => {
          const root = web ? document.querySelector('sonner-notifications').shadowRoot : document;
          const el = root.querySelector('.qa-card:not(.qa-ghost)'),
            { top, bottom, left, width } = el.getBoundingClientRect();
          return { top, bottom, x: left + width / 2, scroll: el.scrollTop, open: !el.querySelector('.fold')?.inert };
        }, web);
      await page.evaluate(
        async ([web, text]) => {
          toast.dismiss();
          const doc = card('Deploy', { behavior: { sticky: true, startExpanded: true } }, [
            { kind: 'text', text },
            { kind: 'text', text },
          ]);
          doc.expanded = [{ kind: 'actions', items: [{ type: 'dismiss', label: 'Approve' }] }];
          if (web) document.body.append(document.createElement('sonner-notifications'));
          else render(h(Toaster));
          await sleep(50);
          if (web) document.querySelector('sonner-notifications').show(doc);
          else showCard(doc);
          await sleep(900);
        },
        [web, text],
      );
      const before = await measure();
      assert.ok(before.top >= 0 && before.bottom <= 375, JSON.stringify(before));
      const send = (type, y) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: before.x, y }] : [] });
      await send('touchStart', 250);
      for (let y = 235; y >= 100; y -= 15) await send('touchMove', y);
      await send('touchEnd');
      await page.waitForTimeout(500);
      const after = await measure();
      assert.ok(after.scroll > before.scroll + 50 && after.open, JSON.stringify([web, before, after]));
    }
  },
  async 'a Web Component that moves in the page keeps its cards, and does not bring a closed one back'(page) {
    const result = await page.evaluate(async () => {
      const web = host(),
        texts = () => cards(web.shadowRoot).map((el) => el.querySelector('.json-block-title').textContent);
      web.show(card('Kept', { behavior: { sticky: true } }));
      web.notification = card('Bound', { id: 'bound', behavior: { sticky: true } });
      await sleep(100);
      const place = document.createElement('div');
      document.body.append(place);
      place.append(web);
      await sleep(400);
      const moved = texts();
      web.dismiss('bound');
      document.body.append(web);
      await sleep(400);
      const closed = texts();
      web.remove();
      await sleep(50);
      return [moved, closed, texts(), web.notification];
    });
    assert.deepEqual(result, [['Bound', 'Kept'], ['Kept'], [], null]);
  },
  async 'the Web Component follows the newest flow with the same id'(page) {
    const title = await page.evaluate(async () => {
      const web = host(),
        flow = (next) => ({
          version: 1,
          initial: 'ask',
          states: {
            ask: {
              notification: card('Ask', { behavior: { sticky: true } }, [
                { kind: 'actions', items: [{ type: 'custom', value: 'go', label: 'Go', close: false }] },
              ]),
              on: { go: next },
            },
            old: { notification: card('Old', { behavior: { sticky: true } }), on: {} },
            new: { notification: card('New', { behavior: { sticky: true } }), on: {} },
          },
        });
      web.play(flow('old'), 'job');
      web.play(flow('new'), 'job');
      await sleep(50);
      web.shadowRoot.querySelector('.qa-buttons button').click();
      await sleep(700);
      return cards(web.shadowRoot)[0].querySelector('.json-block-title').textContent;
    });
    assert.equal(title, 'New');
  },
  async 'showing a card again keeps what a person does in it'(page) {
    const result = await page.evaluate(async () => {
      const web = host(),
        root = web.shadowRoot,
        out = [];
      let calls = 0,
        finish;
      web.addEventListener('sonner-action', (e) => {
        calls++;
        e.preventDefault();
        e.detail.result = new Promise((done) => (finish = done));
      });
      const show = (text, extra = []) =>
        web.show(
          card(text, { id: 'one', behavior: { sticky: true } }, [
            { kind: 'expandable', label: 'Details', children: [{ kind: 'text', text: 'Long' }] },
            ...extra,
            { kind: 'actions', items: [{ type: 'custom', value: 'pay', label: 'Pay', close: false }] },
          ]),
        );
      show('One');
      await sleep(50);
      root.querySelector('details').open = true;
      root.querySelector('summary').focus();
      root.querySelector('.qa-buttons button').click();
      const first = cards(root)[0];
      show('Two');
      await sleep(50);
      out.push(first === cards(root)[0]);
      // Another shape needs a new card.
      show('Three', [{ kind: 'text', text: 'More' }]);
      await sleep(700);
      out.push(root.querySelector('details').open, root.activeElement?.tagName);
      root.querySelector('.qa-buttons button').click();
      out.push(calls);
      finish();
      await sleep(50);
      root.querySelector('.qa-buttons button').click();
      out.push(calls);
      return out;
    });
    assert.deepEqual(result, [true, true, 'SUMMARY', 1, 2]);
  },
  async 'the Web Component never leaves the focus on something hidden'(page) {
    await page.evaluate(async () => {
      document.body.insertAdjacentHTML('beforeend', '<input id=before>');
      const web = host();
      window.web = web;
      const doc = (label, startExpanded) => ({
        ...card('Card', { id: 'one', behavior: { sticky: true, startExpanded } }),
        expanded: [{ kind: 'actions', items: [{ type: 'dismiss', label }] }],
      });
      web.show(doc('Approve', true));
      await sleep(50);
      before.focus();
      web.shadowRoot.querySelector('.fold button').focus();
      web.show(doc('Delete', false));
      await sleep(50);
    });
    const at = () =>
      page.evaluate(() => {
        const el = web.shadowRoot.activeElement;
        return el ? [el.ariaLabel, !el.closest('[inert],[hidden]')] : document.activeElement.id;
      });
    assert.deepEqual(await at(), ['Expand notification', true]);
    // More cards than fit do not hide the one that a person is in.
    await page.evaluate(async () => {
      for (const title of ['A', 'B', 'C', 'D']) web.show(card(title, { behavior: { sticky: true } }));
      await sleep(50);
    });
    assert.deepEqual(await at(), ['Expand notification', true]);
    // Back from another tab, the browser gives the focus without telling where it was.
    await page.evaluate(() => {
      const key = web.shadowRoot.activeElement;
      key.dispatchEvent(new FocusEvent('focusin', { bubbles: true, composed: true }));
      web.dismiss('one');
    });
    assert.equal(await at(), 'before');
  },
  async 'Escape in the Web Component leaves the dialog around it open'(page) {
    await page.evaluate(async () => {
      const dialog = document.createElement('dialog');
      document.body.append(dialog);
      const web = host();
      window.web = web;
      dialog.append(web);
      dialog.showModal();
      web.show(card('Saved', { behavior: { sticky: true } }));
      await sleep(50);
      web.shadowRoot.querySelector('button').focus();
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const result = await page.evaluate(() => [document.querySelector('dialog').open, cards(web.shadowRoot).length]);
    assert.deepEqual(result, [true, 0]);
  },
  async 'a bad property of the Web Component is an event, and the others go on'(page) {
    const result = await page.evaluate(async () => {
      const errors = [];
      document.addEventListener('sonner-error', (e) => errors.push(e.detail.message));
      const Host = customElements.get('sonner-notifications');
      // As when a framework sets the properties before the code of the element loads.
      const web = document.createElement('sonner-notifications');
      for (const [key, value] of Object.entries({ src: 'https://example.com/live', notification: '{oops' }))
        Object.defineProperty(web, key, { value, configurable: true, enumerable: true, writable: true });
      document.body.append(web);
      web.show(card('Works'));
      await sleep(50);
      const later = new Host();
      document.body.append(later);
      later.notification = undefined;
      return [errors.length, cards(web.shadowRoot).length, later.notification];
    });
    assert.deepEqual(result, [2, 1, null]);
  },
  async 'sharing uses the words on the card'(page) {
    const title = await page.evaluate(async () => {
      let shared;
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (data) => (shared = data.title) });
      const web = host(),
        tick = (seq, text) =>
          web.receive({
            id: 'job',
            seq,
            state: 'running',
            sentAt: Date.now(),
            done: false,
            notification: card(text, {}, [
              { kind: 'actions', items: [{ type: 'share', label: 'Share', url: '/x', close: false }] },
            ]),
          });
      tick(1, 'One');
      tick(2, 'Two');
      await sleep(50);
      web.shadowRoot.querySelector('.qa-buttons button').click();
      await sleep(50);
      return shared;
    });
    assert.equal(title, 'Two');
  },
  async 'the Inbox keeps the focus on its item, and signing out never fails'(page) {
    const result = await page.evaluate(async () => {
      const el = document.createElement('div');
      document.body.append(el);
      mountInbox(el, defaultInbox, { scope: 'focus' });
      const send = (id, title) =>
        window.dispatchEvent(new CustomEvent('sonner-ssr:inbox', { detail: { scope: 'focus', item: { id, title } } }));
      send('1', 'First');
      const buttons = () => [...el.shadowRoot.querySelectorAll('article button')];
      buttons()[1].focus();
      send('2', 'Second');
      const label = el.shadowRoot.activeElement.getAttribute('aria-label');
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
      clearInbox('focus');
      return [label, buttons().length];
    });
    assert.deepEqual(result, ['Mark read First', 0]);
  },
  async 'an agent panel keeps the focus and its heading while the job goes on'(page) {
    const result = await page.evaluate(async () => {
      const el = document.createElement('div');
      document.body.append(el);
      const design = agentTemplate('reply'),
        flow = agentFlow(design);
      let receive;
      mountAgent(el, design, {
        scope: 'a',
        subscribe(next) {
          receive = next;
          return () => {};
        },
        respond: async () => {},
      });
      const frame = (seq, state, value, sentAt = seq * 100) => {
        const notification = structuredClone(flow.states[state].notification);
        if (value) notification.content.push({ kind: 'progress', value });
        receive({ id: 'job', seq, state, notification, sentAt, done: false });
      };
      frame(1, 'running', 10);
      const root = el.shadowRoot,
        heading = root.querySelector('h3'),
        meter = root.querySelector('progress');
      frame(2, 'running', 20);
      const out = [root.querySelector('progress') === meter, meter.value, meter.previousSibling.textContent];
      frame(3, 'review');
      const field = root.querySelector('textarea,input');
      field.value = 'typed';
      field.focus();
      frame(4, 'review');
      out.push(root.activeElement === field, root.querySelector('textarea,input').value);
      // Reusing this id and step must not submit answers from another run.
      frame(1, 'review', undefined, 1000);
      frame(5, 'running', 90);
      const fresh = root.querySelector('textarea,input');
      out.push(fresh !== field, fresh?.value);
      fresh?.focus();
      // The next step has other controls, and starts at its title.
      frame(2, 'running', 5, 1100);
      out.push(root.querySelector('h3') === heading, root.activeElement === heading);
      return out;
    });
    assert.deepEqual(result, [true, 20, '20%', true, 'typed', true, '', true, true]);
  },
  async 'hiding a task keeps the focus in the workspace'(page) {
    const inside = await page.evaluate(async () => {
      const el = document.createElement('div');
      document.body.append(el);
      window.fetch = () => new Promise(() => {});
      const design = agentTemplate('approval');
      mountWorkspace(el, { scope: 'w', design, jobs: [{ id: 'a', url: '/a' }] });
      const hide = [...el.querySelectorAll('button')].find((key) => key.textContent === 'Hide');
      hide.focus();
      hide.click();
      await sleep(100);
      return el.contains(document.activeElement);
    });
    assert.equal(inside, true);
  },
  async 'a clip path does not take the color of an icon away'(page) {
    const count = await page.evaluate(async () => {
      const web = host();
      web.show(
        card('Icon', {}, [
          {
            kind: 'icon',
            svg: '<svg viewBox="0 0 24 24" fill="none"><g clip-path="url(#a)"><path fill="currentColor" d="M2 2h20v20H2z"/></g><defs><clipPath id="a"><rect width="24" height="24" fill="white"/></clipPath></defs></svg>',
          },
        ]),
      );
      return web.shadowRoot.querySelectorAll('span.json-icon').length;
    });
    assert.equal(count, 1);
  },
  async 'a theme reads the ways in which CSS writes an opaque color'(page) {
    const colors = await page.evaluate(() =>
      [
        'hsl(222deg 47% 11%)',
        'hsl(222 47% 11% / 1)',
        'rgb(17 34 51 / 100%)',
        'rgba(17, 34, 51, 1)',
        'oklch(0.21 0.03 260deg)',
        '222deg 47% 11%',
        'rgb(17 34 51 / 50%)',
        '#112233ff',
        'white',
      ].map((value) => readTheme({ background: value }).background),
    );
    for (const color of [...colors.slice(0, 6), ...colors.slice(7)]) assert.match(color ?? '', /^#[a-f\d]{6}$/);
    assert.deepEqual([colors[0], colors[2], colors[3], colors[6]], [colors[1], '#112233', '#112233', undefined]);
  },
  async 'the focus stays on the same button when a card changes its state'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster, { expand: true }));
      await sleep(50);
      const actions = (...labels) => ({
        kind: 'actions',
        items: labels.map((label) => ({ type: 'custom', label, value: label, close: false })),
      });
      const focused = () => document.activeElement.ariaLabel ?? document.activeElement.textContent;
      const find = (label) => [...document.querySelectorAll('.qa-card button')].find((key) => key.ariaLabel === label);
      const receive = createLiveReceiver({ onAction: () => {} });
      const frame = (seq, state, labels) =>
        receive({
          id: 'job',
          seq,
          state,
          sentAt: 1,
          done: false,
          notification: card(state, { behavior: { sticky: true } }, labels.length ? [actions(...labels)] : []),
        });
      const said = [];
      frame(1, 'one', ['Pause', 'Stop']);
      await until(() => find('Pause'));
      find('Pause').focus();
      frame(2, 'two', ['Stop', 'Pause']);
      await sleep(60);
      said.push(focused());
      frame(3, 'three', ['Retry', 'Leave']);
      await sleep(60);
      said.push(focused());
      const opener = document.body.appendChild(
        Object.assign(document.createElement('button'), { textContent: 'Opener' }),
      );
      opener.focus();
      find('Leave').focus();
      frame(4, 'four', []);
      await sleep(60);
      said.push(focused());
      return said;
    });
    assert.deepEqual(result, ['Pause', 'Leave', 'Opener']);
  },
  async 'a toast that moves or loses its button keeps the focus or gives it back'(page) {
    const result = await page.evaluate(async () => {
      const opener = document.body.appendChild(
        Object.assign(document.createElement('button'), { textContent: 'Opener' }),
      );
      render(h(Toaster));
      await sleep(50);
      const said = [];
      const step = async () => {
        await sleep(80);
        said.push(document.activeElement.textContent);
      };
      const action = { label: 'Undo', onClick() {} };
      toast('Moves', { id: 'a', action, duration: Infinity });
      await sleep(50);
      opener.focus();
      document.querySelector('[data-action]').focus();
      toast('Moves', { id: 'a', action, duration: Infinity, position: 'top-left' });
      await step();
      toast.success('Done', { id: 'a', action: undefined, duration: Infinity });
      await step();
      return said;
    });
    assert.deepEqual(result, ['Undo', 'Opener']);
  },
  async 'a toast in use is not pushed out by newer ones'(page) {
    const result = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('First', { id: 'first', duration: Infinity, action: { label: 'Undo', onClick() {} } });
      await sleep(50);
      document.querySelector('[data-action]').focus();
      for (const name of ['b', 'c', 'd', 'e']) toast(name, { id: name, duration: Infinity });
      await sleep(100);
      const during = [document.activeElement.textContent, cards().length];
      document.activeElement.blur();
      await sleep(100);
      return [...during, cards().length, cards().some((el) => el.dataset.toastId === 'first')];
    });
    assert.deepEqual(result, ['Undo', 4, 3, false]);
  },
  async 'Escape in an open section leaves the focus on its button'(page) {
    const names = [];
    for (const kind of ['react', 'web']) {
      await page.evaluate(async (kind) => {
        document.querySelector('sonner-notifications')?.remove();
        const doc = card('Open', {
          behavior: { startExpanded: true, sticky: true },
          expanded: [{ kind: 'actions', items: [{ type: 'custom', label: 'Inside', value: 'x', close: false }] }],
        });
        if (kind === 'web') host().show(doc);
        else {
          render(h(Toaster));
          await sleep(50);
          showCard(doc);
        }
        const root = () => (kind === 'web' ? document.querySelector('sonner-notifications').shadowRoot : document);
        await until(() => root().querySelector('.fold button'));
        root().querySelector('.fold button').focus();
      }, kind);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(60);
      names.push(
        await page.evaluate(() => {
          const active = document.activeElement.shadowRoot?.activeElement ?? document.activeElement;
          const name = active.ariaLabel;
          active.blur?.();
          return name;
        }),
      );
    }
    assert.deepEqual(names, ['Expand notification', 'Expand notification']);
  },
  async 'a card still closes when an update takes the button in use or the open details'(page) {
    const left = await page.evaluate(async () => {
      render(h(Toaster, { expand: true }));
      await sleep(50);
      const button = { kind: 'actions', items: [{ type: 'custom', label: 'Go', value: 'x', close: false }] };
      const details = { kind: 'expandable', label: 'More', children: [{ kind: 'text', text: 'x' }] };
      showCard(card('One', { id: 'one', behavior: { duration: 60000 } }, [button]));
      showCard(card('Two', { id: 'two', behavior: { duration: 60000 } }, [details]));
      await until(() => document.querySelector('.qa-buttons button') && document.querySelector('details'));
      document.querySelector('details').open = true;
      await sleep(50);
      document.querySelector('.qa-buttons button').focus();
      await sleep(50);
      showCard(card('One', { id: 'one', behavior: { duration: 300 } }));
      showCard(card('Two', { id: 'two', behavior: { duration: 300 } }));
      await sleep(900);
      return cards().length;
    });
    assert.equal(left, 0);
  },
  async [holdCase](page) {
    await page.bringToFront();
    const left = [];
    for (const kind of ['react', 'web'])
      for (const use of ['focus', 'finger']) {
        left.push(
          await page.evaluate(
            async ([kind, use]) => {
              document.querySelector('sonner-notifications')?.remove();
              const main = document.body.appendChild(document.createElement('main'));
              document.querySelector('main').replaceWith(main);
              const element = kind === 'web' ? host() : undefined;
              let leave;
              if (!element)
                await new Promise((ready) => {
                  leave = mount(h(AfterMount, { ready }, h(Toaster, { expand: true })));
                });
              const show = element ? (doc) => element.show(doc) : showCard;
              const root = element?.shadowRoot ?? document;
              const button = { kind: 'actions', items: [{ type: 'custom', label: 'Go', value: 'x', close: false }] };
              const duration = 1500;
              for (const id of ['a', 'b', 'c']) show(card(id, { id, behavior: { duration } }, [button]));
              if (!(await until(() => cards(root).length === 3))) throw Error('Stack did not mount');
              // Send the touch after paint, when React has attached the stack listeners.
              await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
              const key = root.querySelector('.qa-buttons button');
              const finger = (type) =>
                root.querySelector('.json-body').dispatchEvent(
                  new PointerEvent(type, {
                    bubbles: true,
                    composed: true,
                    pointerType: 'touch',
                    isPrimary: true,
                    pointerId: 1,
                  }),
                );
              if (use === 'focus') key.focus({ focusVisible: true });
              else finger('pointerdown');
              await sleep(duration + 400);
              const during = cards(root).length;
              if (use === 'focus') key.blur();
              else finger('pointerup');
              await until(() => !cards(root).length);
              const after = cards(root).length;
              leave?.();
              return [during, after];
            },
            [kind, use],
          ),
        );
      }
    assert.deepEqual(left, Array(4).fill([3, 0]));
  },
  async 'a designed card has an edge in high contrast'(page) {
    await page.emulateMedia({ forcedColors: 'active' });
    const widths = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      showCard(card('Edge', { appearance: { preset: 'glass' } }));
      await until(() => cards().length);
      const style = getComputedStyle(cards()[0]);
      return [style.borderTopStyle, parseFloat(style.borderTopWidth) > 0];
    });
    assert.deepEqual(widths, ['solid', true]);
  },
  async 'the glass card is readable over any page'(page) {
    const least = await page.evaluate(async () => {
      render(h(Toaster));
      const element = host();
      await sleep(50);
      const read = [];
      const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgb = (color, under) => {
        canvas.globalCompositeOperation = 'source-over';
        for (const paint of [under, color]) {
          canvas.fillStyle = paint;
          canvas.fillRect(0, 0, 1, 1);
        }
        return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const light = (bytes) => {
        const [r, g, b] = bytes.map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      for (const theme of ['light', 'dark'])
        for (const show of [showCard, (doc) => element.show(doc)]) {
          const id = theme + read.length;
          show({
            version: 1,
            id,
            type: 'success',
            appearance: { preset: 'glass', theme },
            content: [
              { kind: 'title', text: 'Title' },
              { kind: 'description', text: 'Description' },
              { kind: 'badge', text: 'Badge' },
              { kind: 'actions', items: [{ type: 'dismiss', label: 'Go', variant: 'outline' }] },
            ],
          });
          const roots = [document, element.shadowRoot];
          const find = () =>
            roots
              .map((root) =>
                root.querySelector('[data-toast-id="' + id + '"], [data-id="' + id + '"] [data-sonner-toast]'),
              )
              .find(Boolean);
          await until(find);
          const panel = find();
          const surface = getComputedStyle(panel).backgroundColor;
          for (const page of ['white', 'black'])
            for (const words of panel.querySelectorAll(
              '.json-block-title span, .json-block-description span, .json-block-badge span, .qa-outline',
            )) {
              const under = 'rgb(' + rgb(surface, page) + ')';
              const own = getComputedStyle(words);
              const back = 'rgb(' + rgb(own.backgroundColor, under) + ')';
              const [a, b] = [light(rgb(own.color, back)), light(rgb(back, back))].sort((x, y) => y - x);
              read.push([(a + 0.05) / (b + 0.05), theme, page, words.textContent]);
            }
        }
      return read.sort((a, b) => a[0] - b[0])[0];
    });
    assert.ok(least[0] >= 4.5, least.join(' '));
  },
  async 'the labels of buttons do not break inside a word'(page) {
    await page.setViewportSize({ width: 360, height: 800 });
    const broken = await page.evaluate(async () => {
      const element = host();
      render(h(Toaster));
      await sleep(50);
      const wrong = [];
      const rows = [
        ['Download', 'Share', 'Copy link'],
        ['Descargar', 'Compartir', 'Copiar', 'Cerrar'],
        ['Download', 'Share'],
      ];
      for (const labels of rows)
        for (const layout of ['bottom', 'inline'])
          for (const variant of ['outline', 'soft', 'plain'])
            for (const show of [showCard, (doc) => element.show(doc)]) {
              const id = 'n' + wrong.length + Math.random().toString(36).slice(2);
              show(
                card('Ready', { id, behavior: { sticky: true } }, [
                  {
                    kind: 'actions',
                    layout,
                    items: labels.map((label) => ({ type: 'custom', label, value: 'x', variant })),
                  },
                ]),
              );
              const find = () =>
                document.querySelector('[data-toast-id="' + id + '"]') ??
                element.shadowRoot.querySelector('[data-id="' + id + '"]');
              await until(() => find()?.querySelector('.qa-buttons'));
              for (const key of find().querySelectorAll('.qa-buttons button')) {
                const text = [...key.childNodes].find((node) => node.nodeType === 3);
                const range = document.createRange();
                // Each word stays on one line.
                let at = 0;
                for (const word of text.data.split(' ')) {
                  range.setStart(text, at);
                  range.setEnd(text, at + word.length);
                  if (range.getClientRects().length > 1) wrong.push(layout + ' ' + variant + ' ' + word);
                  at += word.length + 1;
                }
                const icon = key.querySelector('svg').getBoundingClientRect();
                if (icon.width < 16) wrong.push('icon ' + icon.width);
              }
              toast.dismiss(id);
              element.dismiss(id);
            }
      return wrong;
    });
    assert.deepEqual(broken, []);
  },
  async 'a button without its icon keeps its label, and icons have one size in both renderers'(page) {
    const result = await page.evaluate(async () => {
      const element = host();
      render(h(Toaster));
      await sleep(50);
      const doc = card(
        'Icons',
        { id: 'x' },
        [
          { kind: 'icon', url: 'data:image/svg+xml,<svg/>' },
          { kind: 'icon', name: 'info' },
          { kind: 'actions', labels: false, items: [{ type: 'custom', label: 'Go', value: 'x', icon: 'none' }] },
        ].slice(1),
      );
      doc.content.unshift({
        kind: 'icon',
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>',
      });
      showCard(doc);
      element.show(doc);
      await until(() => document.querySelector('.qa-buttons'));
      return [document, element.shadowRoot].map((root) => [
        root.querySelector('.qa-buttons button').textContent,
        ...[...root.querySelectorAll('.json-block-icon')].map((el) => el.offsetHeight),
        root.querySelector('.json-icon').offsetWidth,
      ]);
    });
    assert.deepEqual(result, [
      ['Go', 22, 22, 22],
      ['Go', 22, 22, 22],
    ]);
  },
  async 'an update in the Web Component stays in its place and keeps the open section'(page) {
    const result = await page.evaluate(async () => {
      const element = host();
      const order = () => [...element.shadowRoot.querySelectorAll('.entry:not([inert])')].map((el) => el.dataset.id);
      const open = { expanded: [{ kind: 'text', text: 'More' }], behavior: { sticky: true } };
      for (const id of ['a', 'b', 'c']) element.show(card(id, { id, ...open }));
      element.show(card('a again', { id: 'a', ...open }, [{ kind: 'badge', text: 'New' }]));
      const first = order();
      element.dismiss();
      const frame = (seq, state, label) =>
        element.receive({
          id: 'job',
          seq,
          state,
          sentAt: 1,
          done: false,
          notification: card('Job', { ...open }, [{ kind: 'progress', value: 10, label }]),
        });
      frame(1, 'run', '1 of 9');
      const toggle = () => element.shadowRoot.querySelector('.entry:not([inert]) .qa-toggle');
      toggle().click();
      frame(2, 'run', '2 of 9');
      const same = toggle().ariaExpanded;
      frame(3, 'end', '3 of 9');
      return [first, same, toggle().ariaExpanded];
    });
    assert.deepEqual(result, [['c', 'b', 'a'], 'true', 'false']);
  },
  async 'a result stays in the Web Component when its address goes or changes'(page) {
    const result = await page.evaluate(async () => {
      const element = host();
      const titles = () =>
        [...element.shadowRoot.querySelectorAll('.entry:not([inert]) .json-block-title')].map((el) => el.textContent);
      const frame = (id, done) =>
        'data: ' +
        JSON.stringify({
          id,
          seq: 1,
          state: 's',
          sentAt: 1,
          done: !!done,
          notification: card(id, { behavior: { sticky: true } }),
        }) +
        '\n\n';
      window.fetch = async (url) =>
        new Response(
          new ReadableStream({
            start: (control) =>
              control.enqueue(
                new TextEncoder().encode(frame(new URL(url).pathname.slice(1), String(url).includes('done'))),
              ),
          }),
          { headers: { 'content-type': 'text/event-stream' } },
        );
      window.EventSource = class extends EventTarget {
        constructor(url) {
          super();
          const { pathname } = new URL(url);
          setTimeout(() => {
            const event = new MessageEvent('message', {
              data: frame(pathname.slice(1), pathname.includes('done')).slice(6, -2),
            });
            this.onmessage?.(event);
            this.dispatchEvent(event);
          }, 10);
        }
        close() {}
      };
      element.src = '/done';
      await until(() => titles().length);
      element.removeAttribute('src');
      const after = titles();
      element.dismiss();
      element.src = '/work';
      await until(() => titles().length);
      element.removeAttribute('src');
      return [after, titles()];
    });
    assert.deepEqual(result, [['done'], []]);
  },
  async 'a restarted Web Component task rejects old results and dismissals'(page) {
    const result = await page.evaluate(() => {
      const web = host();
      const send = (seq, sentAt, text, done) =>
        web.receive({ id: 'report', seq, sentAt, state: 'task', done, notification: text && card(text) });
      return [
        send(5, 1000, 'Complete', true),
        send(1, 2000, 'Another run', false),
        send(6, 1100, 'Late', true),
        send(7, 1200, null, true),
        send(2, 2000, 'Working', false),
        send(2, 2000, 'Repeat', false),
        web.shadowRoot.textContent.includes('Working'),
      ];
    });
    assert.deepEqual(result, [true, true, false, false, true, false, true]);
  },
  async 'the Web Component refuses a stale frame from before it was in the page'(page) {
    const result = await page.evaluate(async () => {
      const element = document.createElement('sonner-notifications');
      const frame = (seq, value) => ({
        id: 'job',
        seq,
        state: 's',
        sentAt: 1,
        done: false,
        notification: card('Job', {}, [{ kind: 'progress', value }]),
      });
      const first = element.receive(frame(7, 70));
      document.body.append(element);
      const second = element.receive(frame(3, 30));
      return [first, second, element.shadowRoot.querySelector('progress').value];
    });
    assert.deepEqual(result, [true, false, 70]);
  },
  async 'a card of the Web Component that waited gets its whole reading time'(page) {
    const left = await page.evaluate(async () => {
      const element = host();
      const one = { appearance: { limit: 1 } };
      element.show(card('First', { id: 'first', ...one, behavior: { duration: 1500 } }));
      await sleep(1000);
      element.show(card('Second', { id: 'second', ...one, behavior: { sticky: true } }));
      await sleep(100);
      element.dismiss('second');
      await sleep(900);
      return element.shadowRoot.querySelectorAll('.entry:not([inert])').length;
    });
    assert.equal(left, 1);
  },
  async 'a tick of the Web Component writes only the words that change'(page) {
    const added = await page.evaluate(async () => {
      const element = host();
      const show = (value) =>
        element.show(
          card('Uploading', { id: 'job' }, [
            { kind: 'text', text: 'photo.zip' },
            { kind: 'badge', text: value + '%' },
          ]),
        );
      show(1);
      const said = [];
      new MutationObserver((records) => {
        for (const record of records)
          for (const node of record.addedNodes) if (!node.closest?.('.qa-ghost')) said.push(node.textContent);
      }).observe(element.shadowRoot.querySelector('.json-body'), { childList: true, subtree: true });
      show(2);
      await sleep(50);
      return said.filter((text) => text === 'Uploading' || text === 'photo.zip');
    });
    assert.deepEqual(added, []);
  },
  async 'the right button of the mouse does not open a card'(page) {
    const state = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      showCard(card('Card', { expanded: [{ kind: 'text', text: 'More' }] }));
      await until(() => document.querySelector('.json-body'));
      document.querySelector('.json-body').dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          button: 2,
          isPrimary: true,
          pointerType: 'mouse',
          pointerId: 1,
        }),
      );
      await sleep(700);
      return document.querySelector('.qa-toggle').ariaExpanded;
    });
    assert.equal(state, 'false');
  },
  async 'the list of notifications keeps the focus when an item leaves it'(page) {
    const names = await page.evaluate(async () => {
      // Dispatch only after the center's effect has subscribed to deliveries.
      await new Promise((ready) => {
        render(h(AfterMount, { ready }, h('div', null, h(Toaster), h(NotificationCenter, { limit: 2 }))));
      });
      const committed = async (check) => {
        if (!(await until(check))) throw new Error('Notification list did not update');
      };
      const add = (title) =>
        window.dispatchEvent(new CustomEvent('sonner-ssr:delivered', { detail: createFlash('info', title) }));
      add('One');
      add('Two');
      const center = document.querySelector('.ssr-center');
      center.open = true;
      const items = () => [...center.querySelectorAll(':scope > button')];
      await committed(() => items().length === 2);
      const select = center.querySelector('select');
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'unread');
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await committed(() => select.value === 'unread');
      items()[0].focus();
      items()[0].click();
      await committed(() => items().length === 1);
      const first = document.activeElement.textContent;
      items()[0].click();
      await committed(() => items().length === 0);
      const second = document.activeElement.tagName;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'all');
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await committed(() => items().length === 2);
      items()[1].focus();
      add('Three');
      await committed(() => items()[0]?.textContent.includes('Three'));
      return [first, second, document.activeElement.textContent];
    });
    assert.deepEqual(names, ['● One', 'SELECT', 'Two']);
  },
  async 'the Web Component notices when the keyboard goes from one card to another'(page) {
    const result = await page.evaluate(async () => {
      const element = host();
      const button = { kind: 'actions', items: [{ type: 'custom', label: 'Go', value: 'x', close: false }] };
      const opener = document.body.appendChild(
        Object.assign(document.createElement('button'), { textContent: 'Opener' }),
      );
      const show = (id, more) => element.show(card(id, { id, ...more }, [button]));
      show('left', { appearance: { position: 'top-left' }, behavior: { duration: 600 } });
      show('right', { behavior: { sticky: true } });
      const key = (id) => element.shadowRoot.querySelector('[data-id=' + id + '] .qa-buttons button');
      opener.focus();
      key('left').focus();
      key('right').focus();
      await sleep(1000);
      const left = !!element.shadowRoot.querySelector('[data-id=left]:not([inert])');
      element.dismiss('right');
      return [left, document.activeElement.textContent];
    });
    assert.deepEqual(result, [false, 'Opener']);
  },
  async [buttonFocusCase](page) {
    for (const kind of ['react', 'web'])
      for (const way of ['Tab', 'click']) {
        await page.evaluate(async (kind) => {
          document.querySelector('sonner-notifications')?.remove();
          window.unmountFocusTest?.();
          window.unmountFocusTest = undefined;
          toast.dismiss();
          window.pressed = [];
          if (kind === 'web') {
            const element = host();
            const press = (label) => ({ type: 'custom', label, value: label, close: false, variant: 'soft' });
            element.addEventListener('sonner-action', (e) => {
              e.preventDefault();
              window.pressed.push(e.detail.action.label);
            });
            element.show(
              card(
                'First',
                {
                  id: 'first',
                  behavior: { sticky: true },
                  expanded: undefined,
                },
                [{ kind: 'actions', items: [press('One'), press('Two')] }],
              ),
            );
            element.shadowRoot.querySelector('.qa-buttons button').focus();
            for (const id of ['b', 'c', 'd']) element.show(card(id, { id, behavior: { sticky: true } }));
          } else {
            await new Promise((ready) => {
              window.unmountFocusTest = mount(h(AfterMount, { ready }, h(Toaster, { expand: true })));
            });
            const press = (label) => ({
              label,
              onClick: (e) => {
                e.preventDefault();
                window.pressed.push(label);
              },
            });
            toast('First', { id: 'first', duration: Infinity, cancel: press('One'), action: press('Two') });
            const cancel = await until(() => document.querySelector('[data-cancel]'));
            cancel.focus();
            for (const name of ['b', 'c', 'd']) toast(name, { id: name, duration: Infinity });
          }
          await sleep(600);
        }, kind);
        const two = page.getByRole('button', { name: 'Two' });
        if (way === 'Tab') {
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
        } else await two.click({ timeout: 2000 });
        await page.waitForTimeout(100);
        assert.deepEqual(await page.evaluate(() => window.pressed), ['Two'], kind + ' ' + way);
      }
  },
  async 'another button of the mouse does not use the place of an older click'(page) {
    await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      showCard(card('Still here', { behavior: { sticky: true, gestures: true } }));
      await until(() => cards().length);
      await sleep(500);
    });
    const box = await page.locator('.qa-card').boundingBox();
    const y = box.y + 6;
    await page.mouse.click(box.x + 20, y);
    await page.mouse.click(box.x + 220, y, { button: 'middle' });
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => cards().length), 1);
  },
  async 'a card closes in time after its open details were folded away'(page) {
    const left = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const more = { kind: 'expandable', label: 'Details', children: [{ kind: 'text', text: 'More' }] };
      showCard(card('Folded', { behavior: { duration: 700, startExpanded: true }, expanded: [more] }));
      await until(() => document.querySelector('details'));
      document.querySelector('summary').click();
      await sleep(1000);
      const open = cards().length;
      document.querySelector('.qa-toggle').click();
      document.activeElement.blur?.();
      await sleep(1600);
      return [open, cards().length];
    });
    assert.deepEqual(left, [1, 0]);
  },
  async 'a card without gestures stays when a finger drags it'(page) {
    if (!hasCDP) return skip('CDP touch input');
    const touch = await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    for (const kind of ['react', 'web'])
      for (const gestures of [false, true]) {
        const box = await page.evaluate(
          async ([kind, gestures]) => {
            document.querySelector('sonner-notifications')?.remove();
            toast.dismiss();
            const doc = card('Approve?', { id: kind + gestures, behavior: { sticky: true, gestures } });
            let root = document;
            if (kind === 'web') {
              const element = host();
              root = element.shadowRoot;
              element.show(doc);
            } else {
              document.querySelector('main').replaceWith(document.createElement('main'));
              render(h(Toaster));
              await sleep(50);
              toast.send(doc);
            }
            window.left = () => cards(root).length;
            await until(() => root.querySelector('.json-body'));
            await sleep(700);
            const { x, y, height } = root.querySelector('.json-body').getBoundingClientRect();
            return { x: x + 20, y: y + height / 2 };
          },
          [kind, gestures],
        );
        const point = (type, x) =>
          touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: box.y }] });
        await point('touchStart', box.x);
        for (let step = 1; step <= 10; step++) await point('touchMove', box.x + step * 15);
        await point('touchEnd');
        await page.waitForTimeout(700);
        assert.equal(await page.evaluate(() => left()), gestures ? 0 : 1, kind + ' ' + gestures);
      }
  },
  async 'a toast that closes does not call back a field that the person left'(page) {
    for (const kind of ['react', 'web']) {
      await page.evaluate((kind) => {
        document.body.insertAdjacentHTML('afterbegin', '<input class=field style="position:fixed;top:0;left:0">');
        if (kind === 'web') {
          const element = host();
          window.show = () => element.show(card('Hello', { behavior: { sticky: true } }));
        } else {
          render(h(Toaster, { closeButton: true }));
          window.show = () => toast('Hello', { duration: Infinity });
        }
      }, kind);
      if (kind === 'react') await page.locator('[data-sonner-toaster]').first().waitFor({ state: 'attached' });
      const item = page.locator(kind === 'web' ? 'sonner-notifications [data-sonner-toast]' : 'li[data-sonner-toast]');
      const button = page.locator(kind === 'web' ? 'sonner-notifications [data-close-button]' : 'li [data-close-button]');
      const close = async () => {
        await page.evaluate(() => {
          show();
        });
        // Hover can shift the stack. Let Playwright wait for a stable target and the real exit.
        await item.hover({ timeout: 5000 });
        await button.click({ timeout: 5000 });
        await button.waitFor({ state: 'detached', timeout: 5000 });
        return page.evaluate(() => document.activeElement.className || document.activeElement.tagName);
      };
      await page.mouse.click(5, 5);
      // Safari does not give the focus to a button that is clicked, so it never leaves the field.
      assert.equal(await close(), 'field', kind);
      await page.mouse.click(400, 300);
      assert.equal(await close(), 'BODY', kind);
      await page.evaluate(() => {
        document.querySelector('.field').remove();
        document.querySelector('sonner-notifications')?.remove();
      });
    }
  },
  async [dragCase](page) {
    // Leave enough time for entrance on a busy runner. Drag for longer than the full lifetime.
    const duration = 3500;
    for (const kind of ['react', 'web']) {
      await page.mouse.move(5, 5);
      await page.evaluate(async ({ kind, duration }) => {
        const doc = card('Order', { behavior: { duration }, expanded: [{ kind: 'text', text: 'More' }] });
        window.scope = document;
        if (kind === 'web') {
          const element = host();
          window.scope = element.shadowRoot;
          element.show(doc);
        } else {
          await new Promise((ready) => render(h(AfterMount, { ready }, h(GlassToaster))));
          showCard(doc);
        }
        await until(() => scope.querySelector('.qa-toggle'));
        window.pressedTitle = false;
        scope.querySelector('.json-block-title').addEventListener(
          'pointerdown',
          () => {
            window.pressedTitle = true;
          },
          { capture: true, once: true },
        );
      }, { kind, duration });
      const title = page.locator('.json-block-title');
      // WebKit can report a stable rectangle before the entry animation starts moving the card.
      await title.evaluate(async (el) => {
        const panel = el.closest('[data-sonner-toast]');
        await Promise.all(panel.getAnimations().map((animation) => animation.finished));
      });
      await title.hover({ timeout: duration });
      const rect = await title.boundingBox();
      assert.ok(rect, kind);
      const box = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      await page.mouse.down();
      // Start moving immediately so the gesture cannot turn into a long press.
      for (let step = 1; step <= 10; step++) {
        await page.mouse.move(box.x + 9 + step * 3, box.y);
        await page.waitForTimeout(duration / 10 + 10);
      }
      const open = () => page.evaluate(() => scope.querySelector('.qa-toggle')?.ariaExpanded);
      const during = await open();
      await page.mouse.up();
      await page.mouse.move(5, 5);
      assert.ok(await page.evaluate(() => window.pressedTitle), kind + ' missed the title');
      assert.equal(during, 'false', kind);
      await title.waitFor({ state: 'detached', timeout: duration + 2500 });
      assert.equal(await page.evaluate(() => cards(scope).length), 0, kind);
    }
  },
  async 'a card that starts open stays folded when it is sent again'(page) {
    const states = await page.evaluate(async () => {
      const element = host();
      const doc = (type) => ({
        ...card('Order', { type, id: 'one', behavior: { sticky: true, startExpanded: true } }),
        expanded: [{ kind: 'text', text: 'More' }],
      });
      const toggle = () => element.shadowRoot.querySelector('.qa-toggle');
      element.show(doc('info'));
      const seen = [toggle().ariaExpanded];
      toggle().click();
      element.show(doc('success'));
      seen.push(toggle().ariaExpanded);
      return seen;
    });
    assert.deepEqual(states, ['true', 'false']);
  },
  async 'touch screens show the close button of the Web Component'() {
    const phone = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 700 } });
    const screen = await phone.newPage();
    await screen.goto(origin);
    await screen.evaluate(outputFiles[0].text);
    const look = await screen.evaluate(async () => {
      const element = host();
      element.show(card('Order', { behavior: { sticky: true } }));
      element.show(card('Plain', { behavior: { sticky: true, gestures: false } }));
      await sleep(300);
      return [...element.shadowRoot.querySelectorAll('[data-close-button]')].map((key) => {
        const { opacity, pointerEvents } = getComputedStyle(key);
        return [opacity, pointerEvents];
      });
    });
    await phone.close();
    assert.deepEqual(look, Array(2).fill(['1', 'auto']));
  },
  async 'the history of a person goes away when they sign out'(page) {
    const seen = await page.evaluate(async () => {
      const arrived = (detail) => window.dispatchEvent(new CustomEvent('sonner-ssr:delivered', { detail }));
      const text = () => document.querySelector('main').textContent.includes('Salary paid');
      const kept = () => JSON.stringify({ ...sessionStorage }).includes('Salary');
      // The first persisted snapshot is written after the center installs its event listeners.
      const start = async () => {
        const unmount = mount(h(NotificationCenter, { storageKey: 'history' }));
        if (!(await until(() => sessionStorage.getItem('sonner-ssr:history:history') !== null)))
          throw Error('The notification center did not initialize');
        return unmount;
      };
      let stop = await start();
      arrived(createFlash('success', 'Salary paid'));
      await until(() => text() && kept());
      const seen = [text(), kept()];
      root.disconnectRealtime();
      await until(() => !text() && !kept());
      seen.push(text(), kept());
      // The page that signs out can be another one.
      arrived(createFlash('success', 'Salary paid'));
      await until(() => text() && kept());
      stop();
      sessionStorage.setItem('app', 'mine');
      seen.push(kept());
      root.disconnectRealtime();
      seen.push(kept(), sessionStorage.getItem('app'));
      stop = await start();
      // The code of the cards can answer after the person left.
      const detail = { id: 'job', seq: 1, sentAt: 1, state: 'message', done: true, notification: card('Salary paid') };
      window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail }));
      root.disconnectRealtime();
      await sleep(100);
      seen.push(text());
      stop();
      return seen;
    });
    assert.deepEqual(seen, [true, true, false, false, true, false, 'mine', false]);
  },
  async 'two Inboxes of one account show the same'(page) {
    const seen = await page.evaluate(async () => {
      const arrived = (detail) => window.dispatchEvent(new CustomEvent('sonner-ssr:delivered', { detail }));
      const hosts = [0, 1].map(() => document.body.appendChild(document.createElement('div')));
      for (const el of hosts) mountInbox(el, defaultInbox, { scope: 'both' });
      const all = (el) => [...el.querySelectorAll('*')].map((x) => x.shadowRoot).find(Boolean) ?? el.shadowRoot ?? el;
      const read = () =>
        hosts.map((el) => [...all(el).querySelectorAll('article')].map((row) => row.textContent.slice(0, 5)).join());
      const press = (el, label) =>
        [...all(el).querySelectorAll('button')]
          .find((key) => (key.ariaLabel ?? key.textContent).startsWith(label))
          .click();
      const unread = () => hosts.map((el) => all(el).querySelector('header span').textContent).join();
      arrived(createFlash('info', 'First'));
      arrived(createFlash('info', 'Other'));
      await sleep(50);
      const seen = [read().join('|'), unread()];
      press(hosts[1], 'Mark read First');
      seen.push(unread());
      press(hosts[0], 'Mark all read');
      seen.push(unread());
      press(hosts[0], 'Clear');
      seen.push(read().join('|'));
      arrived(createFlash('info', 'Third'));
      await sleep(50);
      seen.push(read().join('|'), Object.values(localStorage).some((raw) => raw.includes('First')));
      clearInbox('both');
      return seen;
    });
    assert.deepEqual(seen, ['Other,First|Other,First', '2,2', '1,1', '0,0', '|', 'Third|Third', false]);
  },
  async 'a task that was running before a reload does not say so without news'(page) {
    const seen = await page.evaluate(async () => {
      const el = document.body.appendChild(document.createElement('div'));
      const all = () => [...el.querySelectorAll('*')].map((x) => x.shadowRoot).find(Boolean) ?? el.shadowRoot ?? el;
      const running = () => all().querySelector('article').textContent.includes('In progress');
      const frame = (seq) =>
        window.dispatchEvent(
          new CustomEvent('sonner-ssr:frame', {
            detail: {
              id: 'export',
              seq,
              state: 'message',
              sentAt: Date.now(),
              done: false,
              notification: card('Exporting'),
            },
          }),
        );
      let stop = mountInbox(el, defaultInbox, { scope: 'later' });
      frame(1);
      await sleep(50);
      const seen = [running()];
      stop();
      stop = mountInbox(el, defaultInbox, { scope: 'later' });
      seen.push(running());
      frame(2);
      await sleep(50);
      seen.push(running(), all().querySelectorAll('article').length);
      stop();
      clearInbox('later');
      return seen;
    });
    assert.deepEqual(seen, [true, false, true, 1]);
  },
  async 'an agent task that ended while the page was closed is not in progress'(page) {
    const seen = await page.evaluate(async () => {
      const el = document.body.appendChild(document.createElement('div'));
      const all = () => [...el.querySelectorAll('*')].map((x) => x.shadowRoot).find(Boolean) ?? el.shadowRoot ?? el;
      const running = () => all().querySelector('article').textContent.includes('In progress');
      const notify = (item) =>
        window.dispatchEvent(new CustomEvent('sonner-ssr:inbox', { detail: { scope: 'agent', item } }));
      const task = { id: 'task', title: 'Deploy', category: 'Agents', active: true };
      let stop = mountInbox(el, defaultInbox, { scope: 'agent' });
      notify({ ...task, seq: 3 });
      const seen = [running()];
      stop();
      stop = mountInbox(el, defaultInbox, { scope: 'agent' });
      seen.push(running());
      // Another tab still hears it.
      const key = 'sonner-ssr:inbox-row:"agent":task';
      localStorage.setItem(key, localStorage.getItem(key).replace('"seq":3', '"seq":4'));
      window.dispatchEvent(new StorageEvent('storage', { key }));
      seen.push(running());
      stop();
      clearInbox('agent');
      return seen;
    });
    assert.deepEqual(seen, [true, false, true]);
  },
  async 'a click still opens a card after the mouse went over it'(page) {
    await page.evaluate(() => render(h(GlassToaster)));
    await page.locator('[data-sonner-toaster]').first().waitFor({ state: 'attached' });
    await page.evaluate(() => {
      const more = [{ kind: 'text', text: 'More' }];
      showCard(card('Order', { behavior: { sticky: true }, expanded: more }));
    });
    const body = page.locator('.json-body').first();
    const expanded = (value) => page.locator('.qa-toggle[aria-expanded="' + value + '"]').waitFor();
    await expanded(false);
    // Playwright waits for stable coordinates before the physical click.
    await body.click({ position: { x: 10, y: 8 } });
    await expanded(true);
    const box = await body.boundingBox();
    await page.mouse.move(box.x + 120, box.y + 8, { steps: 4 });
    // Assistive technology clicks without a pointer.
    await body.evaluate((element) => element.click());
    await expanded(false);
    // A button that was pressed somewhere else and released here is not a swipe.
    await page.mouse.move(5, 5);
    await page.mouse.down();
    await page.mouse.move(box.x + 200, box.y + 8, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => cards().length), 1);
  },
  async 'the Web Component forgets a field after a press on the page'(page) {
    await page.evaluate(async () => {
      document.body.insertAdjacentHTML('afterbegin', '<input class=field style="position:fixed;top:0;left:0">');
      window.web = host();
      const doc = (id) => card('Card ' + id, { id, behavior: { sticky: true } });
      web.show(doc('one'));
      web.show(doc('two'));
      await sleep(500);
      document.querySelector('.field').focus();
      web.shadowRoot.querySelector('[data-close-button]').focus();
    });
    const middle = (selector) =>
      page.evaluate((selector) => {
        const { x, y, width, height } = web.shadowRoot.querySelector(selector).getBoundingClientRect();
        return [x + width / 2, y + height / 2];
      }, selector);
    await page.mouse.click(...(await middle('.json-body')));
    await page.mouse.click(400, 300);
    await page.mouse.move(...(await middle('.json-body')));
    await page.waitForTimeout(400);
    await page.mouse.click(...(await middle('[data-close-button]')));
    await page.waitForTimeout(300);
    const [left, focus] = await page.evaluate(() => [cards(web.shadowRoot).length, document.activeElement.className]);
    assert.equal(left, 1);
    assert.notEqual(focus, 'field');
  },
  async 'a hidden task can be opened again when its Inbox is empty'(page) {
    const seen = await page.evaluate(async () => {
      const el = document.body.appendChild(document.createElement('div'));
      window.fetch = () => new Promise(() => {});
      const jobs = ['a', 'b'].map((id) => ({ id, url: '/' + id }));
      mountWorkspace(el, { scope: 'hidden', design: agentTemplate('approval'), jobs });
      const key = (label) => [...el.querySelectorAll('button')].filter((x) => x.textContent === label && !x.hidden);
      const shown = () => [...el.querySelectorAll('[data-job]')].filter((x) => !x.hidden).length;
      const seen = [key('Show hidden tasks').length];
      for (const hide of key('Hide')) hide.click();
      seen.push(shown(), key('Show hidden tasks').length);
      key('Show hidden tasks')[0].click();
      seen.push(shown(), key('Show hidden tasks').length, document.activeElement.dataset.job);
      return seen;
    });
    assert.deepEqual(seen, [0, 0, 1, 2, 0, 'a']);
  },
  async 'high contrast keeps the words of every button, the icons and the progress'(page) {
    await page.emulateMedia({ forcedColors: 'active' });
    const seen = await page.evaluate(async () => {
      const native = document.body.appendChild(document.createElement('button'));
      const text = document.body.appendChild(document.createElement('p'));
      const look = (el) => {
        const { color, backgroundColor } = getComputedStyle(el);
        return color + ' on ' + backgroundColor;
      };
      const rows = [
        { kind: 'progress', value: 40 },
        { kind: 'actions', items: [{ type: 'custom', label: 'Go', value: 'g', variant: 'solid' }] },
      ];
      const still = { behavior: { sticky: true } };
      render([h(Toaster, { key: 1 }), h(Toaster, { key: 2, id: 'glass', appearance: { preset: 'glass' } })]);
      await sleep(50);
      toast.error('Failed', { duration: Infinity, action: { label: 'Go', onClick() {} } });
      showCard(card('Themed', still, rows));
      showCard(card('Glass', { ...still, appearance: { preset: 'glass' } }, rows));
      const web = host();
      web.show(card('Web', still, rows));
      await sleep(600);
      const every = (query) => [...document.querySelectorAll(query), ...web.shadowRoot.querySelectorAll(query)];
      const cross = getComputedStyle(document.querySelector('[data-cross]'));
      return {
        native: look(native),
        buttons: every('.qa-solid,[data-button]').map(look),
        cross: [cross.color === getComputedStyle(text).color, / 0\)$/.test(cross.backgroundColor)],
        meters: every('progress').map((el) => getComputedStyle(el).borderTopWidth),
      };
    });
    assert.deepEqual(seen.buttons, Array(4).fill(seen.native));
    assert.deepEqual(seen.cross, [true, true]);
    assert.deepEqual(seen.meters, Array(3).fill('1px'));
  },
  async 'the variants of a button look different, and each one shows that it worked'(page) {
    const seen = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const variants = ['plain', 'soft', 'outline', 'solid'];
      const items = variants.map((variant) => ({ type: 'custom', label: variant, value: 'v', variant, close: false }));
      const doc = (title, more) =>
        card(title, { behavior: { sticky: true }, ...more }, [
          { kind: 'badge', text: 'New' },
          { kind: 'actions', items },
        ]);
      const simulate = () => {};
      showCard(doc('Themed'), { simulate });
      showCard(doc('Glass', { appearance: { preset: 'glass' } }), { simulate });
      const web = host();
      web.addEventListener('sonner-action', (e) => e.preventDefault());
      web.show(doc('Web'));
      await sleep(500);
      const seen = [];
      for (const el of [...cards(), ...cards(web.shadowRoot)]) {
        const style = (query, pseudo) => getComputedStyle(el.querySelector(query), pseudo);
        const clear = 'rgba(0, 0, 0, 0)';
        const looks = [
          style('.qa-soft').backgroundColor !== clear,
          style('.qa-outline').borderTopWidth === '1px',
          style('.json-block-badge span').backgroundColor !== clear,
        ];
        for (const variant of variants) {
          el.querySelector('.qa-' + variant).click();
          await until(() => el.querySelector('.qa-' + variant + '[data-done]'));
          looks.push(style('.qa-' + variant, '::after').color !== clear);
        }
        seen.push(looks.join());
      }
      return seen;
    });
    assert.deepEqual(seen, Array(3).fill(Array(7).fill(true).join()));
  },
  async 'a solid button is readable on any accent'(page) {
    const seen = await page.evaluate(async () => {
      render(h(Toaster, { visibleToasts: 9 }));
      await sleep(50);
      const web = host();
      const items = [{ type: 'custom', label: 'Go', value: 'g', variant: 'solid' }];
      const accents = ['#ffd54a', '#22c55e', '#f97316', '#3065b5', '#7c3aed'];
      for (const accent of accents) {
        const doc = card(accent, { behavior: { sticky: true }, appearance: { accent, limit: 9 } }, [
          { kind: 'actions', items },
        ]);
        showCard(doc);
        web.show(doc);
      }
      const own = [{ ...items[0], color: '#ffd54a' }];
      showCard(card('Own', { behavior: { sticky: true } }, [{ kind: 'actions', items: own }]));
      await sleep(500);
      const light = (color) => {
        const parts = color.match(/[\d.]+/g).slice(0, 3);
        const [r, g, b] = parts.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return [...document.querySelectorAll('.qa-solid'), ...web.shadowRoot.querySelectorAll('.qa-solid')].map((el) => {
        const { color, backgroundColor } = getComputedStyle(el);
        const [low, high] = [light(color), light(backgroundColor)].sort((a, b) => a - b);
        return (high + 0.05) / (low + 0.05) >= 4.5 || backgroundColor + ' ' + color;
      });
    });
    assert.deepEqual(seen, Array(11).fill(true));
  },
  async 'the Inbox keeps a press and its place while a job goes on'(page) {
    await page.evaluate(async () => {
      window.opened = [];
      const x = document.querySelector('#x');
      mountInbox(x, defaultInbox, { scope: 'press', onOpen: (item) => opened.push(item.title) });
      const at = Date.now();
      window.tick = (value, seq) =>
        window.dispatchEvent(
          new CustomEvent('sonner-ssr:frame', {
            detail: {
              id: 'job',
              seq,
              state: 'a',
              sentAt: at + seq,
              done: false,
              notification: card('Uploading ' + value + '%'),
            },
          }),
        );
      tick(1, 1);
      for (let i = 0; i < 25; i++)
        window.dispatchEvent(
          new CustomEvent('sonner-ssr:delivered', { detail: { id: 'm' + i, title: 'Message ' + i, type: 'info' } }),
        );
      await sleep(50);
    });
    const first = page.getByRole('button', { name: /^Message 24/ });
    await first.hover();
    await page.mouse.down();
    await page.evaluate(() => tick(2, 2));
    await page.mouse.up();
    assert.deepEqual(await page.evaluate(() => opened), ['Message 24']);
    const place = await page.evaluate(async () => {
      const list = document.querySelector('#x').shadowRoot.querySelector('.list');
      list.scrollTop = 600;
      await sleep(50);
      const before = list.scrollTop;
      tick(3, 3);
      return [before > 0 && list.scrollTop === before, list.textContent.includes('Uploading 3%')];
    });
    assert.deepEqual(place, [true, true]);
  },
  async 'every text of the library can be in the language of the page'(page) {
    const seen = await page.evaluate(async () => {
      const labels = {
        'Expand notification': 'Abrir aviso',
        'Collapse notification': 'Cerrar detalle',
        'Dismiss notification': 'Quitar aviso',
        'Action not connected': 'Botón sin acción',
        'Copying needs HTTPS': 'Copiar necesita HTTPS',
        Details: 'Detalles',
        Progress: 'Progreso',
        Notifications: 'Avisos',
        'Mark all read': 'Marcar todo',
        Clear: 'Vaciar',
        all: 'todos',
        All: 'Todos',
        Unread: 'Sin leer',
        'Search notifications': 'Buscar avisos',
        'No notifications yet': 'Sin avisos',
        'Connecting…': 'Conectando…',
        Hide: 'Ocultar',
        'Show hidden tasks': 'Ver ocultas',
      };
      render([h(Toaster, { key: 1, labels }), h(NotificationCenter, { key: 2, labels })]);
      await sleep(50);
      const doc = card('Hola', {
        behavior: { sticky: true },
        expanded: [
          { kind: 'progress', value: 4 },
          { kind: 'expandable', children: [{ kind: 'text', text: 'x' }] },
          { kind: 'actions', items: [{ type: 'custom', label: 'Ir', value: 'g', close: false }] },
        ],
      });
      const web = host();
      web.labels = labels;
      showCard(doc);
      web.show(doc);
      await sleep(400);
      const names = (root) => {
        const found = [...root.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label'));
        return [...found, root.querySelector('summary')?.textContent].join('|');
      };
      const out = {};
      for (const [name, el] of [
        ['react', cards()[0]],
        ['web', cards(web.shadowRoot)[0]],
      ]) {
        const before = names(el);
        el.querySelector('.qa-toggle').click();
        await sleep(100);
        out[name] = before + '|' + names(el);
        [...el.querySelectorAll('button')].find((b) => b.textContent === 'Ir').click();
        await until(() => el.textContent.includes('Botón sin acción'));
        out[name] += el.textContent;
      }
      out.center = document.querySelector('.ssr-center').textContent;
      const box = document.querySelector('#x');
      mountInbox(box, defaultInbox, { scope: 'es', labels });
      out.inbox =
        box.shadowRoot.querySelector('section').textContent + box.shadowRoot.querySelector('input').placeholder;
      const space = document.body.appendChild(document.createElement('div'));
      window.fetch = () => new Promise(() => {});
      mountWorkspace(space, { scope: 'es', design: agentTemplate('approval'), jobs: [{ id: 'a', url: '/a' }], labels });
      const task = space.querySelector('[data-job]');
      out.task =
        [...space.querySelectorAll('button')].map((b) => b.textContent).join('|') +
        task.lastChild.shadowRoot.textContent;
      return out;
    });
    for (const name of ['react', 'web']) {
      for (const text of ['Abrir aviso', 'Cerrar detalle', 'Progreso', 'Detalles', 'Botón sin acción'])
        assert.ok(seen[name].includes(text), name + ': ' + text + ' in ' + seen[name]);
      assert.doesNotMatch(seen[name], /Expand|Collapse|Progress\b|Details|Dismiss|not connected/);
    }
    for (const text of ['Avisos', 'Marcar todo', 'Vaciar', 'todos']) assert.ok(seen.center.includes(text), seen.center);
    for (const text of ['Marcar todo', 'Todos', 'Sin leer', 'Vaciar', 'Sin avisos', 'Buscar avisos'])
      assert.ok(seen.inbox.includes(text), seen.inbox);
    for (const text of ['Ocultar', 'Ver ocultas', 'Conectando…']) assert.ok(seen.task.includes(text), seen.task);
  },
  async 'a long message fits on a small or enlarged screen and can be read whole'(page) {
    for (const [width, height] of [
      [640, 360],
      [320, 256],
    ]) {
      await page.setViewportSize({ width, height });
      await page.reload();
      await page.evaluate(outputFiles[0].text);
      const seen = await page.evaluate(async () => {
        render(h(Toaster, { closeButton: true }));
        await sleep(50);
        toast('Title '.repeat(16), {
          description: 'description '.repeat(40),
          duration: Infinity,
          action: { label: 'Undo', onClick() {} },
        });
        await sleep(600);
        const [el] = cards();
        const content = el.querySelector('[data-content]');
        const box = el.getBoundingClientRect();
        content.scrollTop = 9999;
        return [
          box.top >= 0 && box.bottom <= innerHeight,
          content.scrollTop > 0 && content.scrollHeight - content.clientHeight - content.scrollTop < 2,
        ];
      });
      assert.deepEqual(seen, [true, true], width + '×' + height);
    }
  },
  async 'a toast of your own has the font of the page'(page) {
    const sizes = await page.evaluate(async () => {
      document.body.style.font = '18px/30px serif';
      // The classic reset of many pages.
      document.head.append(
        Object.assign(document.createElement('style'), { textContent: 'ol,ul,li,div,span{font:inherit}' }),
      );
      render(h(Toaster));
      await sleep(50);
      toast.custom(() => h('div', null, 'Own'), { duration: Infinity });
      toast('Plain', { duration: Infinity });
      await sleep(100);
      return cards().map((el) =>
        // WebKit gives 20.300001px.
        [el.textContent, getComputedStyle(el).fontSize, +parseFloat(getComputedStyle(el).lineHeight).toFixed(2)].join(
          ' ',
        ),
      );
    });
    assert.deepEqual(sizes.toSorted(), ['Own 18px 30', 'Plain 14px 20.3']);
  },
  async 'selecting the words of a card does not open it'(page) {
    await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const doc = card('Some words to copy', {
        behavior: { sticky: true, gestures: false },
        expanded: [{ kind: 'text', text: 'More' }],
      });
      showCard(doc);
      window.web = host();
      web.show({ ...doc, appearance: { position: 'top-left' } });
      await sleep(500);
    });
    const opened = () =>
      page.evaluate(() =>
        [document, web.shadowRoot].map((root) => root.querySelector('.qa-toggle').getAttribute('aria-expanded')),
      );
    const titles = await page.getByText('Some words to copy').all();
    assert.equal(titles.length, 2);
    for (const title of titles) {
      const { x, y, height } = await title.boundingBox();
      await page.mouse.move(x + 2, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + 60, y + height / 2, { steps: 4 });
      await page.mouse.up();
    }
    assert.deepEqual(await opened(), ['false', 'false']);
    for (const title of titles) await title.click();
    assert.deepEqual(await opened(), ['true', 'true']);
  },
  async 'a browser without :has shows toasts'(page) {
    const texts = await page.evaluate(async () => {
      for (const name of ['querySelector', 'querySelectorAll', 'matches', 'closest'])
        for (const type of [Element, Document]) {
          const own = type.prototype[name];
          if (own)
            type.prototype[name] = function (query) {
              if (query.includes(':has(')) throw new DOMException('Unknown selector', 'SyntaxError');
              return own.call(this, query);
            };
        }
      render([h(Toaster, { key: 1 }), h('p', { key: 2 }, 'Page')]);
      await sleep(50);
      toast('Hi', { duration: Infinity });
      showCard(card('Card'));
      await sleep(300);
      return [document.querySelector('p')?.textContent, cards().length];
    });
    assert.deepEqual(texts, ['Page', 2]);
  },
  async 'a long toast scrolls after the window gets smaller, and its scrollbar does not close it'(page) {
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.evaluate(async () => {
      window.failures = 0;
      window.addEventListener('error', () => window.failures++);
      render(h(Toaster));
      await sleep(50);
      // A border is where the scrollbar is, which this browser hides.
      document.head.append(
        Object.assign(document.createElement('style'), {
          textContent: '.bar{border-right:20px solid red}.mine{max-height:120px;overflow:auto}',
        }),
      );
      const words = { description: 'description '.repeat(90), duration: Infinity };
      toast('Long', { ...words, id: 'long', classNames: { content: 'bar' } });
      await sleep(500);
    });
    await page.setViewportSize({ width: 1000, height: 300 });
    await page.waitForTimeout(500);
    const box = await page.evaluate(() => {
      const [el] = cards();
      const { top, bottom } = el.getBoundingClientRect();
      const bar = el.querySelector('.bar').getBoundingClientRect();
      return { fits: top >= 0 && bottom <= innerHeight, x: bar.right - 10, y: bar.top + 20 };
    });
    assert.equal(box.fits, true);
    const drag = async (x) => {
      await page.mouse.move(x, box.y);
      await page.mouse.down();
      await page.mouse.move(x, box.y + 40, { steps: 3 });
      await page.mouse.move(x, box.y + 90, { steps: 3 });
      await page.mouse.up();
      await page.waitForTimeout(400);
      return page.evaluate(() => cards().length);
    };
    assert.equal(await drag(box.x), 1);
    // A window with room again, words that grow by themselves, and a height of the page.
    await page.setViewportSize({ width: 1000, height: 700 });
    const seen = await page.evaluate(async () => {
      await sleep(400);
      const long = () => cards().map((el) => el.querySelector('[data-content]').hasAttribute('data-long'));
      const before = long();
      const title = document.createElement('i');
      cards()[0].querySelector('[data-description]').append(title);
      title.textContent = ' more'.repeat(900);
      await sleep(400);
      const after = long();
      toast('Mine', { id: 'long', classNames: { content: 'mine' } });
      await sleep(400);
      return [before, after, cards()[0].querySelector('.mine').clientHeight, window.failures];
    });
    assert.deepEqual(seen, [[false], [true], 120, 0]);
  },
  async 'a toast goes into the panel of a Headless UI dialog, never into a button or a title'(page) {
    const places = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Saved', { duration: Infinity });
      const state = 'data-headlessui-state="open"';
      const out = [];
      for (const inside of [
        `<h2 id="headlessui-dialog-title-1" ${state}>T</h2><div id="headlessui-dialog-panel-1" ${state}></div>`,
        `<h2 id="name" ${state}>T</h2><p id="text" ${state}>D</p><div id="mine" ${state}><button ${state}>B</button></div>`,
        `<div id="name" ${state}>T</div><div id="mine" ${state}></div>`,
        `<div><button ${state}>B</button></div>`,
      ]) {
        const dialog = document.createElement('div');
        dialog.innerHTML = `<div id="dialog" role="dialog" aria-modal="true" aria-labelledby="name" ${state}>${inside}</div>`;
        document.body.append(dialog);
        await until(() => document.querySelector('ssr-host'));
        out.push(document.querySelector('ssr-host')?.parentNode.id);
        dialog.remove();
        await until(() => !document.querySelector('ssr-host'));
      }
      return out;
    });
    assert.deepEqual(places, ['headlessui-dialog-panel-1', 'mine', 'mine', 'dialog']);
  },
  async 'a solid button can be read when it worked, with the icon above'(page) {
    const luminance = (color) => {
      const values = color.match(/[\d.]+/g).map(Number);
      const [r, g, b] = values.slice(0, 3).map((part) => (color.startsWith('rgb') ? part / 255 : part) ** 2.2);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => {
      const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y);
      return (high + 0.05) / (low + 0.05);
    };
    for (const theme of ['light', 'dark']) {
      const seen = await page.evaluate(async (theme) => {
        document.querySelector('main').replaceChildren();
        const stop = mount(h(Toaster, { theme }));
        await sleep(50);
        const solid = { type: 'custom', label: 'Go', value: 'v', variant: 'solid', close: false };
        const doc = (title, more) =>
          card(title, { behavior: { sticky: true }, ...more }, [
            { kind: 'actions', items: [solid] },
            { kind: 'actions', layout: 'icons', items: [{ ...solid, label: 'Icon' }] },
          ]);
        showCard(doc('Themed'), { simulate() {} });
        showCard(doc('Light accent', { appearance: { preset: 'glass', theme, accent: '#ffd54a' } }), { simulate() {} });
        showCard(doc('No accent', { appearance: { preset: 'glass', theme } }), { simulate() {} });
        await sleep(400);
        const out = [];
        for (const el of cards()) {
          const [fill, icon] = el.querySelectorAll('.qa-solid');
          fill.click();
          await until(() => fill.dataset.done === '');
          const done = getComputedStyle(fill);
          out.push({
            title: el.querySelector('.json-block-title').textContent,
            label: done.color,
            tick: getComputedStyle(fill, '::after').color,
            fill: done.backgroundColor,
            icon: getComputedStyle(icon).color,
            card: theme === 'dark' ? 'rgb(24,24,27)' : 'rgb(255,255,255)',
          });
        }
        toast.dismiss();
        await sleep(400);
        stop();
        return out;
      }, theme);
      assert.equal(seen.length, 3);
      for (const look of seen) {
        const about = theme + ' ' + JSON.stringify(look);
        assert.match(look.label, /, 0\)$/, about);
        assert.ok(contrast(look.tick, look.fill) >= 3, about);
        assert.ok(contrast(look.icon, look.card) >= 2.5, about);
      }
    }
  },
  async 'a solid button has a border in high contrast'(page) {
    await page.emulateMedia({ forcedColors: 'active' });
    const border = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      showCard(card('Themed', {}, [{ kind: 'actions', items: [{ type: 'custom', label: 'Go', value: 'v' }] }]));
      await sleep(200);
      return getComputedStyle(cards()[0].querySelector('.qa-buttons button')).borderTopWidth;
    });
    assert.equal(border, '1px');
  },
  async 'a card that is open or came early takes the language of its Toaster'(page) {
    const names = await page.evaluate(async () => {
      showCard(card('Early', { behavior: { sticky: true }, expanded: [{ kind: 'text', text: 'More' }] }));
      const root = createRoot(document.querySelector('main'));
      const read = () => cards()[0].querySelector('.qa-toggle').getAttribute('aria-label');
      const out = [];
      for (const text of ['Abrir aviso', 'Ouvrir']) {
        root.render(h(Toaster, { labels: { 'Expand notification': text } }));
        await sleep(300);
        out.push(read());
      }
      return out;
    });
    assert.deepEqual(names, ['Abrir aviso', 'Ouvrir']);
  },
  async 'a socket that ends takes its running card away and reports what it cannot read'(page) {
    const seen = await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      const socket = new EventTarget(),
        seen = [];
      window.addEventListener('sonner-ssr:diagnostic', (e) => seen.push(e.detail));
      const stop = root.connectSocket(socket);
      const say = (data) => socket.dispatchEvent(new MessageEvent('message', { data }));
      const frame = (id, done) =>
        JSON.stringify({
          id,
          seq: 1,
          state: 'a',
          sentAt: 1,
          done,
          notification: card(id, { behavior: { sticky: true } }),
        });
      say(frame('running', false));
      say(frame('finished', true));
      say('nonsense');
      await until(() => cards().length === 2);
      stop();
      await sleep(600);
      return [...seen, ...cards().map((el) => el.textContent)];
    });
    assert.deepEqual(
      seen.map((x) => x.replace(/^i(?=finished)/, '')),
      ['Invalid update', 'finished'],
    );
  },
  async 'a finger closes a card of the Web Component as in React'() {
    if (!hasCDP) return skip('CDP touch input');
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 700 } });
    const phone = await context.newPage();
    try {
      await phone.goto(origin);
      await phone.evaluate(outputFiles[0].text);
      const touch = await context.newCDPSession(phone);
      const send = (type, x, y) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
      await phone.evaluate(() => {
        window.web = host();
      });
      const swipe = async (distance, pause) => {
        await phone.evaluate(async () => {
          web.show(card('Swipe', { id: 'swipe', behavior: { sticky: true } }));
          await sleep(600);
        });
        const { x, y, height } = await phone.getByText('Swipe').boundingBox();
        await send('touchStart', x + 5, y + height / 2);
        for (let i = 1; i <= 5; i++) {
          await send('touchMove', x + 5 + (distance * i) / 5, y + height / 2);
          if (pause) await phone.waitForTimeout(pause);
        }
        const moved = await phone.evaluate(() => web.shadowRoot.querySelector('[data-sonner-toast]').style.translate);
        await send('touchEnd');
        await phone.waitForTimeout(400);
        return [moved, await phone.evaluate(() => cards(web.shadowRoot).length)];
      };
      assert.deepEqual(await swipe(20, 120), ['20px', 1]);
      assert.equal(await phone.evaluate(() => cards(web.shadowRoot)[0].style.translate), '');
      assert.deepEqual(await swipe(50, 120), ['50px', 0]);
    } finally {
      await context.close();
    }
  },
  async 'a page over HTTP says once why the messages of the server do not arrive'(page) {
    const warnings = [];
    page.on('console', (entry) => entry.type() === 'warning' && warnings.push(entry.text()));
    await page.route('http://shop.test/', (route) => route.fulfill({ contentType: 'text/html', body: html }));
    for (const address of [origin, 'http://shop.test/']) {
      await page.goto(address);
      await page.evaluate(outputFiles[0].text);
      await page.evaluate(async () => {
        render([h(FlashReceiver, { key: 1 }), h(FlashReceiver, { key: 2 })]);
        await sleep(100);
        render(h(FlashReceiver, { secure: false }));
        await sleep(100);
      });
      assert.equal(warnings.length, address === origin ? 0 : 1);
    }
    assert.match(warnings[0], /need HTTPS/);
  },
  async 'in development two Toasters that show the same toasts are named'(page) {
    const warnings = [];
    page.on('console', (entry) => entry.type() === 'warning' && warnings.push(entry.text()));
    const { outputFiles: dev } = await build({
      stdin: {
        resolveDir: process.cwd(),
        contents: `
import { createElement as h, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from './dist/index.js';
const root = createRoot(document.querySelector('main'));
window.draw = (...list) => root.render(h(StrictMode, null, list.map((props, i) => h(Toaster, { key: props.key ?? i, ...props }))));`,
      },
      bundle: true,
      write: false,
      platform: 'browser',
      define: { 'process.env.NODE_ENV': '"development"' },
    });
    await page.evaluate(dev[0].text);
    const draw = async (...list) => {
      await page.evaluate((list) => window.draw(...list), list);
      await page.waitForTimeout(2300);
      return warnings.filter((text) => text.includes('more than one Toaster')).length;
    };
    assert.equal(await draw({}), 0);
    assert.equal(await draw({}, { id: 'editor' }), 0);
    // Another page brings its own.
    assert.equal(await draw({ key: 'other' }), 0);
    // Both are there while the first one leaves.
    await page.evaluate(() => {
      window.draw({ key: 'other' }, { key: 'next' });
      setTimeout(() => window.draw({ key: 'next' }), 800);
    });
    await page.waitForTimeout(1000);
    assert.equal(await draw({ key: 'next' }), 0);
    assert.equal(await draw({}, {}), 1);
    assert.equal(await draw({ key: 'a' }, { key: 'b' }), 1);
  },
};
const name = process.env.BROWSER ?? 'chromium';
const browser = await { chromium, firefox, webkit }[name].launch();
const skip = (reason) => ({ skipped: reason });
let passed = 0,
  skipped = 0,
  failed = 0;
const only = process.argv.slice(2);
// Dragging a finger requires CDP. Taps work on all three engines.
const hasCDP = name === 'chromium';
const queue = Object.entries(tests).filter(([title]) => !only.length || only.some((part) => title.includes(part)));
try {
  for (const part of only)
    assert.ok(
      queue.some(([title]) => title.includes(part)),
      'No test matches ' + part,
    );
  const runCases = async (cases) => {
    for (let next = cases.shift(); next; next = cases.shift()) {
      const [title, run] = next;
      const context = await browser.newContext({ viewport: { width: 1000, height: 800 }, colorScheme: 'light' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        await page.goto(origin);
        await page.evaluate(outputFiles[0].text);
        const result = await run(page);
        assert.deepEqual(errors, []);
        if (result?.skipped) {
          skipped++;
          console.log('SKIP', title, '(' + name + ' · ' + result.skipped + ')');
        } else {
          passed++;
          console.log('✔', title);
        }
      } catch (error) {
        failed++;
        console.error('✖', title, '\n', error.message, errors);
      }
      await context.close();
    }
  };
  // Other contexts can steal focus or delay pointer input past a short toast expiry in Firefox.
  if (name === 'firefox') {
    for (const test of [focusCase, buttonFocusCase, dragCase, hoverCase, holdCase, flickCase]) {
      const focus = queue.findIndex(([title]) => title === test);
      if (focus >= 0) await runCases(queue.splice(focus, 1));
    }
  }
  await Promise.all(Array.from({ length: 4 }, () => runCases(queue)));
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
const summary = name + ' regressions · ' + passed + ' passed, ' + skipped + ' skipped, ' + failed + ' failed';
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n\n');
assert.equal(failed, 0, failed + ' regressions');
if (!only.length) {
  assert.equal(passed + skipped, Object.keys(tests).length);
  // Every case currently has a Chromium path, including those unavailable in the other engines.
  if (name === 'chromium') assert.equal(skipped, 0);
}
