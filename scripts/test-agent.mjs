import { build } from 'esbuild';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    permissions: ['clipboard-write', 'clipboard-read'],
    viewport: { width: 1400, height: 920 },
  });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 190));
  });
  const base = process.env.STUDIO_URL || 'http://127.0.0.1:3181/';
  await p.goto(base + '#playground?agent=1');
  const a = p.locator('.ag'),
    card = a.locator('.ag-preview form:not(.ag-task)'),
    preview = a.locator('.ag-preview');
  const btn = (name, root = a) => root.getByRole('button', { name, exact: true });
  const click = (name, root) => btn(name, root).click();
  const shot = async (name) => {
    if (process.env.CAPTURE) await a.screenshot({ path: process.env.CAPTURE + '/' + name + '.png' });
  };
  await a.waitFor();
  await shot('desktop');
  await a.getByLabel('Title', { exact: true }).fill('Review the patch?');
  await click('Copy for AI ↗');
  const prompt = await p.evaluate(() => navigator.clipboard.readText());
  assert.equal(JSON.parse(prompt.split('\nagent.json\n').pop()).title, 'Review the patch?');
  await click('Approve', card);
  assert.equal(await card.count(), 1);
  await click('Reject', card);
  await preview.getByRole('heading', { name: 'Request declined' }).waitFor();
  await click('Reset');
  await click('Run live task');
  await a.getByText('Live · SSE · review').waitFor();
  await card.getByText('New branch').click();
  await card.getByPlaceholder('Optional note for Atlas').fill('private value');
  await click('Approve', card);
  await preview.getByText('10%', { exact: true }).waitFor();
  await p.reload();
  await a.getByText('Live · SSE · running').waitFor();
  await preview.getByRole('progressbar').waitFor();
  await click('Simulate failure');
  await click('Retry', card);
  await card.getByText('Draft PR').click();
  await click('Approve', card);
  await preview.getByRole('heading', { name: 'Changes applied' }).waitFor({ timeout: 17000 });
  assert(
    !(await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('private value'),
  );
  await click('Inbox');
  await click('Add sample message');
  const search = preview.getByRole('searchbox');
  await search.fill('Nora');
  await preview.getByText('New comment on your draft').waitFor();
  await click('Mark all read');
  await click('Unread');
  await preview.getByText('No matches').waitFor();
  await search.fill('');
  await click('All');
  await click('Rating');
  await card.getByText('★').nth(3).click();
  await click('Send', card);
  await a.getByText('Preview · running').waitFor();
  await click('Team form');
  await card.locator('select').selectOption('Engineering');
  await card.getByRole('checkbox').check();
  await click('Send', card);
  await a.getByText('Preview · running').waitFor();
  await click('Reply');
  await click('Fields');
  await click('＋ Add field');
  await a.getByLabel('Type', { exact: true }).last().selectOption('textarea');
  await click('Style');
  await a.getByLabel('Theme', { exact: true }).selectOption('dark');
  await click('Share link');
  await a.getByText('Link copied').waitFor();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  await p.goto(link);
  await p.reload();
  await a.locator('.ag-preview form:not(.ag-task) textarea').waitFor();
  await p.setViewportSize({ width: 375, height: 800 });
  await shot('mobile');
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const standalone = await build({
    stdin: {
      contents:
        "import {mountWorkspace} from 'sonner-ssr/agent/client'; import { agentTemplate } from 'sonner-ssr/agent';window.mountWorkspace=mountWorkspace;window.agentTemplate=agentTemplate",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    write: false,
  });
  await p.addScriptTag({ content: standalone.outputFiles[0].text });
  await p.evaluate(async () => {
    const design = window.agentTemplate();
    const { id } = await (
      await fetch('/_agent/new', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(design),
      })
    ).json();
    const root = document.createElement('div');
    root.id = 'consumer';
    document.body.replaceChildren(root);
    window.cleanup = window.mountWorkspace(root, { scope: 'isolated', design, jobs: [{ id, url: '/_agent/' + id }] });
  });
  const client = p.locator('#consumer');
  await client.getByRole('heading', { name: 'Apply 3 suggested fixes?' }).waitFor();
  await client.getByText('Hide', { exact: true }).click();
  await client.getByRole('button', { name: /^Apply 3 suggested fixes/ }).click();
  await click('Reject', client);
  await client.getByRole('heading', { name: 'Request declined' }).waitFor();
  await p.evaluate(() => window.cleanup());
  assert.equal(await client.locator('*').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'Passed agent approval, interruption, resume, retry, private replies, forms, Inbox, mobile, sharing and handoff',
  );
} finally {
  await browser.close();
}
