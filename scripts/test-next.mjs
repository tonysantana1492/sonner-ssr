// Install the packed library in a new application of each version of Next.js, and use it in a browser.
// node scripts/test-next.mjs 15.1.11 15 16
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const files = {
  'package.json': JSON.stringify({ private: true }),
  'app/layout.js': `import { Toaster } from 'sonner-ssr/next';
export default function Layout({ children }) {
  return <html lang="en"><body>{children}<Toaster /></body></html>;
}`,
  'app/actions.js': `'use server';
import { toast } from 'sonner-ssr/server';
export async function save() { await toast.success('Profile saved', { redirect: '/done' }); }`,
  'app/buttons.js': `'use client';
import { toast } from 'sonner-ssr';
export const Buttons = () => <>
  <button onClick={() => toast('Plain', { duration: Infinity })}>Plain</button>
  <button onClick={() => toast.send({ type: 'success', title: 'Card', behavior: { sticky: true } })}>Card</button>
</>;`,
  'app/page.js': `import { save } from './actions';
import { Buttons } from './buttons';
export default function Page() { return <><form action={save}><button>Save</button></form><form action="/orders/new" method="post"><button>Order</button></form><Buttons /></>; }`,
  'app/orders/new/route.js': `import { toast } from 'sonner-ssr/server';
export async function POST() {
  await toast.success('Order placed');
  return new Response(null, { status: 303, headers: { Location: '/done' } });
}`,
  'app/done/page.js': 'export default function Page() { return <h1>Done</h1>; }',
  'next.config.mjs': `export default { headers: async () => [{ source: '/:path*', headers: [{
  key: 'content-security-policy', value: "default-src 'self'; style-src 'self'; script-src 'self' 'unsafe-inline'" }] }] };`,
};
const root = mkdtempSync(join(tmpdir(), 'sonner-next-'));
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', SONNER_SSR_SECRET: randomBytes(32).toString('hex') };
const browser = await chromium.launch();
let server;
try {
  const pack = ['pack', '--silent', '--ignore-scripts', '--pack-destination', root];
  const file = execFileSync('npm', pack, { encoding: 'utf8' }).trim();
  for (const version of process.argv.slice(2)) {
    const cwd = join(root, version);
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), text);
    }
    const install = [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      'next@' + version,
      'react@19',
      'react-dom@19',
    ];
    execFileSync('npm', [...install, join(root, file)], { cwd, env, stdio: ['ignore', 'ignore', 'inherit'] });
    const next = join(cwd, 'node_modules/next/dist/bin/next');
    const routes = execFileSync('node', [next, 'build'], { cwd, env, encoding: 'utf8' });
    assert.match(routes, /○ \/\s/, 'the Toaster made a page dynamic');
    const probe = createServer().listen(0);
    const { port } = probe.address();
    await new Promise((done) => probe.close(done));
    server = spawn('node', [next, 'start', '-p', String(port)], { cwd, env, stdio: 'ignore' });
    const url = 'http://localhost:' + port;
    for (let i = 0; i < 100 && !(await fetch(url).catch(() => 0)); i++) await new Promise((d) => setTimeout(d, 100));
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(url, { waitUntil: 'networkidle' });
    for (const name of ['Plain', 'Card']) {
      await page.getByRole('button', { name, exact: true }).click();
      const toast = page.locator('[data-sonner-toast]').filter({ hasText: name });
      await toast.waitFor();
      await page.waitForTimeout(500);
      const look = await toast.evaluate((el) => {
        const list = getComputedStyle(el.parentElement);
        return [list.position, list.getPropertyValue('--gap'), list.right];
      });
      assert.deepEqual(look, ['fixed', '6px', '24px'], version + ' ' + name);
    }
    assert.equal(await page.locator('.json-body').evaluate((el) => getComputedStyle(el).display), 'flex');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForURL(url + '/done');
    await page.getByText('Profile saved').waitFor();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Order' }).click();
    await page.waitForURL(url + '/done');
    await page.getByText('Order placed').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    server.kill();
    console.log(
      'Next.js',
      version,
      'installs, stays static, redirects with a message and keeps its styles under a strict policy.',
    );
  }
} finally {
  server?.kill();
  await browser.close();
  rmSync(root, { recursive: true, force: true });
}
