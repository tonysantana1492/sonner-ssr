import test from 'node:test';
import assert from 'node:assert/strict';
import { createRealtime, memoryBroker, redisBroker } from 'sonner-ssr/realtime/server';
import { parseFrame } from 'sonner-ssr/flow';
import { createLiveReceiver } from 'sonner-ssr/live/client';
import { toast } from 'sonner-ssr/sonner';

const message = (title) => ({ type: 'success', title });
const request = (session, signal) =>
  new Request('https://app.test/api/sonner-ssr/realtime?user=bob', {
    headers: session ? { cookie: session } : {},
    signal,
  });
const authorize = (req) => req.headers.get('cookie');
const read = async (reader) => {
  const { value, done } = await reader.read();
  assert.equal(done, false);
  return new TextDecoder().decode(value);
};
const frame = async (reader) => parseFrame((await read(reader)).split('data: ')[1]);
async function connect(api, recipient, signal) {
  const res = await api.routes({ authorize }).GET(request(recipient, signal));
  assert.equal(res.status, 200);
  const reader = res.body.getReader();
  assert.equal(await read(reader), ': connected\n\n');
  return reader;
}

test('authenticated global stream isolates recipients and delivers multiple terminal messages to every active tab', async () => {
  const api = createRealtime();
  assert.equal((await api.routes({ authorize }).GET(request())).status, 401);
  const a = await connect(api, 'tenant:alice');
  const tab = await connect(api, 'tenant:alice');
  const b = await connect(api, 'tenant:bob');
  try {
    const id = await api.send('tenant:alice', message('Alice only'));
    await api.send('tenant:bob', message('Bob only'));
    await api.send('tenant:alice', message('Still connected'));
    for (const r of [a, tab]) {
      const first = await frame(r);
      assert.equal(first.id, id);
      assert.equal(first.done, true);
      assert.equal(first.notification.content[0].text, 'Alice only');
      assert.equal((await frame(r)).notification.content[0].text, 'Still connected');
    }
    assert.equal((await frame(b)).notification.content[0].text, 'Bob only');
  } finally {
    await Promise.all([a.cancel(), tab.cancel(), b.cancel()]);
  }
});

test('global updates retain identity, serialize sequences, dismiss, and reject closed updates', async () => {
  const api = createRealtime();
  const r = await connect(api, 'alice');
  try {
    const delivery = await api.start('alice', { type: 'info', title: 'Working' });
    const first = await frame(r);
    await Promise.all([
      delivery.update(message('50%')),
      delivery.update(message('90%')),
      delivery.finish(message('Ready')),
    ]);
    const receive = createLiveReceiver();
    assert.ok(receive(first));
    for (const seq of [2, 3, 4]) {
      const next = await frame(r);
      assert.equal(next.id, first.id);
      assert.equal(next.seq, seq);
      assert.ok(receive(next));
    }
    assert.equal(toast.getToasts().filter((t) => t.id === first.id).length, 1);
    assert.equal(receive(first), false);
    await assert.rejects(delivery.dismiss(), /closed/);
    const canceled = await api.start('alice', message('Cancel me'));
    await frame(r);
    await canceled.dismiss();
    const last = await frame(r);
    assert.equal(last.notification, null);
    assert.equal(last.done, true);
    toast.dismiss(first.id);
  } finally {
    await r.cancel();
  }
});

test('custom actions are rejected, invalid recipients fail, and subscriptions are cleaned after abort', async () => {
  const broker = memoryBroker();
  let active = 0;
  const api = createRealtime({
    publish: broker.publish,
    subscribe(key, listener) {
      active++;
      const stop = broker.subscribe(key, listener);
      return () => {
        active--;
        return stop();
      };
    },
  });
  const abort = new AbortController();
  const reader = await connect(api, 'alice', abort.signal);
  assert.equal(active, 1);
  await assert.rejects(api.send('', message('bad')), /recipient/);
  await assert.rejects(
    api.send('alice', {
      ...message('bad'),
      actions: [{ type: 'custom', label: 'Approve', value: 'approve', close: false }],
    }),
    /Custom actions/,
  );
  abort.abort();
  assert.equal((await reader.read()).done, true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(active, 0);
});

test('redis broker bridges different instances, scopes subscriptions and unsubscribes', async () => {
  const listeners = new Map();
  const publisher = {
    async publish(topic, value) {
      for (const fn of listeners.get(topic) ?? []) fn(value);
    },
  };
  const subscriber = {
    async subscribe(topic, listener) {
      if (!listeners.has(topic)) listeners.set(topic, new Set());
      listeners.get(topic).add(listener);
    },
    async unsubscribe(topic, listener) {
      listeners.get(topic).delete(listener);
      if (!listeners.get(topic).size) listeners.delete(topic);
    },
  };
  const broker = () =>
    redisBroker(publisher, subscriber, (error) => {
      throw error;
    });
  const sender = createRealtime(broker());
  const receiver = createRealtime(broker());
  const r = await connect(receiver, 'tenant:alice');
  await sender.send('tenant:alice', message('Across replicas'));
  assert.equal((await frame(r)).notification.content[0].text, 'Across replicas');
  await r.cancel();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(listeners.size, 0);
});

test('an abort during asynchronous broker subscription releases the eventual listener', async () => {
  let complete,
    stops = 0;
  const api = createRealtime({
    publish() {},
    subscribe() {
      return new Promise((resolve) => {
        complete = () =>
          resolve(() => {
            stops++;
          });
      });
    },
  });
  const abort = new AbortController();
  const response = await api.routes({ authorize }).GET(request('alice', abort.signal));
  assert.equal(response.status, 200);
  abort.abort();
  complete();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(stops, 1);
  assert.equal((await response.body.getReader().read()).done, true);
});
