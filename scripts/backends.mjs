import { fileURLToPath } from 'node:url';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { parseFrame } from '../dist/flow.js';
import { parseNotification } from '../dist/json.js';

const [name = 'python', flag] = process.argv.slice(2);
const testing = flag === '--test';
const port = Number(process.env.PORT ?? 8090);
const address = '127.0.0.1:' + port;
const url = 'http://' + address;
process.chdir(fileURLToPath(new URL('../examples/backends/', import.meta.url)));
const commands = {
  python: ['python3', 'python/server.py', String(port)],
  php: ['php', '-S', address, '-t', 'public', 'php/router.php'],
  laravel: ['php', '-S', address, '-t', 'public', 'laravel/index.php'],
  go: [],
};
if (!Object.hasOwn(commands, name)) throw Error('Choose python, php, laravel or go');
if (name === 'laravel' && !existsSync('laravel/vendor/autoload.php'))
  throw Error('Run composer install -d examples/backends/laravel first');
copyFileSync('../../dist/web.js', 'public/web.js');
const dir = mkdtempSync(join(tmpdir(), 'ssr-backend-'));
let server, browser;
try {
  if (name === 'go') {
    const binary = join(dir, 'report');
    execFileSync('go', ['build', '-o', binary, 'go/main.go'], { stdio: 'inherit' });
    commands.go = [binary, String(port)];
  }
  const [bin, ...args] = commands[name];
  server = spawn(bin, args, { stdio: 'inherit' });
  await once(server, 'spawn');
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error(name + ' failed to start');
    if (
      await fetch(url, { signal: AbortSignal.timeout(500) }).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    if (i === 59) throw Error(name + ' startup timeout');
    await sleep(100);
  }
  console.log(name, url);
  if (!testing) {
    for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => server.kill());
    await once(server, 'close');
  } else {
    const doc = parseNotification(await (await fetch(url + '/notification')).json());
    const response = await fetch(url + '/events');
    assert.match(response.headers.get('content-type'), /text\/event-stream/);
    const frames = (await response.text())
      .trim()
      .split('\n\n')
      .map((line) => parseFrame(line.slice(6)));
    assert.deepEqual(
      frames.map((f) => [f.seq, f.notification.content[2].value, f.done]),
      [
        [1, 10, false],
        [2, 60, false],
        [3, 100, true],
      ],
    );
    assert.deepEqual(frames[2].notification, doc);
    const { chromium } = await import('playwright');
    browser = await chromium.launch();
    const page = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] });
    page.setDefaultTimeout(5000);
    await page.goto(url);
    await page.getByText('Fetch JSON').click();
    await page.getByText('Report ready').waitFor();
    await page.getByText('Run live export').click();
    await page.getByText('Preparing report').waitFor();
    await page.getByText('Report ready').waitFor();
    assert.equal(await page.locator('[data-sonner-toast]').count(), 1);
    await page.getByLabel('Expand notification').click();
    await page.getByRole('button', { name: 'Copy reference' }).click();
    await page.getByText('Copy reference ✓').waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'R-204');
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByText('Report ready').waitFor({ state: 'detached' });
    console.log(name, 'JSON, SSE and actions passed');
  }
} finally {
  server?.kill();
  await browser?.close();
  rmSync(dir, { recursive: true, force: true });
}
