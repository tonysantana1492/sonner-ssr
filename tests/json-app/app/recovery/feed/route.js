import { createRealtime, memoryBroker } from 'sonner-ssr/realtime';

// Each request has its own journal and subscriptions. Exercise the handoff to a
// browser over the actual SSE route, including a failing secondary consumer.
export function GET(request) {
  const journal = memoryBroker();
  return createRealtime({
    ...journal,
    subscribe(owner, listener, resume) {
      const send = (id, text) => journal.publish(owner, {
        id, state: 'ready', done: true, seq: 1, sentAt: Date.now(),
        notification: {
          version: 1, type: 'success', behavior: { sticky: true },
          content: [{ kind: 'title', text }],
        },
      });
      const previous = journal.subscribe(owner, () => {});
      previous();
      send('stored', 'From the journal');
      const failed = Error('Secondary reader stopped');
      const detach = journal.subscribe(owner, (frame) => {
        if (frame.id === 'live') throw failed;
      });
      const close = journal.subscribe(owner, listener, {
        ...resume,
        after: '0',
        ready(cursor, reset) {
          resume.ready(cursor, reset);
          send('during', 'During replay');
        },
      });
      previous();
      try {
        send('live', 'After reconnect');
      } catch (error) {
        if (error !== failed) throw error;
      } finally {
        detach();
      }
      return close;
    },
  }).routes({ authorize: () => 'reader' }).GET(request);
}
