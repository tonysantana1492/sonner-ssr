import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { decodeNotification } from 'sonner-ssr/json';

// Outside a request Next.js has no cookies. Only the copy of the server that this file loads gets these.
const jar = [];
globalThis.testJar = jar;
const stub =
  'export const cookies = async () => ({ getAll: () => testJar, set: (name, value) => testJar.push({ name, value }) });';
// module.registerHooks is newer than Node 20, where this package also works.
const hook = `export const resolve = (specifier, context, next) =>
  specifier === 'next/headers.js' && context.parentURL?.endsWith('?test')
    ? { url: 'data:text/javascript,${encodeURIComponent(stub)}', shortCircuit: true }
    : next(specifier, context);`;
register('data:text/javascript,' + encodeURIComponent(hook));
process.env.SONNER_SSR_SECRET ??= 'x'.repeat(32);
const { createServer, toast, readFlashes } = await import('../dist/server.js?test');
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
    assert.equal((await sent('😀'.repeat(150))).title.isWellFormed(), true);
    for (const description of ['', '  ', null, undefined])
      assert.equal('description' in (await sent('Failed', { description })), false);
    assert.equal((await sent('Failed', { duration: Infinity })).duration, 2 ** 31 - 1);
    assert.equal((await sent('Failed', { duration: 2500.5 })).duration, 2501);
    assert.equal('duration' in (await sent('Failed', { duration: 0 })), false);
    assert.equal((await sent('Failed', { id: 1 })).id, '1');
    assert.equal((await sent('Failed', { id: 'user:1' })).id, 'user:1');
    assert.equal((await sent(404)).title, '404');
    // The message of an error can be empty.
    for (const title of ['', '  ', undefined]) assert.equal((await sent(title)).title, 'Error');
  });
  await t.test('an error names the field', async () => {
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

test('redirect never leaves the site', async (t) => {
  t.beforeEach(() => jar.splice(0));
  // The browser removes the dots, and what is left names another site.
  for (const redirect of [
    '/.//evil.test/login',
    '/x/..//evil.test',
    '/%2e//evil.test',
    '/a/%2E%2e//evil.test',
    '//evil.test',
  ])
    await assert.rejects(toast.success('Signed in', { redirect }), /local redirect path/, redirect);
  assert.equal(jar.length, 0);
  for (const redirect of ['/ok', '/a//b', '/a?next=//x', '/a#//x', '/日本'])
    await assert.rejects(toast.success('Signed in', { redirect }), { message: 'NEXT_REDIRECT' }, redirect);
});

test('promise keeps the error of the work and checks its options first', async (t) => {
  t.beforeEach(() => jar.splice(0));
  const texts = { success: 'Paid', error: 'Failed' };
  await t.test('the message cannot be sent', async (t) => {
    const logged = t.mock.method(console, 'error', () => {});
    jar.push = () => {
      throw Error('Cookies can only be modified in a Server Action');
    };
    t.after(() => delete jar.push);
    const declined = Error('Card declined');
    await assert.rejects(
      toast.promise(async () => Promise.reject(declined), texts),
      (error) => error === declined,
    );
    assert.match(String(logged.mock.calls[0].arguments), /Cookies can only be modified/);
  });
  await t.test('wrong options never start it', async () => {
    let runs = 0;
    const work = async () => ++runs;
    await assert.rejects(toast.promise(work, { ...texts, redirect: 'https://evil.test' }), /local redirect path/);
    await assert.rejects(toast.promise(work, { ...texts, id: 'x'.repeat(65) }), /id/);
    await assert.rejects(createServer({ secret: 'short' }).toast.promise(work, texts), /SONNER_SSR_SECRET/);
    assert.equal(runs, 0);
  });
  await t.test('a redirect inside it is not a failure', async () => {
    const { redirect } = await import('next/navigation.js');
    await assert.rejects(
      toast.promise(() => redirect('/next'), texts),
      { message: 'NEXT_REDIRECT' },
    );
    assert.equal(jar.length, 0);
  });
});

test('a card with a long description arrives', async (t) => {
  t.beforeEach(() => jar.splice(0));
  for (const letter of ['x', '文', '😀']) {
    jar.splice(0);
    await toast.send({ type: 'error', title: 'Import failed', description: letter.repeat(600) });
    const [, description] = decodeNotification(await received()).content;
    assert.match(description.text, new RegExp(`^${letter}{60,}…$`, 'u'));
  }
  jar.splice(0);
  await toast.send({ type: 'error', title: 'T'.repeat(700) });
  assert.match(decodeNotification(await received()).content[0].text, /^T+…$/);
});

test('promise validates both serialized outcomes before calling a factory', async () => {
  jar.splice(0);
  let runs = 0;
  const work = () => ++runs;
  const texts = { success: 'Paid', error: 'Failed' };
  for (const ttl of [0, 301, 1.5])
    await assert.rejects(createServer({ ttl }).toast.promise(work, texts), /TTL/);
  const metadata = Object.fromEntries(Array.from({ length: 4 }, (_, i) => ['k' + i, '文'.repeat(160)]));
  for (const key of ['success', 'error'])
    await assert.rejects(toast.promise(work, { ...texts, [key]: '文'.repeat(240), metadata }), /payload too large/);
  assert.deepEqual([runs, jar.length], [0, 0]);
  // Truncation is valid. A preview must not write a cookie or consume the lifetime of the real one.
  assert.equal(await toast.promise(work, { ...texts, metadata, description: '文'.repeat(480) }), 1);
  assert.equal(jar.length, 1);
  assert.match((await received()).description, /…$/);
});

test('a cookie write error after a promise keeps the result and the redirect', async (t) => {
  jar.splice(0);
  const logged = t.mock.method(console, 'error', () => {});
  jar.push = () => {
    throw Error('cookie write failed');
  };
  t.after(() => delete jar.push);
  const texts = { success: 'Paid', error: 'Failed' };
  const result = { receipt: 42 };
  assert.equal(await toast.promise(() => result, texts), result);
  await assert.rejects(toast.promise(() => result, { ...texts, redirect: '/paid' }), { message: 'NEXT_REDIRECT' });
  assert.equal(logged.mock.calls.length, 2);
  assert.match(String(logged.mock.calls[0].arguments), /cookie write failed/);
});
