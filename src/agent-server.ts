import { parseAgent, agentFlow, validateAnswers, type Answers } from './agent.js';
import { parseNotification } from './json.js';
import { createJob } from './live-server.js';
import { type Frame, validName } from './flow.js';

export interface AgentStore {
  load(id: string): Frame | undefined;
  // Synchronous compare-and-swap. Throw on stale writes. Use one writer per job.
  save(frame: Frame, previous: number): void;
}
export function createAgentJob(input: unknown, id: string, store?: AgentStore) {
  const design = parseAgent(input);
  const restore = store?.load(id);
  const job = createJob(
    agentFlow(design),
    id,
    store ? { ...(restore && { restore }), save: (f, n) => store.save(f, n) } : undefined,
  );
  return {
    snapshot: job.snapshot,
    stream: job.stream,
    subscribe: job.subscribe,
    async respond(
      command: { id: string; seq: number; event: string; answers?: unknown },
      handle: (event: string, answers: Answers, frame: Frame) => Promise<void>,
    ) {
      if (!command || command.id !== id || !validName(command.event) || !Number.isSafeInteger(command.seq))
        throw TypeError('Invalid action');
      const fields = ['submit', 'approve'].includes(command.event) ? design.fields : [];
      const answers = validateAnswers(fields, command.answers === undefined ? {} : command.answers);
      return job.dispatch(command.event, command.seq, (event, frame) => handle(event, answers, frame));
    },
    progress(value: number) {
      if (job.snapshot().state !== 'running') throw Error('Not running');
      return job.progress(value);
    },
    complete(summary?: string) {
      if (summary === undefined) return job.send('complete');
      if (typeof summary !== 'string' || !summary.trim() || summary.length > 2400) throw TypeError('Invalid result');
      if (job.snapshot().state !== 'running') throw Error('Not running');
      return job.send(
        'complete',
        parseNotification({
          version: 1,
          type: 'success',
          content: [
            { kind: 'title', text: design.success },
            ...(summary.match(/[\s\S]{1,230}/gu) ?? []).map((text) => ({ kind: 'description', text })),
          ],
          appearance: { accent: design.accent, radius: design.radius },
        }),
      );
    },
    fail: () => job.send('fail'),
    cancel: () => job.send(job.snapshot().state === 'running' ? 'cancel' : 'reject'),
  };
}
export function agentRoutes(options: {
  origin: string;
  resolve: (request: Request) => Promise<ReturnType<typeof createAgentJob> | null>;
  handle: (request: Request, event: string, answers: Answers, frame: Frame) => Promise<void>;
}) {
  return {
    async GET(request: Request) {
      const job = await options.resolve(request);
      return job?.stream(request.signal) ?? new Response(null, { status: 404 });
    },
    async POST(request: Request) {
      if (request.headers.get('origin') !== options.origin) return new Response(null, { status: 403 });
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return new Response(null, { status: 415 });
      const job = await options.resolve(request);
      if (!job) return new Response(null, { status: 404 });
      const reader = request.body?.getReader();
      if (!reader) return new Response(null, { status: 400 });
      const decoder = new TextDecoder();
      let body = '',
        size = 0;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 65536) {
            await reader.cancel();
            return new Response(null, { status: 413 });
          }
          body += decoder.decode(value, { stream: true });
        }
        const command = JSON.parse(body + decoder.decode());
        await job.respond(command, (event, answers, frame) => options.handle(request, event, answers, frame));
        return new Response(null, { status: 204 });
      } catch (error) {
        return new Response(null, { status: error instanceof TypeError || error instanceof SyntaxError ? 400 : 409 });
      }
    },
  };
}
