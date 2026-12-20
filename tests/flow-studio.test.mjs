import test from 'node:test';
import assert from 'node:assert/strict';
import { template } from 'sonner-ssr/designer';
import { parseFlow, formatFlow } from 'sonner-ssr/flow';
import { createJob, redisPublisher, redisSubscriber } from 'sonner-ssr/live/server';
import { resend, webPush, createNotifier } from 'sonner-ssr/channels';
import { vision } from '../scripts/vision.mjs';

test('node layout, typography and movement round trip and validate', () => {
  const f = template();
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
  const example = template('approval'),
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
  const job = createJob(template(), 'invoice');
  const received = [],
    errors = [];
  let listener;
  const client = {
    async subscribe(channel, fn) {
      assert.equal(channel, 'sonner-ssr:live:invoice');
      listener = fn;
    },
    async publish(channel, data) {
      assert.equal(channel, 'sonner-ssr:live:invoice');
      listener(data);
      listener(data);
    },
    async unsubscribe(_channel, fn) {
      assert.equal(listener, fn);
      listener = null;
    },
  };
  const error = (e) => errors.push(e.message);
  const close = await redisSubscriber('invoice', client, (f) => received.push(f.seq), error);
  const stop = redisPublisher(job, client, error);
  job.progress(25);
  job.send('complete');
  await stop();
  listener(JSON.stringify({ ...job.snapshot(), id: 'other' }));
  assert.deepEqual(errors, ['Unexpected job']);
  assert.deepEqual(received, [1, 2, 3]);
  await close();
  assert.equal(listener, null);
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
  const results = await notify(template().states.ready.notification, ['email', 'push']);
  assert.ok(results.every((x) => x.ok));
  assert.equal(sent[0].to, 'user@example.org');
  assert.equal(sent[1].dest, 'subscription');
  assert.equal(sent[1].title, sent[0].subject);
});

test('screenshot styling survives agent handoff and rejects invalid visual overrides', () => {
  const flow = template('approval');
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
