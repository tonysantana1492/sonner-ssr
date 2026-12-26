import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch();
try {
  const p = await b.newPage({ permissions: ['clipboard-read', 'clipboard-write'] });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 260)));
  for (const template of [false, true]) {
    await p.goto(process.env.JSON_URL || 'http://127.0.0.1:3244/');
    await p.getByText(template ? 'Template' : 'Direct').click();
    await p.waitForURL('**/done');
    const item = p.locator('[data-sonner-toast]');
    await item.getByText(template ? 'Hello Renée' : 'Proyecto publicado').waitFor();
    await item.getByLabel('Expand notification').click();
    await item.getByText(template ? 'Copy' : 'Copiar').click();
    assert.equal(
      await p.evaluate(() => navigator.clipboard.readText()),
      template ? 'Renée' : 'https://example.com/projects/42',
    );
    if (!template)
      // The icon has the color of the words, so it is drawn with a mask. The other one is a picture.
      assert.deepEqual(
        await item
          .locator('.json-icon, img')
          .evaluateAll((nodes) =>
            nodes.map((node) => node.naturalWidth > 0 || getComputedStyle(node).maskImage !== 'none'),
          ),
        [true, true],
      );
    await p.reload({ waitUntil: 'networkidle' });
    assert.equal(await item.count(), 0);
    console.log(template ? 'Template redirect passed' : 'Direct JSON redirect passed');
  }
  // One Toaster shows every kind of message, together and once.
  const texts = { Direct: 'Direct card', Template: 'Hello Ada', Plain: 'Saved', Notify: 'From realtime' };
  await p.goto(new URL('/all', p.url()).href, { waitUntil: 'load' });
  const page = await (await p.request.get(p.url())).text();
  for (const secret of [process.env.SONNER_SSR_SECRET, '{{name}}']) if (secret) assert(!page.includes(secret));
  for (const [name, text] of Object.entries(texts)) {
    await p.getByRole('button', { name, exact: true }).click();
    await p.locator('[data-sonner-toast]').getByText(text, { exact: true }).waitFor();
  }
  await p.waitForTimeout(300);
  for (const text of Object.values(texts))
    assert.equal(await p.locator('[data-sonner-toast]').getByText(text, { exact: true }).count(), 1, text);
  console.log('Plain message, card, template and realtime message together passed');
  await p.goto(new URL('/live', process.env.JSON_URL || 'http://127.0.0.1:3244').href);
  await p.waitForLoadState('networkidle');
  await p.getByText('Start job').click();
  const item = p.locator('[data-sonner-toast]');
  await item.getByText('Preparing report').waitFor();
  const id = await p.locator('output').textContent();
  const update = async (patch) =>
    assert.equal((await p.request.patch(new URL('/events', p.url()).href, { data: { id, ...patch } })).status(), 200);
  await update({ value: 63 });
  await item.locator('progress[value="63"]').waitFor();
  await update({ event: 'fail' });
  await item.getByText('Retry').click();
  await item.getByText('Preparing report').waitFor();
  await update({ event: 'complete' });
  await item.getByText('Your report is ready').waitFor();
  assert.equal(await item.count(), 1);
  assert.equal(await item.getAttribute('data-toast-id'), id);
  console.log('Next.js SSE progress, failure, client retry and completion on the same toast passed');
  // The browser must not be able to dispatch worker-only events or replay stale commands.
  const origin = new URL(p.url()).origin;
  async function start(flow) {
    const previous = (await p.locator('output').count()) ? await p.locator('output').textContent() : '';
    await p.getByLabel('Flow JSON').fill(flow);
    await p.getByText('Start job').click();
    await p.waitForFunction(
      (previous) => document.querySelector('output') && document.querySelector('output').textContent !== previous,
      previous,
    );
    return p.locator('output').textContent();
  }
  const pending = await start('');
  const active = p.locator('[data-toast-id="' + pending + '"]');
  await active.getByText('Preparing report').waitFor();
  const post = async (event, seq, source = origin) =>
    (
      await p.request.post(origin + '/events?id=' + pending, {
        headers: { Origin: source },
        data: { id: pending, event, seq },
      })
    ).status();
  assert.equal(await post('complete', 1), 409);
  assert.equal(await post('cancel', 1, 'https://outside.invalid'), 403);
  assert.equal(await post('cancel', 0), 409);
  assert.equal((await p.request.get(origin + '/events?id=missing')).status(), 404);
  // Keep the HTTP test driver online while interrupting only the browser's SSE connection.
  const cdp = await p.context().newCDPSession(p);
  const offline = (enabled) =>
    cdp.send('Network.emulateNetworkConditions', {
      offline: enabled,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  await cdp.send('Network.enable');
  await offline(true);
  await p.waitForFunction(() => !navigator.onLine);
  const patched = await p.request.patch(origin + '/events', { data: { id: pending, value: 84 } });
  assert.equal(patched.status(), 200);
  await offline(false);
  await active.locator('progress[value="84"]').waitFor();
  await active.getByText('Cancel').click();
  await active.waitFor({ state: 'detached' });
  assert.equal(await post('cancel', 2), 409);
  console.log('Origin, stale commands, server-only events, offline recovery and cancellation passed');
  if (process.env.STUDIO_URL) {
    const studio = await b.newPage({ permissions: ['clipboard-write', 'clipboard-read'] });
    studio.setDefaultTimeout(5500);
    await studio.goto(process.env.STUDIO_URL + '#playground?flow=1');
    const fs = studio.locator('.fs');
    const click = (name) => fs.getByRole('button', { name, exact: true }).click();
    const label = (name) => fs.getByLabel(name, { exact: true });
    await label('title text').fill('Factura Nº 42');
    await label('Icon name, URL or SVG').fill('<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>');
    await label('New state').fill('review');
    await click('Add state');
    await label('title text').fill('Revisar factura');
    await fs.locator('.fs-path button').first().click();
    await label('Event name').fill('inspect');
    await label('Target state').selectOption('review');
    await click('Add transition');
    await click('Add button for inspect');
    await click('Copy for AI');
    const flow = (await studio.evaluate(() => navigator.clipboard.readText())).split('\nflow.json\n')[1];
    assert.equal(JSON.parse(flow).states.working.on.inspect, 'review');
    await studio.close();
    await p.bringToFront();
    await p.setViewportSize({ width: 375, height: 800 });
    await p.reload({ waitUntil: 'networkidle' });
    const custom = await start(flow);
    const customItem = p.locator('[data-toast-id="' + custom + '"]');
    await customItem.getByText('Factura Nº 42').waitFor();
    await customItem.locator('img').evaluate((img) => img.decode());
    await customItem.getByText('inspect').click();
    await customItem.getByText('Revisar factura').waitFor();
    assert.equal(await item.count(), 1);
    console.log('Studio → AI clipboard → Next.js → SVG → mobile custom action passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
