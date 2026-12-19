import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlash, isFlash } from 'sonner-ssr';
import { createTransport } from 'sonner-ssr/transport';
import { createInbox } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import { toast } from 'sonner';
const secret = 'random-test-only-key-32-bytes-long';
const make = (scope = 'demo') => createTransport({ secret, scope });
function jar() {
  const cookies = [];
  return { getAll: () => cookies, set: (name, value, options) => cookies.push({ name, value, options }) };
}
test('validates the wire format and expiration', () => {
  const event = createFlash('success', '保存済み', { metadata: { tries: 2, ready: true, word: 'hola' } });
  assert(isFlash(event, event.expiresAt - 1));
  assert(!isFlash(event, event.expiresAt));
  for (const patch of [
    { title: '' },
    { description: ' ' },
    { duration: NaN },
    { duration: 0 },
    { id: 'bad id' },
    { type: 'not-real' },
    { html: 'markup' },
    { metadata: { f: () => 0 } },
    { metadata: { object: {} } },
    { metadata: { constructor: 'x' } },
    { metadata: { number: Infinity } },
  ])
    assert.equal(isFlash({ ...event, ...patch }), false);
  for (const n of [0, 301, 1.5]) assert.throws(() => createFlash('info', 'Hi', {}, n));
  assert.throws(() => createFlash('error', 'a'.repeat(241)));
  assert.throws(() => createTransport({ secret: 'short', scope: 'demo' }));
  assert.throws(() => make(''));
});
test('signed delivery remains inert, scoped, and tamper evident', async () => {
  const bus = make(),
    store = jar();
  const text = 'Tom & José, “<hello>” \n 新';
  await bus.write(store, 'warning', text, { description: '🎉' });
  const cookie = store.getAll()[0];
  assert.match(cookie.name, /^__Host-ssrflash-/);
  assert.deepEqual(cookie.options, { httpOnly: false, secure: true, path: '/', sameSite: 'lax', maxAge: 30 });
  assert.equal((await bus.read(store))[0].event.title, text);
  assert.deepEqual(await make('other').read(store), []);
  const original = cookie.value;
  for (const v of [
    original + '.x',
    '',
    'bad.value',
    original.slice(1),
    'e'.repeat(4000),
    original.slice(0, -1) + '!',
  ]) {
    cookie.value = v;
    assert.deepEqual(await bus.read(store), []);
  }
  cookie.value = original;
  cookie.name = '__Host-ssrflash-' + crypto.randomUUID();
  assert.deepEqual(await bus.read(store), []);
});
test('expired cookie is not delivered even if retained', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 10000 });
  const bus = make(),
    store = jar();
  await bus.write(store, 'info', 'Expire');
  t.mock.timers.tick(30001);
  assert.deepEqual(await bus.read(store), []);
});
test('concurrent requests and tenants use independent stores', async () => {
  const bus = make();
  await Promise.all(
    Array.from({ length: 100 }, async (_, i) => {
      const store = jar();
      await Promise.all(['a', 'b'].map((x) => bus.write(store, 'info', i + x)));
      const result = await bus.read(store);
      assert.deepEqual(result.map((item) => item.event.title).sort(), [i + 'a', i + 'b']);
      assert.equal(new Set(result.map((item) => item.cookie)).size, 2);
    }),
  );
});
test('rejects overflow before writing', async () => {
  const bus = make(),
    store = jar();
  for (let i = 0; i < 6; i++) await bus.write(store, 'info', 'a');
  await assert.rejects(bus.write(store, 'info', 'overflow'), RangeError);
  assert.equal(store.getAll().length, 6);
  await assert.rejects(
    bus.write(jar(), 'info', '界'.repeat(240), { description: '界'.repeat(480), metadata: { text: '界'.repeat(160) } }),
    RangeError,
  );
});
test('replays, independent actions and optional content coalescing', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const inbox = createInbox(),
    statuses = [],
    messages = [];
  const push = (e) => messages.push(e.title);
  const event = createFlash('success', 'OK');
  const opts = { onEvent: (_, status) => statuses.push(status), dedupeMs: 500 };
  inbox(event, push, opts);
  inbox(event, push, opts);
  inbox(createFlash('success', 'OK'), push, opts);
  inbox(createFlash('success', 'OK', { toasterId: 'other' }), push, opts);
  t.mock.timers.tick(501);
  inbox(createFlash('success', 'OK'), push, opts);
  assert.deepEqual(statuses, ['delivered', 'duplicate', 'duplicate', 'delivered', 'delivered']);
  assert.equal(messages.length, 3);
  inbox(createFlash('success', 'OK'), push);
  assert.equal(messages.length, 4);
});
test('Sonner uses localized messages, routing, and per-event duration overrides', () => {
  const show = sonnerAdapter({ durations: { error: 9000 }, translate: (key, m) => m.lang + '-' + key });
  show(createFlash('error', 'missing', { id: 'missing', toasterId: 'account', metadata: { lang: 'es' } }));
  show(createFlash('error', 'invalid', { id: 'invalid', metadata: { lang: 'en' }, duration: 3210 }));
  const [a, b] = toast.getHistory().slice(-2);
  assert.deepEqual([a.title, a.toasterId, a.duration, b.duration], ['es-missing', 'account', 9000, 3210]);
});
