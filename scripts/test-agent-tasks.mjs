import { chromium } from 'playwright';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';
const base = process.env.STUDIO_URL ?? 'http://127.0.0.1:3181/';
const b = await chromium.launch();
try {
  const p = await b.newPage({
    viewport: { width: 1360, height: 990 },
    permissions: ['clipboard-write', 'clipboard-read'],
  });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => console.log(e.message));
  await p.goto(base + '#playground?agent=1');
  const panel = p.locator('.ag-preview');
  const btn = (name) => panel.getByRole('button', { name, exact: true });
  const box = panel.getByLabel('Ask the local agent');
  const shot = async (n) => {
    if (process.env.CAPTURE) await panel.screenshot({ path: process.env.CAPTURE + '/' + n + '.png' });
  };
  const send = async (task, expected) => {
    await box.fill(task);
    const result = p.waitForResponse((r) => r.url().endsWith('/_agent/task'), { timeout: 185000 });
    await btn('Send task ↗').click();
    const response = await result;
    const data = await response.json();
    assert(response.ok(), JSON.stringify(data));
    const url = base + '_agent/' + data.id;
    const trace = async () => (await p.request.get(url + '/trace')).json();
    const before = await trace();
    console.log(expected, before);
    assert.equal(before.tool, expected);
    assert.equal(before.executions, 0);
    await panel.getByText(task, { exact: true }).waitFor();
    await panel
      .getByText('Qwen · SSE · ' + (['answer', 'unavailable'].includes(expected) ? 'success' : 'review'))
      .waitFor();
    return { trace, url };
  };
  assert(!(await btn('Send task ↗').isEnabled()));
  await send('Traduce al inglés: Buenos días, equipo.', 'answer');
  assert.equal(await btn('Aprobar').count(), 0);
  await panel.getByText(/good morning/i).waitFor();
  await btn('Copy response').click();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /good morning/i);
  await shot('answer');
  const info = await send('¿Qué versión de Sonner SSR tengo instalada y qué dependencias tiene?', 'inspect_package');
  await btn('Aprobar').click();
  await panel.getByText(/sonner-ssr@2\.2\.5/).waitFor({ timeout: 95000 });
  assert.equal((await info.trace()).executions, 1);
  await panel.getByText(/react-dom.*opcional/).waitFor();
  await shot('package');
  await send('Envía un correo electrónico a mi equipo ahora.', 'unavailable');
  assert.equal(await btn('Aprobar').count(), 0);
  await p.setViewportSize({ width: 375, height: 805 });
  const note = await send('Guarda una nota local que diga: Reunión de diseño el jueves.', 'save_note');
  const design = await (await p.request.get(note.url + '/design')).json();
  const [header, ...lines] = design.message.split('\n\n');
  const file = join(homedir(), 'Sonner-Studio', header.match(/[0-9a-f-]{36}\.txt$/)[0]);
  assert(!existsSync(file));
  await shot('new-note');
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.getByRole('button', { name: 'Copy for AI ↗' }).click();
  assert(!(await p.evaluate(() => navigator.clipboard.readText())).includes('Reunión de diseño'));
  await btn('Aprobar').click();
  await panel.getByRole('heading', { name: 'Nota guardada' }).waitFor();
  assert.equal(readFileSync(file, 'utf8'), lines.join('\n\n'));
  unlinkSync(file);
  assert.equal((await note.trace()).executions, 1);
  console.log('PASS free text, local package, unsupported action and explicit file approval');
} finally {
  await b.close();
}
