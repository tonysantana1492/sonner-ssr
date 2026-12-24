import type { Adapter } from './channels.js';

// Structural clients keep the AWS SDK and its credential providers in the app.
type Text = { Data: string; Charset: 'UTF-8' };
type Mail = {
  FromEmailAddress: string;
  Destination: { ToAddresses: string[] };
  Content: { Simple: { Subject: Text; Body: { Text: Text } } };
};
type Message = { Message: string; PhoneNumber?: string; TopicArn?: string; TargetArn?: string };
export type SnsDestination =
  | { phoneNumber: string; topicArn?: never; targetArn?: never }
  | { topicArn: string; phoneNumber?: never; targetArn?: never }
  | { targetArn: string; phoneNumber?: never; topicArn?: never };

function plain({ title, body, links }: Parameters<Adapter>[0]) {
  return [
    title,
    body,
    ...links.filter(({ url }) => /^https?:\/\//i.test(url ?? '')).map(({ label, url }) => label + ' ' + url),
  ]
    .filter(Boolean)
    .join('\n');
}
const utf8 = (Data: string): Text => ({ Data, Charset: 'UTF-8' });

/** Bind a single server-selected recipient to an AWS SDK v3 SESv2 client. */
export function ses(client: { sendEmail(input: Mail): Promise<unknown> }, from: string, to: string): Adapter {
  return async (message) => {
    if (![from, to].every((address) => typeof address === 'string' && /^[^\s@,;<>]+@[^\s@,;<>]+$/.test(address)))
      throw TypeError('Expected one sender and one recipient email address');
    await client.sendEmail({
      FromEmailAddress: from,
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: utf8(message.title.replace(/[\r\n]+/g, ' ')),
          Body: { Text: utf8(plain(message)) },
        },
      },
    });
  };
}

/** Bind exactly one direct SMS number, standard SNS topic or platform endpoint. */
export function sns(client: { publish(input: Message): Promise<unknown> }, destination: SnsDestination): Adapter {
  const { phoneNumber, topicArn, targetArn } = destination;
  return async (message) => {
    if ([phoneNumber, topicArn, targetArn].filter((v) => v !== undefined).length !== 1)
      throw TypeError('Expected exactly one SNS destination');
    const Message = plain(message);
    if (phoneNumber !== undefined) {
      if (typeof phoneNumber !== 'string' || !/^\+[1-9]\d{1,14}$/.test(phoneNumber))
        throw TypeError('Expected an E.164 phone number');
      if (Array.from(Message).length > 1600) throw RangeError('SMS exceeds 1600 characters');
      await client.publish({ PhoneNumber: phoneNumber, Message });
      return;
    }
    const arn = topicArn ?? targetArn;
    const resource = typeof arn === 'string' && /^arn:[^:\s]+:sns:[^:\s]+:\d{12}:([^:\s]+)$/.exec(arn)?.[1];
    const pattern = topicArn !== undefined ? /^[a-zA-Z0-9_-]{1,256}$/ : /^endpoint\/[^/]+\/[^/]+\/[^/]+$/;
    if (!resource || !pattern.test(resource)) throw TypeError('Expected a standard SNS topic or platform endpoint ARN');
    if (new TextEncoder().encode(Message).length > 262144) throw RangeError('SNS message exceeds 256 KiB');
    await client.publish(topicArn !== undefined ? { TopicArn: topicArn, Message } : { TargetArn: arn, Message });
  };
}
