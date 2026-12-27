import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agentFlow,
  agentHandoff,
  agentRoutes,
  agentTemplate,
  createAgentJob,
  parseAgent,
  validateAnswers,
} from 'sonner-ssr/agent';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const d = agentTemplate(),
  id = 'job_test';
const approve = { id, event: 'approve', answers: { target: 'Draft PR' }, seq: 1 };
const noop = async () => {};
test('handoff keeps all validated agent settings and generates a valid flow', () => {
  for (const k of ['approval', 'feedback', 'reply', 'form']) {
    const doc = agentTemplate(k);
    assert.deepEqual(parseAgent(agentHandoff(doc).split('\nagent.json\n')[1]), doc);
    assert.equal(agentFlow(doc).initial, 'review');
  }
  assert.throws(() => parseAgent({ ...d, fields: [d.fields[0], d.fields[0]] }));
  assert.throws(() => parseAgent({ ...d, fields: [{ ...d.fields[0], name: '__proto__' }] }));
  assert.throws(() => parseAgent({ ...d, inbox: { ...d.inbox, limit: 1000 } }));
  assert.throws(() => parseAgent({ ...d, accent: 'url(example)' }));
});
test('reject unknown answers and invalid input even when bypassing the browser', () => {
  for (const value of [
    null,
    {},
    [],
    { target: 'invalid' },
    { target: 'Draft PR', admin: true },
    { target: 'Draft PR', note: 'x'.repeat(501) },
  ])
    assert.throws(() => validateAnswers(d.fields, value));
  for (const stars of [0, 2.2, '1', 6])
    assert.throws(() => validateAnswers(agentTemplate('feedback').fields, { stars }));
  assert.throws(() => validateAnswers(agentTemplate('form').fields, { team: 'Design', confirmed: 'false' }));
});
test('approval blocks unsafe transitions, prevents duplicate execution, allows explicit retries', async () => {
  const job = createAgentJob(d, id);
  assert.throws(() => job.complete());
  assert.throws(() => job.progress(20));
  await assert.rejects(job.respond({ ...approve, event: 'complete' }, noop));
  await assert.rejects(
    job.respond(approve, async () => {
      throw Error('Denied');
    }),
  );
  const first = job.respond(approve, async (event, answers) => {
    assert.equal(event, 'approve');
    assert.deepEqual(answers, approve.answers);
  });
  await assert.rejects(job.respond(approve, noop));
  await first;
  job.progress(70);
  job.fail();
  await job.respond({ id, seq: 4, event: 'retry' }, noop);
  assert.equal(job.snapshot().state, 'review');
  await assert.rejects(job.respond(approve, noop));
  await job.respond({ id, event: 'reject', seq: 5 }, noop);
  assert.equal(job.snapshot().state, 'cancelled');
  assert.throws(() => job.complete());
});
test('a bug in the handler of an agent is reported and is not a bad request', async (t) => {
  const job = createAgentJob(agentTemplate('feedback'), id);
  const origin = 'https://example.test';
  const logged = t.mock.method(console, 'error', () => {});
  const routes = agentRoutes({
    origin,
    resolve: async () => job,
    handle: async () => undefined.missing,
  });
  const post = (answers) =>
    routes
      .POST(
        new Request(origin, {
          method: 'POST',
          headers: { origin, 'content-type': 'application/json' },
          body: JSON.stringify({ id, seq: 1, event: 'submit', answers }),
        }),
      )
      .then((response) => response.status);
  assert.equal(await post({ stars: 42 }), 400);
  assert.equal(logged.mock.callCount(), 0);
  assert.equal(await post({ stars: 5 }), 409);
  assert.ok(logged.mock.calls[0].arguments[0] instanceof TypeError);
});
test('SSE and POST enforce ownership, origin, id, version and validated form data', async () => {
  const job = createAgentJob(agentTemplate('feedback'), id);
  const origin = 'https://example.test';
  let count = 0;
  const routes = agentRoutes({
    origin,
    resolve: async (req) => (req.headers.has('x-owner') ? job : null),
    handle: async (_req, event, answers) => {
      assert.equal(event, 'submit');
      assert.equal(answers.stars, 5);
      count++;
    },
  });
  const cmd = { id, seq: 1, event: 'submit', answers: { stars: 5 } };
  const post = (data, source = origin) =>
    routes
      .POST(
        new Request(origin, {
          method: 'POST',
          headers: { origin: source, 'x-owner': 'yes', 'content-type': 'application/json' },
          body: JSON.stringify(data),
        }),
      )
      .then((r) => r.status);
  assert.equal((await routes.GET(new Request(origin))).status, 404);
  assert.equal(await post(cmd, 'https://other.test'), 403);
  assert.equal(await post({ ...cmd, id: 'other' }), 400);
  assert.equal(await post({ ...cmd, answers: { stars: 42 } }), 400);
  assert.equal(await post(cmd), 204);
  assert.equal(await post(cmd), 409);
  assert.equal(count, 1);
  job.complete();
  assert.match(
    await (await routes.GET(new Request(origin, { headers: { 'x-owner': 'yes' } }))).text(),
    /"state":"success"/,
  );
});
test(
  'persistent task can be reopened after database restart, scoped to the owner',
  { skip: Number(process.versions.node.split('.')[0]) < 23 },
  async (t) => {
    const { sqliteTasks } = await import('../examples/agents/sqlite.mjs');
    const dir = mkdtempSync(join(tmpdir(), 'ssr-agent-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, 'tasks.db');
    const a = sqliteTasks(file, 'A'),
      job = createAgentJob(d, id, a);
    await job.respond(approve, noop);
    job.progress(67);
    a.close();
    const b = sqliteTasks(file, 'B');
    assert.equal(b.load(id), undefined);
    b.close();
    const c = sqliteTasks(file, 'A');
    try {
      const restored = createAgentJob(d, id, c);
      assert.deepEqual(restored.snapshot(), job.snapshot());
      const stale = createAgentJob(d, id, c);
      restored.complete();
      assert.throws(() => stale.progress(68));
      assert.equal(stale.snapshot().seq, 3);
      assert.equal(createAgentJob(d, id, c).snapshot().done, true);
    } finally {
      c.close();
    }
  },
);
test('approval is required for a result and a pending request can expire', async () => {
  const job = createAgentJob(d, id);
  assert.throws(() => job.complete('Unexpected result'));
  job.cancel();
  await assert.rejects(job.respond(approve, noop));
  const approved = createAgentJob(d, id);
  await approved.respond(approve, noop);
  const result = approved.complete('Measured 27,761 bytes');
  assert.equal(result.done, true);
  assert.equal(result.state, 'success');
  assert(result.notification.content.some((block) => block.text === 'Measured 27,761 bytes'));
  assert.throws(() => approved.complete('Another result'));
});
