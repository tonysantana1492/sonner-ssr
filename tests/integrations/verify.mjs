import { build } from 'esbuild';
import { chromium, webkit } from 'playwright';
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import tailwind from 'tailwindcss';

const sources = {};
for (const [name, hash] of Object.entries({
  dialog: '0115e3a57aa55a978c5fed0d77f7e98edd694215aae3e569def3fff722ba9f26',
  sonner: '439c5d5256091829350d3136309f55f8ba788f1cc0f0dbad016ce6b5b2765488',
})) {
  const data = process.env.REGISTRY_FIXTURES
    ? readFileSync(resolve(process.env.REGISTRY_FIXTURES, 'ssr-' + name + '.json'))
    : execFileSync('curl', ['-fsSL', 'https://ui.shadcn.com/r/styles/new-york-v4/' + name + '.json']);
  assert.equal(createHash('sha256').update(data).digest('hex'), hash, 'Review updated registry fixture ' + name);
  sources['fixture:' + name] = JSON.parse(data)
    .files[0].content.replace('from "sonner"', 'from "sonner-ssr"')
    .replace(
      'import { cn } from "cn"',
      'import { clsx } from "clsx"; import {twMerge} from "tailwind-merge"; const cn=(...args)=>twMerge(clsx(args))',
    )
    .replace('import { Button } from "@/registry/new-york-v4/ui/button"', 'const Button="button"');
}
const css = await postcss([
  tailwind({ content: Object.values(sources).map((raw) => ({ raw, extension: 'tsx' })) }),
]).process('@tailwind base; @tailwind utilities;', { from: undefined });
const { outputFiles } = await build({
  entryPoints: ['fixture.jsx'],
  write: false,
  bundle: true,
  jsx: 'automatic',
  minify: true,
  alias: {
    'sonner-ssr': resolve('../../dist/index.js'),
    react: resolve('node_modules/react'),
    'react-dom': resolve('node_modules/react-dom'),
  },
  plugins: [
    {
      name: 'registry',
      setup(b) {
        b.onResolve({ filter: /^fixture:/ }, ({ path }) => ({ path, namespace: 'registry' }));
        b.onLoad({ filter: /.*/, namespace: 'registry' }, ({ path }) => ({
          contents: sources[path],
          loader: 'tsx',
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const engine = process.env.WEBKIT ? webkit : chromium;
const executablePath = process.env.OPERA || process.env.WEBKIT_PATH;
const browser = await engine.launch(executablePath ? { executablePath } : {});
async function verify() {
  const page = await browser.newPage({ hasTouch: true });
  page.setDefaultTimeout(4000);
  page.on('pageerror', (e) => console.log(e.message));
  await page.route('http://localhost/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><main></main>' }),
  );
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const item = page.locator('[data-toast-id=one]');
  async function visit(mode) {
    await page.goto('http://localhost/' + mode + '#' + mode);
    await page.addStyleTag({ content: css.css });
    await page.addScriptTag({ content: outputFiles[0].text });
  }
  if (process.env.VOICEOVER_HTML) {
    const file = resolve(process.env.VOICEOVER_HTML);
    const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    writeFileSync(
      file,
      `<!doctype html><html lang="en"><meta charset="utf-8"><title>Sonner SSR · VoiceOver test</title>
      <style>body{font:18px system-ui;margin:4rem auto;max-width:40rem}button{font:inherit;padding:.6rem;margin:.4rem}
      [role=dialog]{position:fixed;inset:0;display:grid;place-items:center;background:#eee}</style>
      <main></main><script>location.hash='invitation';</script><script>${js}</script></html>`,
    );
    await page.goto(pathToFileURL(file).href);
  } else await visit('invitation');
  const region = page.locator('[aria-live=polite]:has(> [data-sonner-toaster])');
  await click('Toast on page');
  await region.getByText('Invitation sent').waitFor();
  for (let i = 0; i < 2; i++) {
    await click('Open dialog');
    const dialog = page.getByRole('dialog');
    const live = dialog.locator('[aria-live=polite]');
    await live.waitFor({ state: 'attached' });
    const sender = dialog.getByRole('button', { name: 'Send invitation' });
    await sender.focus();
    await sender.press('Enter');
    await page.waitForFunction((n) => document.querySelectorAll('[role=dialog] [data-title]').length === n, i + 2);
    assert.equal(await region.count(), 1);
    assert.equal(await sender.evaluate((el) => el === document.activeElement), true);
    assert.ok((await dialog.ariaSnapshot()).includes('Invitation sent'));
    assert.equal(await live.evaluate((el) => !!el.closest('[inert],[aria-hidden=true]')), false);
    await click('Close dialog');
    await dialog.waitFor({ state: 'detached' });
    await region.waitFor({ state: 'attached' });
  }
  console.log(engine.name(), 'single global Toaster in Headless UI passed');
  if (engine === webkit) return;
  await visit('mui');
  await click('Show menu');
  await click('Menu');
  await click('Choose');
  assert.equal(await page.getAttribute('body', 'data-selected'), 'yes');
  console.log('MUI portal selection passed');
  await visit('colors');
  await click('Save');
  await item.waitFor();
  const color = () => item.evaluate((el) => getComputedStyle(el).backgroundColor);
  const success = await color();
  await click('Fail');
  await item.getByText('Failed').waitFor();
  assert.notEqual(success, await color(), 'semantic backgrounds must differ');
  console.log('shadcn rich colors passed');
  await visit('themed');
  await page.addStyleTag({
    content: `:root{--popover:rgb(10, 20, 30);--popover-foreground:rgb(200, 210, 220);--border:rgb(90, 0, 90);--radius:3px}`,
  });
  const card = page.locator('[data-sonner-toast]');
  await page.evaluate(() => {
    const { toast } = window.themed;
    const action = { label: 'Undo', onClick: () => {} };
    toast('Deleted', { action, cancel: { label: 'Later', onClick: () => {} }, duration: Infinity });
  });
  await card.waitFor();
  const style = (locator, name) => locator.evaluate((el, name) => getComputedStyle(el)[name], name);
  const paint = async (locator) => [await style(locator, 'backgroundColor'), await style(locator, 'color')];
  assert.deepEqual(await paint(card), ['rgb(10, 20, 30)', 'rgb(200, 210, 220)']);
  assert.equal(await style(card, 'borderColor'), 'rgb(90, 0, 90)');
  assert.equal(await style(card, 'borderRadius'), '3px');
  assert.deepEqual(await paint(card.locator('[data-button][data-action]')), ['rgb(200, 210, 220)', 'rgb(10, 20, 30)']);
  assert.equal(await style(card.locator('[data-button][data-cancel]'), 'color'), 'rgb(200, 210, 220)');
  await page.evaluate(() => window.themed.set({ richColors: true }));
  await page.locator('[data-rich-colors=true]').waitFor();
  assert.equal((await paint(card))[0], 'rgb(10, 20, 30)', 'a plain toast has no semantic color');
  await page.evaluate(() => window.themed.set({ richColors: true, style: { '--error-bg': 'rgb(80, 0, 0)' } }));
  await page.evaluate(() => window.themed.toast.error('Failed', { duration: Infinity }));
  const failed = page.locator('[data-type=error]');
  await failed.waitFor();
  assert.equal((await paint(failed))[0], 'rgb(80, 0, 0)');
  console.log('shadcn theme variables, buttons and rich colors passed');
  // A dependency can still bring the original package. Its stylesheet must not hide or move our cards.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const places = async () => {
    const found = {};
    for (const width of [1280, 375])
      for (const y of ['top', 'bottom'])
        for (const x of ['left', 'center', 'right']) {
          const position = y + '-' + x;
          await page.setViewportSize({ width, height: 720 });
          await page.evaluate((position) => window.themed.set({ position }), position);
          await page.locator(`[data-place=${position}] [data-sonner-toast]`).waitFor();
          found[width + position] = await card.evaluate((el, y) => {
            const { left, width, top, bottom } = el.getBoundingClientRect();
            const { opacity, backgroundColor } = getComputedStyle(el);
            return { left, width, edge: y === 'top' ? top : bottom, opacity, backgroundColor };
          }, y);
        }
    return found;
  };
  const start = async (first) => {
    await visit('themed');
    if (first) await page.evaluate(() => window.original());
    await page.evaluate(() => window.themed.toast('Saved', { duration: Infinity }));
    await card.waitFor();
  };
  await start(false);
  const alone = await places();
  assert.equal(alone['1280bottom-right'].opacity, '1');
  assert.equal(alone['1280bottom-right'].width, 356);
  await page.evaluate(() => window.original());
  assert.deepEqual(await places(), alone, 'the stylesheet of Sonner arrived later');
  await start(true);
  assert.deepEqual(await places(), alone, 'the stylesheet of Sonner was there first');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 720 });
  console.log('Original Sonner stylesheet on the same page passed');
  await visit('headless');
  await click('Save');
  const list = page.getByRole('dialog').getByRole('region', { name: 'Updates' }).getByRole('list');
  assert.equal(await list.locator('..').getAttribute('aria-live'), 'polite');
  await list.getByText('Saved').waitFor();
  assert.ok((await list.ariaSnapshot()).includes('Saved'));
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 720 });
    for (const direction of ['top', 'bottom']) {
      await click(direction === 'bottom' ? 'Move' : 'Reset');
      assert.equal(await list.getAttribute('data-y-position'), direction);
      const rect = await item.boundingBox();
      assert.ok(Math.abs(rect.x + rect.width / 2 - width / 2) < 1);
    }
  }
  console.log('Headless UI live region and Tailwind alignment passed');
  await visit('radix');
  await click('Save');
  await item.waitFor();
  const cdp = await page.context().newCDPSession(page);
  const rect = await item.boundingBox();
  for (const [type, dx] of [
    ['touchStart', 0],
    ['touchMove', 105],
    ['touchEnd', 105],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: rect.x + 50 + dx, y: rect.y + 20 }],
    });
  }
  await item.waitFor({ state: 'detached' });
  console.log('Radix/shadcn dialog swipe passed');
  for (const mode of ['headless-page', 'mui-page'])
    for (const press of ['mouse', 'Escape']) {
      await visit('');
      await visit(mode);
      await click('Save');
      const undo = page.locator('[data-sonner-toast] [data-action]');
      if (press === 'mouse') await undo.click();
      else await undo.press('Escape');
      await item.waitFor({ state: 'detached' });
      await page.waitForTimeout(100);
      const { undone, closed } = await page.evaluate(() => ({ ...document.body.dataset }));
      assert.deepEqual([mode, press, undone, closed], [mode, press, press === 'mouse' ? 'yes' : undefined, undefined]);
    }
  console.log('A toast can be used over the dialogs of Headless UI and MUI');
  await visit('radix-page');
  await click('Save');
  await page.locator('[data-sonner-toast] [data-action]').click();
  await item.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.body.dataset.undone), 'yes');
  assert.equal(await page.locator('[role=dialog]').count(), 1);
  await page.mouse.click(5, 5);
  await page.locator('[role=dialog]').waitFor({ state: 'detached' });
  console.log('A press on a toast leaves the Radix dialog open');
}
try {
  await verify();
} finally {
  await browser.close();
}
