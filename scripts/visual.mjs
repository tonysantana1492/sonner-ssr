import { chromium } from 'playwright';
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { parseNotification } from 'sonner-ssr/json';
import assert from 'node:assert/strict';

const update = process.argv.includes('--update');
if (update && process.env.CI) throw Error('Review and update baselines locally');
const presets = JSON.parse(readFileSync('dist/notification.schema.json')).properties.appearance.properties.preset.enum;
const design = JSON.parse(readFileSync('examples/backends/notice.json'));
design.content.unshift({
  kind: 'icon',
  svg: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#237455"/></svg>',
});
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import 'sonner-ssr/web';
import {createRoot} from 'react-dom/client';
import {createElement} from 'react';
import {NotificationPreview} from 'sonner-ssr/devtools';
const root=createRoot(document.querySelector('main'));
window.render=doc=>root.render(createElement(NotificationPreview,{notification:doc,key:doc.appearance.preset}));
`,
  },
  bundle: true,
  write: false,
  platform: 'browser',
  minify: true,
});
const browser = await chromium.launch({ args: ['--font-render-hinting=none'] });
const failures = [];
const artifacts = 'test-results/visual';
mkdirSync(artifacts, { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 430, height: 370 },
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(4000);
  page.on('pageerror', (e) => console.error(e));
  await page.route('http://localhost/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://localhost/');
  await page.setContent('<main></main><sonner-notifications></sonner-notifications>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => {
    const host = document.querySelector('sonner-notifications');
    const style = document.createElement('style');
    style.textContent = '.demo-toast{--json-font:"DejaVu Sans"!important}button{font-family:"DejaVu Sans"!important}';
    host.shadowRoot.append(style);
    document.head.append(style.cloneNode(true));
  });
  await page.addStyleTag({
    content:
      'body{margin:0;background:#edf1f5}body[data-theme=dark]{background:#16171a}main{width:356px;margin:26px auto}main .demo-toast{width:100%}',
  });
  async function capture(name, locator) {
    await locator.waitFor();
    await locator.evaluate(async (node) => {
      await Promise.all([...node.querySelectorAll('img')].map((img) => img.decode()));
      await document.fonts.ready;
    });
    const png = await locator.screenshot({ animations: 'disabled' });
    const file = 'tests/visual/' + name + '.png';
    if (update) {
      writeFileSync(file, png);
      return;
    }
    if (!existsSync(file)) throw Error('Missing baseline ' + file);
    const expected = readFileSync(file);
    if (expected.equals(png)) return;
    const result = await page.evaluate(
      async (pair) => {
        const images = await Promise.all(
          pair.map(async (src) => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + src;
            await image.decode();
            return image;
          }),
        );
        const canvas = document.createElement('canvas');
        const { width, height } = images[0];
        if (width !== images[1].width || height !== images[1].height) return { error: 'dimensions changed' };
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        const [a, b] = images.map((img) => {
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, width, height);
        });
        let changed = 0;
        for (let i = 0; i < a.data.length; i += 4) {
          const hit = [0, 1, 2].some((j) => Math.abs(a.data[i + j] - b.data[i + j]) > 18);
          if (hit) changed++;
          a.data.set(hit ? [255, 0, 90, 255] : [240, 240, 240, 255], i);
        }
        ctx.putImageData(a, 0, 0);
        return { ratio: changed / (width * height), diff: canvas.toDataURL().split(',')[1] };
      },
      [expected.toString('base64'), png.toString('base64')],
    );
    if (result.error || result.ratio > 0.002) {
      for (const [suffix, data] of [
        ['actual', png],
        ['expected', expected],
        ['diff', result.diff && Buffer.from(result.diff, 'base64')],
      ])
        if (data) writeFileSync(artifacts + '/' + name + '-' + suffix + '.png', data);
      failures.push(name + ' ' + (result.error ?? (100 * result.ratio).toFixed(2) + '% pixels changed'));
    }
  }
  for (const theme of ['light', 'dark']) {
    for (const preset of presets) {
      const doc = parseNotification({ ...design, appearance: { preset, theme, position: 'top-center' } });
      await page.evaluate((doc) => {
        document.body.dataset.theme = doc.appearance.theme;
        const host = document.querySelector('sonner-notifications');
        // An update would keep the card open.
        host.dismiss();
        host.show(doc);
      }, doc);
      const card = page.locator('[data-sonner-toast]');
      await card.getByLabel('Expand notification').click();
      await page.mouse.move(0, 0);
      await capture('web-' + preset + '-' + theme, card);
    }
    await page.evaluate((doc) => {
      document.querySelector('sonner-notifications').dismiss();
      window.render(doc);
    }, design);
    const preview = page.locator('main .demo-toast');
    await preview.getByLabel('Expand notification').click();
    await page.mouse.move(0, 0);
    await capture('react-' + theme, preview);
    await preview.getByLabel('Collapse notification').click();
  }
  // A decorative countdown should track the whole card without moving its actions.
  const countdown = parseNotification({
    ...design,
    appearance: { preset: 'glass', radius: 23, theme: 'dark' },
    behavior: { progress: true, duration: 10000, startExpanded: true, pauseOnExpand: false },
  });
  await page.evaluate((doc) => {
    window.render(doc);
    document.querySelector('sonner-notifications').show(doc);
  }, countdown);
  for (const card of [page.locator('main .demo-toast'), page.locator('[data-sonner-toast]')]) {
    const glow = card.locator('.qa-progress');
    await glow.waitFor();
    assert.equal(await glow.evaluate((el) => getComputedStyle(el).animationName), 'none');
    assert.ok(
      await card.evaluate((el) => {
        const glow = el.querySelector('.qa-progress');
        const box = el.getBoundingClientRect();
        const layer = glow.getBoundingClientRect();
        const y = el.querySelector('.qa-buttons').getBoundingClientRect().top;
        glow.hidden = true;
        const same =
          el.offsetHeight === Math.round(box.height) &&
          el.querySelector('.qa-buttons').getBoundingClientRect().top === y;
        glow.hidden = false;
        return (
          same &&
          box.width === layer.width &&
          box.height === layer.height &&
          getComputedStyle(glow).borderRadius === '23px'
        );
      }),
    );
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const samples = await page.locator('[data-sonner-toast] .qa-progress').evaluate((el) => {
    const animation = el.getAnimations()[0];
    animation.pause();
    return [1000, 8000].map((ms) => {
      animation.currentTime = ms;
      const style = getComputedStyle(el);
      return [parseFloat(style.maskPosition), style.color];
    });
  });
  assert.ok(samples[0][0] < samples[1][0] && samples[0][1] !== samples[1][1], JSON.stringify(samples));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 360 });
  await page.evaluate((doc) => {
    document.querySelector('main').hidden = true;
    document.querySelector('sonner-notifications').show(doc);
  }, design);
  await capture('mobile-collapsed', page.locator('[data-sonner-toast]'));
  assert.deepEqual(failures, []);
  console.log((presets.length + 1) * 2 + 1, update ? 'visual baselines written' : 'visual comparisons passed');
} finally {
  await browser.close();
}
