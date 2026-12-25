// Real builds of a small app: the first load has no card code, and the browser toast fails with advice on the server.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const app = 'tests/bundle-app';
const next = 'node_modules/next/dist/bin/next';
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
// Only the module that draws cards has this class name.
const cardCode = 'json-block-';
const packed = 'demo/node_modules/sonner-ssr';
assert(existsSync(packed), 'Run npm run pack:demo first');
const installed = join(app, 'node_modules/sonner-ssr');
rmSync(installed, { recursive: true, force: true });
cpSync(packed, installed, { recursive: true });

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer().on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
async function ready(url, server) {
  for (let attempt = 0; attempt < 100; attempt++) {
    assert.equal(server.exitCode, null, 'next start stopped');
    try {
      return await fetch(url);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error('The app did not start');
}

for (const bundler of ['webpack', 'turbopack']) {
  rmSync(join(app, '.next'), { recursive: true, force: true });
  const build = spawnSync(process.execPath, [next, 'build', app, '--' + bundler], { env, encoding: 'utf8' });
  assert.equal(build.status, 0, build.stdout + build.stderr);
  const port = await freePort();
  const server = spawn(process.execPath, [next, 'start', app, '-H', '127.0.0.1', '-p', String(port)], { env });
  try {
    const base = `http://127.0.0.1:${port}`;
    const html = await (await ready(base, server)).text();
    // The tags and the client components that the page asks for while it hydrates.
    const scripts = new Set(Array.from(html.matchAll(/static\/[^"'\\\s]+\.js/g), ([path]) => path));
    assert(scripts.size > 0, bundler + ': the page names no scripts');
    let bytes = 0;
    for (const path of scripts) {
      const response = await fetch(`${base}/_next/${path}`);
      assert.equal(response.status, 200, path);
      const code = await response.text();
      assert(!code.includes(cardCode), `${bundler}: ${path} brings the card code in the first load`);
      bytes += gzipSync(code).length;
    }
    // Without this the check above could pass because the name changed.
    const statics = join(app, '.next/static');
    const onDemand = readdirSync(statics, { recursive: true }).filter(
      (file) => file.endsWith('.js') && readFileSync(join(statics, file), 'utf8').includes(cardCode),
    );
    assert(onDemand.length > 0, bundler + ': no file has the card code');
    const guard = await (await fetch(base + '/guard')).text();
    assert.equal(
      guard,
      "toast from 'sonner-ssr' runs in the browser. In server code import it from 'sonner-ssr/server'.",
    );
    console.log(`${bundler}: first load ${bytes} bytes gzip in ${scripts.size} scripts, cards on demand`);
  } finally {
    const stopped = new Promise((resolve) => server.once('exit', resolve));
    if (server.exitCode === null && server.kill()) await stopped;
  }
}
