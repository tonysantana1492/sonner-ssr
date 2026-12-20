import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import assert from 'node:assert/strict';
const base = process.env.STUDIO_URL ?? 'http://127.0.0.1:3181/';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 990 } });
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  p.setDefaultTimeout(12000);
  await p.goto(base + '#playground?agent=1');
  const panel = p.locator('.ag-preview');
  const click = (name) => panel.getByRole('button', { name, exact: true }).click();
  const shot = async (name) => {
    if (process.env.CAPTURE) await panel.screenshot({ path: process.env.CAPTURE + '/' + name + '.png' });
  };
  async function request() {
    const reply = p.waitForResponse((r) => r.url().endsWith('/_agent/task'), { timeout: 100000 });
    await panel.getByLabel('Ask the local agent').fill('Mide el tamaño de web.js con gzip y Brotli.');
    await click('Send task ↗');
    const res = await reply;
    const data = await res.json();
    assert(res.ok(), JSON.stringify(data));
    await panel.getByText('Qwen · SSE · review').waitFor();
    const url = base + '_agent/' + data.id;
    const trace = async () => (await p.request.get(url + '/trace')).json();
    const before = await trace();
    console.log('Pending', before);
    assert.equal(before.executions, 0);
    assert.equal(before.bytes, undefined);
    assert(before.turns[0] > 0);
    const post = async (seq, event) =>
      (
        await p.request.post(url, {
          headers: { origin: new URL(base).origin },
          data: { id: data.id, seq, event, answers: {} },
        })
      ).status();
    assert.equal(await post(1, 'complete'), 409);
    return { post, trace };
  }
  const { post, trace } = await request();
  await p.reload();
  await panel.getByText('Qwen · SSE · review').waitFor();
  await shot('approval');
  assert.equal((await trace()).executions, 0);
  await click('Aprobar');
  await panel.getByText('Qwen · SSE · running').waitFor();
  assert.equal(await post(1, 'approve'), 409);
  await p.reload();
  await panel.getByText(/Qwen · SSE · (success|failure)/).waitFor({ timeout: 100000 });
  const after = await trace();
  console.log('Completed', after);
  assert.equal(after.executions, 1);
  assert(after.turns[1] > 0);
  const file = readFileSync('dist/web.js');
  assert.deepEqual(after.bytes, {
    original: file.length,
    gzip: gzipSync(file, { level: 9 }).length,
    Brotli: brotliCompressSync(file).length,
  });
  assert.equal(after.recommendation, 'Brotli');
  await panel.getByText('Brotli: ' + after.bytes.Brotli + ' B', { exact: false }).waitFor();
  await shot('report');
  const rejected = await request();
  await click('Rechazar');
  await panel.getByText('Qwen · SSE · cancelled').waitFor();
  assert.equal(await rejected.post(1, 'approve'), 409);
  const result = await rejected.trace();
  assert.equal(result.executions, 0);
  assert.equal(result.turns.length, 1);
  await shot('rejection');
  assert.deepEqual(errors, []);
  console.log('PASS real tool, approved once, resumed, rejected without execution');
} finally {
  await browser.close();
}
