import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRealtime,
  defineConfig,
  memoryBroker,
  redisStreamsBroker,
  postgresBroker,
} from 'sonner-ssr/realtime/server';
import { createDelivery, ChannelError } from 'sonner-ssr/channels';
import { connectRealtime } from 'sonner-ssr/realtime/client';
import { toast } from 'sonner-ssr/sonner';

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

test('a stored notification arrives although the last one the client saw has expired', async () => {
  const api = createRealtime(memoryBroker({ ttlMs: 60 }));
  const first = await connect(api);
  await api.notify('u').info('Old');
  await sleep(5);
  await first.close();
  await sleep(45);
  await api.notify('u').success('Report ready');
  await sleep(30);
  const again = await connect(api, cursor(first.events.at(-1)));
  assert.deepEqual(names(again.events), ['ready', 'Report ready']);
  await again.close();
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
  return {
    expireStreams: () => streams.clear(),
    client: {
      async sendCommand([command, ...args]) {
        if (command === 'GET') return values.get(args[0]) ?? null;
        if (command === 'EVAL') {
          const [, , key, tail, frame] = args;
          const id = ++last + '-0';
          streams.set(key, [...(streams.get(key) ?? []), [id, ['frame', frame, 'prev', values.get(tail) ?? '0']]]);
          values.set(tail, id);
          for (const wake of listeners.get(key) ?? []) wake(id);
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
}
test('Redis Streams delivers the first notification after the stream expired', async () => {
  const store = redis();
  const api = createRealtime(redisStreamsBroker(store.client, store.subscriber));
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
  const broker = await postgresBroker(
    {
      async query(_, [topic, raw]) {
        if (raw) {
          events.push({ ...JSON.parse(raw), ...(tail && { prev: tail }) });
          tail = events.at(-1).cursor;
          wake({ channel: 'sonner_realtime', payload: topic });
        }
        return { rows: tail ? [{ events: events.slice(), tail }] : [] };
      },
    },
    {
      async query() {},
      on(_, fn) {
        wake = fn;
      },
      removeListener() {},
    },
  );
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

test('a planned rotation asks the browser to come back at once', async () => {
  const { GET } = createRealtime().routes({ authorize: () => 'u', maxConnectionMs: 1000 });
  const text = await (await GET(new Request('https://app.test/s'))).text();
  const [initial, last] = [...text.matchAll(/^retry: (\d+)$/gm)].map((m) => Number(m[1]));
  // An unexpected end keeps the normal delay, so an outage does not get a burst of requests.
  assert.ok(initial >= 2000);
  assert.ok(last <= 500);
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
    t.after(() => Object.defineProperty(globalThis, key, old));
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
test('a card that is still open outlives hundreds of finished ones', (t) => {
  const { sources } = browser(t);
  const stop = connectRealtime();
  const show = (id, title) =>
    sources[0].onmessage(
      Object.assign(new Event('message'), {
        lastEventId: '',
        data: JSON.stringify({
          id,
          seq: 1,
          state: 'message',
          sentAt: 1,
          done: true,
          notification: { version: 1, type: 'info', content: [{ kind: 'title', text: title }] },
        }),
      }),
    );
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
