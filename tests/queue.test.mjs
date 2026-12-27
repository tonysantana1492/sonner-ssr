import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, disconnectRealtime, inboxChannel } from 'sonner-ssr';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (check) => {
  for (let tries = 0; tries < 400 && !check(); tries++) await sleep(5);
};
const card = (title) => ({ type: 'info', title });
const words = (doc) => doc.content.map((block) => block.text).join(' ');

// The parts of a page that the queue uses. Without locks, as on a page over HTTP.
function page(t) {
  const storage = () => {
    const data = {};
    Object.defineProperties(data, {
      getItem: { value: (key) => (Object.hasOwn(data, key) ? data[key] : null) },
      setItem: { value: (key, value) => void Object.assign(data, { [key]: String(value) }) },
      removeItem: { value: (key) => void delete data[key] },
    });
    return data;
  };
  const document = Object.assign(new EventTarget(), { hidden: false, activeElement: null });
  const window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const values = {
    window,
    document,
    localStorage: storage(),
    sessionStorage: storage(),
    navigator: { onLine: true },
  };
  const queues = [];
  t.after(() => {
    for (const queue of queues) queue.dispose();
  });
  for (const [name, value] of Object.entries(values)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => (before ? Object.defineProperty(globalThis, name, before) : delete globalThis[name]));
  }
  return { ...values, create: (settings) => (queues.push(createQueue(settings)), queues.at(-1)) };
}

test('a repeated critical message is always delivered', async (t) => {
  const { create } = page(t);
  const shown = [];
  const queue = create({ scope: 'a', delay: 10, deliver: (doc) => shown.push(words(doc)) });
  await queue.send(card('Payment failed'), { critical: true });
  await queue.send(card('Payment failed'), { critical: true });
  assert.deepEqual(shown, ['Payment failed', 'Payment failed']);
});

test('a message that could not be shown is tried again by itself', async (t) => {
  const { create } = page(t);
  const shown = [],
    errors = [];
  let broken = 2;
  const queue = create({
    scope: 'a',
    delay: 5,
    retryMs: 10,
    deliver(doc) {
      if (broken-- > 0) throw Error('no code');
      shown.push(words(doc));
    },
    onError: (error) => errors.push(error.message),
  });
  queue.send(card('Saved'));
  await sleep(100);
  assert.deepEqual([shown, errors], [['Saved'], ['no code', 'no code']]);
});

test('a critical message leaves the others together', async (t) => {
  const { create } = page(t);
  const shown = [];
  const queue = create({ scope: 'a', delay: 60, deliver: (doc) => shown.push(words(doc)) });
  queue.send(card('One'), { group: 'chat' });
  await queue.send(card('Down'), { critical: true });
  queue.send(card('Two'), { group: 'chat' });
  queue.send(card('Three'), { group: 'chat' });
  await sleep(120);
  assert.deepEqual(shown, ['Down', '× 3 Three']);
});

test('the count starts again when the message before is already being shown', async (t) => {
  const { create } = page(t);
  const shown = [];
  let finish;
  const queue = create({
    scope: 'a',
    delay: 5,
    async deliver(doc) {
      shown.push(words(doc));
      if (shown.length === 1)
        await new Promise((resolve) => {
          finish = resolve;
        });
    },
  });
  queue.send(card('One'), { group: 'chat' });
  await until(() => shown.length === 1);
  queue.send(card('Two'), { group: 'chat' });
  finish();
  await until(() => shown.length === 2);
  assert.deepEqual(shown, ['One', 'Two']);
});

for (const persist of [false, true])
  test('nothing is lost while the message before is being shown' + (persist ? ', also stored' : ''), async (t) => {
    const { create } = page(t);
    const shown = [];
    let finish;
    const deliver = (doc) => {
      shown.push(words(doc));
      if (shown.length === 1)
        return new Promise((resolve, reject) => {
          finish = { resolve, reject };
        });
    };
    const urgent = create({ scope: 'a', persist, delay: 5, deliver });
    urgent.send(card('Payment failed'), { critical: true });
    await until(() => shown.length === 1);
    const second = urgent.send(card('Payment failed'), { critical: true });
    finish.resolve();
    await second;
    assert.deepEqual(shown, ['Payment failed', 'Payment failed']);
    assert.equal(Object.keys(localStorage).filter((key) => key.includes('pending')).length, 0);

    // One that failed is counted in the next of its group.
    shown.length = 0;
    const queue = create({ scope: 'b', persist, delay: 5, deliver, onError() {} });
    queue.send(card('One'), { group: 'chat' });
    await until(() => shown.length === 1);
    queue.send(card('Two'), { group: 'chat' });
    finish.reject(Error('No page'));
    await until(() => shown.length === 2);
    assert.deepEqual(shown, ['One', '× 2 Two']);
  });

test('it waits for every kind of editor, also inside a shadow root', async (t) => {
  const { create, document } = page(t);
  const shown = [];
  const queue = create({ scope: 'a', delay: 1, deliver: (doc) => shown.push(words(doc)) });
  const editor = { matches: () => false, isContentEditable: true };
  for (const element of [editor, { matches: () => false, shadowRoot: { activeElement: editor } }]) {
    document.activeElement = element;
    queue.send(card('Later'));
    await sleep(15);
    assert.deepEqual(shown, []);
    queue.clear();
  }
  document.activeElement = null;
});

test('signing out erases what this browser keeps for the person', async (t) => {
  const { create, localStorage, sessionStorage } = page(t);
  Object.assign(localStorage, {
    'sonner-ssr:inbox:ana': '[]',
    'sonner-ssr:pending:"other":x': '{}',
    theme: 'dark',
  });
  sessionStorage['sonner-ssr:history:/api'] = '[]';
  const shown = [];
  const queue = create({ scope: 'ana', persist: true, delay: 5, deliver: (doc) => shown.push(words(doc)) });
  queue.send(card('Private'));
  disconnectRealtime();
  await sleep(20);
  assert.deepEqual([Object.keys(localStorage), Object.keys(sessionStorage), shown], [['theme'], [], []]);
});

test('the text for the history is never cut inside an emoji', async (t) => {
  const { window } = page(t);
  let detail;
  window.addEventListener('sonner-ssr:delivered', (event) => ({ detail } = event));
  const doc = { version: 1, type: 'info', content: [{ kind: 'title', text: 'Hi' }] };
  inboxChannel({ notification: doc, title: 'Hi', body: 'a' + '😀'.repeat(300) });
  assert.ok(detail.description.isWellFormed() && detail.description.endsWith('…'), detail.description.slice(-4));
});
