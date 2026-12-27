import test from 'node:test';
import assert from 'node:assert/strict';
import { flowTemplate, formatFlow, parseFlow } from 'sonner-ssr/json';
import { createJob, redisPublisher, redisSubscriber } from 'sonner-ssr/realtime';
import { resend, webPush, createNotifier } from 'sonner-ssr/channels';
import { vision } from '../scripts/vision.mjs';

test('node layout, typography and movement round trip and validate', () => {
  const f = flowTemplate();
  f.states.working.position = { x: 2, y: 400 };
  const a = f.states.working.notification.appearance;
  Object.assign(a, { motion: 'slide', motionMs: 250, distance: -60, font: 'rounded', easing: 'spring' });
  assert.deepEqual(parseFlow(formatFlow(f)), f);
  for (const bad of [{ motionMs: -1 }, { distance: -161 }, { easing: 'url(x)' }, { font: 'Arial' }]) {
    const copy = structuredClone(f);
    Object.assign(copy.states.working.notification.appearance, bad);
    assert.throws(() => parseFlow(copy));
  }
  for (const position of [
    { x: 0 },
    { x: 1, y: 0.5 },
    { x: -1, y: 0 },
    { x: 50001, y: 0 },
    { x: 0, y: 2, z: 3 },
    null,
  ]) {
    f.states.working.position = position;
    assert.throws(() => parseFlow(f));
  }
});
test('vision sends high-detail image only to the model and validates before returning', async () => {
  const example = flowTemplate('approval'),
    input = { description: 'match it', image: 'data:image/png;base64,aGk=', example };
  const mock = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.headers.Authorization, 'Bearer test');
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.deepEqual(body.input[0].content[1], { type: 'input_image', image_url: input.image, detail: 'high' });
    return Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(example) }] }],
    });
  };
  assert.deepEqual(await vision(input, 'test', mock), example);
  example.states.request.notification.content.push({ kind: 'image', url: 'https://example.org/a.png' });
  await assert.rejects(vision(input, 'test', mock), /URLs/);
  example.states.request.notification.content.pop();
  example.states.request.on.accept = 'missing';
  await assert.rejects(vision(input, 'test', mock), /transition/);
  await assert.rejects(
    vision(input, 'test', async () => new Response(null, { status: 429 })),
    /429/,
  );
});
test('Redis forwarding keeps order and rejects cross-job and stale updates', async () => {
  const job = createJob(flowTemplate(), 'invoice');
  const received = [],
    errors = [];
  let listener;
  const client = {
    async subscribe(channel, fn) {
      assert.equal(channel, 'sonner-ssr:live:production:invoice');
      listener = fn;
    },
    async publish(channel, data) {
      assert.equal(channel, 'sonner-ssr:live:production:invoice');
      listener(data);
      listener(data);
    },
    async unsubscribe(_channel, fn) {
      assert.equal(listener, fn);
      listener = null;
    },
  };
  const error = (e) => errors.push(e.message);
  const close = await redisSubscriber({
    jobId: 'invoice',
    subscriber: client,
    receive: (f) => received.push(f.seq),
    onError: error,
    namespace: 'production',
  });
  const stop = redisPublisher({ job, client, onError: error, namespace: 'production' });
  job.progress(25);
  job.send('complete');
  await stop();
  listener(JSON.stringify({ ...job.snapshot(), id: 'other' }));
  assert.deepEqual(errors, ['Unexpected job']);
  // Every frame is a full snapshot, so the one that a newer one replaced is not sent.
  assert.deepEqual(received, [1, 3]);
  await close();
  assert.equal(listener, null);
});
test('jobs with the same id in two namespaces never meet in Redis', async () => {
  const listeners = new Map();
  const client = {
    subscribe: async (channel, listener) => listeners.set(channel, listener),
    unsubscribe: async (channel) => listeners.delete(channel),
    publish: async (channel, data) => listeners.get(channel)?.(data),
  };
  const received = [];
  const close = await redisSubscriber({
    jobId: '42',
    subscriber: client,
    receive: (frame) => received.push(frame.seq),
    onError: assert.fail,
    namespace: 'tenant-a',
  });
  for (const namespace of ['tenant-b', 'tenant-a'])
    await redisPublisher({ job: createJob(flowTemplate(), '42'), client, onError: assert.fail, namespace })();
  assert.deepEqual(received, [1]);
  await close();
  // Without one, two applications that share a Redis would read each other.
  await assert.rejects(redisSubscriber({ jobId: '42', subscriber: client, receive() {} }), /namespace/);
  assert.throws(() => redisPublisher({ job: createJob(flowTemplate(), '42'), client }), /namespace/);
});
test('configured mail and web push adapters send through bound clients', async () => {
  const sent = [];
  const notify = createNotifier({
    email: resend(
      {
        emails: {
          async send(mail) {
            sent.push(mail);
            return { error: null };
          },
        },
      },
      'noreply@example.org',
      'user@example.org',
    ),
    push: webPush(
      {
        async sendNotification(dest, data) {
          sent.push({ dest, ...JSON.parse(data) });
        },
      },
      'subscription',
    ),
  });
  const results = await notify(flowTemplate().states.ready.notification, ['email', 'push']);
  assert.ok(results.every((x) => x.ok));
  assert.equal(sent[0].to, 'user@example.org');
  assert.equal(sent[1].dest, 'subscription');
  assert.equal(sent[1].title, sent[0].subject);
});

test('screenshot styling survives agent handoff and rejects invalid visual overrides', () => {
  const flow = flowTemplate('approval');
  const doc = flow.states.request.notification;
  doc.behavior.closeButton = false;
  doc.appearance.padding = 15;
  const button = doc.content.at(-1).items[0];
  button.icon = 'none';
  assert.deepEqual(parseFlow(formatFlow(flow)), flow);
  doc.appearance.padding = 65;
  assert.throws(() => parseFlow(flow));
  doc.appearance.padding = 0;
  button.icon = 'unknown';
  assert.throws(() => parseFlow(flow));
});

test('web push can also be shown by the browser without a service worker', async () => {
  const sent = [];
  const client = { sendNotification: async (_, data) => sent.push(JSON.parse(data)) };
  const deliver = (options, actions = []) =>
    createNotifier({ push: webPush(client, 'phone', options) })(
      {
        version: 1,
        type: 'success',
        content: [
          { kind: 'title', text: 'Report ready' },
          { kind: 'text', text: 'Three pages' },
        ],
        ...(actions.length && { expanded: [{ kind: 'actions', items: actions }] }),
      },
      ['push'],
    );
  const link = { type: 'link', label: 'Open', url: '/reports/7' };
  await deliver(undefined, [link]);
  // What a service worker reads today stays the same.
  const old = { title: 'Report ready', body: 'Three pages', url: '/reports/7' };
  assert.deepEqual(sent.pop(), old);
  await deliver('https://app.example.org/home', [link]);
  const { web_push, notification, ...rest } = sent.pop();
  assert.deepEqual(rest, old);
  assert.equal(web_push, 8030);
  assert.deepEqual(notification, {
    title: 'Report ready',
    body: 'Three pages',
    navigate: 'https://app.example.org/reports/7',
  });
  await deliver('https://app.example.org/home');
  assert.equal(sent.pop().notification.navigate, 'https://app.example.org/home');
  assert.throws(() => webPush(client, 'phone', '/home'));
  assert.throws(() => webPush(client, 'phone', 'javascript:alert(1)'), TypeError);
});

test('the preview of the MCP server opens on the public site, without a local copy', async () => {
  const { spawn } = await import('node:child_process');
  const server = spawn(process.execPath, ['dist/mcp.mjs'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const flow = flowTemplate('approval');
  const params = { name: 'preview_flow', arguments: { flow } };
  server.stdin.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }) + '\n');
  let answer = '';
  for await (const chunk of server.stdout) answer += chunk;
  const { href, hash } = new URL(JSON.parse(answer).result.content[0].text);
  assert.ok(href.startsWith('https://tonysantana1492.github.io/sonner-ssr/studio.html#playground?flow='));
  // What follows the hash never reaches the server of the site.
  assert.deepEqual(JSON.parse(new URLSearchParams(hash.split('?')[1]).get('flow')), flow);
});
test('an action whose answer is a sign-in page has failed', async (t) => {
  const { createServer } = await import('node:http');
  const { postAction } = await import('../dist/live-client.js');
  const server = createServer((request, response) => {
    if (request.url === '/task') response.writeHead(302, { location: '/login' }).end();
    else response.end('Sign in');
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = 'http://127.0.0.1:' + server.address().port + '/task';
  await assert.rejects(postAction(address, { id: 'a', seq: 1, event: 'accept' }));
});
