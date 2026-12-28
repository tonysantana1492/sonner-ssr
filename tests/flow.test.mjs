import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { designFlow, flowPrompt, flowTemplate, parseFlow, parseFrame } from 'sonner-ssr/json';
import { agentRoutes, agentTemplate, createAgentJob } from 'sonner-ssr/agent';
import { createJob, live, liveRoutes, redisPublisher } from 'sonner-ssr/realtime';
import { createNotifier, email, push } from 'sonner-ssr/channels';
import { toast } from 'sonner-ssr';
import { createLiveReceiver } from '../dist/live-receiver.js';
test('flows round trip, including buttons, variants and nested content', async () => {
  for (const key of ['export', 'approval', 'rating']) {
    const flow = flowTemplate(key);
    assert.deepEqual(JSON.parse(flowPrompt(flow).split('\nflow.json\n')[1]), flow);
    assert.deepEqual(parseFlow(JSON.stringify(flow)), flow);
  }
  const bad = flowTemplate();
  bad.states.working.on.complete = 'missing';
  assert.throws(() => parseFlow(bad), /transition/);
  bad.states.working.on.complete = 'ready';
  bad.states.working.notification.content.push({ kind: 'icon', svg: '<svg onload="alert(1)"/>' });
  assert.throws(() => parseFlow(bad), /SVG/);
  assert.throws(() => parseFrame({ seq: -1 }));
  const generated = await designFlow(
    { description: 'dark blue approval', image: 'data:image/png;base64,AA==' },
    async (request) => request.example,
  );
  assert.equal(generated.initial, 'request');
  await assert.rejects(designFlow({ description: 'test' }, async () => bad));
});
test('stream snapshots resume on reconnect and close on termination', async () => {
  const job = createJob(flowTemplate());
  const read = async (reader) => parseFrame(new TextDecoder().decode((await reader.read()).value).split('data: ')[1]);
  const abort = new AbortController();
  const first = job.stream(abort.signal).body.getReader();
  assert.equal((await read(first)).seq, 1);
  job.progress(65);
  assert.equal((await read(first)).notification.content[1].value, 65);
  abort.abort();
  assert.ok((await first.read()).done);
  job.send('fail');
  const second = job.stream().body.getReader();
  const snap = await read(second);
  assert.equal(snap.state, 'failed');
  assert.throws(() => job.action('retry', 1));
  job.action('retry', snap.seq);
  assert.equal((await read(second)).state, 'working');
  assert.throws(() => job.action('complete', 4));
  assert.throws(() => job.progress(101));
  job.send('complete');
  assert.ok((await read(second)).done);
  assert.ok((await second.read()).done);
  assert.throws(() => job.progress(10));
});
test('live jobs preserve identity, skip stale frames and allow dismissal', () => {
  const job = live('Report');
  const receive = createLiveReceiver();
  const first = job.snapshot();
  assert.ok(receive(first));
  assert.ok(receive(job.progress(32)));
  assert.equal(receive(first), false);
  assert.equal(toast.getToasts().filter((x) => x.id === first.id).length, 1);
  assert.ok(receive(job.success('Ready')));
  toast.dismiss(first.id);
  const retry = createJob(flowTemplate());
  receive(retry.snapshot());
  receive(retry.action('cancel', 1));
  assert.ok(!toast.getToasts().some((x) => x.id === retry.snapshot().id));
});
test('action routes enforce owner, origin, state, sequence and exclusive handler', async () => {
  const job = createJob(flowTemplate('approval'));
  const id = job.snapshot().id;
  const origin = 'https://app.test';
  const attempts = [],
    failures = [];
  const routes = liveRoutes({
    onError: (error) => failures.push(error.message),
    resolve: async (req) => (req.headers.has('X-Test') ? job : null),
    handle: async (_req, event) => {
      attempts.push(event);
      if (event === 'decline') throw Error('denied');
    },
  });
  const post = (event, seq = 1, from = origin) =>
    routes.POST(
      new Request(origin, {
        method: 'POST',
        headers: { origin: from, 'Content-Type': 'application/json', 'X-Test': 'test' },
        body: JSON.stringify({ id, event, seq }),
      }),
    );
  assert.equal((await routes.GET(new Request(origin))).status, 404);
  assert.equal((await post('accept', 1, 'https://other.test')).status, 403);
  assert.equal((await post('decline')).status, 409);
  assert.equal((await post('accept', 2)).status, 409);
  const results = await Promise.all([post('accept'), post('accept')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [204, 409]);
  assert.deepEqual(attempts, ['decline', 'accept']);
  // A click that came too late is not a failure of the server.
  assert.deepEqual(failures, ['denied']);
  assert.equal(job.snapshot().state, 'approved');
});
test('channels dedupe destinations and isolate failures', async () => {
  const seen = [];
  const deliver = createNotifier({
    email: email((x) => seen.push(x.subject)),
    push: push((x) => seen.push(x.url)),
    slack: () => {
      throw Error('offline');
    },
  });
  const results = await deliver(flowTemplate().states.ready.notification, ['push', 'push', 'slack', 'email', 'inbox']);
  assert.deepEqual(seen, ['/report.pdf', 'Your report is ready']);
  assert.deepEqual(
    results.map((x) => x.ok),
    [true, false, true, false],
  );
});
test('MCP lists tools, validates and exports an agent handoff over stdio', () => {
  const flow = flowTemplate();
  const input = [
    ['initialize', {}],
    ['tools/list', {}],
    ['tools/call', { name: 'validate_flow', arguments: { flow: {} } }],
    ['tools/call', { name: 'implement_flow', arguments: { flow } }],
  ]
    .map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', method, params, id }))
    .join('\n');
  const run = spawnSync(process.execPath, ['dist/cli.mjs', 'mcp'], { input, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const results = run.stdout
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s).result);
  assert.equal(results[1].tools.length, 7);
  assert.equal(results[2].isError, true);
  assert.equal(results[3].content[0].text, flowPrompt(flow));
});

test('the MCP tools say what is wrong with a call', () => {
  const flow = flowTemplate();
  const large = structuredClone(flow);
  for (const { notification } of Object.values(large.states))
    notification.content.push(...Array.from({ length: 8 }, () => ({ kind: 'text', text: 'é'.repeat(470) })));
  const calls = [
    ['design_agent', { kind: 'nope' }, /kind.*approval, feedback, reply, form/],
    ['design_agent', {}, /kind.*approval, feedback, reply, form/],
    ['design_agent', { kind: 'reply' }],
    ['design_flow', {}, /description/],
    ['design_flow', undefined, /description/],
    ['validate_notification', {}, /notification/],
    ['validate_flow', { flow: 3 }, /flow/],
    ['preview_flow', {}, /flow/],
    ['implement_flow', undefined, /flow/],
    ['implement_agent', { design: null }, /design/],
    ['preview_flow', { flow: large }, /32,000/],
    ['preview_flow', { flow }],
    ['other', {}, /Unknown tool/],
  ];
  const input = calls
    .map(([name, args], id) => JSON.stringify({ id, method: 'tools/call', params: { name, arguments: args } }))
    .join('\n');
  const run = spawnSync(process.execPath, ['dist/cli.mjs', 'mcp'], { input, encoding: 'utf8' });
  const results = run.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line).result);
  for (const [i, [name, , message]] of calls.entries()) {
    const { isError, content } = results[i];
    assert.equal(!!isError, !!message, name + ' ' + content[0].text.slice(0, 80));
    if (message) assert.match(content[0].text, message);
    assert.doesNotMatch(content[0].text.slice(0, 200), /undefined|KiB/);
  }
});

test('WebSocket adapter rejects malformed frames, ignores stale messages and detaches', async () => {
  const { connectSocket } = await import('sonner-ssr');
  const source = new EventTarget();
  const frames = [],
    errors = [];
  const stop = connectSocket(source, {
    onFrame: (frame) => frames.push(frame.seq),
    onError: (err) => errors.push(err),
  });
  const job = createJob(flowTemplate());
  const emit = (value) => source.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(value) }));
  emit(null);
  const old = job.snapshot();
  emit(old);
  emit(job.progress(10));
  emit(old);
  emit(job.dismiss());
  stop();
  emit(null);
  assert.deepEqual(frames, [1, 2, 3]);
  assert.equal(errors.length, 1);
});

test('DevTools checks nested titles and low contrast', async () => {
  const { inspectNotification } = await import('sonner-ssr/devtools');
  const doc = flowTemplate().states.ready.notification;
  assert.deepEqual(inspectNotification(doc), []);
  doc.appearance.foreground = '#ffffff';
  doc.appearance.background = '#eeeeee';
  assert.deepEqual(inspectNotification(doc), ['Low text contrast']);
});
test('large valid flow and notification files remain importable via AI and JSON', async () => {
  const { formatFlow } = await import('sonner-ssr/json');
  const { formatNotification, parseNotification } = await import('sonner-ssr/json');
  const state = {
    notification: {
      version: 1,
      type: 'info',
      content: Array.from({ length: 16 }, () => ({ kind: 'text', text: 'q'.repeat(460) })),
    },
    on: {},
  };
  const flow = parseFlow({
    version: 1,
    initial: 'stage0',
    states: Object.fromEntries(Array.from({ length: 32 }, (_, i) => ['stage' + i, state])),
  });
  const copy = flowPrompt(flow).split('\nflow.json\n')[1];
  assert.equal(copy, formatFlow(flow));
  assert.deepEqual(parseFlow(copy), flow);
  const doc = {
    version: 1,
    type: 'info',
    content: Array.from({ length: 45 }, () => ({ kind: 'text', text: '界'.repeat(470) })),
  };
  assert.ok(Buffer.byteLength(JSON.stringify(doc, null, 2)) > 65536);
  assert.deepEqual(parseNotification(formatNotification(doc)), doc);
});

test('channel webhooks deliver the expected payloads and isolate HTTP failures', async (t) => {
  const { webhook } = await import('sonner-ssr/channels');
  const { createServer } = await import('node:http');
  const { once } = await import('node:events');
  const calls = new Map();
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    calls.set(req.url, JSON.parse(body));
    res.writeHead(req.url === '/discord' ? 503 : 200).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const notify = createNotifier({
    slack: webhook('slack', base + '/slack'),
    discord: webhook('discord', base + '/discord'),
  });
  const result = await notify(flowTemplate().states.ready.notification, ['slack', 'discord']);
  assert.equal(result[0].ok, true);
  assert.equal(result[1].ok, false);
  assert.match(result[1].error.message, /503/);
  assert.match(calls.get('/slack').text, /Download \/report.pdf/);
  assert.equal(calls.get('/discord').content, calls.get('/slack').text);
  assert.deepEqual(calls.get('/discord').allowed_mentions.parse, []);
});

test('a job stream ends when its reader loses the access', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const settle = () => new Promise((done) => setImmediate(done));
  for (const [job, routesFor] of [
    [live('Report'), (options) => liveRoutes(options)],
    [createAgentJob(agentTemplate(), 'deploy'), (options) => agentRoutes({ ...options, origin: 'https://app.test' })],
  ]) {
    let access = async () => job;
    const failures = [];
    const routes = routesFor({
      resolve: () => access(),
      handle: async () => {},
      onError: (e) => failures.push(e.message),
    });
    const open = async () => (await routes.GET(new Request('https://app.test'))).body.getReader();
    const ends = async (reader) => {
      t.mock.timers.tick(15000);
      await settle();
      // A keepalive can be waiting before the end.
      for (let i = 0; i < 4; i++) {
        const next = await Promise.race([reader.read(), settle().then(settle)]);
        if (!next) return false;
        if (next.done) return true;
      }
    };
    const reader = await open();
    await reader.read();
    assert.equal(await ends(reader), false);
    // Signed out, or another job in its place.
    access = async () => null;
    assert.equal(await ends(reader), true);
    access = async () => job;
    const second = await open();
    access = async () => live('Another');
    assert.equal(await ends(second), true);
    access = async () => job;
    const third = await open();
    access = async () => {
      throw Error('no database');
    };
    assert.equal(await ends(third), true);
    assert.deepEqual(failures, ['no database']);
    // An answer that never comes does not keep the stream open.
    access = async () => job;
    const fourth = await open();
    access = () => new Promise(() => {});
    assert.equal(await ends(fourth), false);
    assert.equal(await ends(fourth), true);
  }
});

test('a handler that never answers gives its job back', async () => {
  const job = createJob(flowTemplate('approval'));
  const { id } = job.snapshot();
  const errors = [];
  const { GET, POST } = liveRoutes({
    resolve: async () => job,
    handle: () => new Promise(() => {}),
    onError: (error) => errors.push(error.message),
    timeoutMs: 20,
  });
  const answer = POST(
    new Request('https://app.test', {
      method: 'POST',
      headers: { origin: 'https://app.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, event: 'accept', seq: 1 }),
    }),
  );
  await new Promise((done) => setTimeout(done, 5));
  job.dismiss();
  assert.equal((await answer).status, 409);
  assert.deepEqual(errors, ['The action timed out']);
  assert.equal(job.snapshot().done, true);
  assert.equal((await GET(new Request('https://app.test', { method: 'HEAD' }))).body, null);
});

test('an answer that comes late counts, and nobody can decide the opposite meanwhile', async () => {
  const frames = [];
  let runs = 0,
    finish;
  const job = createAgentJob({ ...agentTemplate(), fields: [] }, 'deploy');
  const { seq } = job.snapshot();
  const press = (event) =>
    job.respond(
      { id: 'deploy', event, seq },
      (_, __, frame) => {
        runs++;
        frames.push(frame.seq);
        return new Promise((resolve, reject) => (finish = { resolve, reject }));
      },
      10,
    );
  await assert.rejects(press('approve'), /timed out/);
  // The tool can be running, so a rejection now would lie.
  await assert.rejects(press('reject'), /Unavailable/);
  // The worker can be quicker than the answer of the queue.
  job.complete('Deployed');
  assert.equal(job.snapshot().state, 'review');
  const again = press('approve');
  finish.resolve();
  await again;
  assert.equal(runs, 1);
  assert.equal(job.snapshot().state, 'success');
});
test('an action that fails late gives its buttons back', async () => {
  const job = createJob(flowTemplate('approval'));
  let fail;
  const slow = () => new Promise((_, reject) => (fail = reject));
  await assert.rejects(job.dispatch('accept', 1, slow, 10), /timed out/);
  fail(Error('no queue'));
  await new Promise((done) => setImmediate(done));
  await job.dispatch('accept', 1, async () => {}, Infinity);
  assert.notEqual(job.snapshot().state, 'request');
});
test('repeating an action keeps its key while the job reports progress', async () => {
  const button = { type: 'custom', label: 'Pause', value: 'pause', close: false };
  const job = createJob({
    version: 1,
    initial: 'working',
    states: {
      working: {
        notification: {
          version: 1,
          type: 'info',
          content: [
            { kind: 'title', text: 'Export' },
            { kind: 'progress', value: 0 },
            { kind: 'actions', items: [button] },
          ],
        },
        on: { pause: 'paused' },
      },
      paused: { notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Paused' }] }, on: {} },
    },
  });
  const keys = [];
  const refuse = async (_, frame) => {
    keys.push(frame.seq);
    throw Error('busy');
  };
  await assert.rejects(job.dispatch('pause', 1, refuse), /busy/);
  job.progress(50);
  await assert.rejects(job.dispatch('pause', job.snapshot().seq, refuse), /busy/);
  assert.deepEqual(keys, [1, 1]);
});

test('an action that ran but could not be saved after its limit is reported once', async () => {
  let saves = 0;
  const store = {
    load: () => undefined,
    save() {
      if (++saves > 1) throw Error('disk full');
    },
  };
  const job = createAgentJob({ ...agentTemplate(), fields: [] }, 'deploy', store);
  const errors = [];
  const { POST } = agentRoutes({
    origin: 'https://app.test',
    resolve: async () => job,
    handle: () => new Promise((resolve) => setTimeout(resolve, 40)),
    onError: (error) => errors.push(error.message),
    timeoutMs: 10,
  });
  const press = () =>
    POST(
      new Request('https://app.test', {
        method: 'POST',
        headers: { origin: 'https://app.test', 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'deploy', event: 'approve', seq: 1 }),
      }),
    );
  assert.equal((await press()).status, 409);
  assert.equal((await press()).status, 409);
  await new Promise((done) => setTimeout(done, 60));
  assert.deepEqual(errors, ['The action timed out', 'disk full']);
});
test('a Redis client that throws once does not end the updates of a job', async () => {
  const job = live('Working');
  const sent = [],
    errors = [];
  let calls = 0;
  const stop = redisPublisher({
    job,
    client: {
      publish(_, value) {
        if (++calls === 1) throw Error('not connected');
        sent.push(JSON.parse(value).done);
        return Promise.resolve();
      },
    },
    onError: (error) => errors.push(error.message),
    namespace: 'test',
  });
  await new Promise((done) => setImmediate(done));
  job.success('Done');
  await stop();
  assert.deepEqual([errors, sent], [['not connected'], [true]]);
});

test('live progress survives a burst of completed jobs and accepts a later restart', () => {
  const receive = createLiveReceiver();
  const frame = createJob(flowTemplate(), 'active-report').snapshot();
  assert.ok(receive({ ...frame, seq: 8, sentAt: 8000 }));
  for (let i = 0; i < 300; i++) {
    assert.ok(receive({ ...frame, id: 'done-' + i, done: true, notification: null }));
    if (i >= 254) assert.equal(receive({ ...frame, seq: 7, sentAt: 7000 }), false);
  }
  assert.ok(receive({ ...frame, seq: 1, sentAt: 9000 }));
  assert.equal(receive({ ...frame, seq: 9, done: true, notification: null, sentAt: 8500 }), false);
  assert.ok(receive({ ...frame, seq: 2, done: true, notification: null, sentAt: 9000 }));
});
