import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { decodeNotification } from 'sonner-ssr/json';

// Outside a request Next.js has no cookies. Only the copy of the server that this file loads gets these.
const jar = [];
globalThis.testJar = jar;
const stub =
  'export const cookies = async () => ({ getAll: () => testJar, set: (name, value) => testJar.push({ name, value }) });';
const hooks = registerHooks({
  resolve: (specifier, context, next) =>
    specifier === 'next/headers.js' && context.parentURL?.endsWith('?test')
      ? { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true }
      : next(specifier, context),
});
process.env.SONNER_SSR_SECRET ??= 'x'.repeat(32);
const { createServer, toast, readFlashes } = await import('../dist/server.js?test');
hooks.deregister();
const received = async () => {
  const [{ event }] = await readFlashes();
  return event;
};

test('one server toast sends plain messages, cards and templates', async (t) => {
  t.beforeEach(() => jar.splice(0));
  await t.test('plain', async () => {
    await toast.success('Saved', { description: 'Your profile' });
    const event = await received();
    assert.deepEqual([event.type, event.title, event.description], ['success', 'Saved', 'Your profile']);
    assert.equal(decodeNotification(event), undefined);
  });
  await t.test('long text in a wide alphabet', async () => {
    await toast.success('标'.repeat(240), { description: '文'.repeat(480) });
    const event = await received();
    assert.equal(event.title, '标'.repeat(240));
    assert.match(event.description, /^文{100,}…$/);
  });
  await t.test('values that a finished action cannot lose its result for', async () => {
    const sent = async (title, options) => {
      jar.splice(0);
      await toast.error(title, options);
      return received();
    };
    const long = await sent('T'.repeat(300), { description: 'Invalid invocation '.repeat(40) });
    assert.match(long.title, /^T{239}…$/);
    assert.equal(long.description.length, 480);
    assert.match(long.description, /…$/);
    // A cut never leaves half an emoji.
    assert.equal((await sent('a' + '😀'.repeat(150))).title.isWellFormed(), true);
    for (const description of ['', '  ', null, undefined])
      assert.equal('description' in (await sent('Failed', { description })), false);
    assert.equal((await sent('Failed', { duration: Infinity })).duration, 2 ** 31 - 1);
    assert.equal((await sent('Failed', { duration: 2500.5 })).duration, 2501);
    assert.equal('duration' in (await sent('Failed', { duration: 0 })), false);
    assert.equal((await sent('Failed', { id: 1 })).id, '1');
    assert.equal((await sent('Failed', { id: 'user:1' })).id, 'user:1');
    assert.equal((await sent(404)).title, '404');
  });
  await t.test('an error names the field', async () => {
    await assert.rejects(toast.error(''), /title/);
    await assert.rejects(toast.error('Failed', { action: { label: 'Undo' } }), /action/);
    await assert.rejects(toast.error('Failed', { metadata: { a: {} } }), /metadata/);
  });
  await t.test('promise runs a function, as in the browser', async () => {
    let runs = 0;
    const work = async () => ++runs;
    assert.equal(await toast.promise(work, { success: 'Done', error: 'Failed' }), 1);
    assert.equal((await received()).title, 'Done');
    jar.splice(0);
    const broken = () => {
      throw Error('no disk');
    };
    await assert.rejects(toast.promise(broken, { success: 'Done', error: 'Failed' }), /no disk/);
    assert.equal((await received()).title, 'Failed');
    // What the browser shows as an error is one here too.
    for (const [value, title] of [
      [new Response(null, { status: 500 }), 'Failed'],
      [new Error('no disk'), 'Failed'],
      [{ ok: false, status: 'declined' }, 'Done'],
      [null, 'Done'],
    ]) {
      jar.splice(0);
      assert.equal(await toast.promise(Promise.resolve(value), { success: 'Done', error: 'Failed' }), value);
      assert.equal((await received()).title, title);
    }
  });
  await t.test('card', async () => {
    await toast.send({ type: 'success', title: 'Order shipped', behavior: { duration: 6000 } });
    const event = await received();
    assert.deepEqual([event.type, event.title, event.duration], ['success', 'Order shipped', 6000]);
    assert.deepEqual(decodeNotification(event).content, [{ kind: 'title', text: 'Order shipped' }]);
  });
  await t.test('invalid card', async () => {
    await assert.rejects(toast.send({ type: 'unknown', title: 'Order' }), /type/);
    assert.equal(jar.length, 0);
  });
  await t.test('template', async () => {
    const templates = { release: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Hello {{name}}' }] } };
    const server = createServer({ templates });
    await server.toast.template('release', { name: 'Ada' });
    const event = await received();
    assert.equal(event.title, 'Hello Ada');
    assert.equal(decodeNotification(event, templates).content[0].text, 'Hello Ada');
    await assert.rejects(server.toast.template('missing'), /unknown name/);
  });
  await t.test('unsafe redirect', async () => {
    for (const send of [
      () => toast.success('Saved', { redirect: '//outside.example' }),
      () => toast.send({ type: 'success', title: 'Saved' }, { redirect: '//outside.example' }),
    ])
      await assert.rejects(send(), /Expected a local redirect path/);
    assert.equal(jar.length, 0);
  });
});
