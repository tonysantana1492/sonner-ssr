import type { DeliveryChannel } from './channels.js';
import type { Recipient } from './realtime-server.js';

export class ChannelError extends Error {
  constructor(
    readonly recipient: Recipient,
    readonly channel: DeliveryChannel,
    cause: unknown,
  ) {
    super('Delivery failed on ' + channel, { cause });
  }
}
/** Run a bounded number at a time. One slow item holds a single slot, never the rest. The task must not reject. */
export async function pool<T>(items: Iterable<T>, size: number, run: (item: T) => Promise<unknown>) {
  const queue = Array.from(items).values();
  async function work() {
    for (const item of queue) await run(item);
  }
  await Promise.all(Array.from({ length: size }, work));
}
/** Try every recipient and return the failures, so one of them cannot leave out the others. */
export async function publishAll(
  users: ReadonlyMap<string, Recipient>,
  publish: (key: string) => unknown,
  concurrency = 64,
) {
  const errors: ChannelError[] = [];
  await pool(users, concurrency, async ([key, recipient]) => {
    try {
      await publish(key);
    } catch (cause) {
      errors.push(new ChannelError(recipient, 'realtime', cause));
    }
  });
  return errors;
}
