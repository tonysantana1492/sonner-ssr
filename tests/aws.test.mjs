import test from 'node:test';
import assert from 'node:assert/strict';
import { createDelivery, createNotifier, ChannelError } from 'sonner-ssr/channels';
import { ses, sms, sns } from 'sonner-ssr/channels/aws';
import { defineConfig, createRealtime } from 'sonner-ssr/realtime/server';
import { flowTemplate } from 'sonner-ssr/json';

const from = 'alerts@example.org',
  to = 'alice@example.org',
  phoneNumber = '+12025550123';
const topicArn = 'arn:aws:sns:us-east-1:123456789012:updates';
const targetArn = 'arn:aws:sns:us-east-1:123456789012:endpoint/GCM/mobile/1234';
function setup(options, config = {}) {
  const frames = [];
  const api = defineConfig({
    auth: () => null,
    broker: { publish: (key, frame) => frames.push([key, frame]), subscribe: () => () => {} },
    delivery: createDelivery(options),
    ...config,
  });
  return { ...api, frames };
}
test('SES and SNS work with existing channel adapters, text and trusted destinations', async () => {
  const calls = [];
  const client = { sendEmail: async (input) => calls.push(input), publish: async (input) => calls.push(input) };
  const send = createNotifier(
    {
      email: ses(client, from, to),
      sms: sns(client, { phoneNumber }),
      sns: sns(client, { topicArn }),
      push: sns(client, { targetArn }),
    },
    { base: 'https://app.example.org/' },
  );
  const results = await send(flowTemplate().states.ready.notification, ['email', 'sms', 'sns', 'push', 'sms']);
  assert.deepEqual(
    results.map((x) => x.ok),
    [true, true, true, true],
  );
  const [mail, sms, topic, push] = calls;
  assert.equal(mail.FromEmailAddress, from);
  assert.deepEqual(mail.Destination, { ToAddresses: [to] });
  assert.deepEqual(mail.Content.Simple.Subject, { Data: 'Your report is ready', Charset: 'UTF-8' });
  const Message = mail.Content.Simple.Body.Text.Data;
  assert.match(Message, /https:\/\/app.example.org\/report.pdf/);
  assert.deepEqual(sms, { PhoneNumber: phoneNumber, Message });
  assert.deepEqual(topic, { TopicArn: topicArn, Message });
  assert.deepEqual(push, { TargetArn: targetArn, Message });
});
test('defaults, explicit selection, opt-outs, per-tenant lookup and recipient deduplication', async () => {
  const a = { tenantId: 'a', userId: '1' },
    b = { tenantId: 'b', userId: '1' };
  const lookups = [],
    mails = [],
    texts = [];
  const api = setup(
    {
      defaults: ['realtime', 'email', 'email'],
      async resolve(user, channels) {
        lookups.push([user, channels]);
        return {
          email: user.tenantId === 'a' ? ses({ sendEmail: async (m) => mails.push(m) }, from, to) : null,
          sms: sns({ publish: async (m) => texts.push(m) }, { phoneNumber }),
        };
      },
    },
    { group: () => [a, b, { ...a }] },
  );
  const id = await api.notify.group('team').info('¡Listo!');
  assert.deepEqual(lookups, [
    [a, ['email']],
    [b, ['email']],
  ]);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].Content.Simple.Body.Text.Data, '¡Listo!');
  assert.equal(texts.length, 0);
  assert.equal(api.frames.length, 2);
  assert.ok(api.frames.every(([, frame]) => frame.id === id));
  assert.ok(!JSON.stringify(api.frames).includes(to));
  await api.notify(a).via('sms', 'sms').warning('Review');
  assert.deepEqual(texts, [{ Message: 'Review', PhoneNumber: phoneNumber }]);
  assert.equal(api.frames.length, 2);
  await api.notify(a).via('realtime').info('Browser');
  await api.send(a, { type: 'info', title: 'Legacy' });
  assert.equal(api.frames.length, 4);
  assert.equal(lookups.length, 3);
  await api.notify(a).via('realtime', 'email', 'sms').success('Ready');
  assert.equal(api.frames.length, 5);
  assert.equal(mails.length, 2);
  assert.equal(texts.length, 2);
});
test('only the terminal update can send externally and preferences are resolved at that point', async () => {
  let enabled = true;
  const sent = [];
  const { notify, frames } = setup({
    defaults: ['realtime', 'sms'],
    resolve: () => ({ sms: enabled ? (m) => sent.push(m.title) : null }),
  });
  const task = await notify('a').loading('Preparing');
  await task.progress(25);
  await task.update({ type: 'info', title: 'Rendering' });
  assert.deepEqual(sent, []);
  enabled = false;
  await task.success('Ready');
  assert.deepEqual(sent, []);
  assert.equal(frames.length, 4);
  enabled = true;
  const dismissed = await notify('a').loading('Busy');
  await dismissed.dismiss();
  assert.deepEqual(sent, []);
  const emailOnly = await notify('a').via('sms').loading('Wait');
  await emailOnly.progress(50);
  await emailOnly.error('Failed');
  assert.deepEqual(sent, ['Failed']);
  assert.equal(frames.length, 6);
});
test('partial delivery collects scoped failures and prevents duplicate terminal sends', async () => {
  const sent = [];
  const { notify, frames } = setup({
    defaults: ['realtime', 'sms', 'email'],
    resolve(user) {
      if (user === 'b') throw Error('lookup failed');
      return {
        sms: sns(
          {
            publish: async () => {
              throw Error('throttled');
            },
          },
          { phoneNumber },
        ),
        email: (m) => sent.push(m.title),
      };
    },
  });
  const task = await notify(['a', 'b']).loading('Loading');
  await assert.rejects(task.success('Ready'), (e) => {
    assert.ok(e instanceof AggregateError);
    assert.ok(e.errors.every((error) => error instanceof ChannelError));
    assert.deepEqual(e.errors.map((x) => [x.recipient, x.channel, x.cause.message]).sort(), [
      ['a', 'sms', 'throttled'],
      ['b', 'email', 'lookup failed'],
      ['b', 'sms', 'lookup failed'],
    ]);
    return true;
  });
  await assert.rejects(task.error('Retry'), /closed/);
  assert.equal(frames.length, 4);
  assert.deepEqual(sent, ['Ready']);
});
test('missing channels, invalid destinations and oversized SMS fail before AWS requests', async () => {
  const api = setup({ resolve: () => ({}) });
  await assert.rejects(
    api.notify('a').via('email').success('Test'),
    (e) => e.errors[0].cause.message === 'Channel not configured',
  );
  await assert.rejects(api.notify('a').via('constructor').success('Test'), /Invalid delivery/);
  await assert.rejects(createRealtime().notify('a').via('sms').info('Test'), /Configure delivery/);
  let calls = 0;
  const client = { sendEmail: async () => calls++, publish: async () => calls++ };
  const msg = { title: 'Test', body: '', links: [] };
  for (const target of [
    { phoneNumber: '555' },
    { phoneNumber, topicArn },
    { topicArn: targetArn },
    { targetArn: topicArn },
    { topicArn: topicArn + '.fifo' },
    {},
  ])
    await assert.rejects(sns(client, target)(msg), TypeError);
  await assert.rejects(sns(client, { phoneNumber })({ ...msg, body: 'a'.repeat(1601) }), RangeError);
  await assert.rejects(ses(client, from, to + '\r\nCc:foo@example.org')(msg), TypeError);
  assert.equal(calls, 0);
});

test('an unavailable realtime broker cannot suppress a selected email', async () => {
  const sent = [];
  const { notify } = setup(
    { resolve: (user) => ({ email: () => sent.push(user) }) },
    {
      broker: {
        publish() {
          throw Error('offline');
        },
        subscribe() {
          return () => {};
        },
      },
    },
  );
  await assert.rejects(
    notify('u').via('realtime', 'email').success('Ready'),
    (e) => e.errors.length === 1 && e.errors[0].channel === 'realtime' && e.errors[0].cause.message === 'offline',
  );
  assert.deepEqual(sent, ['u']);
});

test('End User Messaging sends one text with its price limit and lifetime', async () => {
  const calls = [];
  const client = { sendTextMessage: async (input) => calls.push(input) };
  const msg = { title: 'Code', body: 'Expires soon', links: [] };
  await sms(client, { phoneNumber, originationIdentity: 'pool-1' })(msg);
  await sms(client, {
    phoneNumber,
    originationIdentity: 'pool-1',
    messageType: 'PROMOTIONAL',
    maxPrice: '0.05',
    timeToLive: 300,
    configurationSetName: 'events',
    protectConfigurationId: 'protect-1',
    dryRun: true,
  })(msg);
  const common = {
    DestinationPhoneNumber: phoneNumber,
    OriginationIdentity: 'pool-1',
    MessageBody: 'Code\nExpires soon',
  };
  assert.deepEqual(calls, [
    { ...common, MessageType: 'TRANSACTIONAL' },
    {
      ...common,
      MessageType: 'PROMOTIONAL',
      MaxPrice: '0.05',
      TimeToLive: 300,
      ConfigurationSetName: 'events',
      ProtectConfigurationId: 'protect-1',
      DryRun: true,
    },
  ]);
  calls.length = 0;
  for (const wrong of [
    { phoneNumber: '555' },
    { originationIdentity: '' },
    { maxPrice: '1' },
    { maxPrice: 0.05 },
    { timeToLive: 4 },
    { timeToLive: 1.5 },
  ])
    await assert.rejects(sms(client, { phoneNumber, originationIdentity: 'pool-1', ...wrong })(msg), TypeError);
  await assert.rejects(
    sms(client, { phoneNumber, originationIdentity: 'pool-1' })({ ...msg, body: 'a'.repeat(1601) }),
    RangeError,
  );
  assert.equal(calls.length, 0);
});
