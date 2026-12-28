import { parseAgent, agentFlow, validateAnswers, type Answers } from './agent.js';
import { parseNotification } from './json.js';
import { createJob, ObsoleteUpdate, openStream } from './live-server.js';
import { readCommand } from './body.js';
import { type Frame, validName } from './flow.js';
import { shorten } from './shorten.js';

type Command = { id: string; seq: number; event: string; answers?: unknown };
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
  // The answers that a call of `handle` has, until it settles.
  let asked: string | undefined;
  return {
    snapshot: job.snapshot,
    stream: job.stream,
    subscribe: job.subscribe,
    async respond(
      command: Command,
      handle: (event: string, answers: Answers, frame: Frame) => Promise<void>,
      timeoutMs?: number,
      onLate?: (error: unknown) => void,
    ) {
      if (!command || command.id !== id || !validName(command.event) || !Number.isSafeInteger(command.seq))
        throw TypeError('Invalid action');
      const fields = ['submit', 'approve'].includes(command.event) ? design.fields : [];
      const answers = validateAnswers(fields, command.answers === undefined ? {} : command.answers);
      // Pressing the button again waits for the first call, so nobody would hear about other answers.
      const given = JSON.stringify(answers);
      if (asked !== undefined && asked !== given) throw Error('Another answer is being handled');
      return job.dispatch(
        command.event,
        command.seq,
        async (event, frame) => {
          asked = given;
          try {
            await handle(event, answers, frame);
          } finally {
            asked = undefined;
          }
        },
        timeoutMs,
        onLate,
      );
    },
    progress(value: number) {
      if (job.snapshot().state !== 'running') throw Error('Not running');
      return job.progress(value);
    },
    /** A summary of more than 2400 characters is cut with `…`. */
    complete(summary = '') {
      if (typeof summary !== 'string') throw TypeError('Invalid result');
      // A block cannot be blank, so no 230 character piece may consist of whitespace alone.
      const text = shorten(
        summary
          .replaceAll('\0', '')
          .trimEnd()
          .replace(/\s{100,}/g, (space) => space.slice(0, 99)),
        2400,
      );
      if (!text.trim()) return job.send('complete');
      return job.send(
        (state) => {
          if (state !== 'running') throw new ObsoleteUpdate('Not running');
          return 'complete';
        },
        parseNotification({
          version: 1,
          type: 'success',
          content: [
            { kind: 'title', text: design.success },
            ...(text.match(/[\s\S]{1,230}/gu) ?? []).map((text) => ({ kind: 'description', text })),
          ],
          appearance: { accent: design.accent, radius: design.radius },
        }),
      );
    },
    fail: () => job.send('fail'),
    // While an approval is handled the job is still in review. By the time this runs it can be running.
    cancel: () => job.send((state) => (state === 'running' ? 'cancel' : 'reject')),
  };
}
export function agentRoutes(options: {
  origin: string;
  resolve: (request: Request) => Promise<ReturnType<typeof createAgentJob> | null>;
  handle: (request: Request, event: string, answers: Answers, frame: Frame) => Promise<void>;
  /** What `handle` throws, `console.error` by default. The browser only learns that the action failed. */
  onError?: (error: unknown) => void;
  /** Longest wait for `handle`, 60 seconds by default. Its button fails after this. */
  timeoutMs?: number;
}) {
  const { onError = console.error } = options;
  return {
    GET: (request: Request) => openStream(request, options.resolve, onError),
    async POST(request: Request) {
      if (request.headers.get('origin') !== options.origin) return new Response(null, { status: 403 });
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return new Response(null, { status: 415 });
      const job = await options.resolve(request);
      if (!job) return new Response(null, { status: 404 });
      const body = await readCommand(request);
      if (body instanceof Response) return body;
      // Before this, an error means a bad request or a click that came too late.
      let handled = false;
      const run = (event: string, answers: Answers, frame: Frame) => {
        handled = true;
        return options.handle(request, event, answers, frame);
      };
      try {
        await job.respond(body.command as Command, run, options.timeoutMs, onError);
        return new Response(null, { status: 204 });
      } catch (error) {
        if (handled) {
          onError(error);
          return new Response(null, { status: 409 });
        }
        return new Response(null, { status: error instanceof TypeError || error instanceof SyntaxError ? 400 : 409 });
      }
    },
  };
}
