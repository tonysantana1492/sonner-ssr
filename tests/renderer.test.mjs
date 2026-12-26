import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toast } from 'sonner-ssr';
import { deliver } from '../dist/delivery.js';
import { refresh } from '../dist/renderer.js';

test('abort, omitted results and stale promises respect newer updates', async () => {
  toast.dismiss();
  const controller = new AbortController();
  const changes = [];
  const dispose = toast.subscribe((type, id) => changes.push([type, id]));
  const result = toast.promise(Promise.resolve(1), {
    id: 'a',
    signal: controller.signal,
    loading: 'Saving',
    success: 'Done',
  });
  controller.abort();
  assert.equal(await result, 1);
  assert.deepEqual(changes, [
    ['loading', 'a'],
    ['dismiss', 'a'],
  ]);
  dispose();
  await toast.promise(Promise.resolve(2), { id: 'b', loading: 'Working', success: () => undefined });
  assert.equal(toast.getToasts().length, 0);
  const older = toast.promise(Promise.resolve(3), { id: 0, loading: 'Saving', success: 'Old' });
  toast.success('New', { id: 0 });
  await older;
  assert.equal(toast.getToasts()[0].title, 'New');
  await assert.rejects(toast.promise(Promise.reject(new Error('failed')), { error: 'Failure' }), /failed/);
  assert.equal(toast.getToasts()[0].title, 'Failure');
  toast.dismiss();
});
test('nested updates keep the last title and the queue stays bounded', async () => {
  await new Promise((resolve) =>
    setTimeout(() => {
      toast.info('start', { id: 1 });
      setTimeout(() => {
        toast.success('done', { id: 1 });
        resolve();
      }, 0);
    }, 0),
  );
  assert.equal(toast.getToasts()[0].title, 'done');
  for (let i = 0; i < 100; i++) toast.info(String(i));
  assert.equal(toast.getToasts().length, 64);
  toast.dismiss();
});

test('promise factories, extended async results, unwrap, HTTP failures and finally', async () => {
  toast.dismiss();
  let calls = 0;
  const job = toast.promise(async () => 23, {
    loading: 'Working',
    success: async (value) => ({ message: 'Saved ' + value, duration: 1234 }),
    description: async (value) => 'Record ' + value,
    finally: () => {
      calls++;
    },
  });
  assert.equal(await job.unwrap(), 23);
  const [item] = toast.getToasts();
  assert.equal(item.title, 'Saved 23');
  assert.equal(item.description, 'Record 23');
  assert.equal(item.duration, 1234);
  assert.equal(calls, 1);
  assert.equal(toast.dismiss(job), job.id);
  await toast.promise(Promise.resolve(new Response(null, { status: 404 })), { error: (message) => String(message) });
  assert.equal(toast.getToasts()[0].type, 'error');
  assert.match(toast.getToasts()[0].title, /404/);
  await assert.rejects(
    toast
      .promise(() => Promise.reject(new Error('timeout')), { error: async (e) => ({ message: e.message }) })
      .unwrap(),
    /timeout/,
  );
  assert.equal(toast.getToasts()[0].title, 'timeout');
  toast.dismiss();
});

test('history retains bounded summaries and dismissal gets the toast', () => {
  let dismissed;
  for (let i = 0; i < 150; i++) toast('Entry ' + i, { id: i });
  toast.custom((id) => ({ id }), {
    id: 'custom',
    onDismiss: (t) => {
      dismissed = t.id;
    },
  });
  toast.dismiss('custom');
  assert.equal(dismissed, 'custom');
  const seen = toast.getHistory();
  assert.equal(seen.length, 100);
  assert.equal(seen.at(-2).title, 'Entry 149');
  assert.ok(!('jsx' in seen.at(-1)) && !('onDismiss' in seen.at(-1)));
  toast.dismiss();
});

test('an async formatter cannot overwrite a new notification', async () => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const job = toast.promise(Promise.resolve(1), {
    loading: 'Pending',
    id: 'same',
    success: async () => {
      await gate;
      return 'Late';
    },
  });
  await Promise.resolve();
  toast('Replacement', { id: 'same' });
  release();
  await job;
  assert.equal(toast.getToasts()[0].title, 'Replacement');
  toast.dismiss();
});

test('a promise shows its result after someone closed the loading toast', async () => {
  toast.dismiss();
  const shown = () => toast.getToasts().map((item) => [item.type, item.title]);
  let refuse;
  const failing = toast.promise(new Promise((_, reject) => (refuse = reject)), {
    loading: 'Saving',
    error: (error) => error.message,
  });
  toast.dismiss(failing.id);
  refuse(Error('No space left'));
  await assert.rejects(failing, /No space/);
  assert.deepEqual(shown(), [['error', 'No space left']]);
  toast.dismiss();
});

test('progress by id does not hold back the result of a promise', async () => {
  for (const settings of [{}, { replace: true }]) {
    toast.dismiss();
    let done;
    const upload = toast.promise(new Promise((resolve) => (done = resolve)), {
      id: 'upload',
      loading: 'Uploading',
      success: 'Uploaded',
    });
    toast.loading('Uploading 50%', { id: 'upload', ...settings });
    done();
    await upload;
    assert.deepEqual(
      toast.getToasts().map((item) => [item.type, item.title]),
      [['success', 'Uploaded']],
    );
  }
  // Without a text for the result, the last progress leaves too.
  const quiet = toast.promise(Promise.resolve(), { id: 'upload', loading: 'Uploading' });
  toast.loading('Uploading 90%', { id: 'upload' });
  await quiet;
  assert.equal(toast.getToasts().length, 0);
});

test('of two promises with one id, the last one decides', async () => {
  toast.dismiss();
  let first, second;
  const older = toast.promise(new Promise((resolve) => (first = resolve)), {
    id: 'save',
    loading: 'Saving 1',
    success: 'Saved 1',
  });
  const newer = toast.promise(new Promise((resolve) => (second = resolve)), {
    id: 'save',
    loading: 'Saving 2',
    success: 'Saved 2',
  });
  first();
  await older;
  assert.equal(toast.getToasts()[0].title, 'Saving 2');
  second();
  await newer;
  assert.equal(toast.getToasts()[0].title, 'Saved 2');
  toast.dismiss();
});

test('dismiss without a toast closes them all, as in Sonner', () => {
  toast('One');
  assert.equal(toast.dismiss(null), 'all');
  assert.equal(toast.getToasts().length, 0);
});

test('an update keeps what it does not mention, and its place', () => {
  toast.dismiss();
  const action = { label: 'Undo', onClick() {} };
  toast.loading('Uploading', { id: 'file', description: 'file.png', duration: 9000, action });
  toast('Other', { id: 'other' });
  toast.success('Uploaded', { id: 'file' });
  const [other, file] = toast.getToasts();
  assert.equal(other.id, 'other');
  assert.deepEqual(
    [file.title, file.type, file.description, file.duration, file.action],
    ['Uploaded', 'success', 'file.png', 9000, action],
  );
  assert.equal(toast.getHistory().at(-1).description, 'file.png');
  toast.success('Done', { id: 'file', description: undefined });
  assert.equal(toast.getToasts()[1].description, undefined);
  toast.dismiss('file');
  toast('Again', { id: 'file' });
  assert.equal(toast.getToasts()[0].title, 'Again');
  assert.equal(toast.getToasts()[0].action, undefined);
  toast.dismiss();
});

test('a complete toast takes nothing from the one before and leaves nothing to the next', () => {
  toast.dismiss();
  toast('Draft', { id: 'a', description: 'Old', duration: 9000 });
  toast.success('Order', { id: 'a', className: 'card', duration: Infinity, replace: true });
  assert.equal(toast.getToasts()[0].description, undefined);
  toast.success('Paid', { id: 'a' });
  assert.equal(toast.getToasts()[0].duration, undefined);
  assert.equal(toast.getToasts()[0].className, undefined);
  toast.custom(() => 'Own', { id: 'a' });
  toast.success('Plain', { id: 'a' });
  assert.equal(toast.getToasts()[0].jsx, undefined);
  assert.notEqual(toast.getToasts()[0].unstyled, true);
  toast.dismiss();
});

test('a message from the server replaces the whole card with the same id', () => {
  toast.dismiss();
  const event = { id: 'order', type: 'info', issuedAt: Date.now(), expiresAt: Date.now() + 9000 };
  deliver({ ...event, title: 'Packing', description: 'Two items', duration: 9000 });
  deliver({ ...event, title: 'Sent' });
  const [item] = toast.getToasts();
  assert.deepEqual([item.title, item.description, item.duration], ['Sent', undefined, undefined]);
  toast.dismiss();
});

test('asking every place again changes no toast and tells no observer', () => {
  toast.dismiss();
  toast('Placed', { id: 'placed', duration: Infinity });
  const seen = [];
  const stop = toast.subscribe((kind, id) => seen.push([kind, id]));
  const before = toast.getToasts();
  refresh();
  stop();
  assert.deepEqual(seen, []);
  assert.deepEqual(toast.getToasts(), before);
  toast.dismiss('placed');
});
