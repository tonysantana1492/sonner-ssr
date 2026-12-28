import { notifications } from '../../../../sonner.config';

// Only the E2E browser that opted into the interruption can close its own test stream.
const streams = new Map();
export async function GET(request) {
  const id = request.cookies.get('recovery-stream')?.value;
  if (!id) return notifications.GET(request);
  const controller = new AbortController();
  const signal = AbortSignal.any([request.signal, controller.signal]);
  streams.set(id, controller);
  signal.addEventListener('abort', () => {
    if (streams.get(id) === controller) streams.delete(id);
  }, { once: true });
  return notifications.GET(new Request(request.url, { headers: request.headers, signal }));
}

export async function POST(request) {
  const controller = streams.get(request.cookies.get('recovery-stream')?.value);
  if (!controller) return new Response(null, { status: 404 });
  controller.abort();
  // Finish during the gap, before the HTTP client can ask for a replay.
  await notifications.publish('reader', {
    id: 'report', seq: 2, sentAt: 2300, state: 'finished', done: true,
    notification: {
      version: 1, type: 'success', behavior: { sticky: true },
      content: [{ kind: 'title', text: 'Export completed' }],
    },
  });
  return new Response(null, { status: 204 });
}
