import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toast } from 'sonner-ssr/sonner';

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
