import type { Recipient } from './realtime-server.js';
import { ChannelError, pool, publishAll } from './fanout.js';
import { composeNotification, notificationTitle, type MessageInput, type NotificationJSON } from './json.js';
import { actions, walk } from './flow.js';
import { shorten } from './shorten.js';
export type Channel = 'toast' | 'inbox' | 'push' | 'sms' | 'sns' | 'email' | 'slack' | 'discord';
/** Relative links only work on your site. Pass its address as base to resolve them for other channels. */
export function payload(input: MessageInput | NotificationJSON, base?: string) {
  return describe(composeNotification(input), base);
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
// A link of another scheme would only fail when a message with a relative one is sent.
function checkBase(base?: string) {
  if (base && !(URL.canParse(base) && /^https?:$/.test(new URL(base).protocol)))
    throw TypeError('Expected an HTTP(S) base URL');
}
export function createNotifier(adapters: Partial<Record<Channel, Adapter>>, { base }: { base?: string } = {}) {
  checkBase(base);
  return async function notify(input: MessageInput | NotificationJSON, channels: Channel[]) {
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
// Discord reads Markdown, where a text could hide the address of a link. A bare address stays as it is.
const escaped = (text: string) =>
  text.replace(/https?:\/\/[^\s\\`*~|<>[\]()]+|[\\`*_~|<>[\]()#-]/g, (part) => (part[1] ? part : '\\' + part));
const discordLength = 2000;
// The 4096 bytes of a push service, without the header and the seal of its encryption.
const pushBytes = 3993;
export function webhook(channel: 'slack' | 'discord', endpoint: string): Adapter {
  // The address is a secret, so no error repeats it.
  const address = URL.canParse(endpoint) && new URL(endpoint);
  // fetch refuses credentials in an address, and repeats it whole.
  if (!address || !/^https?:$/.test(address.protocol) || address.username || address.password)
    throw TypeError('Expected the address of a webhook of ' + channel);
  return async ({ title, body, links }) => {
    const safe = channel === 'slack' ? (text: string) => text : escaped;
    const end = links.map((l) => safe(l.label) + ' ' + l.url);
    let middle = safe(body);
    if (channel === 'discord') {
      // The title and the links matter most. Half of an escape would show its bar.
      let room = discordLength - safe(title).length - 1;
      for (let i = 0; i < end.length; i++) {
        const { length } = end[i] as string;
        if (length < room) room -= length + 1;
        else end.splice(i--, 1);
      }
      middle = room > 1 ? shorten(middle, room).replace(/\\+…$/, '…') : '';
    }
    const text = [safe(title), middle, ...end].filter(Boolean).join('\n');
    const data =
      channel === 'slack'
        ? { text: literal(text), mrkdwn: false, unfurl_links: false, unfurl_media: false }
        : { content: text, allowed_mentions: { parse: [] } };
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      // Another address did not get the message, and must not get it either.
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    // An answer that nobody reads can hold its connection.
    await response.body?.cancel();
    if (!response.ok) throw Error(channel + ' delivery failed (' + response.status + ')');
  };
}
export const email =
  (send: (mail: { subject: string; text: string }) => unknown): Adapter =>
  ({ title, body, links }) =>
    // A line break in a subject starts another header in some mail libraries.
    send({
      subject: title.replace(/\s+/g, ' '),
      text: [body || title, ...links.map((l) => l.label + ' ' + l.url)].join('\n'),
    });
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
/**
 * Pass the address to open as page and browsers with declarative push show the notification themselves,
 * even without a service worker. Other browsers read title, body and url in the worker as before.
 */
export function webPush<T>(
  client: { sendNotification: (subscription: T, data: string) => Promise<unknown> },
  subscription: T,
  page?: string,
): Adapter {
  if (page !== undefined && !['http:', 'https:'].includes(new URL(page).protocol))
    throw TypeError('Expected an HTTP(S) page');
  return push(({ title, body, url }) => {
    const large = (data: string) => new TextEncoder().encode(data).length > pushBytes;
    let link = url;
    const write = (text: string) =>
      JSON.stringify({
        ...(page && {
          web_push: 8030,
          notification: { title, body: text, navigate: new URL(link ?? page, page).href },
        }),
        title,
        body: text,
        url: link,
      });
    // A link that leaves no room is left out, and the notification opens the page.
    if (large(write(''))) {
      link = undefined;
      // The encoded fallback page and title alone can exceed the budget.
      if (large(write(''))) throw new RangeError('Web Push payload too large');
    }
    let data = write(body);
    for (let max = body.length; max && large(data);) {
      max = Math.floor(max * 0.9);
      data = write(max ? shorten(body, max) : '');
    }
    return client.sendNotification(subscription, data);
  });
}

type External = Exclude<Channel, 'toast' | 'inbox'>;
export type DeliveryChannel = 'realtime' | External;
type Destinations = Partial<Record<External, Adapter | null>>;
type DeliveryOptions = {
  defaults?: readonly DeliveryChannel[];
  base?: string;
  /** Longest wait for each lookup and each provider call. */
  timeoutMs?: number;
  resolve(recipient: Recipient, requested: readonly External[]): Destinations | Promise<Destinations>;
};
export { ChannelError };

/** Bind destinations at send time. An explicit null respects opt-outs, an absent adapter is a configuration error. */
export function createDelivery({ defaults = ['realtime'], base, timeoutMs = 30_000, resolve }: DeliveryOptions) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 600_000)
    throw RangeError('Expected a timeout of 1–600000 ms');
  checkBase(base);
  const allowed = new Set(['realtime', 'email', 'sms', 'push', 'sns', 'slack', 'discord']);
  function select(channels: readonly DeliveryChannel[]) {
    if (!channels.length || channels.some((channel) => !allowed.has(channel)))
      throw TypeError('Invalid delivery channel');
    return Object.freeze([...new Set(channels)]);
  }
  const fallback = select(defaults);
  // The provider may still accept a message after this. Its result is unknown, not negative.
  async function limited<T>(run: () => T | Promise<T>) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error('Delivery timed out')), timeoutMs);
    });
    try {
      return await Promise.race([(async () => run())(), late]);
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    recipients: readonly Recipient[],
    address: (user: Recipient) => string,
    channels: readonly DeliveryChannel[] = fallback,
  ) => {
    const chosen = channels === fallback ? fallback : select(channels);
    const realtime = chosen.includes('realtime');
    const external = Object.freeze(chosen.filter((channel) => channel !== 'realtime'));
    const users = new Map<string, Recipient>();
    for (const recipient of recipients) {
      const user =
        typeof recipient === 'string'
          ? recipient
          : Object.freeze({ tenantId: recipient.tenantId, userId: recipient.userId });
      users.set(address(recipient), user);
    }
    if (!external.length) return { users };
    async function deliver(doc: NotificationJSON, publish: (key: string) => unknown, concurrency?: number) {
      const message = describe(doc, base);
      const errors: ChannelError[] = [];
      async function one(recipient: Recipient) {
        const fail = (channel: External, cause: unknown) => errors.push(new ChannelError(recipient, channel, cause));
        let adapters: Destinations;
        try {
          adapters = await limited(() => resolve(recipient, external));
        } catch (cause) {
          for (const channel of external) fail(channel, cause);
          return;
        }
        await Promise.all(
          external.map(async (channel) => {
            try {
              if (!Object.hasOwn(adapters, channel)) throw Error('Channel not configured');
              const adapter = adapters[channel];
              if (adapter === null) return;
              if (typeof adapter !== 'function') throw Error('Channel not configured');
              await limited(() => adapter(structuredClone(message)));
            } catch (cause) {
              fail(channel, cause);
            }
          }),
        );
      }
      // The browser never waits for a provider, nor a provider for the broker.
      const [live] = await Promise.all([
        realtime ? publishAll(users, publish, concurrency) : [],
        pool(users.values(), 16, one),
      ]);
      errors.unshift(...live);
      if (errors.length) throw new AggregateError(errors, 'One or more notification deliveries failed');
    }
    return { users: realtime ? users : new Map<string, Recipient>(), deliver };
  };
}
export type Delivery = ReturnType<typeof createDelivery>;
