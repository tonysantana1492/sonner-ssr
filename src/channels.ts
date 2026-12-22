import { parseNotification, notificationTitle } from './json.js';
import { actions, walk } from './flow.js';
export type Channel = 'toast' | 'inbox' | 'push' | 'email' | 'slack' | 'discord';
/** Relative links only work on your site. Pass its address as base to resolve them for other channels. */
export function payload(input: unknown, base?: string) {
  const notification = parseNotification(input),
    lines: string[] = [];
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
type Adapter = (message: ReturnType<typeof payload>) => unknown;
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
