# Amazon SES and SNS

Send an in-app notification, transactional email and SMS from the same server call. These channels are optional. Use a build of this branch and install only the AWS clients you need in the server application.

```sh
npm install @aws-sdk/client-sesv2 @aws-sdk/client-sns
```

## Configure once on the server

Start with the [authenticated realtime setup](realtime.md). Keep the application's existing auth and broker settings in `sonner.config.ts`. The example uses two application functions. `getAuthenticatedRecipient` returns the verified recipient or null. `getContact` looks up verified destinations and current preferences for that recipient, including tenant scope.

```ts
import { SESv2 } from '@aws-sdk/client-sesv2';
import { SNS } from '@aws-sdk/client-sns';
import { createDelivery } from 'sonner-ssr/channels';
import { ses, sns } from 'sonner-ssr/channels/aws';
import { defineConfig } from 'sonner-ssr/realtime/server';
import { getAuthenticatedRecipient, getContact } from './lib/users';

const mail = new SESv2({});
const messages = new SNS({});
const from = process.env.SES_FROM;
if (!from) throw Error('Set SES_FROM');

export const notifications = defineConfig({
  auth: getAuthenticatedRecipient,
  delivery: createDelivery({
    defaults: ['realtime', 'email'],
    base: 'https://app.example.org',
    async resolve(recipient) {
      const user = await getContact(recipient);
      return {
        email: user?.emailEnabled && user.email ? ses(mail, from, user.email) : null,
        sms: user?.smsEnabled && user.phone ? sns(messages, { phoneNumber: user.phone }) : null,
      };
    },
  }),
});
export const notify = notifications.notify;
```

Use the AWS SDK v3 aggregate clients with `sendEmail` and `publish` methods. Configure the region and the server's IAM role through the SDK. Grant the necessary `ses:SendEmail` and `sns:Publish` permissions. Use a verified sender and check the account's sandbox, destination and SMS origination requirements in your region. Sending can incur charges. Keep this module out of client components. Never accept a recipient, contact address, ARN or channel list from an untrusted request without authorization.

## Send

```ts
import { notify } from './sonner.config';

await notify(userId).success('Report ready');
await notify(userId).via('realtime', 'email', 'sms').success('Your appointment changed');
await notify(userId).via('realtime').info('Saved');
```

- Defaults start with realtime alone if omitted. A call to `.via(...)` replaces the defaults for that call. Only `notify` from the configured module uses these settings. Low-level `send`, `start`, `publish` and `invalidate` retain their realtime behavior.
- `resolve(recipient, requested)` runs once per distinct recipient for external delivery. The second argument lists external channels only. Return an adapter for each requested channel or `null` to skip it, even with an explicit override. A missing adapter produces an error. The browser message goes out to everyone without waiting for a provider. External delivery handles up to 16 recipients at a time, and each lookup and provider call can take `timeoutMs`, 30 seconds by default. A call that times out may still have been accepted. For large groups, send from a queue or a worker instead of a request. Repeated channel names and recipient IDs within a single call are deduplicated.
- A loading card and its progress stay in the browser. Only `finish`, `success` or `error` deliver a final message externally. Dismissal is silent. With only external channels selected the job has no browser card. Look up current consent at completion.
- Successful calls return the card ID. Provider acceptance does not guarantee receipt. For mixed or external delivery, failures reject with an `AggregateError` after the other attempts finish. Each `ChannelError` in `.errors` has `recipient`, `channel` and `cause`. Keep diagnostics private. A job whose external channels failed stays closed. If the browser update failed, call `success`, `error` or `dismiss` again: it repeats only the browser part and never sends a second email or text. Reconcile ambiguous provider failures before retrying. Retrying a whole fan-out can duplicate successful sends. Use an application outbox for durable workflows.
- Adapters send plain text with the title, text blocks and HTTP(S) links. Supply a trusted `base` for relative links. Use short, non-sensitive messages for SMS. Long SMS may be split and billed in multiple parts.

## SMS with a price limit

SNS is enough for simple texts. For a maximum price per message, a lifetime, a sender pool or a trial run, call AWS End User Messaging directly. Install `@aws-sdk/client-pinpoint-sms-voice-v2` and replace the `sms` adapter in `resolve`.

```ts
import { PinpointSMSVoiceV2 } from '@aws-sdk/client-pinpoint-sms-voice-v2';
import { sms } from 'sonner-ssr/channels/aws';

const texts = new PinpointSMSVoiceV2({});
const adapter = sms(texts, {
  phoneNumber: user.phone,
  originationIdentity: process.env.SMS_POOL_ID,
  maxPrice: '0.05', // US dollars. AWS refuses the message above this
  timeToLive: 300, // seconds, for codes that expire
});
```

`originationIdentity` is a phone number, sender ID or pool of your account. `messageType` is `TRANSACTIONAL` unless you set `PROMOTIONAL`. `configurationSetName` and `protectConfigurationId` name existing AWS settings, and `dryRun: true` validates without sending or charging. Grant `sms-voice:SendTextMessage`.

## Other SNS destinations

Bind one destination per adapter. Use an E.164 number for `sms`, a standard topic for `sns`, or an existing platform endpoint for `push`. Configure those destinations and subscriptions in AWS first. Use the existing channel API for a single shared topic, so a group does not publish to the same topic once per member.

```ts
import { createNotifier } from 'sonner-ssr/channels';
import { sns } from 'sonner-ssr/channels/aws';

const send = createNotifier({
  sns: sns(messages, { topicArn }),
  push: sns(messages, { targetArn: deviceEndpointArn }),
});
const results = await send(notificationJSON, ['sns', 'push']);
```

Inspect each result's `ok` field. Shared topics should only receive content authorized for all subscribers. SNS here publishes outbound messages. Browser delivery still uses the [SSE endpoint and its broker](realtime.md#brokers-and-recovery).

AWS references include [SES SendEmail](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html), [SNS Publish](https://docs.aws.amazon.com/sns/latest/api/API_Publish.html) and [SendTextMessage](https://docs.aws.amazon.com/pinpoint/latest/apireference_smsvoicev2/API_SendTextMessage.html).
