import test from 'node:test';
import assert from 'node:assert/strict';
import { createJob, live, liveRoutes, redisPublisher } from 'sonner-ssr/realtime';
import { agentFlow, agentRoutes, agentTemplate, createAgentJob, parseAgent, validateAnswers } from 'sonner-ssr/agent';
import { flowTemplate, parseFlow, parseFrame, parseNotification, suggestFlow } from 'sonner-ssr/json';
import { createNotifier, email, webhook, webPush, payload } from 'sonner-ssr/channels';
import { createFlash } from '../dist/create-flash.js';

const origin = 'https://app.test';
const post = (routes, body) =>
  routes.POST(
    new Request(origin, {
      method: 'POST',
      duplex: 'half',
      headers: { origin, 'content-type': 'application/json' },
      body,
    }),
  );

test('worker updates wait while an action is handled, whether it fails or succeeds', async () => {
  const declined = createJob(flowTemplate());
  let settle;
  const click = declined.dispatch('cancel', 1, () => new Promise((_, reject) => (settle = reject)));
  declined.progress(40);
  declined.progress(80);
  declined.send('complete');
  assert.equal(declined.snapshot().seq, 1);
  assert.throws(() => declined.send('unknown'), TypeError);
  settle(Error('declined'));
  await assert.rejects(click, /declined/);
  // One tick and the result. The tick in between was replaced.
  assert.deepEqual([declined.snapshot().state, declined.snapshot().seq], ['ready', 3]);

  const cancelled = createJob(flowTemplate());
  const done = cancelled.dispatch('cancel', 1, async () => {
    cancelled.send('complete');
  });
  await done;
  assert.equal(cancelled.snapshot().notification, null);
});

const button = (value) => ({ kind: 'actions', items: [{ type: 'custom', label: value, value, close: false }] });
const message = (text, ...blocks) => ({ version: 1, type: 'info', content: [{ kind: 'title', text }, ...blocks] });
const pausable = () => ({
  version: 1,
  initial: 'working',
  states: {
    working: { notification: message('Working', button('pause')), on: { pause: 'paused' } },
    paused: { notification: message('Paused', button('resume')), on: { resume: 'working' } },
  },
});

test('a store that fails once does not lock the job or hide the first error', async () => {
  let broken = false;
  const saved = [];
  const save = (frame) => {
    if (broken) throw Error('disk');
    saved.push(frame.seq);
  };
  const job = createJob(pausable(), 'job', { save });
  await assert.rejects(
    job.dispatch('pause', 1, async () => {
      broken = true;
    }),
    /disk/,
  );
  broken = false;
  assert.equal((await job.dispatch('pause', 1, async () => {})).state, 'paused');

  await assert.rejects(
    job.dispatch('resume', 2, async () => {
      job.update(message('Still paused', button('resume')));
      broken = true;
      throw Error('declined');
    }),
    /declined/,
  );
  broken = false;
  // One update that cannot be saved does not take the next one with it.
  let left = 1;
  const other = createJob(pausable(), 'other', {
    save(frame) {
      if (frame.seq > 2 && left-- > 0) throw Error('disk');
    },
  });
  await assert.rejects(
    other.dispatch('pause', 1, async () => {
      other.send('resume');
      other.finish(message('Done'));
    }),
    /disk/,
  );
  assert.ok(other.snapshot().done);
});

test('content waiting for one state never replaces the buttons of the next', async () => {
  const job = createJob(pausable());
  await job.dispatch('pause', 1, async () => {
    job.update(message('Working, step 2'));
    // A mistake is reported to the caller even while an action runs.
    assert.throws(() => job.finish(message('Done', button('open'))), /Invalid action/);
    assert.throws(() => job.update(message('Next', button('open'))), TypeError);
  });
  assert.deepEqual(job.snapshot().notification, parseFlow(pausable()).states.paused.notification);
});

test('a tick keeps the buttons on screen valid, a new state or document does not', async () => {
  const job = createJob(flowTemplate());
  const { seq } = job.snapshot();
  job.progress(10);
  job.progress(20);
  await job.dispatch('cancel', seq, async () => {});
  assert.ok(job.snapshot().done);
  const other = createJob(flowTemplate());
  other.update(other.snapshot().notification);
  assert.throws(() => other.action('cancel', 1), /stale/);
  assert.throws(() => other.action('cancel', 3), /stale/);
  other.send('fail');
  assert.throws(() => other.action('cancel', 2), /stale/);
});

test('a burst keeps the stream open and ends with the latest frame', async () => {
  const job = createJob(flowTemplate());
  const reader = job.stream().body.getReader();
  for (let i = 1; i <= 60; i++) job.progress(i);
  job.send('complete');
  const frames = [];
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    frames.push(parseFrame(new TextDecoder().decode(chunk.value).split('data: ')[1]));
  assert.ok(frames.length < 20);
  assert.equal(frames.at(-1).state, 'ready');
  assert.deepEqual(
    frames.map((f) => f.seq),
    frames.map((f) => f.seq).sort((a, b) => a - b),
  );
});

test('progress accepts fractions and still rejects values outside the range', () => {
  const job = createJob(flowTemplate());
  assert.equal(job.progress(100 / 3).notification.content[1].value, 33);
  for (const value of [101, -1, Number.NaN]) assert.throws(() => job.progress(value));
});

test('job ids can be UUIDs and row numbers', () => {
  for (const id of ['4f1c0a52-6f6b-4f0e-9d3c-0c5f1f7f0a11', '1042', 'job_1']) {
    assert.equal(parseFrame(createJob(flowTemplate(), id).snapshot()).id, id);
    assert.equal(createAgentJob(agentTemplate(), id).snapshot().id, id);
  }
  for (const id of ['', 'a b', '../x', 'constructor', '__proto__', 'x'.repeat(65)])
    assert.throws(() => createJob(flowTemplate(), id), /job id/);
});

test('an agent summary completes whatever its length and spacing', async () => {
  for (const summary of ['a'.repeat(230) + '\n', 'a'.repeat(230) + ' '.repeat(600) + 'b', 'done']) {
    const job = createAgentJob(agentTemplate(), 'job');
    await job.respond({ id: 'job', seq: 1, event: 'approve', answers: { target: 'New branch' } }, async () => {});
    job.complete(summary);
    const text = job
      .snapshot()
      .notification.content.slice(1)
      .map((b) => b.text)
      .join('');
    assert.equal(text.replace(/\s/g, ''), summary.replace(/\s/g, ''));
  }
});

test('both routes reject a large body before reading all of it', async () => {
  const live = createJob(flowTemplate()),
    agent = createAgentJob(agentTemplate(), 'job');
  for (const routes of [
    liveRoutes({ resolve: async () => live, handle: async () => {} }),
    agentRoutes({ origin, resolve: async () => agent, handle: async () => {} }),
  ]) {
    let sent = 0;
    const body = new ReadableStream({
      pull(c) {
        if (++sent > 100) c.close();
        else c.enqueue(new Uint8Array(65536).fill(32));
      },
    });
    assert.equal((await post(routes, body)).status, 413);
    assert.ok(sent < 10);
    assert.equal((await post(routes, '{')).status, 400);
    assert.equal((await post(routes, 'null')).status, 400);
  }
});

test('Slack text is escaped and relative links resolve against the site', async (t) => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    sent.push(JSON.parse(init.body));
    return new Response();
  });
  const doc = {
    version: 1,
    type: 'info',
    content: [
      { kind: 'title', text: '<!channel> A & B' },
      { kind: 'actions', items: [{ type: 'link', label: 'View', url: '/orders/1' }] },
    ],
  };
  const channels = { slack: webhook('slack', origin), discord: webhook('discord', origin) };
  await createNotifier(channels, { base: 'https://shop.test/app/' })(doc, ['slack', 'discord']);
  assert.equal(sent[0].text, '&lt;!channel&gt; A &amp; B\nView https://shop.test/orders/1');
  assert.equal(sent[1].content, '\\<!channel\\> A & B\nView https://shop.test/orders/1');
  assert.equal(payload(doc).links[0].url, '/orders/1');
  assert.throws(() => createNotifier({}, { base: 'shop' }));
});

test('ids do not depend on a secure context', (t) => {
  // Browsers only offer randomUUID on HTTPS pages and localhost.
  Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
  t.after(() => delete crypto.randomUUID);
  const ids = new Set(Array.from({ length: 50 }, () => createFlash('info', 'Saved').id));
  assert.equal(ids.size, 50);
});

test('a finished live job keeps its own document', () => {
  const job = live('Working');
  job.progress(12.5);
  assert.equal(job.success('Ready', { behavior: { duration: 9000 } }).notification.behavior.duration, 9000);
});

test('cancelling while an approval is handled stops the tool', async () => {
  const design = { ...agentTemplate(), fields: [] };
  const respond = (job, handle) => job.respond({ id: 'a', seq: 1, event: 'approve', answers: {} }, handle);
  const cancelled = createAgentJob(design, 'a');
  await respond(cancelled, async () => void cancelled.cancel());
  assert.equal(cancelled.snapshot().state, 'cancelled');
  const declined = createAgentJob(design, 'a');
  await assert.rejects(
    respond(declined, async () => {
      declined.cancel();
      throw Error('No');
    }),
    /No/,
  );
  assert.equal(declined.snapshot().state, 'cancelled');
  const quick = createAgentJob(design, 'a');
  assert.throws(() => quick.complete('Early'), /Not running/);
  await respond(quick, async () => void quick.complete('Done already'));
  assert.equal(quick.snapshot().state, 'success');
});
test('every design that parseAgent accepts makes a flow', () => {
  for (const [length, fits] of [
    [480, true],
    [481, false],
  ]) {
    const input = { ...agentTemplate(), message: 'x'.repeat(length) };
    if (fits) agentFlow(parseAgent(input));
    else assert.throws(() => parseAgent(input), /message/);
  }
});
test('spaces in an optional answer count as no answer', () => {
  const field = { name: 'note', label: 'Note', kind: 'text', required: false };
  assert.deepEqual(validateAnswers([field], { note: ' ' }), {});
  assert.throws(() => validateAnswers([{ ...field, required: true }], { note: ' ' }), /Note/);
});
test('a colour is a whole word of the description', () => {
  const look = (text) => {
    const { appearance } = Object.values(suggestFlow(text).states)[0].notification;
    return [appearance.accent, appearance.position];
  };
  assert.deepEqual(look('Package delivered to your desktop'), look('Package on its way'));
  assert.equal(look('A red card at the top')[0], '#cf3351');
  assert.equal(look('A red card at the top')[1], 'top-center');
});

test('channels hide nothing in their text and keep their address to themselves', async (t) => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (_, { body, signal }) => {
    sent.push(JSON.parse(body).content);
    assert.ok(signal instanceof AbortSignal);
    return new Response(null, { status: 204 });
  });
  const title = '[Reset your password](https://evil.test) **now**';
  const doc = { version: 1, type: 'info', content: [{ kind: 'title', text: title }] };
  const mails = [];
  const notify = createNotifier({
    discord: webhook('discord', 'https://chat.test/hook'),
    email: email((mail) => mails.push(mail)),
  });
  await notify(doc, ['discord']);
  assert.equal(sent[0], '\\[Reset your password\\]\\(https://evil.test\\) \\*\\*now\\*\\*');
  await notify({ ...doc, content: [{ kind: 'title', text: 'Hi\r\nBcc: all@test' }] }, ['email']);
  assert.equal(mails[0].subject, 'Hi Bcc: all@test');
  assert.equal(mails[0].text, 'Hi\r\nBcc: all@test');
  assert.throws(
    () => webhook('slack', 'hooks.test/SECRET'),
    (error) => !error.message.includes('SECRET'),
  );
});

test('a webhook that redirects is a failure, not a delivery', async (t) => {
  const { createServer } = await import('node:http');
  const asked = [];
  const server = createServer((request, response) => {
    asked.push(request.method + ' ' + request.url);
    if (request.url === '/hook') response.writeHead(302, { location: '/login' }).end();
    else response.end('Sign in');
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = 'http://127.0.0.1:' + server.address().port + '/hook';
  const doc = { version: 1, type: 'info', content: [{ kind: 'title', text: 'Hi' }] };
  const [result] = await createNotifier({ slack: webhook('slack', address) })(doc, ['slack']);
  assert.equal(result.ok, false);
  assert.match(result.error.message, /302/);
  assert.deepEqual(asked, ['POST /hook']);
});
test('a long card fits in what Discord and a push service accept', async (t) => {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    sent.push(JSON.parse(body).content);
    return new Response(null, { status: 204 });
  });
  const pushed = [];
  const client = { sendNotification: async (_, data) => pushed.push(data) };
  const notify = createNotifier({
    discord: webhook('discord', 'https://chat.test/hook'),
    push: webPush(client, 'phone', 'https://app.test/'),
  });
  const link = { type: 'link', label: 'Open', url: 'https://app.test/a_b-c' };
  for (const text of ['a_b '.repeat(110), '👍'.repeat(230), 'ñ*'.repeat(230)]) {
    const content = [
      { kind: 'title', text: 'Report' },
      ...Array.from({ length: 8 }, () => ({ kind: 'text', text })),
      { kind: 'actions', items: [link] },
    ];
    for (const { ok } of await notify({ version: 1, type: 'info', content }, ['discord', 'push'])) assert.ok(ok);
    const message = sent.pop();
    assert.ok(message.length <= 2000 && message.length > 1500, message.length + ' characters');
    assert.ok(message.endsWith('…\nOpen https://app.test/a_b-c'), message.slice(-60));
    assert.ok(message.isWellFormed());
    const data = pushed.pop();
    assert.ok(Buffer.byteLength(data) <= 3993 && Buffer.byteLength(data) > 2500, Buffer.byteLength(data) + ' bytes');
    const { body, notification } = JSON.parse(data);
    assert.ok(body.isWellFormed() && body.endsWith('…'));
    assert.equal(notification.body, body);
  }
});
test('Discord keeps the addresses of a text and shows no hidden link', async (t) => {
  let content;
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    ({ content } = JSON.parse(body));
    return new Response(null, { status: 204 });
  });
  const say = async (text) => {
    const doc = { version: 1, type: 'info', content: [{ kind: 'title', text }] };
    await createNotifier({ discord: webhook('discord', 'https://chat.test/hook') })(doc, ['discord']);
    return content;
  };
  assert.equal(await say('See https://a.test/my_report-1#a_b now_'), 'See https://a.test/my_report-1#a_b now\\_');
  assert.equal(await say('https://a.test[ok](https://b.test)'), 'https://a.test\\[ok\\]\\(https://b.test\\)');
});
test('a slow Redis gets the newest frame of a job, not every one', async () => {
  const sent = [];
  let answer;
  const client = {
    publish: (_, value) => {
      sent.push(JSON.parse(value).seq);
      return new Promise((done) => {
        answer = done;
      });
    },
  };
  const job = live('Working');
  const stop = redisPublisher({ job, client, onError: assert.fail, namespace: 'test' });
  await null;
  for (let percent = 1; percent <= 50; percent++) job.progress(percent);
  job.success('Ready');
  answer();
  await new Promise(setImmediate);
  assert.deepEqual(sent, [1, 52]);
  answer();
  await stop();
});
test('an action that fails after its time still reaches the log', async () => {
  const design = { ...agentTemplate(), fields: [] };
  const errors = [];
  const shared = {
    origin,
    timeoutMs: 5,
    onError: (error) => errors.push(error.message),
    handle: async () => {
      await new Promise((done) => setTimeout(done, 30));
      throw Error('Card declined');
    },
  };
  const agent = createAgentJob(design, 'a');
  const flow = createJob(flowTemplate('approval'), 'b');
  for (const [routes, body] of [
    [agentRoutes({ ...shared, resolve: async () => agent }), { id: 'a', seq: 1, event: 'approve', answers: {} }],
    [liveRoutes({ ...shared, resolve: async () => flow }), { id: 'b', seq: 1, event: 'accept' }],
  ]) {
    errors.length = 0;
    assert.equal((await post(routes, JSON.stringify(body))).status, 409);
    await new Promise((done) => setTimeout(done, 60));
    assert.deepEqual(errors, ['The action timed out', 'Card declined']);
  }
});
test('an approval that did not answer in time refuses other answers', async () => {
  for (const [answers, seq, expected] of [
    [{ target: 'Draft PR', note: 'Not in production' }, 1, 409],
    [{ target: 'New branch' }, 999, 409],
    // The same answers wait for the first call.
    [{ note: ' ', target: 'New branch' }, 1, 204],
  ]) {
    const job = createAgentJob(agentTemplate(), 'job');
    const handled = [];
    let finish;
    const routes = agentRoutes({
      origin,
      resolve: async () => job,
      timeoutMs: 20,
      onError() {},
      async handle(_request, _event, given) {
        handled.push(given);
        await new Promise((done) => (finish = done));
      },
    });
    const approve = (answers, seq = 1) =>
      post(routes, JSON.stringify({ id: 'job', seq, event: 'approve', answers })).then((response) => response.status);
    assert.equal(await approve({ target: 'New branch' }), 409);
    const again = approve(answers, seq);
    await new Promise((done) => setTimeout(done, 5));
    finish();
    assert.equal(await again, expected);
    await new Promise((done) => setTimeout(done, 5));
    assert.deepEqual(handled, [{ target: 'New branch' }]);
    assert.equal(job.snapshot().state, 'running');
  }
});
test('an agent summary that is too long or empty still completes the job', async () => {
  for (const [summary, shown] of [
    ['a'.repeat(3000), 'a'.repeat(2399) + '…'],
    ['a\0b', 'ab'],
    [' \n', ''],
    ['', ''],
  ]) {
    const job = createAgentJob(agentTemplate(), 'job');
    await job.respond({ id: 'job', seq: 1, event: 'approve', answers: { target: 'New branch' } }, async () => {});
    job.complete(summary);
    const { state, notification } = job.snapshot();
    assert.equal(state, 'success');
    if (shown)
      assert.equal(
        notification.content
          .slice(1)
          .map((block) => block.text)
          .join(''),
        shown,
      );
  }
  assert.throws(() => createAgentJob(agentTemplate(), 'job').complete({}), TypeError);
});
test('a store that fails during a late action is not silent', async () => {
  let broken = false;
  const job = createJob(flowTemplate(), 'job', {
    save() {
      if (broken) throw Error('disk');
    },
  });
  let settle;
  await assert.rejects(
    job.dispatch(
      'cancel',
      1,
      () => new Promise((_, reject) => (settle = reject)),
      5,
      () => {},
    ),
    /timed out/,
  );
  broken = true;
  assert.throws(() => job.finish(message('Done')), /disk/);
  broken = false;
  assert.equal(job.finish(message('Done')).done, true);
  settle(Error('late'));
});
test('progress does not land on a state that shows none', async () => {
  const flow = (paused) =>
    createJob({
      version: 1,
      initial: 'running',
      states: {
        running: { notification: message('Running', button('pause')), on: { pause: 'paused' } },
        paused: { notification: paused, on: { resume: 'running' } },
      },
    });
  for (const [paused, expected] of [
    [message('Paused', button('resume')), undefined],
    [message('Paused', { kind: 'progress', value: 0 }, button('resume')), 63],
  ]) {
    const job = flow(paused);
    await job.dispatch('pause', 1, async () => void job.progress(63));
    const { state, notification } = job.snapshot();
    assert.equal(state, 'paused');
    assert.equal(notification.content.find((block) => block.kind === 'progress')?.value, expected);
  }
});

test('a store that fails when an action runs out of time does not hold the click', async () => {
  let broken = false;
  const job = createJob(flowTemplate(), 'job', {
    save() {
      if (broken) throw Error('disk');
    },
  });
  const errors = [];
  let settle;
  const click = job.dispatch(
    'cancel',
    1,
    () => new Promise((_, reject) => (settle = reject)),
    10,
    (error) => errors.push(error.message),
  );
  // It waits for the answer of the action.
  job.finish(message('Done'));
  broken = true;
  const answer = await Promise.race([click.catch(String), new Promise((done) => setTimeout(done, 200, 'nothing'))]);
  assert.match(answer, /timed out/);
  assert.deepEqual(errors, ['disk']);
  broken = false;
  settle(Error('late'));
  await new Promise(setImmediate);
  assert.deepEqual(errors, ['disk', 'late']);
});

test('channels take the same cards as toast.send and refuse a wrong base at once', async () => {
  const mails = [];
  const notify = createNotifier({ email: email((mail) => mails.push(mail)) }, { base: 'https://shop.test' });
  await notify({ type: 'info', title: 'Order', actions: [{ type: 'link', label: 'Open', url: '/orders/1' }] }, [
    'email',
  ]);
  assert.deepEqual(mails, [{ subject: 'Order', text: 'Order\nOpen https://shop.test/orders/1' }]);
  for (const base of ['shop', 'mailto:a@b.test', 'javascript:alert(1)'])
    assert.throws(() => createNotifier({}, { base }), /HTTP\(S\) base URL/);
});

test('no error repeats a webhook address, also one with credentials', () => {
  assert.throws(
    () => webhook('slack', 'https://user:secret@chat.test/hook'),
    (error) => /webhook of slack/.test(error.message) && !error.message.includes('secret'),
  );
});

test('a push message fits also with a very long link', async () => {
  const pushed = [];
  const client = { sendNotification: async (_, data) => pushed.push(data) };
  const notify = createNotifier({ push: webPush(client, 'phone', 'https://app.test/inbox') });
  const link = (path) => ({ type: 'link', label: 'Open', url: 'https://app.test/' + path });
  await notify({ type: 'info', title: 'Report', actions: [link('标'.repeat(1000))] }, ['push']);
  await notify({ type: 'info', title: 'Report', actions: [link('report')] }, ['push']);
  const [long, short] = pushed.map((data) => JSON.parse(data));
  assert.ok(Buffer.byteLength(pushed[0]) <= 3993, Buffer.byteLength(pushed[0]) + ' bytes');
  assert.equal(long.notification.navigate, 'https://app.test/inbox');
  assert.equal(short.notification.navigate, 'https://app.test/report');
});

test('a queued completion propagates the original store TypeError', async () => {
  const failure = TypeError('Cannot persist result');
  const job = createJob(agentFlow(agentTemplate()), 'receipt', {
    save(frame) {
      if (frame.state === 'success') throw failure;
    },
  });
  await assert.rejects(
    job.dispatch('approve', 1, async () => {
      job.send('complete');
    }),
    (error) => error === failure,
  );
  assert.equal(job.snapshot().state, 'running');
});

test('Web Push refuses a fallback page that cannot fit even without the body', async () => {
  const sent = [];
  const client = { sendNotification: async (_, data) => sent.push(data) };
  const doc = payload({ type: 'info', title: '好'.repeat(240), description: 'New item' });
  const large = webPush(client, {}, 'https://example.com/' + 'é'.repeat(500));
  await assert.rejects(async () => large(doc), /Web Push payload too large/);
  assert.equal(sent.length, 0);
  await webPush(client, {}, 'https://example.com/' + 'é'.repeat(300))(doc);
  assert.equal(sent.length, 1);
  assert.ok(Buffer.byteLength(sent[0]) <= 3993);

  // If the page and title fit exactly, omit the body, even the ellipsis.
  const base = 'https://example.com/';
  await webPush(client, {}, base)({ ...doc, body: '' });
  const exact = base + 'a'.repeat(3993 - Buffer.byteLength(sent.pop()));
  await webPush(client, {}, exact)(doc);
  const last = sent.pop();
  assert.equal(Buffer.byteLength(last), 3993);
  assert.equal(JSON.parse(last).notification.body, '');
  assert.throws(() => webPush(client, {}, exact + 'a')(doc), RangeError);
});

test('a deferred selector propagates its own TypeError just like an immediate one', async () => {
  const job = createJob(agentFlow(agentTemplate()), 'selector');
  const cause = TypeError('selector failed');
  const select = () => {
    throw cause;
  };
  assert.throws(() => job.send(select), (e) => e === cause);
  await assert.rejects(job.dispatch('approve', 1, async () => {
    job.send(select);
    job.send('complete');
  }), (e) => e === cause);
  assert.equal(job.snapshot().state, 'success');
});

test('action URL, copy and icon requirements hold across combinations of optional fields', () => {
  const visits = ['link', 'share', 'download'];
  const local = ['copy', 'undo', 'retry', 'accept', 'decline', 'save', 'reply', 'more', 'dismiss', 'custom'];
  const links = ['/a', 'https://example.org/', 'https://example.org/?a=é'];
  const icons = [undefined, 'none', 'undo', { url: '/a' }, { svg: '<svg />' }];
  for (const type of [...visits, ...local, 'none', undefined, 0, {}, null]) {
    for (const url of [undefined, ...links, '', false, null, 'foo']) {
      const validURL = visits.includes(type) ? links.includes(url) : local.includes(type) && url === undefined;
      for (const value of [undefined, 1, false, null, '', ' ', 'Name']) {
        const validValue = value === 'Name' || (value === undefined && type !== 'copy');
        for (const icon of [...icons, {}, 3]) {
          const item = { type, url, label: 'Do', value, icon };
          const doc = message('Ready', { kind: 'actions', items: [item] });
          if (validURL && validValue && icons.includes(icon)) {
            assert.deepEqual(parseNotification(doc), JSON.parse(JSON.stringify(doc)));
          } else {
            assert.throws(() => parseNotification(doc), TypeError, JSON.stringify(item));
          }
        }
      }
    }
  }
});
