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
    .files[0].content.replace('from "sonner"', 'from "sonner-ssr/sonner"')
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
    'sonner-ssr/sonner': resolve('../../dist/sonner.js'),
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
  const region = page.locator('[data-sonner-toaster][aria-live=polite]');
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
  await visit('headless');
  await click('Save');
  const list = page.getByRole('dialog').getByRole('list', { name: 'Updates' });
  assert.equal(await list.getAttribute('aria-live'), 'polite');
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
}
try {
  await verify();
} finally {
  await browser.close();
}
