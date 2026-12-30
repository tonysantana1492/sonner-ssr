import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  createRealtime,
  defineConfig,
  memoryBroker,
  redisBroker,
  redisStreamsBroker,
  postgresBroker,
  live,
} from 'sonner-ssr/realtime';
import { createDelivery, ChannelError } from 'sonner-ssr/channels';
import { connectRealtime } from '../dist/realtime-connect.js';
import { createLiveReceiver } from '../dist/live-receiver.js';
import { openStream } from '../dist/stream.js';
import { toast } from 'sonner-ssr';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const names = (events) =>
  events.map((text) => /event: (\w+)/.exec(text)?.[1] ?? /"kind":"title","text":"([^"]+)"/.exec(text)?.[1]);
const cursor = (event) => /id: (.+)/.exec(event)[1];
// Read a stream until it stays quiet, as a browser would between two connections.
async function connect(api, after) {
  const { GET } = api.routes({ authorize: () => 'u' });
  const response = await GET(new Request('https://app.test/s' + (after ? '?after=' + after : '')));
  const reader = response.body.getReader();
  const events = [];
  void (async () => {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      events.push(...new TextDecoder().decode(value).split('\n\n').filter(Boolean));
    }
  })();
  await sleep(5);
  return { events, close: () => reader.cancel() };
}

test('a quiet job keeps its card when its last update expires', async () => {
  const api = createRealtime(memoryBroker({ ttlMs: 30 }));
  const first = await connect(api);
  await api.notify('u').loading('Exporting');
  await sleep(5);
  await first.close();
  await sleep(60);
  const again = await connect(api, cursor(first.events.at(-1)));
  assert.deepEqual(names(again.events), ['ready']);
  await again.close();
});

test('a stored notification arrives although the last one the client saw has expired', async (t) => {
  // Control the clock for expiry. A busy runner can oversleep the second message's entire TTL.
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const api = createRealtime(memoryBroker({ ttlMs: 60 }));
  const first = await connect(api);
  await api.notify('u').info('Old');
  await sleep(5);
  await first.close();
  now += 45;
  await api.notify('u').success('Report ready');
  now += 30;
  const again = await connect(api, cursor(first.events.at(-1)));
  await again.close();
  assert.deepEqual(names(again.events), ['ready', 'Report ready']);
});

test('a real gap clears the cards and still delivers what is stored', async () => {
  const api = createRealtime(memoryBroker({ limit: 2 }));
  const first = await connect(api);
  await api.notify('u').info('Seen');
  await sleep(5);
  await first.close();
  for (const title of ['Lost', 'Kept one', 'Kept two']) await api.notify('u').info(title);
  const again = await connect(api, cursor(first.events.at(-1)));
  assert.deepEqual(names(again.events), ['reset', 'Kept one', 'Kept two']);
  // A connection that drops right after the reset must not skip the stored ones.
  const resumed = await connect(api, cursor(again.events[0]));
  assert.deepEqual(names(resumed.events), ['ready', 'Kept one', 'Kept two']);
  await again.close();
  await resumed.close();
});

// The commands the adapter sends, over keys that expire like those of Redis.
function redis() {
  const streams = new Map(),
    values = new Map(),
    listeners = new Map();
  let last = 0;
  const store = {
    away: false,
    streams,
    values,
    expireStreams: () => streams.clear(),
    client: {
      async sendCommand([command, ...args]) {
        if (command === 'GET') return values.get(args[0]) ?? null;
        if (command === 'EVAL') {
          const [, , key, tail, frame] = args;
          const id = ++last + '-0';
          streams.set(key, [...(streams.get(key) ?? []), [id, ['frame', frame, 'prev', values.get(tail) ?? '0']]]);
          values.set(tail, id);
          if (!store.away) for (const wake of listeners.get(key) ?? []) wake(id);
          return id;
        }
        const rows = streams.get(args[0]) ?? [];
        if (command === 'XREVRANGE') return rows.slice(-1);
        return rows.filter(([id]) => args[1] === '-' || parseInt(id) >= parseInt(args[1]));
      },
    },
    subscriber: {
      async subscribe(key, fn) {
        listeners.set(key, (listeners.get(key) ?? new Set()).add(fn));
      },
      async unsubscribe(key, fn) {
        listeners.get(key).delete(fn);
      },
    },
  };
  return store;
}
test('Redis Streams delivers the first notification after the stream expired', async () => {
  const store = redis();
  const api = createRealtime(
    redisStreamsBroker({ client: store.client, subscriber: store.subscriber, namespace: 'test' }),
  );
  const open = await connect(api);
  await api.notify('u').info('First');
  await sleep(5);
  store.expireStreams();
  await api.notify('u').success('After a quiet spell');
  await sleep(5);
  assert.deepEqual(names(open.events), ['ready', 'First', 'After a quiet spell']);
  await open.close();
  store.expireStreams();
  const again = await connect(api, cursor(open.events.at(-1)));
  assert.deepEqual(names(again.events), ['ready']);
  await again.close();
  // A page opened while the stream is empty continues from the same point.
  const fresh = await connect(api);
  await api.notify('u').info('Next');
  await sleep(5);
  assert.deepEqual(names(fresh.events), ['ready', 'Next']);
  await fresh.close();
});

test('PostgreSQL delivers the first notification after the events expired', async () => {
  let events = [],
    tail = null,
    wake;
  const broker = await postgresBroker({
    pool: {
      async query(sql, [value]) {
        if (/pg_notify/.test(sql)) {
          const [{ topic, events: added }] = JSON.parse(value);
          events.push(...added.map((event, i) => (i || !tail ? event : { ...event, prev: tail })));
          tail = events.at(-1).cursor;
          wake({ channel: 'sonner_realtime', payload: topic });
        }
        return { rows: tail ? [{ events: events.slice(), tail }] : [] };
      },
    },
    connect: async () => ({
      async query() {},
      on(event, fn) {
        if (event === 'notification') wake = fn;
      },
      async end() {},
    }),
    namespace: 'test',
  });
  const api = createRealtime(broker);
  const open = await connect(api);
  await api.notify('u').info('First');
  await sleep(5);
  events = [];
  await api.notify('u').success('After a quiet spell');
  await sleep(5);
  assert.deepEqual(names(open.events), ['ready', 'First', 'After a quiet spell']);
  await open.close();
  events = [];
  const again = await connect(api, cursor(open.events.at(-1)));
  assert.deepEqual(names(again.events), ['ready']);
  await again.close();
});

async function writes(query) {
  const batches = [];
  const connection = async () => ({ async query() {}, on() {}, async end() {} });
  const broker = await postgresBroker({
    pool: {
      async query(_, [value]) {
        const batch = JSON.parse(value);
        batches.push(batch);
        await query?.(batch, value);
        return { rows: [] };
      },
    },
    connect: connection,
    namespace: 'test',
  });
  return { broker, batches };
}
test('PostgreSQL writes a whole group in a few transactions', async () => {
  const { broker, batches } = await writes(() => sleep(1));
  const api = createRealtime(broker, { group: () => Array.from({ length: 1200 }, (_, i) => 'u' + i) });
  await api.notify.group('g').info('Hello');
  assert.ok(batches.length <= 4, batches.length + ' transactions');
  assert.equal(new Set(batches.flat().map((x) => x.topic)).size, 1200);
  // The path that also sends emails uses the same batches.
  batches.length = 0;
  const { notify } = defineConfig({
    auth: () => null,
    broker,
    group: () => Array.from({ length: 1200 }, (_, i) => 'u' + i),
    delivery: createDelivery({ defaults: ['realtime', 'email'], resolve: () => ({ email: null }) }),
  });
  await notify.group('g').info('Hello');
  assert.ok(batches.length <= 4, batches.length + ' transactions');
});
test('PostgreSQL keeps the order of a recipient and links the updates of one batch', async () => {
  const { broker, batches } = await writes(() => sleep(1));
  await Promise.all(Array.from({ length: 150 }, (_, seq) => broker.publish('a', { id: 'report', seq })));
  const events = batches.flat().flatMap((x) => x.events);
  assert.deepEqual(
    events.map((x) => x.frame.seq),
    Array.from({ length: 150 }, (_, seq) => seq),
  );
  for (const [{ events: rows }] of batches) {
    assert.ok(rows.length <= 64);
    rows.forEach((row, i) => {
      assert.equal(row.prev, rows[i - 1]?.cursor);
    });
  }
});
test('PostgreSQL rejects only the update it cannot store', async () => {
  const { broker, batches } = await writes((_, value) => {
    // Such as a value that a trigger of the application refuses.
    // The value also has random ids, where the letters alone can appear.
    if (value.includes('"id":"bad"')) throw Object.assign(Error('unsupported Unicode escape'), { code: '22P05' });
  });
  const results = await Promise.allSettled(
    ['fine', 'bad', 'also fine'].map((id, i) => broker.publish('u' + i, { id, seq: 1 })),
  );
  assert.deepEqual(
    results.map((x) => x.status),
    ['fulfilled', 'rejected', 'fulfilled'],
  );
  assert.equal(batches.length, 4);
});
test('PostgreSQL reports a lost connection to everyone without repeating the write', async () => {
  let down = true;
  const { broker, batches } = await writes(() => {
    if (down) throw Error('connection terminated');
  });
  const results = await Promise.allSettled(['a', 'b'].map((key) => broker.publish(key, { id: 'x', seq: 1 })));
  assert.ok(results.every((x) => x.status === 'rejected'));
  assert.equal(batches.length, 1);
  down = false;
  await broker.publish('a', { id: 'x', seq: 2 });
  assert.equal(batches.length, 2);
});

test('a planned rotation asks the browser to come back at once', async () => {
  const { GET } = createRealtime().routes({ authorize: () => 'u', maxConnectionMs: 1000 });
  const text = await (await GET(new Request('https://app.test/s'))).text();
  const [initial, last] = [...text.matchAll(/^retry: (\d+)$/gm)].map((m) => Number(m[1]));
  // An unexpected end keeps the normal delay, so an outage does not get a burst of requests.
  assert.ok(initial >= 2000);
  assert.ok(last <= 500);
});

test('the server announces a rotation before it closes, even without a journal', async () => {
  const listeners = new Set();
  const api = createRealtime({
    publish(_, frame) {
      for (const fn of listeners) fn(frame);
    },
    subscribe(_, fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  });
  const { GET } = api.routes({ authorize: () => 'u', maxConnectionMs: 1000 });
  const reader = (await GET(new Request('https://app.test/s'))).body.getReader();
  const read = async () => new TextDecoder().decode((await reader.read()).value);
  assert.match(await read(), /event: ready/);
  assert.match(await read(), /event: rotate/);
  // The old connection still works while the page opens the next one.
  await api.notify('u').info('During the change');
  assert.match(await read(), /During the change/);
  await reader.cancel();
});

// The client needs a page. Give it one for the length of a test.
function browser(t) {
  const sources = [];
  class EventSource extends EventTarget {
    readyState = 0;
    constructor(url) {
      super();
      this.url = String(url);
      sources.push(this);
    }
    open() {
      this.readyState = 1;
      this.onopen?.();
    }
    fail() {
      this.readyState = 2;
      this.onerror?.({});
    }
    close() {
      this.readyState = 2;
    }
    say(type, data = '1', lastEventId = '') {
      if (this.readyState === 2) return;
      const event = Object.assign(new Event(type), { data, lastEventId });
      if (type === 'message') this.onmessage(event);
      else this.dispatchEvent(event);
    }
  }
  const page = Object.assign(new EventTarget(), {
    // Reduced motion removes a dismissed card at once.
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
  });
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible', hidden: false });
  const values = { window: page, document, location: new URL('https://app.test/'), EventSource };
  for (const [key, value] of Object.entries(values)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : Reflect.deleteProperty(globalThis, key)));
  }
  return { sources, window: page, document };
}
test('a page that was connected keeps trying after a long outage and returns at once when online', (t) => {
  const { sources, window, document } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stop = connectRealtime();
  sources[0].open();
  sources[0].fail();
  for (let i = 0; i < 60; i++) {
    t.mock.timers.tick(45_000);
    assert.equal(sources.length, i + 2, 'attempt ' + i);
    sources.at(-1).fail();
  }
  const { length } = sources;
  window.dispatchEvent(new Event('online'));
  assert.equal(sources.length, length + 1);
  sources.at(-1).fail();
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(sources.length, length + 2);
  // A second signal does not open a second stream.
  window.dispatchEvent(new Event('online'));
  assert.equal(sources.length, length + 2);
  stop();
  window.dispatchEvent(new Event('online'));
  assert.equal(sources.length, length + 2);
});
test('an address that never worked still gets a few tries only', (t) => {
  const { sources } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stop = connectRealtime();
  for (let i = 0; i < 10; i++) {
    sources.at(-1).fail();
    t.mock.timers.tick(45_000);
  }
  assert.equal(sources.length, 5);
  stop();
});
test('the tab that serves the others keeps trying even if its first stream fails', async (t) => {
  const { sources } = browser(t);
  const navigator = { locks: { request: (_, __, run) => run() } };
  const accepted = async () => new Response(null, { status: 204, headers: { 'X-Sonner-Session': 'ok' } });
  for (const [key, value] of Object.entries({ navigator, fetch: accepted })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    // Node 20 has no navigator.
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]));
  }
  const stop = connectRealtime(undefined, undefined, 'login-1');
  try {
    await sleep(20);
    assert.equal(sources.length, 1);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    for (let i = 0; i < 10; i++) {
      sources.at(-1).fail();
      t.mock.timers.tick(45_000);
    }
    assert.equal(sources.length, 11);
  } finally {
    stop();
  }
});
const card = (id, title) =>
  JSON.stringify({
    id,
    seq: 1,
    state: 'message',
    sentAt: 1,
    done: true,
    notification: { version: 1, type: 'info', content: [{ kind: 'title', text: title }] },
  });
function rotating(t) {
  const { sources, window } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const errors = [],
    frames = [];
  window.addEventListener('sonner-ssr:frame', (e) => frames.push(e.detail.id));
  const stop = connectRealtime(undefined, (e) => errors.push(e));
  sources[0].open();
  sources[0].say('ready');
  sources[0].say('rotate');
  return { sources, errors, frames, stop };
}
test('a rotation opens the next stream first and shows each message once', (t) => {
  const { sources, errors, frames, stop } = rotating(t);
  assert.equal(sources.length, 2);
  sources[0].say('message', card('a', 'Before'));
  sources[1].open();
  sources[1].say('ready');
  // One message can come through both, or still be on its way through the old one.
  sources[1].say('message', card('b', 'Both'));
  sources[0].say('message', card('b', 'Both'));
  sources[0].say('message', card('c', 'Late'));
  assert.deepEqual(frames, ['a', 'b', 'c']);
  t.mock.timers.tick(2000);
  assert.equal(sources[0].readyState, 2);
  assert.equal(sources[1].readyState, 1);
  sources[1].say('message', card('d', 'After'));
  assert.deepEqual(frames, ['a', 'b', 'c', 'd']);
  assert.equal(sources.length, 2);
  assert.deepEqual(errors, []);
  sources[1].say('rotate');
  assert.equal(sources.length, 3);
  stop();
  assert.ok(sources.every((x) => x.readyState === 2));
});
test('a rotation that cannot open the next stream keeps the current one', (t) => {
  const { sources, frames, stop } = rotating(t);
  sources[1].fail();
  sources[0].say('message', card('a', 'Still here'));
  assert.deepEqual(frames, ['a']);
  sources[0].fail();
  t.mock.timers.tick(2000);
  assert.equal(sources.length, 3);
  stop();
});
test('the next stream takes over if the old one ends before it is ready', (t) => {
  const { sources, errors, frames, stop } = rotating(t);
  sources[0].fail();
  t.mock.timers.tick(45_000);
  assert.equal(sources.length, 2);
  sources[1].open();
  sources[1].say('message', card('a', 'Arrived'));
  assert.deepEqual(frames, ['a']);
  assert.deepEqual(errors, []);
  // It is now the only one, so its own failure is a real outage.
  sources[1].fail();
  t.mock.timers.tick(2000);
  assert.equal(sources.length, 3);
  assert.equal(errors.length, 1);
  stop();
});
test('a card that is still open outlives hundreds of finished ones', (t) => {
  const { sources } = browser(t);
  const stop = connectRealtime();
  const show = (id, title) => sources[0].say('message', card(id, title));
  show('open-card', 'Still open');
  for (let i = 0; i < 300; i++) {
    show('short-' + i, 'Short');
    toast.dismiss('short-' + i);
  }
  assert.ok(toast.getToasts().some((x) => x.id === 'open-card'));
  stop();
  assert.ok(!toast.getToasts().some((x) => x.id === 'open-card'));
});

function group(size, options, publish) {
  return defineConfig({
    auth: () => null,
    group: () => Array.from({ length: size }, (_, i) => 'u' + i),
    broker: { publish, subscribe: () => () => {} },
    ...(options && { delivery: createDelivery(options) }),
  });
}
test('a slow email does not hold back the message in the app', async () => {
  const got = new Set();
  let release;
  const slow = new Promise((resolve) => {
    release = resolve;
  });
  const { notify } = group(100, { defaults: ['realtime', 'email'], resolve: () => ({ email: () => slow }) }, (key) =>
    got.add(key),
  );
  const sent = notify.group('g').success('Ready');
  await sleep(10);
  assert.equal(got.size, 100);
  release();
  await sent;
});
test('a provider that never answers fails alone and does not stop the others', { timeout: 3000 }, async () => {
  const mails = [];
  const { notify } = group(
    40,
    {
      defaults: ['email'],
      timeoutMs: 20,
      resolve: (user) => ({ email: () => (user === 'u0' ? new Promise(() => {}) : mails.push(user)) }),
    },
    () => {},
  );
  await assert.rejects(notify.group('g').info('News'), (e) => {
    assert.deepEqual(
      e.errors.map((x) => [x.recipient, x.channel]),
      [['u0', 'email']],
    );
    assert.match(e.errors[0].cause.message, /timed out/i);
    return true;
  });
  assert.equal(mails.length, 39);
});
test('a failed final update can be repeated in the browser without a second email', async () => {
  const mails = [],
    frames = [];
  let down = false;
  const { notify } = group(
    1,
    { defaults: ['realtime', 'email'], resolve: () => ({ email: (m) => mails.push(m.title) }) },
    (_, frame) => {
      if (down) throw Error('offline');
      frames.push(frame);
    },
  );
  const job = await notify('u').loading('Exporting');
  down = true;
  await assert.rejects(job.success('Ready'), AggregateError);
  await assert.rejects(job.success('Ready'));
  down = false;
  await assert.rejects(job.progress(50), /closed/);
  await job.success('Ready');
  assert.deepEqual(mails, ['Ready']);
  assert.equal(frames.length, 2);
  assert.equal(frames[1].id, frames[0].id);
  assert.equal(frames[1].done, true);
  assert.ok(frames[1].seq > frames[0].seq);
  await assert.rejects(job.dismiss(), /closed/);
});
test('one failed recipient does not stop the rest of the group and is named in the error', async () => {
  const got = new Set();
  const { notify } = group(200, undefined, async (key) => {
    if (key === 'u:u5') throw Error('offline');
    got.add(key);
  });
  await assert.rejects(notify.group('g').warning('Maintenance'), (e) => {
    assert.ok(e instanceof AggregateError);
    assert.ok(e.errors[0] instanceof ChannelError);
    assert.deepEqual(
      e.errors.map((x) => [x.recipient, x.channel, x.cause.message]),
      [['u5', 'realtime', 'offline']],
    );
    return true;
  });
  assert.equal(got.size, 199);
});
test('a job that cannot start for everyone leaves no loading card behind', async () => {
  const last = new Map();
  const { notify } = group(3, undefined, (key, frame) => {
    if (key === 'u:u1') throw Error('offline');
    last.set(key, frame);
  });
  await assert.rejects(notify.group('g').loading('Exporting'), AggregateError);
  assert.deepEqual(
    [...last.values()].map((f) => [f.done, f.notification]),
    [
      [true, null],
      [true, null],
    ],
  );
});

test('PostgreSQL listens again after it loses the connection, and delivers what was stored meanwhile', async () => {
  const topics = new Map(),
    connections = [],
    errors = [];
  let refuse = 1;
  const broker = await postgresBroker({
    pool: {
      async query(sql, [value]) {
        if (!/pg_notify/.test(sql)) return { rows: topics.has(value) ? [{ events: topics.get(value).slice() }] : [] };
        for (const { topic, events } of JSON.parse(value)) {
          topics.set(topic, [...(topics.get(topic) ?? []), ...events]);
          connections.at(-1)?.emit('notification', { channel: 'sonner_realtime', payload: topic });
        }
        return { rows: [] };
      },
    },
    connect: async () => {
      // The database needs a moment to come back.
      if (connections.length && refuse-- > 0) throw Error('starting up');
      const connection = Object.assign(new EventEmitter(), {
        query: async (sql) => assert.equal(sql, 'LISTEN sonner_realtime'),
        end: async () => {
          connection.ended = true;
        },
      });
      connections.push(connection);
      return connection;
    },
    namespace: 'default',
    onError: (error) => errors.push(error.message),
  });
  const seen = [];
  await broker.subscribe('a', (frame) => seen.push(frame.seq), { ready() {}, error: assert.fail });
  await broker.publish('a', { id: 'report', seq: 1 });
  await sleep(5);
  const [lost] = connections;
  lost.removeAllListeners('notification');
  // node-postgres reports a lost connection twice.
  lost.emit('error', Error('terminated'));
  lost.emit('end');
  await broker.publish('a', { id: 'report', seq: 2 });
  assert.deepEqual(seen, [1]);
  await sleep(600);
  assert.equal(connections.length, 2);
  assert.deepEqual(seen, [1, 2]);
  await broker.publish('a', { id: 'report', seq: 3 });
  await sleep(5);
  assert.deepEqual(seen, [1, 2, 3]);
  assert.deepEqual(errors, ['terminated', 'starting up']);
  await broker.close();
  connections[1].emit('end');
  await sleep(250);
  assert.equal(connections[1].ended, true);
  assert.equal(connections.length, 2);
});
test('Redis Streams delivers what was stored while the subscriber was away', async () => {
  const store = redis();
  const subscriber = Object.assign(new EventEmitter(), store.subscriber);
  const api = createRealtime(redisStreamsBroker({ client: store.client, subscriber, namespace: 'test' }));
  const open = await connect(api);
  store.away = true;
  await api.notify('u').info('Sent during the cut');
  await sleep(5);
  assert.deepEqual(names(open.events), ['ready']);
  store.away = false;
  // node-redis emits this once it has subscribed again.
  subscriber.emit('ready');
  await sleep(5);
  assert.deepEqual(names(open.events), ['ready', 'Sent during the cut']);
  await open.close();
});

test('PostgreSQL stores text that its JSON cannot hold', async () => {
  const { broker, batches } = await writes();
  const title = 'a\0b\ud83dc 😀';
  await broker.publish('a', { id: 'x', seq: 1, title });
  assert.equal(batches[0][0].events[0].frame.title, 'ab\ufffdc 😀');
});
test('an old invalidation does not close a session that began after it', async () => {
  const api = createRealtime();
  const first = await connect(api);
  await api.notify('u').info('Before');
  await sleep(5);
  await first.close();
  await api.invalidate('u');
  await api.notify('u').info('After');
  let signedIn = true;
  const { GET } = api.routes({ authorize: () => signedIn && 'u' });
  const open = async () => {
    const response = await GET(new Request('https://app.test/s?after=' + cursor(first.events.at(-1))));
    const reader = response.body.getReader();
    let text = '';
    void (async () => {
      for (let next = await reader.read(); !next.done; next = await reader.read())
        text += new TextDecoder().decode(next.value);
    })();
    await sleep(10);
    await reader.cancel();
    return text;
  };
  assert.match(await open(), /"After"/);
  assert.doesNotMatch(await open(), /event: revoked/);
  // One that is still valid counts at once.
  const live = await connect(api);
  await api.invalidate('u');
  await sleep(5);
  assert.deepEqual(names(live.events).slice(-1), ['recheck']);
  signedIn = false;
});
test('a stream ends when auth stops answering, and a recipient cannot lose its tenant by mistake', async () => {
  const errors = [];
  const api = createRealtime();
  let answer = async () => 'u';
  const { GET } = api.routes({ authorize: () => answer(), revalidateMs: 1000, onError: (e) => errors.push(e.message) });
  const reader = (await GET(new Request('https://app.test/s'))).body.getReader();
  await reader.read();
  answer = () => new Promise(() => {});
  let ended = false;
  void (async () => {
    while (!(await reader.read()).done);
    ended = true;
  })();
  await sleep(2100);
  assert.equal(ended, true);
  assert.deepEqual(errors, ['auth did not answer within revalidateMs']);
  await assert.rejects(async () => api.notify({ tenantId: undefined, userId: '1' }).info('Hi'), /tenantId/);
  // Next.js can answer HEAD with this handler, and never read its body.
  answer = async () => 'u';
  assert.equal((await GET(new Request('https://app.test/s', { method: 'HEAD' }))).body, null);
});
test('a reader that stalls does not pile up large cards in memory', async () => {
  const api = createRealtime();
  const { GET } = api.routes({ authorize: () => 'u' });
  const response = await GET(new Request('https://app.test/s'));
  await sleep(5);
  const text = 'x'.repeat(230);
  const content = [
    { kind: 'title', text: 'Big' },
    ...Array.from({ length: 40 }, () => ({ kind: 'description', text })),
  ];
  for (let i = 0; i < 400; i++)
    await api.publish('u', {
      id: 'c' + i,
      seq: 1,
      state: 'message',
      sentAt: 1,
      done: true,
      notification: { version: 1, type: 'info', content },
    });
  let bytes = 0;
  for await (const chunk of response.body) bytes += chunk.length;
  assert.ok(bytes > 2 ** 21 && bytes < 2 ** 21 + 40_000, bytes + ' bytes');
});

test('a page whose first token expired comes back with the one that it has now', async () => {
  const api = createRealtime();
  const tokens = new Set(['old']);
  const { GET } = api.routes({
    authorize: (request) => tokens.has(request.headers.get('cookie')) && 'u',
    revalidateMs: 1000,
  });
  const open = async (cookie, query = '') =>
    (await GET(new Request('https://app.test/s' + query, { headers: { cookie } }))).body?.getReader();
  const read = async (reader) => new TextDecoder().decode((await reader.read()).value);
  const reader = await open('old');
  const after = cursor(await read(reader));
  tokens.clear();
  tokens.add('new');
  let last = '';
  for (let next = await reader.read(); !next.done; next = await reader.read())
    last += new TextDecoder().decode(next.value);
  assert.match(last, /event: recheck/);
  assert.doesNotMatch(last, /revoked/);
  await api.notify('u').info('Meanwhile');
  const back = await open('new', '?renew=1&after=' + after);
  assert.match(await read(back), /event: ready/);
  assert.match(await read(back), /Meanwhile/);
  await back.cancel();
  // Without a journal there is no cursor, and a page without a session has to know it too.
  assert.match(await read(await open('none', '?renew=1')), /event: revoked/);
});
test('the page asks again at once when the server doubts its session', (t) => {
  const { sources, frames, stop } = rotating(t);
  sources[1].fail();
  sources[0].say('message', card('a', 'Before'), '1-7');
  sources[0].say('recheck');
  assert.equal(sources[0].readyState, 2);
  assert.equal(sources.length, 3);
  const { searchParams } = new URL(sources[2].url);
  assert.equal(searchParams.get('renew'), '1');
  assert.equal(searchParams.get('after'), '1-7');
  // The network can fail in between. The question stays until there is an answer.
  sources[2].fail();
  t.mock.timers.tick(45_000);
  assert.equal(new URL(sources[3].url).searchParams.get('renew'), '1');
  sources[3].open();
  sources[3].say('ready');
  sources[3].say('message', card('b', 'After'));
  assert.deepEqual(frames, ['a', 'b']);
  sources[3].say('rotate');
  assert.equal(new URL(sources[4].url).searchParams.has('renew'), false);
  stop();
});
test('a broker that is down gets the normal delay, also after a rotation', async () => {
  const api = createRealtime({
    publish() {},
    subscribe() {
      throw Error('ECONNREFUSED');
    },
  });
  const { GET } = api.routes({ authorize: () => 'u', onError() {} });
  const text = await (await GET(new Request('https://app.test/s'))).text();
  assert.ok(Number(/^retry: (\d+)$/m.exec(text)?.[1]) >= 2000);
});

test('two applications cannot share the keys of a broker by mistake', async () => {
  const store = redis();
  assert.throws(() => redisStreamsBroker({ client: store.client, subscriber: store.subscriber }), /namespace/);
  assert.throws(() => redisBroker({ client: store.client, subscriber: store.subscriber }), /namespace/);
  await assert.rejects(postgresBroker({ pool: {}, connect: () => assert.fail() }), /namespace/);
});
test('a page without a journal learns that its session is over', (t) => {
  const { sources } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stop = connectRealtime();
  sources[0].open();
  sources[0].say('ready');
  // The browser comes back by itself with the first address, and gets 401.
  sources[0].fail();
  t.mock.timers.tick(45_000);
  assert.equal(new URL(sources[1].url).searchParams.get('renew'), '1');
  sources[1].open();
  sources[1].say('revoked');
  t.mock.timers.tick(45_000);
  assert.equal(sources.length, 2);
  stop();
});
test('the server says how often it speaks, and does it', async () => {
  const api = createRealtime();
  const { GET } = api.routes({ authorize: () => 'u', revalidateMs: 1000 });
  const reader = (await GET(new Request('https://app.test/s'))).body.getReader();
  const read = async () => new TextDecoder().decode((await reader.read()).value);
  assert.match(await read(), /event: ready\ndata: 1000\n/);
  assert.match(await read(), /event: ping\ndata: 1000\n/);
  await reader.cancel();
});
test('a connection that goes silent is replaced', (t) => {
  const { sources, frames, stop } = rotating(t);
  sources[1].fail();
  sources[0].say('ping', '15000');
  t.mock.timers.tick(20_000);
  sources[0].say('ping', '15000');
  t.mock.timers.tick(20_000);
  // A message is a sign of life too.
  sources[0].say('message', card('a', 'Here'), '1-7');
  t.mock.timers.tick(30_000);
  assert.equal(sources.length, 2);
  t.mock.timers.tick(15_000);
  assert.equal(sources[0].readyState, 2);
  assert.equal(sources.length, 3);
  assert.equal(new URL(sources[2].url).searchParams.get('after'), '1-7');
  sources[2].open();
  sources[2].say('ready', '15000');
  sources[2].say('message', card('b', 'Back'));
  assert.deepEqual(frames, ['a', 'b']);
  stop();
  t.mock.timers.tick(120_000);
  assert.equal(sources.length, 3);
});
test('a page that gets its network back does not trust the old connection', (t) => {
  const { sources, window } = browser(t);
  const stop = connectRealtime();
  sources[0].open();
  sources[0].say('ready');
  window.dispatchEvent(new Event('online'));
  assert.equal(sources[0].readyState, 2);
  assert.equal(sources.length, 2);
  stop();
});

test('an invalidation does not take the cards of a device that is still signed in', async () => {
  const api = createRealtime(memoryBroker({ ttlMs: 60 }));
  const first = await connect(api);
  await api.notify('u').loading('Exporting');
  await sleep(5);
  const seen = cursor(first.events.at(-1));
  await api.invalidate('u');
  await sleep(5);
  // The page asks again, and is told where it stands now.
  const second = await connect(api, seen);
  assert.deepEqual(names(second.events).slice(0, 2), ['ready', 'ready']);
  const now = cursor(second.events[1]);
  assert.notEqual(now, seen);
  await second.close();
  await sleep(80);
  const third = await connect(api, now);
  assert.deepEqual(names(third.events), ['ready']);
  await third.close();
});
test('the text of an error can be empty or very long', async () => {
  const api = createRealtime();
  const page = await connect(api);
  const { notify } = api;
  const job = await notify('u').loading('');
  await job.error('x'.repeat(5000));
  await (await notify('u').loading('Exporting')).error('');
  for (const kind of ['success', 'info', 'warning', 'error']) await notify('u')[kind]('  ');
  await sleep(5);
  const titles = names(page.events).slice(1);
  assert.deepEqual(titles, [
    'Loading',
    'x'.repeat(479) + '…',
    'Exporting',
    'Error',
    'Success',
    'Info',
    'Warning',
    'Error',
  ]);
  await page.close();
  for (const text of ['', 'x'.repeat(5000)]) {
    const job = live(text);
    job.error(text);
    assert.equal(job.snapshot().done, true);
  }
  // A document that the application writes itself is still checked.
  await assert.rejects(notify('u').send({ type: 'info', title: '' }), /text/);
});
test('a next connection that never speaks is replaced too', (t) => {
  const { sources, stop } = rotating(t);
  sources[1].fail();
  sources[0].say('ping', '15000');
  sources[0].say('recheck');
  assert.equal(sources.length, 3);
  t.mock.timers.tick(45_000);
  assert.equal(sources[2].readyState, 2);
  assert.equal(sources.length, 4);
  stop();
  t.mock.timers.tick(120_000);
  assert.equal(sources.length, 4);
});
test('one update that nobody can read is refused, and never cuts a person off', async () => {
  const api = createRealtime(memoryBroker());
  const page = await connect(api);
  const job = await api.notify('u').loading('Exporting');
  for (const percent of [undefined, null, '', Number.NaN, 200]) await assert.rejects(job.progress(percent), TypeError);
  await job.progress(40);
  await assert.rejects(api.notify('u').send({ type: 'info', title: '\0\0' }), TypeError);
  await api.notify('u').success('\0');
  await page.close();
  // One that another program wrote, or another version of this one.
  const stored = memoryBroker();
  const errors = [];
  const reader = createRealtime(stored).routes({ authorize: () => 'u', onError: (e) => errors.push(e) });
  const response = await reader.GET(new Request('https://app.test/s'));
  const events = [];
  const stream = response.body.getReader();
  void (async () => {
    for (;;) {
      const { value, done } = await stream.read();
      if (done) return;
      events.push(...new TextDecoder().decode(value).split('\n\n').filter(Boolean));
    }
  })();
  stored.publish('u:u', { id: 'x', seq: 1, state: 'message', sentAt: 1, done: false });
  await createRealtime(stored).notify('u').success('Still here');
  await sleep(5);
  assert.equal(names(events).at(-1), 'Still here');
  assert.equal(errors.length, 1);
  await stream.cancel();
});
test('the next person on the same page does not see the cards of the one before', async (t) => {
  let owner = 'ana';
  const api = createRealtime({ publish() {}, subscribe: () => () => {} });
  const ready = async () => {
    const { GET } = api.routes({ authorize: () => owner });
    const reader = (await GET(new Request('https://app.test/s'))).body.getReader();
    const text = new TextDecoder().decode((await reader.read()).value);
    await reader.cancel();
    return Array.from(text.matchAll(/^data: (.*)$/gm), (line) => line[1]).join('\n');
  };
  const ana = await ready();
  assert.equal(await ready(), ana);
  owner = { tenantId: 'a', userId: 'ana' };
  assert.notEqual(await ready(), ana);
  owner = 'bob';
  const bob = await ready();
  assert.notEqual(bob, ana);
  assert.ok(!ana.includes('ana'));
  const { sources } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stop = connectRealtime();
  const next = (data) => {
    sources.at(-1).open();
    sources.at(-1).say('ready', data);
  };
  next(ana);
  sources[0].say('message', card('salary', 'Salary of Ana'));
  const shown = () => toast.getToasts().filter((item) => item.id === 'salary').length;
  assert.equal(shown(), 1);
  sources[0].say('recheck');
  next(ana);
  assert.equal(shown(), 1);
  sources[1].say('recheck');
  next(bob);
  assert.equal(shown(), 0);
  stop();
});
test('a rotation that finds another person drops the old stream at once', (t) => {
  const { sources, frames, stop } = rotating(t);
  sources[0].say('ready', '15000\nana');
  sources[1].open();
  sources[1].say('ready', '15000\nbob');
  sources[0].say('message', card('late', 'Late for Ana'));
  assert.deepEqual(frames, []);
  stop();
});
test('a stream checks its session while updates never stop', async () => {
  let wake,
    n = 0,
    signedIn = true;
  const rows = [];
  const add = () => {
    const cursor = 'c' + ++n;
    const frame = { ...JSON.parse(card('job', 'Step ' + n)), seq: n, done: false };
    rows.push({ cursor, prev: rows.at(-1)?.cursor ?? null, frame });
    if (rows.length > 64) rows.shift();
    wake?.({ channel: 'sonner_realtime', payload: topic });
  };
  let topic;
  const broker = await postgresBroker({
    pool: {
      async query(_, [key]) {
        topic = key;
        const events = [...rows];
        await sleep(20);
        return { rows: [{ events, tail: events.at(-1)?.cursor }] };
      },
    },
    connect: async () => ({
      query: async () => {},
      end: async () => {},
      on(type, fn) {
        if (type === 'notification') wake = fn;
      },
    }),
    namespace: 'test',
  });
  add();
  const busy = setInterval(add, 5);
  const { GET } = createRealtime(broker).routes({ authorize: () => signedIn && 'u', revalidateMs: 1000 });
  const reader = (await GET(new Request('https://app.test/s'))).body.getReader();
  signedIn = false;
  const started = Date.now();
  let text = '';
  while (!text.includes('recheck') && Date.now() - started < 3000)
    text += new TextDecoder().decode((await reader.read()).value);
  clearInterval(busy);
  await reader.cancel();
  await broker.close();
  assert.match(text, /recheck/);
});
test('a page opened during an outage connects when the person comes back to it', (t) => {
  const { sources, document } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const stop = connectRealtime();
  for (let i = 0; i < 10; i++) {
    sources.at(-1).fail();
    t.mock.timers.tick(45_000);
  }
  assert.equal(sources.length, 5);
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(sources.length, 6);
  // It still does not work, and nothing insists.
  sources.at(-1).fail();
  t.mock.timers.tick(45_000);
  assert.equal(sources.length, 6);
  document.dispatchEvent(new Event('visibilitychange'));
  sources.at(-1).open();
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(sources.length, 7);
  stop();
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(sources.length, 7);
});
test('the stream of a job recovers from a silent connection and from an outage at its start', async (t) => {
  const { sources, window } = browser(t);
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const job = live('Exporting');
  const reader = job.stream().body.getReader();
  await reader.read();
  t.mock.timers.tick(15_000);
  assert.match(new TextDecoder().decode((await reader.read()).value), /event: ping\ndata: 15000\n/);
  await reader.cancel();
  const stop = openStream('/job', { message() {}, error() {} });
  for (let i = 0; i < 10; i++) {
    sources.at(-1).fail();
    t.mock.timers.tick(45_000);
  }
  assert.equal(sources.length, 5);
  window.dispatchEvent(new Event('online'));
  assert.equal(sources.length, 6);
  sources[5].open();
  // A server that says nothing about its pace is left alone.
  t.mock.timers.tick(600_000);
  assert.equal(sources.length, 6);
  sources[5].say('ping', '15000');
  t.mock.timers.tick(30_000);
  assert.equal(sources.length, 6);
  t.mock.timers.tick(15_000);
  assert.equal(sources.length, 7);
  assert.equal(sources[5].readyState, 2);
  stop();
  window.dispatchEvent(new Event('online'));
  t.mock.timers.tick(600_000);
  assert.equal(sources.length, 7);
});
test('a card that someone closed stays closed however many others arrive', (t) => {
  browser(t);
  const receive = createLiveReceiver();
  const tick = (id, seq) => receive({ ...JSON.parse(card(id, 'Step')), seq, done: false });
  tick('job', 1);
  toast.dismiss('job');
  for (let i = 0; i < 600; i++) {
    tick('other' + i, 1);
    if (i % 100 === 0) tick('job', 2 + i);
  }
  tick('job', 1000);
  assert.equal(toast.getToasts().filter((item) => item.id === 'job').length, 0);
  toast.dismiss();
});
test('a broker with an impossible concurrency still delivers', async () => {
  for (const concurrency of [0, -1, 0.5, Number.NaN, Infinity]) {
    const seen = [];
    await createRealtime({ concurrency, publish: (key) => void seen.push(key), subscribe: () => () => {} })
      .notify(['a', 'b', 'c'])
      .success('Hi');
    assert.equal(seen.length, 3, String(concurrency));
  }
});
test('PostgreSQL that is down when the server starts is tried again', async () => {
  const errors = [];
  let attempts = 0,
    wake;
  const events = [];
  const broker = await postgresBroker({
    pool: {
      async query(sql, [value]) {
        if (!/pg_notify/.test(sql)) return { rows: events.length ? [{ events: events.slice() }] : [] };
        for (const { topic, events: added } of JSON.parse(value)) {
          events.push(...added);
          wake?.({ channel: 'sonner_realtime', payload: topic });
        }
        return { rows: [] };
      },
    },
    connect: async () => {
      if (++attempts < 3) throw Error('starting up');
      return {
        async query() {},
        on(name, listener) {
          if (name === 'notification') wake = listener;
        },
        async end() {},
      };
    },
    namespace: 'default',
    onError: (error) => errors.push(error.message),
  });
  const seen = [];
  await broker.subscribe('a', (frame) => seen.push(frame.seq), { ready() {}, error: assert.fail });
  await broker.publish('a', { id: 'report', seq: 1 });
  assert.deepEqual(seen, []);
  await sleep(600);
  assert.deepEqual([attempts, seen, errors], [3, [1], ['starting up']]);
  await broker.close();

  // Closing stops the attempts.
  let more = 0;
  const closed = await postgresBroker({
    pool: {},
    connect: async () => Promise.reject(Error('down ' + ++more)),
    namespace: 'default',
    onError: () => {},
  });
  await closed.close();
  await sleep(250);
  assert.equal(more, 1);
});
test('a result that is refused leaves the job open for another one', async () => {
  const sent = [];
  const api = createRealtime(undefined, {
    delivery: createDelivery({
      defaults: ['realtime', 'email'],
      resolve: () => ({ email: async (payload) => void sent.push(payload) }),
    }),
  });
  const job = await api.notify('u').loading('Working');
  await assert.rejects(job.finish({ type: 'success', title: 'Done', description: '\0' }), TypeError);
  await job.error('Failed');
  assert.equal(sent.length, 1);
});

test('Redis Streams sends what is stored when the page saw a message that Redis lost', async () => {
  const store = redis();
  const api = createRealtime(
    redisStreamsBroker({ client: store.client, subscriber: store.subscriber, namespace: 'test' }),
  );
  const first = await connect(api);
  await api.notify('u').loading('Exporting');
  await api.notify('u').info('Seen');
  await sleep(5);
  await first.close();
  // A replica that lagged behind takes over without the last write.
  for (const [key, rows] of store.streams) {
    rows.pop();
    store.values.set('{' + key + '}:last', rows.at(-1)[0]);
  }
  const again = await connect(api, cursor(first.events.at(-1)));
  assert.deepEqual(names(again.events), ['reset', 'Exporting']);
  await again.close();
});

test('an entry that nobody can read does not stop the ones after it', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const store = redis();
  const api = createRealtime(
    redisStreamsBroker({ client: store.client, subscriber: store.subscriber, namespace: 'test' }),
  );
  const first = await connect(api);
  await api.notify('u').info('Before');
  await sleep(5);
  await first.close();
  const [key] = store.streams.keys();
  for (const frame of ['not JSON', 'null', '7'])
    await store.client.sendCommand(['EVAL', '', '2', key, '{' + key + '}:last', frame]);
  await api.notify('u').info('After');
  const again = await connect(api, cursor(first.events.at(-1)));
  assert.equal(names(again.events).at(-1), 'After');
  assert.equal(logged.mock.callCount(), 3);
  await again.close();
});

test('the memory broker remembers as many quiet recipients as asked', async () => {
  const quiet = async (maxRecipients) => {
    const broker = memoryBroker({ ttlMs: 20, maxRecipients });
    const api = createRealtime(broker);
    const first = await connect(api);
    await api.notify('u').info('Seen');
    await sleep(5);
    await first.close();
    for (let i = 0; i < 5; i++) await api.notify('other' + i).info('Hi');
    await sleep(40);
    const again = await connect(api, cursor(first.events.at(-1)));
    await again.close();
    return names(again.events);
  };
  assert.deepEqual(await quiet(3), ['reset']);
  assert.deepEqual(await quiet(6), ['ready']);
  assert.throws(() => memoryBroker({ maxRecipients: 0 }), RangeError);
});

test('an open stream asks again when auth answers with another person or session', async () => {
  for (const change of [
    { userId: 'other', sessionKey: 'a' },
    { userId: 'u', sessionKey: 'b' },
  ]) {
    let current = { userId: 'u', sessionKey: 'a' };
    const { GET } = createRealtime(memoryBroker()).routes({ authorize: () => current, revalidateMs: 1000 });
    const reader = (await GET(new Request('https://app.test/s?session=a'))).body.getReader();
    const next = async () => new TextDecoder().decode((await reader.read()).value);
    assert.match(await next(), /event: ready/);
    current = change;
    assert.match(await next(), /event: recheck/);
    assert.equal((await reader.read()).done, true);
  }
});

test('development explains a sessionKey that auth does not return', async (t) => {
  const warned = t.mock.method(console, 'warn', () => {});
  const ask = async (environment) => {
    process.env.NODE_ENV = environment;
    const { GET } = createRealtime(memoryBroker()).routes({ authorize: () => 'u' });
    for (let i = 0; i < 2; i++)
      assert.match(await (await GET(new Request('https://app.test/s?session=v1'))).text(), /revoked/);
  };
  const before = process.env.NODE_ENV;
  t.after(() => {
    if (before === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = before;
  });
  await ask('production');
  assert.equal(warned.mock.callCount(), 0);
  await ask('development');
  assert.equal(warned.mock.callCount(), 1);
  assert.match(warned.mock.calls[0].arguments[0], /sessionKey/);
});

test('a restored job keeps the sequence of its open action', async () => {
  const { createJob } = await import('sonner-ssr/realtime');
  const { flowTemplate } = await import('sonner-ssr/json');
  let stored;
  const save = (frame, _, opened) => (stored = { restore: frame, opened });
  const job = createJob(flowTemplate(), 'invoice', { save });
  job.progress(10);
  job.progress(20);
  const seen = [];
  const restored = createJob(flowTemplate(), 'invoice', { ...stored, save });
  await restored.dispatch('cancel', 1, async (_, { seq }) => void seen.push(seq));
  assert.deepEqual(seen, [1]);
});

test('a publish inside ready, replay or live delivery arrives once and in order', () => {
  const broker = memoryBroker();
  const a = [], b = [];
  const send = (seq) => broker.publish('user', { id: 'report', seq });
  send(1);
  const stopA = broker.subscribe('user', ({ seq }) => {
    a.push(seq);
    if (seq === 1 || seq === 4) send(seq === 1 ? 3 : 5);
  }, { after: '0', ready: () => send(2), error: assert.fail });
  const stopB = broker.subscribe('user', (frame) => b.push(frame.seq));
  send(4);
  stopA();
  stopB();
  assert.deepEqual(a, [1, 2, 3, 4, 5]);
  assert.deepEqual(b, [4, 5]);
});

test('a failed replay detaches and repeated cleanup cannot remove a new listener', () => {
  const broker = memoryBroker();
  broker.publish('a', { id: 'a', seq: 1 });
  let calls = 0;
  assert.throws(() => broker.subscribe('a', () => {
    calls++;
    throw Error('replay failed');
  }, { after: '0', ready() {}, error: assert.fail }), /replay failed/);
  const old = broker.subscribe('a', assert.fail);
  old();
  const seen = [];
  const stop = broker.subscribe('a', (frame) => seen.push(frame.seq));
  old();
  broker.publish('a', { id: 'a', seq: 2 });
  stop();
  assert.equal(calls, 1);
  assert.deepEqual(seen, [2]);
});

test('one broken listener reports its failure after the other readers receive the message', () => {
  const broker = memoryBroker();
  const cause = Error('reader failed');
  const off = broker.subscribe('a', () => { throw cause; });
  const seen = [];
  const stop = broker.subscribe('a', (frame) => seen.push(frame.seq));
  assert.throws(() => broker.publish('a', { id: 'a', seq: 1 }), (e) => e === cause);
  off();
  broker.publish('a', { id: 'a', seq: 2 });
  stop();
  assert.deepEqual(seen, [1, 2]);
});
