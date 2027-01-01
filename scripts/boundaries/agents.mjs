import { test, handlers } from './browser.mjs';
import { agentTemplate, createAgentJob, agentRoutes } from '../../demo/node_modules/sonner-ssr/dist/entry-agent.js';
import { Readable } from 'node:stream';
let counter = 0;
async function setup(p, { mode = 'agent', design = agentTemplate(), fail = false } = {}) {
  const id = `task${++counter}`,
    path = `/agent/${id}`;
  const job = createAgentJob(design, id);
  const stats = { open: 0, posts: [], handled: [], fail };
  handlers.set(path, async (req, res, origin) => {
    const abort = new AbortController(),
      stream = req.method === 'GET';
    if (stream) stats.open++;
    res.on('close', () => {
      if (stream) stats.open--;
      abort.abort();
    });
    const routes = agentRoutes({
      origin,
      resolve: async () => job,
      handle: async (_req, event, answers) => {
        stats.handled.push([event, answers]);
        if (stats.fail) {
          stats.fail = false;
          throw Error('synthetic');
        }
      },
      onError: () => {},
    });
    const headers = new Headers(req.headers);
    const request = new Request(origin + path, {
      method: req.method,
      headers,
      signal: abort.signal,
      ...(!stream && { body: Readable.toWeb(req), duplex: 'half' }),
    });
    const response = await routes[req.method](request);
    if (!stream) stats.posts.push(response.status);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (!response.body) return res.end();
    const body = Readable.fromWeb(response.body);
    body.on('error', () => res.end());
    body.pipe(res);
  });
  await p.evaluate(
    async ({ id, url, design, mode }) => {
      const { mountAgent, mountWorkspace } = await agentClient();
      const box = document.createElement('div');
      box.id = 'app';
      document.body.append(box);
      const settings = { scope: 'project', onError: (_e) => log.push('error') };
      window.cleanup =
        mode === 'agent'
          ? mountAgent(box, design, { ...settings, id, url, onFrame: (f) => frameEvents.push(f.seq) })
          : mountWorkspace(box, { ...settings, design, jobs: [{ id, url }] });
    },
    { id, url: path, design, mode },
  );
  await p.locator('#app').getByText(design.title, { exact: true }).waitFor();
  await p.locator('#app').getByText('New branch', { exact: true }).click();
  return { job, stats, design, path };
}
for (const mode of ['agent', 'workspace'])
  for (const way of ['logout', 'remote', 'unmount']) {
    test(`${mode}-subscription-${way}`, [0, [], false], async (p, tab) => {
      const { job, stats, design } = await setup(p, { mode });
      if (way === 'remote') {
        const second = await tab();
        await second.evaluate(() => {
          clearInbox('project');
          disconnectRealtime();
        });
        await p.waitForFunction(() => rows().length === 0);
      } else
        await p.evaluate((way) => {
          if (way === 'unmount') cleanup();
          clearInbox('project');
          disconnectRealtime();
        }, way);
      // Wait for the server to observe the close before sending the terminal frame.
      const deadline = performance.now() + 2500;
      while (stats.open && performance.now() < deadline) await p.waitForTimeout(25);
      const open = stats.open;
      await job.cancel();
      await p.waitForTimeout(350);
      return [
        open,
        await p.evaluate(() => rows()),
        await p.locator('#app').getByText(design.cancelled, { exact: true }).isVisible(),
      ];
    });
  }
test('approve-success', [[204], ['approve'], true, 0], async (p) => {
  const { job, design, stats } = await setup(p);
  await p.locator('#app').getByText(design.accept, { exact: true }).click();
  await p.locator('#app').getByText(design.running, { exact: true }).waitFor();
  await job.progress(41);
  await p.locator('#app').getByText('41%', { exact: true }).waitFor();
  await job.complete('Export complete');
  await p.locator('#app').getByText('Export complete', { exact: true }).waitFor();
  await p.waitForTimeout(120);
  return [
    stats.posts,
    stats.handled.map((x) => x[0]),
    await p.evaluate((t) => rows()[0] === t, design.success),
    stats.open,
  ];
});
test('decline', [[204], ['reject'], 0], async (p) => {
  const { design, stats } = await setup(p);
  await p.locator('#app').getByText(design.decline, { exact: true }).click();
  await p.locator('#app').getByText(design.cancelled, { exact: true }).waitFor();
  await p.waitForTimeout(120);
  return [stats.posts, stats.handled.map((x) => x[0]), stats.open];
});
test(
  'approve-fail-retry-approve',
  [
    [204, 204, 204],
    ['approve', 'retry', 'approve'],
  ],
  async (p) => {
    const { job, design, stats } = await setup(p);
    const button = (s) => p.locator('#app').getByText(s, { exact: true });
    await button(design.accept).click();
    await button(design.running).waitFor();
    await job.fail();
    await button(design.retry).click();
    await button('New branch').click();
    await button(design.accept).click();
    await button(design.running).waitFor();
    await job.complete();
    await button(design.success).waitFor();
    return [stats.posts, stats.handled.map((x) => x[0])];
  },
);
test('declined-server-then-retry', [[409, 204], ['error']], async (p) => {
  const { job, design, stats } = await setup(p, { fail: true });
  const approve = p.locator('#app').getByText(design.accept, { exact: true });
  await approve.click();
  await p.waitForFunction(() => log.includes('error'));
  await approve.click();
  await p.locator('#app').getByText(design.running, { exact: true }).waitFor();
  await job.complete();
  await p.locator('#app').getByText(design.success, { exact: true }).waitFor();
  return [stats.posts, await p.evaluate(() => log)];
});
test('hide-workspace-keeps-progress', [true, true, 0], async (p) => {
  const { job, stats, design } = await setup(p, { mode: 'workspace' });
  await p.locator('#app [data-job]').getByText(design.accept, { exact: true }).click();
  await p.locator('#app [data-job]').getByText(design.running, { exact: true }).waitFor();
  await p.locator('[aria-label^="Hide task"]').click();
  await job.complete('Finished while hidden');
  await p.waitForFunction((t) => rows()[0] === t, design.success);
  const hidden = await p.locator('#app [data-job]').isHidden();
  await p.locator('#app').getByText('Show hidden tasks', { exact: true }).click();
  return [
    hidden,
    await p.locator('#app [data-job]').getByText('Finished while hidden', { exact: true }).isVisible(),
    stats.open,
  ];
});
test('approval-answer-not-in-history', [true, false], async (p) => {
  const { job, stats, design } = await setup(p);
  await p.locator('#app').getByPlaceholder('Optional note for Atlas').fill('Test instructions 341');
  await p.locator('#app').getByText(design.accept, { exact: true }).click();
  await p.locator('#app').getByText(design.running, { exact: true }).waitFor();
  await job.complete();
  await p.locator('#app').getByText(design.success, { exact: true }).waitFor();
  return [
    stats.handled[0][1].note === 'Test instructions 341',
    await p.evaluate(() => JSON.stringify(storeRows()).includes('Test instructions 341')),
  ];
});

for (const duringSetup of [true, false]) {
  test(`agent-custom-subscription-logout-${duringSetup}`, [1, 0, 0], async (p) => {
    const design = agentTemplate();
    return p.evaluate(
      async ({ design, duringSetup }) => {
        const { mountAgent } = await agentClient();
        const host = document.body.appendChild(document.createElement('div'));
        let stopped = 0,
          receive;
        const dispose = mountAgent(host, design, {
          scope: 'project',
          subscribe(fn) {
            receive = fn;
            if (duringSetup) disconnectRealtime();
            return () => stopped++;
          },
          async respond() {},
        });
        if (!duringSetup) disconnectRealtime();
        receive({});
        dispose();
        dispose();
        return [stopped, rows().length, host.shadowRoot.querySelectorAll('section').length];
      },
      { design, duringSetup },
    );
  });
}
