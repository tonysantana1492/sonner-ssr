export const samples = [
  {
    title: 'Pago recibido',
    body: 'Has recibido 250 € de Ana García.',
    buttons: ['Ver recibo', 'Compartir'],
    accent: '#2459D3',
    bg: '#FFFFFF',
    fg: '#172136',
    secondary: '#51617A',
    r: 18,
  },
  {
    title: 'Backup complete',
    body: 'Your 12 files are safe.',
    buttons: ['Open folder', 'Share'],
    accent: '#7C45DB',
    bg: '#192034',
    fg: '#FFFFFF',
    secondary: '#BFCCE0',
    r: 12,
  },
  {
    title: 'Sesión iniciada',
    body: 'Acceso desde Madrid',
    buttons: [],
    accent: '#008171',
    bg: '#DCFAEE',
    fg: '#183A30',
    secondary: '#296553',
    r: 14,
  },
  {
    title: 'Upload complete',
    body: 'Report.pdf is ready',
    buttons: [],
    accent: '#008171',
    bg: '#F1F8FF',
    fg: '#163353',
    secondary: '#345C78',
    r: 20,
    icon: true,
  },
];
export async function capture(page, ref) {
  const { title, body, buttons, accent, bg, fg, secondary, r } = ref;
  await page.setContent(
    `<style>body{margin:0;background:#a2abbb}article{box-sizing:border-box;width:356px;font:400 13px/1.4 system-ui;color:${fg};padding:15px;background:${bg};border-radius:${r}px}strong{font-size:16px;font-weight:650;display:block}p{margin:4px 0 0;color:${secondary}}footer{display:flex;gap:6px;margin-top:14px}button{font:600 12px/1.3 system-ui;color:${accent};height:34px;border-radius:10px;flex:1;border:0;background:color-mix(in srgb,${accent} 12%, transparent)}button:first-child{background:${accent};color:white}</style><article>${ref.icon ? '<div style="display:flex;gap:12px;align-items:center"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 12L10 18L20 7" fill="none" stroke="' + accent + '" stroke-width="3" stroke-linecap="round" /></svg><div>' : ''}<strong>${title}</strong><p>${body}</p>${ref.icon ? '</div></div>' : ''}${buttons.length ? '<footer>' + buttons.map((b) => '<button>' + b + '</button>').join('') + '</footer>' : ''}</article>`,
  );
  return page.locator('article').screenshot();
}
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseFlow, actions } from '../dist/flow.js';
const dir = process.env.VISION_OUTPUT || 'build/vision';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const base = process.env.STUDIO_URL || 'http://127.0.0.1:3181/';
let failures = 0;
try {
  const ctx = await browser.newContext({
    permissions: ['clipboard-read', 'clipboard-write'],
    deviceScaleFactor: 2,
    viewport: { width: 1350, height: 960 },
    reducedMotion: 'reduce',
  });
  const source = await ctx.newPage(),
    page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (err) => {
    console.error(err);
    failures++;
  });
  await page.goto(base + '#playground?flow=1');
  const studio = page.locator('.fs');
  const click = (name) => studio.getByRole('button', { name, exact: true }).click();
  for (const [i, ref] of samples.entries()) {
    const png = await capture(source, ref);
    writeFileSync(dir + '/' + i + '-reference.png', png);
    await page.bringToFront();
    await page.evaluate(
      async (url) => navigator.clipboard.write([new ClipboardItem({ 'image/png': await (await fetch(url)).blob() })]),
      'data:image/png;base64,' + png.toString('base64'),
    );
    await page.keyboard.press('Control+v');
    await studio.getByAltText('Reference').waitFor();
    const response = page.waitForResponse((r) => r.url() === base + '_flow/design', { timeout: 190000 });
    await click('Generate with AI');
    const r = await response;
    if (!r.ok()) throw Error(await r.text());
    const raw = await r.json();
    writeFileSync(dir + '/' + i + '-model.json', JSON.stringify(raw, null, 2));
    await studio
      .locator('.fs-status')
      .getByText(/Local design ready|Flow loaded/)
      .waitFor();
    await click('Copy for AI');
    const handoff = await page.evaluate(() => navigator.clipboard.readText());
    const flow = parseFlow(handoff.split('\nflow.json\n')[1]);
    const doc = flow.states[flow.initial].notification;
    writeFileSync(dir + '/' + i + '-flow.json', JSON.stringify(flow, null, 2));
    const view = studio.locator('.fs-screen .style-preview');
    await page.waitForTimeout(400);
    // Align the origin to CSS pixels so the surrounding grid is not included in the crop.
    await view.evaluate((el) => {
      // Match the reference canvas around transparent corners instead of comparing the playground wallpaper.
      el.parentElement.style.background = '#a2abbb';
      const r = el.getBoundingClientRect();
      el.style.left = Math.round(r.x) - r.x + 'px';
      el.style.top = Math.round(r.y) - r.y + 'px';
    });
    const result = await view.screenshot({ path: dir + '/' + i + '-result.png' });
    const score = await page.evaluate(
      async (urls) => {
        const [a, b] = await Promise.all(
          urls.map(async (url) => {
            const img = new Image();
            img.src = url;
            await img.decode();
            return img;
          }),
        );
        const canvas = document.createElement('canvas');
        const w = Math.max(a.width, b.width),
          h = Math.max(a.height, b.height);
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const [x, y] = [a, b].map((img) => {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, w, h).data;
        });
        let diff = 0,
          changed = 0;
        for (let k = 0; k < x.length; k += 4) {
          let err = 0;
          for (let j = 0; j < 4; j++) err = Math.max(err, Math.abs(x[k + j] - y[k + j]));
          diff += err;
          if (err > 12) changed++;
        }
        return {
          reference: [a.width, a.height],
          actual: [b.width, b.height],
          changed: changed / (w * h),
          meanError: diff / (w * h),
        };
      },
      [png, result].map((data) => 'data:image/png;base64,' + data.toString('base64')),
    );
    console.log(i, JSON.stringify(score), JSON.stringify(doc));
    try {
      assert.ok(handoff.includes(ref.title) && handoff.includes(ref.body) && !handoff.includes('data:image/png'));
      assert.deepEqual(
        actions(doc).map((a) => a.label),
        ref.buttons,
      );
      assert.equal(doc.appearance.background.toUpperCase(), ref.bg);
      if (ref.icon) assert.equal(doc.content[0].children[0].name, 'success');
      if (ref.buttons.length || ref.icon) assert.equal(doc.appearance.accent.toUpperCase(), ref.accent);
      assert.deepEqual(score.actual, score.reference);
      assert.ok(score.changed < 0.05, 'More than 5% changed pixels');
    } catch (e) {
      failures++;
      console.error(e.message);
    }
    await click('Remove image');
  }
  assert.equal(failures, 0);
} finally {
  await browser.close();
}
