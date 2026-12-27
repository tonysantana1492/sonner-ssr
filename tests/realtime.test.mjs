import test from 'node:test';
import assert from 'node:assert/strict';
import { createRealtime, memoryBroker, redisBroker, redisStreamsBroker, postgresBroker } from 'sonner-ssr/realtime';
import { parseFrame } from 'sonner-ssr/json';
import { toast } from 'sonner-ssr';
import { createLiveReceiver } from '../dist/live-receiver.js';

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
  assert.match(await read(reader), /: connected|event: ready/);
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
  const broker = () => redisBroker({ client: publisher, subscriber, onError: assert.fail, namespace: 'test' });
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

test('the reconnect cursor is global per recipient, coalesces progress and keeps terminal results', async () => {
  const api = createRealtime();
  const { GET } = api.routes({ authorize });
  const reader = await connect(api, 'a');
  const job = await api.notify('a').loading('Preparing');
  const cursor = (await read(reader)).split('\n')[0].slice(4);
  await reader.cancel();
  await job.progress(15);
  await job.progress(80);
  await api.notify(['a', 'a', 'b']).success('Other');
  await job.success('Ready');
  const resumed = await GET(
    new Request('https://app.test/stream', { headers: { cookie: 'a', 'last-event-id': cursor } }),
  );
  const stream = resumed.body.getReader();
  assert.match(await read(stream), /event: ready/);
  assert.equal((await frame(stream)).notification.content[0].text, 'Other');
  const last = await frame(stream);
  assert.equal(last.seq, 4);
  assert.equal(last.done, true);
  assert.equal(last.notification.content[0].text, 'Ready');
  await stream.cancel();
  const wrong = await GET(new Request('https://app.test/stream?after=' + cursor, { headers: { cookie: 'b' } }));
  const other = wrong.body.getReader();
  assert.match(await read(other), /event: reset/);
  // Nothing tells which of them this page saw, so it gets what is stored.
  assert.equal((await frame(other)).notification.content[0].text, 'Other');
  await api.notify('b').info('Next');
  assert.equal((await frame(other)).notification.content[0].text, 'Next');
  await other.cancel();
});
test('an expired cursor clears stale UI and custom tenant and session scopes stay separate', async () => {
  const api = createRealtime(memoryBroker({ limit: 2 }));
  const who = { tenantId: 'a', userId: '1', sessionKey: 'a1' };
  const { GET } = api.routes({ authorize: () => who });
  const url = 'https://app.test/stream?session=';
  assert.match(await (await GET(new Request(url + 'bad'))).text(), /revoked/);
  const reader = (await GET(new Request(url + 'a1'))).body.getReader();
  await read(reader);
  await api.notify({ tenantId: 'b', userId: '1' }).info('Wrong tenant');
  await api.notify(who).info('First');
  const event = await read(reader);
  assert.match(event, /First/);
  await reader.cancel();
  for (const n of ['Second', 'Third', 'Fourth']) await api.notify(who).info(n);
  const next = (await GET(new Request(url + 'a1&after=' + event.split('\n')[0].slice(4)))).body.getReader();
  assert.match(await read(next), /event: reset/);
  assert.match(await read(next), /Third/);
  assert.match(await read(next), /Fourth/);
  await api.invalidate(who);
  assert.match(await read(next), /event: recheck/);
  assert.equal((await next.read()).done, true);
});
test('authorized group and organization lookup, progress and rechecking a revoked session', async () => {
  const api = createRealtime(memoryBroker(), { group: () => ['user', 'user'], organization: async () => ['user'] });
  let user = 'user';
  const stream = (
    await api.routes({ authorize: () => user, revalidateMs: 1000 }).GET(request('user'))
  ).body.getReader();
  await read(stream);
  await api.notify.group('g').warning('Maintenance');
  await api.notify.organization('org').info('Update');
  assert.equal((await frame(stream)).notification.type, 'warning');
  assert.equal((await frame(stream)).notification.type, 'info');
  await assert.rejects(createRealtime().notify.group('g').info('test'), /resolver/);
  const job = await api.notify('user').loading('PDF');
  await frame(stream);
  await job.progress(42);
  assert.equal((await frame(stream)).notification.content.at(-1).value, 42);
  await assert.rejects(job.progress(101));
  await job.error('Failed');
  assert.equal((await frame(stream)).notification.type, 'error');
  user = null;
  // This request is over. The page asks again, with the cookies that it has now.
  assert.match(await read(stream), /event: recheck/);
  assert.equal((await stream.read()).done, true);
});

test('Redis Streams drains a wake-up during the initial read and unsubscribes after replay', async () => {
  const rows = [];
  let wake, topic;
  const broker = redisStreamsBroker({
    client: {
      async sendCommand([cmd, ...args]) {
        if (cmd === 'EVAL') {
          rows.push([rows.length + 1 + '-0', ['frame', args[4]]]);
          wake?.();
          return;
        }
        assert.equal(args[0], topic);
        if (cmd === 'XREVRANGE') {
          const snapshot = rows.slice(-1);
          await broker.publish('a', { id: 'report', seq: 2 });
          return snapshot;
        }
        assert.equal(cmd, 'XRANGE');
        return rows.filter(([id]) => id >= args[1]);
      },
    },
    subscriber: {
      async subscribe(key, fn) {
        topic = key;
        wake = fn;
      },
      async unsubscribe(key, fn) {
        assert.equal(key, topic);
        assert.equal(fn, wake);
        wake = undefined;
      },
    },
    namespace: 'test',
  });
  await broker.publish('a', { id: 'report', seq: 1 });
  const seen = [];
  const receive = (f, cursor) => seen.push([f.seq, cursor]);
  const off = await broker.subscribe('a', receive);
  // The first read is done. What woke it up meanwhile follows on its own.
  await new Promise(setImmediate);
  assert.deepEqual(seen, [[2, '2-0']]);
  await off();
  assert.equal(wake, undefined);
  await broker.publish('a', { id: 'report', seq: 3 });
  await broker.publish('a', { id: 'report', seq: 4 });
  const end = await broker.subscribe('a', receive, {
    after: '2-0',
    ready(id, reset) {
      assert.equal(id, '2-0');
      assert.equal(reset, false);
    },
    error: assert.fail,
  });
  assert.deepEqual(seen, [
    [2, '2-0'],
    [4, '4-0'],
  ]);
  await end();
});

test('PostgreSQL replays the latest snapshot per card and ends its connection on close', async () => {
  const calls = [],
    events = [];
  let listener;
  const broker = await postgresBroker({
    pool: {
      async query(sql, [value]) {
        if (/pg_notify/.test(sql)) {
          for (const batch of JSON.parse(value)) {
            events.push(...batch.events);
            listener({ channel: 'sonner_realtime', payload: batch.topic });
          }
        } else assert.match(sql, /SELECT events/);
        return { rows: [{ events: events.slice() }] };
      },
    },
    connect: async () => ({
      async query(sql) {
        calls.push(sql);
      },
      on(event, fn) {
        if (event === 'notification') listener = fn;
      },
      async end() {
        calls.push('end');
      },
    }),
    namespace: 'test',
  });
  await broker.publish('a', { id: 'report', seq: 1 });
  await broker.publish('a', { id: 'report', seq: 2 });
  await broker.publish('a', { id: 'report', seq: 3 });
  const seen = [];
  const off = await broker.subscribe('a', (f) => seen.push(f.seq), {
    after: events[0].cursor,
    ready() {},
    error: assert.fail,
  });
  assert.deepEqual(seen, [3]);
  await broker.publish('a', { id: 'report', seq: 4 });
  await off();
  await broker.publish('a', { id: 'report', seq: 5 });
  assert.deepEqual(seen, [3, 4]);
  await broker.close();
  assert.deepEqual(calls, ['LISTEN sonner_realtime', 'end']);
});
