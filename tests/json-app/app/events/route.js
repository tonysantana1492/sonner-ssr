import { createJob, liveRoutes } from 'sonner-ssr/live/server';
import { flowTemplate } from 'sonner-ssr/json';
// Single-process test fixture. Each test receives a different job.
const jobs = new Map();
export async function PUT(req) {
  const raw = await req.text();
  let job;
  try {
    job = createJob(raw || flowTemplate());
  } catch {
    return new Response(null, { status: 400 });
  }
  const id = job.snapshot().id;
  jobs.set(id, job);
  setTimeout(() => {
    if (!job.snapshot().done) job.dismiss();
    jobs.delete(id);
  }, 60000);
  return Response.json({ id });
}
export const { GET, POST } = liveRoutes({
  origin: process.env.JSON_URL,
  resolve: async (req) => jobs.get(new URL(req.url).searchParams.get('id')) ?? null,
  handle: async (_req, event) => {
    if (!['retry', 'cancel', 'inspect'].includes(event)) throw Error();
  },
});
export async function PATCH(req) {
  const { id, event, value } = await req.json();
  const job = jobs.get(id);
  if (event) job.send(event);
  else job.progress(value);
  return Response.json(job.snapshot());
}
