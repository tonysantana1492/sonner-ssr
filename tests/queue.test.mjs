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
  function create(settings) {
    const queue = createQueue(settings);
    queues.push(queue);
    return queue;
  }
  return { ...values, create };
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
  await until(() => shown.length === 1);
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
  await until(() => shown.length === 2);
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

test('each group has six retries and other messages do not revive exhausted entries', async (t) => {
  const { create } = page(t);
  const tries = { First: 0, Second: 0, Healthy: 0 };
  let recovered = false;
  const queue = create({
    scope: 'groups',
    delay: 1,
    retryMs: 1,
    deliver(doc) {
      const title = words(doc);
      tries[title]++;
      if (!recovered && title !== 'Healthy') throw Error('temporarily unavailable');
    },
  });
  queue.send(card('First'));
  await until(() => tries.First === 7);
  queue.send(card('Second'));
  await until(() => tries.Second >= 2);
  queue.send(card('Healthy'));
  await until(() => tries.Second === 7 && tries.Healthy === 1);
  assert.deepEqual(tries, { First: 7, Second: 7, Healthy: 1 });
  recovered = true;
  await queue.flush();
  await queue.flush();
  assert.deepEqual(tries, { First: 8, Second: 8, Healthy: 1 });
});

test('a temporary read failure retries a persisted entry but respects a deletion', async (t) => {
  const { create, localStorage: store } = page(t);
  const shown = [];
  const errors = [];
  const queue = create({
    scope: 'reads',
    persist: true,
    delay: 2,
    retryMs: 5,
    deliver: (doc) => shown.push(words(doc)),
    onError: (e) => errors.push(e.message),
  });
  // The first read of each pending item fails after a successful write.
  const blocked = new Set();
  globalThis.localStorage = {
    ...store,
    setItem: store.setItem,
    removeItem: store.removeItem,
    getItem(key) {
      if (key.includes('pending') && !blocked.has(key)) {
        blocked.add(key);
        if (key.endsWith('deleted')) store.removeItem(key);
        throw Error('read failed');
      }
      return store.getItem(key);
    },
  };
  queue.send(card('Recover'), { group: 'recover' });
  queue.send(card('Deleted'), { group: 'deleted' });
  await until(() => shown.length && errors.length === 2);
  await sleep(30);
  assert.deepEqual(errors, ['read failed', 'read failed']);
  assert.deepEqual(shown, ['Recover']);
  assert.equal(Object.keys(store).some((key) => key.includes('pending')), false);
});

test('replacing or clearing a failed entry cancels its pending retry', async (t) => {
  const { create } = page(t);
  const seen = [];
  const queue = create({
    scope: 'replace',
    retryMs: 25,
    delay: 1,
    deliver(doc) {
      seen.push(words(doc));
      if (words(doc) !== '× 2 New') throw Error('failed');
    },
  });
  await queue.send(card('Old'), { group: 'one', critical: true });
  await queue.send(card('New'), { group: 'one', critical: true });
  await queue.send(card('Discard'), { critical: true });
  queue.clear();
  await sleep(70);
  assert.deepEqual(seen, ['Old', '× 2 New', 'Discard']);
});

for (const failed of [1, 2, 3]) {
  test(`restore continues and retries a temporary error reading key ${failed}`, async (t) => {
    const { create, localStorage: store } = page(t);
    const seen = [], errors = [];
    const options = {
      scope: 'recover',
      persist: true,
      delay: 1,
      retryMs: 3,
      deliver: (doc) => seen.push(words(doc)),
      onError: (e) => errors.push(e.message),
    };
    const first = create(options);
    for (const title of ['A', 'B', 'C']) first.send(card(title));
    first.dispose();
    let reads = 0;
    globalThis.localStorage = new Proxy(store, {
      get(target, key) {
        if (key === 'getItem' && ++reads === failed) throw Error('read');
        return target[key];
      },
    });
    create(options);
    await until(() => seen.length === 3);
    assert.deepEqual(errors, ['read']);
    assert.deepEqual(seen.toSorted(), ['A', 'B', 'C']);
    assert.equal(Object.keys(store).some((key) => key.includes('pending')), false);
  });
}

for (const action of ['clear', 'replace', 'dispose', 'delete']) {
  test(`restore respects ${action} before the next read`, async (t) => {
    const { create, localStorage: store } = page(t);
    const seen = [];
    const options = {
      scope: 'restore',
      persist: true,
      delay: 1,
      retryMs: 5,
      deliver: (doc) => seen.push(words(doc)),
    };
    const first = create(options);
    first.send(card('Old'), { group: 'one' });
    first.dispose();
    let blocked = true;
    globalThis.localStorage = new Proxy(store, {
      get(target, key) {
        if (blocked && key === 'getItem') throw Error('unavailable');
        return target[key];
      },
    });
    const queue = create(options);
    blocked = false;
    if (action === 'replace') queue.send(card('New'), { group: 'one' });
    else if (action === 'delete') store.removeItem(Object.keys(store)[0]);
    else queue[action]();
    if (action === 'replace') await until(() => seen.length === 1);
    else await sleep(60);
    assert.deepEqual(seen, action === 'replace' ? ['New'] : []);
    assert.equal(Object.keys(store).some((key) => key.includes('pending')), action === 'dispose');
  });
}

for (const outcome of ['failure', 'success']) {
  test(`a late ${outcome} cannot change a new group after clear`, async (t) => {
    const { create } = page(t);
    const shown = [];
    let finish;
    const queue = create({
      scope: 'fresh',
      persist: true,
      delay: 2,
      deliver(doc) {
        shown.push(words(doc));
        if (shown.length === 1) {
          return new Promise((resolve, reject) => {
            finish = { resolve, reject };
          });
        }
      },
    });
    const send = () => queue.send(card('Saved'), { group: 'key' });
    send();
    const first = queue.flush();
    await until(() => finish);
    queue.clear();
    send();
    if (outcome === 'failure') finish.reject(Error('offline'));
    else finish.resolve();
    await first;
    await queue.flush();
    assert.deepEqual(shown, ['Saved', 'Saved']);
  });
}

test('a full counter store still leaves a restorable card', async (t) => {
  const { create, localStorage: store } = page(t);
  const errors = [],
    shown = [];
  const opts = {
    scope: 'quota',
    persist: true,
    delay: 60000,
    deliver: (d) => shown.push(words(d)),
    onError: (e) => errors.push(e.message),
  };
  const q = create(opts);
  globalThis.localStorage = {
    getItem: store.getItem,
    removeItem: store.removeItem,
    setItem(key, value) {
      if (key.startsWith('sonner-ssr:counter:')) throw Error('quota');
      store.setItem(key, value);
    },
  };
  q.send(card('Recover'));
  q.dispose();
  globalThis.localStorage = store;
  await create(opts).flush();
  assert.deepEqual([errors, shown], [['quota'], ['Recover']]);
});

test('parallel counters cannot cross a group or session boundary', async (t) => {
  const { create, localStorage: store } = page(t);
  const seen = [];
  const options = { persist: true, delay: 60000, deliver: (d) => seen.push(words(d)) };
  const a = create({ ...options, scope: 'a' });
  const b = create({ ...options, scope: 'a:"b"' });
  for (const group of ['x', 'x:"2"']) {
    a.send(card('First'), { group });
    b.send(card('First'), { group });
    b.send(card(group), { group });
  }
  a.clear();
  await b.flush();
  assert.deepEqual(seen, ['× 2 x', '× 2 x:"2"']);
  assert.equal(
    Object.keys(store).some((k) => k.startsWith('sonner-ssr:counter:')),
    false,
  );
});

test('a replacement does not inherit urgency or counts from a cancelled revision', async (t) => {
  const { create, localStorage: store, navigator, document } = page(t);
  const shown = [];
  const options = {
    scope: 'cancel',
    persist: true,
    delay: 60000,
    deliver: (doc) => shown.push(words(doc)),
  };
  const first = create(options);
  const second = create(options);
  navigator.onLine = false;
  await first.send(card('Urgent'), { group: 'one', critical: true });
  globalThis.localStorage = new Proxy(store, {
    get(target, key) {
      if (key === 'getItem') throw Error('read interrupted');
      return target[key];
    },
  });
  first.clear();
  globalThis.localStorage = store;
  second.send(card('Ordinary'), { group: 'one' });
  navigator.onLine = true;
  document.hidden = true;
  await second.flush();
  assert.deepEqual(shown, []);
  document.hidden = false;
  await second.flush();
  assert.deepEqual(shown, ['Ordinary']);
  assert.equal(Object.keys(store).some((key) => key.startsWith('sonner-ssr:counter:')), false);
});
