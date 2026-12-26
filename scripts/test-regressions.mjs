// Each case reproduced a bug. Run after npm run build.
import { chromium, firefox, webkit } from 'playwright';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { once } from 'node:events';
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
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as root from 'sonner-ssr';
import { createJob, live } from 'sonner-ssr/realtime';
import { createServer } from 'sonner-ssr/server';
import { mountInbox } from 'sonner-ssr/inbox';
import { mountAgent } from 'sonner-ssr/agent/client';
import { agentFlow, agentTemplate } from 'sonner-ssr/agent';
import { defaultInbox } from 'sonner-ssr/agent';
import { flowTemplate } from 'sonner-ssr/json';
import { showCard } from './dist/cards.js';
import { createLiveReceiver } from './dist/live-receiver.js';
import { deliver } from './dist/delivery.js';
import { createFlash } from './dist/create-flash.js';
const { toast, Toaster, FlashReceiver, useFlash, NotificationCenter, NotificationInbox, createQueue, LiveNotifications, connectLive, registerActions } = root;
// Cards in the glass design, with the scheme of the system.
const GlassToaster = (props) => h(Toaster, { theme: 'system', closeButton: true, appearance: { preset: 'glass' }, ...props });
function App() {
  const [n, setN] = useState(0);
  window.rerender = () => setN(n + 1);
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
Object.assign(window, { h, Reply, Form, Themed, App, GlassToaster, showCard, toast, Toaster, registerActions, LiveNotifications,
  createLiveReceiver, connectLive, createJob, live, createServer, createQueue, mountInbox, mountAgent, agentFlow, agentTemplate, NotificationInbox, defaultInbox, flowTemplate,
  deliver, createFlash, FlashReceiver, NotificationCenter,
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
  async until(check) { for (let i = 0; i < 100 && !check(); i++) await sleep(50); return check(); },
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
  if (n === 1) res.end();
}).listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port + '/';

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
      await sleep(100);
      const shadow = [...document.querySelectorAll('main div')].find((el) => el.shadowRoot).shadowRoot;
      const titles = (buttons) => [...buttons].map((el) => el.firstChild.textContent + (el.childNodes[1]?.data ?? ''));
      const lists = () => ({
        center: titles(document.querySelectorAll('.ssr-center>button')),
        inbox: titles(shadow.querySelectorAll('article button:first-child')),
      });
      const receive = createLiveReceiver();
      const frame = (seq, title, more) =>
        receive({ id: 'task', seq, state: 'a', sentAt: 1, done: false, notification: card(title), ...more });
      await toast.send({ type: 'info', title: 'Card' });
      frame(1, 'Report 1%');
      toast.success('Copied');
      await sleep(100);
      const first = lists();
      document.querySelector('.ssr-center div button').click();
      frame(2, 'Report 2%');
      await sleep(100);
      const tick = lists();
      frame(3, 'Report ready', { done: true });
      await sleep(100);
      const done = lists();
      receive({ id: 'task', seq: 4, state: 'a', sentAt: 1, done: true, notification: null });
      await sleep(100);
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
      change(createFlash('error', 'Enter a name', { id: 'name' }));
      await until(() => cards().length === 1);
      await sleep(20);
      change(createFlash('success', 'Ready', { id: 'name' }));
      await sleep(200);
      return cards().map((el) => el.textContent);
    });
    assert.deepEqual(texts, ['✓Ready']);
  },
  async 'one stack per position, whatever the theme and limit'(page) {
    const rects = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(50);
      const sticky = { behavior: { sticky: true } };
      showCard(card('Light', { ...sticky, appearance: { theme: 'light' } }));
      showCard(card('Dark', { ...sticky, appearance: { theme: 'dark', limit: 5 } }));
      toast.success('Plain', { duration: Infinity });
      await sleep(700);
      cards()[0].querySelector('button')?.focus();
      // A WebKit that has just started can stop painting for a second, so wait for the open stack.
      const boxes = () => cards().map((el) => el.getBoundingClientRect());
      await until(() => {
        const sorted = boxes().sort((a, b) => a.top - b.top);
        return sorted.slice(1).every((box, i) => box.top >= sorted[i].bottom);
      });
      return {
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
      };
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
    assert.match(lightGlass, /#ffffff80/);
    assert.match(darkGlass, /#13132885/);
    assert.deepEqual(surfaces['dark glass'], [darkGlass, lightGlass]);
  },
  async 'the history keeps a card whose id has a dot'(page) {
    const listed = await page.evaluate(async () => {
      render([h(Toaster, { key: 1 }), h(NotificationCenter, { key: 2 })]);
      await sleep(50);
      await toast.send({ id: 'order.42', type: 'info', title: 'Order shipped' });
      await sleep(150);
      return document.querySelector('.ssr-center').textContent.includes('Order shipped');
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
  async 'reading one card holds the whole stack'(page) {
    await page.evaluate(async () => {
      render(h(GlassToaster));
      window.el = host();
      await sleep(50);
      for (const text of ['one', 'two', 'three']) {
        toast(text, { duration: 1500 });
        el.show(card(text, { behavior: { duration: 1500 }, appearance: { position: 'top-left' } }));
      }
      showCard(card('json', { behavior: { duration: 1500 }, appearance: { position: 'bottom-right', limit: 4 } }));
      await sleep(600);
    });
    // A hover waits for frames, and WebKit can stop painting for seconds on a busy machine while the time runs out.
    const point = async (web) => {
      const at = await page.evaluate((web) => {
        const root = web ? el.shadowRoot : document;
        for (const a of root.getAnimations()) a.finish();
        const { left, top, width, height } = cards(root)[0].getBoundingClientRect();
        return [left + width / 2, top + height / 2];
      }, web);
      await page.mouse.move(...at);
    };
    const count = () => page.evaluate(() => [cards().length, cards(el.shadowRoot).length]);
    await point(false);
    await page.waitForTimeout(2200);
    assert.deepEqual(await count(), [3, 0]);
    await page.evaluate(async () => {
      for (const text of ['one', 'two', 'three'])
        el.show(card(text, { behavior: { duration: 1500 }, appearance: { position: 'top-left' } }));
      await sleep(600);
    });
    await point(true);
    // The fourth React card waited behind the limit, so it starts its time later.
    await page.waitForTimeout(3800);
    assert.deepEqual(await count(), [0, 3]);
    await page.mouse.move(500, 400);
    await page.waitForTimeout(1900);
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
    const values = await page.evaluate(async () => {
      render(h('div', null, h(GlassToaster), h(LiveNotifications, { url: '/job/react' })));
      const el = host();
      el.src = '/job/web';
      await sleep(3000);
      return [document, el.shadowRoot].map((root) => root.querySelector('progress')?.value);
    });
    assert.deepEqual(values, [90, 90]);
  },
  async 'the queue delivers different messages of one group and protects critical ones'(page) {
    const got = await page.evaluate(async () => {
      const got = [],
        errors = [];
      const queue = createQueue({ scope: 'a', delay: 50, deliver: (d) => got.push(d.content[0].text) });
      queue.send(card('Ana: hi'), { group: 'chat' });
      await sleep(200);
      queue.send(card('Ana: urgent'), { group: 'chat' });
      await sleep(200);
      queue.send(card('Ana: urgent'), { group: 'chat' });
      await sleep(200);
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
      await sleep(1200);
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
      const stored = JSON.parse(localStorage.getItem('sonner-ssr:inbox:u'))[0];
      out.push(stored.read, stored.seq === job.snapshot().seq);
      window.opened = [];
      render(h(App));
      await sleep(100);
      const root = document.querySelector('main div').shadowRoot;
      window.dispatchEvent(
        new CustomEvent('sonner-ssr:inbox', { detail: { scope: 'v', item: { id: 'a', title: 'Invoice' } } }),
      );
      root.querySelector('input').value = 'inv';
      rerender();
      await sleep(100);
      root.querySelector('article button').click();
      return { out, search: root.querySelector('input').value, opened };
    });
    assert.deepEqual(state, { out: ['1', '0', '0', 0, true, true], search: 'inv', opened: ['a1'] });
  },
  async 'page changes do not search the whole document, and dialogs still take the toasts'(page) {
    const state = await page.evaluate(async () => {
      render(h(GlassToaster));
      await sleep(100);
      let searches = 0;
      const query = Document.prototype.querySelectorAll;
      Document.prototype.querySelectorAll = function (s) {
        if (s.includes('dialog')) searches++;
        return query.call(this, s);
      };
      for (let i = 0; i < 200; i++) {
        document.querySelector('#x').append(document.createElement('i'));
        await null;
        await null;
      }
      await sleep(50);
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
      await sleep(600);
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
    const state = await page.evaluate(async () => {
      const box = document.createElement('div');
      const run = async (wait, expand, update) => {
        const unmount = mount(h(Toaster, { position: 'top-center', expand }));
        box.innerHTML = '<div role="dialog" aria-modal="true">Edit</div>';
        document.body.append(box);
        await until(() => document.querySelector('ol')?.closest('[role=dialog]'));
        toast.success('First', { id: 'first', duration: Infinity });
        toast.success('Second', { id: 'second', duration: Infinity });
        const frames = [];
        const start = performance.now();
        let closed = false;
        while (performance.now() - start < wait + 600) {
          await new Promise(requestAnimationFrame);
          if (!closed && performance.now() - start > wait) {
            closed = true;
            if (update) toast.success('Sent', { id: 'second', duration: Infinity });
            box.remove();
          }
          const now = cards().map((el) => [Number(getComputedStyle(el).opacity), el.getBoundingClientRect().top]);
          if (now.length) frames.push(now);
        }
        const moved = !cards()[0].closest('[role=dialog]');
        toast.dismiss();
        await until(() => !document.querySelector('[data-sonner-toast]'));
        unmount();
        // It never fades or travels back, whether it had arrived or was on its way. WebKit can report
        // one stale frame as a transition ends, so a restart has to last two.
        const behind = (now, was) => now[0] < was[0] - 0.01 || now[1] < was[1] - 1;
        const restarts = frames
          .slice(2)
          .flatMap((after, i) =>
            after.filter((card, n) => [card, frames[i + 1][n]].every((x) => behind(x, frames[i][n]))),
          );
        return { moved, restarts: restarts.length };
      };
      return [await run(150), await run(600), await run(600, true), await run(600, true, true)];
    });
    assert.deepEqual(state, Array(4).fill({ moved: true, restarts: 0 }));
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
      const start = performance.now();
      toast('Plain', { id: 'plain', duration: 1600 });
      showCard(card('Card', { id: 'json', behavior: { duration: 1600, progress: true } }));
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
    if (name === 'firefox') return;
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
    const errors = await page.evaluate(async () => {
      let errors = 0;
      connectLive('/gone', { onError: () => errors++ });
      await sleep(17500);
      return errors;
    });
    assert.deepEqual([errors, requests.get('/gone')], [1, 5]);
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
    if (name === 'firefox') return;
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
  async 'the hotkey holds the toasts until focus leaves them'(page) {
    await page.evaluate(async () => {
      render(h(Toaster));
      await sleep(50);
      toast('Plain', { duration: 900 });
      showCard(card('Card', { behavior: { duration: 900 } }));
      await until(() => cards().length === 2);
    });
    await page.keyboard.press('Alt+t');
    await page.waitForTimeout(1800);
    const count = () => page.evaluate(() => cards().length);
    const out = [await count()];
    await page.evaluate(() => document.activeElement.blur());
    await page.waitForTimeout(1500);
    out.push(await count());
    // A click also leaves focus on the list. That is not reading with the keyboard.
    await page.evaluate(async () => {
      toast('Again', { duration: 900 });
      await sleep(500);
    });
    await page.getByText('Again').click();
    await page.mouse.move(10, 10);
    await page.waitForTimeout(1600);
    out.push(await count());
    assert.deepEqual(out, [2, 0, 0]);
  },
  async 'a touch screen shows the close button'(page) {
    if (name === 'firefox') return;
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
    await phone.getByRole('button', { name: 'Dismiss notification' }).tap();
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
      await sleep(1700);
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
  async 'a flick or a short drag towards the edge closes a toast, with a finger or a mouse'(page) {
    const drag = async (position, x, y, wait = 0) => {
      await page.evaluate(async (position) => {
        render(h(Toaster, { position }));
        await sleep(50);
        toast('Drag me', { duration: Infinity });
        await sleep(600);
      }, position);
      const box = await page.locator('[data-sonner-toast]').boundingBox();
      await page.mouse.move(box.x + 120, box.y + box.height / 2);
      await page.mouse.down();
      // A flick has few steps, so that a busy computer does not turn it into a slow slip.
      const steps = wait ? 5 : 2;
      for (let i = 1; i <= steps; i++) {
        await page.mouse.move(box.x + 120 + (x * i) / steps, box.y + box.height / 2 + (y * i) / steps);
        if (wait) await page.waitForTimeout(wait);
      }
      await page.mouse.up();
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
      const got = [];
      const deliver = async (doc) => {
        got.push(doc.content[0].text);
        await sleep(20);
        if (got.length === 1) throw Error('First delivery fails');
      };
      const queue = createQueue({ scope: 'plain', deliver, onError: () => {} });
      await Promise.all(['A', 'B', 'C'].map((text) => queue.send(card(text), { critical: true })));
      return got;
    });
    assert.deepEqual(got.slice(0, 1), ['A']);
    assert.deepEqual(got.slice(1).toSorted(), ['A', 'B', 'C']);
  },
  async 'a push in two tabs is shown once, in the tab on screen'(page) {
    const start = (hidden) => {
      Object.defineProperty(navigator, 'onLine', { value: true });
      Object.defineProperty(document, 'hidden', { get: () => window.away, configurable: true });
      Object.assign(window, { away: hidden, got: [] });
      const deliver = (doc) => got.push(doc.content.at(-1).text);
      window.queue = createQueue({ scope: 'tabs', persist: true, delay: 200, deliver });
    };
    const other = await page.context().newPage();
    await other.goto(origin);
    await other.evaluate(outputFiles[0].text);
    await page.evaluate(start, false);
    await other.evaluate(start, true);
    await page.evaluate(() => queue.send(card('New message')));
    await page.waitForTimeout(20);
    await other.evaluate(() => queue.send(card('New message')));
    await page.waitForTimeout(600);
    assert.deepEqual(await page.evaluate(() => got), ['New message']);
    const left = await other.evaluate(async () => {
      const left = Object.keys(localStorage).filter((k) => k.includes('pending')).length;
      away = false;
      document.dispatchEvent(new Event('visibilitychange'));
      await sleep(500);
      return [left, got];
    });
    assert.deepEqual(left, [0, []]);
  },
  async 'the Inbox shows a new run of the same task'(page) {
    const titles = await page.evaluate(async () => {
      render(h(NotificationInbox, { scope: 'runs', settings: { ...defaultInbox } }));
      await sleep(50);
      const titles = [];
      const send = async (seq, sentAt, text, done = false) => {
        const notification = card(text);
        dispatchEvent(
          new CustomEvent('sonner-ssr:frame', { detail: { id: '7', seq, state: 'a', sentAt, done, notification } }),
        );
        await sleep(30);
        const root = [...document.querySelectorAll('*')].map((e) => e.shadowRoot).find(Boolean) ?? document;
        titles.push(root.querySelector('article button').firstChild.textContent);
      };
      await send(1, 1000, 'Exporting');
      await send(5, 2000, 'Ready', true);
      await send(4, 1900, 'Late frame');
      await send(5, 2000, 'Repeated frame', true);
      await send(1, 9000, 'Exporting again');
      return titles;
    });
    assert.deepEqual(titles, ['Exporting', 'Ready', 'Ready', 'Ready', 'Exporting again']);
  },
  async 'a result stays when its connection component leaves'(page) {
    const left = await page.evaluate(async () => {
      window.EventSource = class {
        constructor() {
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
      window.EventSource = class {
        readyState = 0;
        constructor() {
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
};
const name = process.env.BROWSER ?? 'chromium';
const browser = await { chromium, firefox, webkit }[name].launch();
let failed = 0;
const only = process.argv[2];
const queue = Object.entries(tests).filter(([title]) => !only || title.includes(only));
try {
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [title, run] = next;
        const context = await browser.newContext({ viewport: { width: 1000, height: 800 }, colorScheme: 'light' });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        try {
          await page.goto(origin);
          await page.evaluate(outputFiles[0].text);
          await run(page);
          assert.deepEqual(errors, []);
          console.log('✔', title);
        } catch (error) {
          failed++;
          console.error('✖', title, '\n', error.message, errors);
        }
        await context.close();
      }
    }),
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
assert.equal(failed, 0, failed + ' regressions');
console.log(name + ': all regressions stay fixed');
