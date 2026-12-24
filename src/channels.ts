import type { Recipient } from './realtime-server.js';
import { parseNotification, notificationTitle, type NotificationJSON } from './json.js';
import { actions, walk } from './flow.js';
export type Channel = 'toast' | 'inbox' | 'push' | 'sms' | 'sns' | 'email' | 'slack' | 'discord';
/** Relative links only work on your site. Pass its address as base to resolve them for other channels. */
export function payload(input: unknown, base?: string) {
  return describe(parseNotification(input), base);
}
function describe(notification: NotificationJSON, base?: string) {
  const lines: string[] = [];
  walk(notification, (b) => {
    if ('text' in b && b.kind !== 'title') lines.push(b.text);
  });
  return {
    notification,
    title: notificationTitle(notification),
    body: lines.join('\n'),
    links: actions(notification)
      .filter((a) => a.url)
      .map(({ label, url }) => ({ label, url: base ? new URL(url as string, base).href : url })),
  };
}
export type Adapter = (message: ReturnType<typeof payload>) => unknown;
export function createNotifier(adapters: Partial<Record<Channel, Adapter>>, { base }: { base?: string } = {}) {
  if (base) new URL(base);
  return async function notify(input: unknown, channels: Channel[]) {
    const message = payload(input, base);
    return Promise.all(
      [...new Set(channels)].map(async (channel) => {
        const deliver = adapters[channel];
        try {
          if (!Object.hasOwn(adapters, channel) || !deliver) throw Error('Channel not configured');
          await deliver(structuredClone(message));
          return { channel, ok: true };
        } catch (error) {
          return { channel, ok: false, error };
        }
      }),
    );
  };
}
// Slack reads these three as markup, including links and mentions of a whole channel.
const literal = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function webhook(channel: 'slack' | 'discord', endpoint: string): Adapter {
  return async ({ title, body, links }) => {
    const text = [title, body, ...links.map((l) => l.label + ' ' + l.url)].filter(Boolean).join('\n');
    const data =
      channel === 'slack'
        ? { text: literal(text), mrkdwn: false, unfurl_links: false, unfurl_media: false }
        : { content: text, allowed_mentions: { parse: [] } };
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw Error(channel + ' delivery failed (' + response.status + ')');
  };
}
export const email =
  (send: (mail: { subject: string; text: string }) => unknown): Adapter =>
  ({ title, body, links }) =>
    send({ subject: title, text: [body, ...links.map((l) => l.label + ' ' + l.url)].join('\n') });
export const push =
  (send: (payload: { title: string; body: string; url?: string | undefined }) => unknown): Adapter =>
  ({ title, body, links }) =>
    send({ title, body, url: links[0]?.url });

// Bind configured server clients so credentials, destinations and subscriptions never come from notification JSON.
export function resend(
  client: {
    emails: {
      send: (mail: { from: string; to: string; subject: string; text: string }) => Promise<{ error: unknown }>;
    };
  },
  from: string,
  to: string,
): Adapter {
  return email(async (mail) => {
    const result = await client.emails.send({ ...mail, from, to });
    if (result.error) throw Error('Email delivery failed');
  });
}
export function webPush<T>(
  client: { sendNotification: (subscription: T, data: string) => Promise<unknown> },
  subscription: T,
): Adapter {
  return push((data) => client.sendNotification(subscription, JSON.stringify(data)));
}

type External = Exclude<Channel, 'toast' | 'inbox'>;
export type DeliveryChannel = 'realtime' | External;
type Destinations = Partial<Record<External, Adapter | null>>;
type DeliveryOptions = {
  defaults?: readonly DeliveryChannel[];
  base?: string;
  resolve(recipient: Recipient, requested: readonly External[]): Destinations | Promise<Destinations>;
};
export class ChannelError extends Error {
  constructor(
    readonly recipient: Recipient,
    readonly channel: DeliveryChannel,
    cause: unknown,
  ) {
    super('Delivery failed on ' + channel, { cause });
  }
}

/** Bind destinations at send time. An explicit null respects opt-outs, an absent adapter is a configuration error. */
export function createDelivery({ defaults = ['realtime'], base, resolve }: DeliveryOptions) {
  if (base && !['http:', 'https:'].includes(new URL(base).protocol)) throw TypeError('Expected an HTTP(S) base URL');
  const allowed = new Set(['realtime', 'email', 'sms', 'push', 'sns', 'slack', 'discord']);
  function select(channels: readonly DeliveryChannel[]) {
    if (!channels.length || channels.some((channel) => !allowed.has(channel)))
      throw TypeError('Invalid delivery channel');
    return Object.freeze([...new Set(channels)]);
  }
  const fallback = select(defaults);
  return (
    recipients: readonly Recipient[],
    address: (user: Recipient) => string,
    channels: readonly DeliveryChannel[] = fallback,
  ) => {
    const chosen = channels === fallback ? fallback : select(channels);
    const realtime = chosen.includes('realtime');
    const external = Object.freeze(chosen.filter((channel) => channel !== 'realtime'));
    if (!external.length) return { keys: [...new Set(recipients.map(address))] };
    const users = new Map<string, Recipient>();
    for (const recipient of recipients) {
      const user =
        typeof recipient === 'string'
          ? recipient
          : Object.freeze({ tenantId: recipient.tenantId, userId: recipient.userId });
      users.set(address(user), user);
    }
    async function deliver(doc: NotificationJSON, publish: (key: string) => unknown) {
      const message = describe(doc, base);
      const errors: ChannelError[] = [];
      const entries = [...users];
      async function one([key, recipient]: [string, Recipient]) {
        async function attempt(channel: DeliveryChannel, run: () => unknown) {
          try {
            await run();
          } catch (cause) {
            errors.push(new ChannelError(recipient, channel, cause));
          }
        }
        const live = realtime && attempt('realtime', () => publish(key));
        let adapters: Destinations;
        try {
          adapters = await resolve(recipient, external);
        } catch (cause) {
          for (const channel of external) errors.push(new ChannelError(recipient, channel, cause));
          await live;
          return;
        }
        await Promise.all([
          live,
          ...external.map((channel) =>
            attempt(channel, () => {
              if (!Object.hasOwn(adapters, channel)) throw Error('Channel not configured');
              const adapter = adapters[channel];
              if (adapter === null) return;
              if (typeof adapter !== 'function') throw Error('Channel not configured');
              return adapter(structuredClone(message));
            }),
          ),
        ]);
      }
      for (let i = 0; i < entries.length; i += 16) await Promise.all(entries.slice(i, i + 16).map(one));
      if (errors.length) throw new AggregateError(errors, 'One or more notification deliveries failed');
    }
    return { keys: realtime ? [...users.keys()] : [], deliver };
  };
}
export type Delivery = ReturnType<typeof createDelivery>;
