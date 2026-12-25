// Mount the packed web component in independent framework clients, without React.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { Readable } from 'node:stream';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { compile } from 'svelte/compiler';
import { WebSocketServer } from 'ws';
import { createJob } from '../../dist/live-server.js';
import { createRealtime } from '../../dist/realtime-server.js';
import { flowTemplate } from '../../dist/designer.js';

const root = mkdtempSync(join(tmpdir(), 'sonner-web-'));
const run = (bin, args) => execFileSync(bin, args, { cwd: root, encoding: 'utf8' });
const design = {
  version: 1,
  id: 'notice',
  type: 'success',
  behavior: { sticky: true },
  appearance: { accent: '#2459d3', radius: 16 },
  content: [
    {
      kind: 'row',
      children: [
        { kind: 'icon', svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>' },
        { kind: 'title', text: 'Receipt saved' },
      ],
    },
    { kind: 'description', text: '<b>Text only</b>' },
  ],
  expanded: [
    { kind: 'actions', items: [{ type: 'custom', value: 'review', label: 'Review', icon: 'none', close: false }] },
  ],
};
const svelte = compile(
  `<script>let {doc}= $props()</script><sonner-notifications notification={doc}></sonner-notifications>`,
  { generate: 'client', filename: 'Demo.svelte' },
).js.code;
const examples = {
  HTML: `document.body.append(document.createElement('sonner-notifications'));document.querySelector('sonner-notifications').show(doc);`,
  Vue: `import {createApp,h} from 'vue'; createApp({render:()=>h('sonner-notifications',{notification:doc})}).mount("main")`,
  Svelte: `import {mount} from 'svelte'; import Demo from './Demo.svelte';mount(Demo,{target:document.querySelector("main"),props:{doc}})`,
  Angular: `import '@angular/compiler';import {CUSTOM_ELEMENTS_SCHEMA,Component} from '@angular/core';import {bootstrapApplication} from '@angular/platform-browser';
 class Demo {notification=doc}
 Component({selector:'main',standalone:true,schemas:[CUSTOM_ELEMENTS_SCHEMA],template:'<sonner-notifications [notification]="notification"></sonner-notifications>'})(Demo);
 await bootstrapApplication(Demo)`,
};
let browser, server, ws;
try {
  const packed = execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', root], {
    encoding: 'utf8',
  }).trim();
  writeFileSync(join(root, 'package.json'), '{"private":true,"type":"module"}');
  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--offline', './' + packed]);
  const moduleFile = join(root, 'node_modules/sonner-ssr/dist/web.js');
  const exportWeb = () =>
    run(process.execPath, ['node_modules/sonner-ssr/dist/cli.mjs', 'web', 'static/notifications']);
  exportWeb();
  const original = readFileSync(moduleFile);
  const exported = (suffix = '') => readFileSync(join(root, 'static/notifications/web.js' + suffix));
  assert.deepEqual(exported(), original);
  assert.deepEqual(gunzipSync(exported('.gz')), original);
  assert.deepEqual(brotliDecompressSync(exported('.br')), original);
  console.log('Standalone, gzip and Brotli exports match the packed module');
  writeFileSync(
    join(root, 'check.ts'),
    `import 'sonner-ssr/web'; const host=document.createElement('sonner-notifications');host.show({});host.dismiss();`,
  );
  run(join(process.cwd(), 'node_modules/.bin/tsc'), [
    '--noEmit',
    '--strict',
    '--module',
    'nodenext',
    '--target',
    'es2022',
    'check.ts',
  ]);
  run(process.execPath, ['--input-type=module', '-e', "import 'sonner-ssr/web'"]);
  const scripts = {};
  for (const [name, code] of Object.entries(examples)) {
    const bundle = await build({
      stdin: {
        contents: "import 'sonner-ssr/web';const doc=await (await fetch('/notification')).json();" + code,
        resolveDir: import.meta.dirname,
      },
      platform: 'browser',
      bundle: true,
      write: false,
      format: 'esm',
      metafile: true,
      alias: { 'sonner-ssr/web': moduleFile },
      plugins: [
        {
          name: 'svelte',
          setup(b) {
            b.onResolve({ filter: /Demo\.svelte$/ }, () => ({ path: 'Demo.svelte', namespace: 'component' }));
            b.onLoad({ filter: /.*/, namespace: 'component' }, () => ({
              contents: svelte,
              resolveDir: import.meta.dirname,
            }));
          },
        },
      ],
    });
    assert.ok(!Object.keys(bundle.metafile.inputs).some((f) => /node_modules\/(react|react-dom|next)\//.test(f)));
    scripts['/' + name + '.js'] = bundle.outputFiles[0].text;
  }
  let command,
    requests = 0;
  const job = createJob(flowTemplate('approval'), 'request');
  const api = createRealtime();
  const routes = api.routes({ authorize: () => 'test-browser' });
  server = createServer(async (req, res) => {
    const path = req.url;
    if (path === '/notification') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(design));
    }
    if (path === '/api/sonner-ssr/realtime') {
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      const stream = await routes.GET(new Request('http://localhost' + path, { signal: controller.signal }));
      res.writeHead(200, Object.fromEntries(stream.headers));
      Readable.fromWeb(stream.body).pipe(res);
      return;
    }
    if (path === '/events') {
      if (req.method === 'POST') {
        let raw = '';
        for await (const part of req) raw += part;
        command = JSON.parse(raw);
        job.action(command.event, command.seq);
        return res.end('ok');
      }
      requests++;
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      const s = job.stream(controller.signal);
      res.writeHead(200, Object.fromEntries(s.headers));
      Readable.fromWeb(s.body).pipe(res);
      return;
    }
    if (Object.hasOwn(scripts, path)) {
      res.setHeader('Content-Type', 'text/javascript');
      return res.end(scripts[path]);
    }
    if (Object.hasOwn(examples, path.slice(1))) {
      res.setHeader('Content-Type', 'text/html');
      return res.end(
        '<!doctype html><meta name="viewport" content="width=device-width"><main></main><script type="module" src="' +
          path +
          '.js"></script>',
      );
    }
    res.writeHead(404);
    res.end();
  });
  ws = new WebSocketServer({ server });
  ws.on('connection', (socket) => {
    const frame = {
      id: 'socket',
      seq: 2,
      done: false,
      state: 'ready',
      sentAt: Date.now(),
      notification: flowTemplate().states.ready.notification,
    };
    socket.send(JSON.stringify(frame));
    socket.send(JSON.stringify({ ...frame, seq: 1, notification: null, done: true }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
  for (const name of Object.keys(examples)) {
    const page = await browser.newPage({ permissions: ['clipboard-write', 'clipboard-read'] });
    page.on('pageerror', (e) => console.error(name, e.message));
    page.setDefaultTimeout(6000);
    await page.goto(base + '/' + name);
    const host = page.locator('sonner-notifications');
    await host.getByText('Receipt saved').waitFor();
    assert.equal(await host.locator('b').count(), 0);
    assert.equal(await host.locator('img').count(), 1);
    await host.evaluate((el) =>
      el.addEventListener('sonner-action', (e) => {
        e.preventDefault();
        el.dataset.action = e.detail.action.value;
      }),
    );
    await host.getByRole('button', { name: 'Expand notification' }).click();
    await host.getByRole('button', { name: 'Review' }).click();
    assert.equal(await host.getAttribute('data-action'), 'review');
    await host.getByRole('button', { name: 'Dismiss notification' }).click();
    await host.getByText('Receipt saved').waitFor({ state: 'detached' });
    await host.evaluate((el, doc) => el.show(doc), { ...design, behavior: { sticky: true, startExpanded: true } });
    const action = host.getByRole('button', { name: 'Review' });
    await action.waitFor();
    await host.getByRole('button', { name: 'Collapse notification' }).click();
    await action.waitFor({ state: 'hidden' });
    await host.getByRole('button', { name: 'Expand notification' }).click();
    await action.waitFor();
    const connected = page.waitForResponse((r) => r.url() === base + '/api/sonner-ssr/realtime');
    await host.evaluate((el) => {
      el.dismiss();
      el.realtime = true;
    });
    await connected;
    await api.notify('test-browser').success('First realtime result');
    await host.getByText('First realtime result').waitFor();
    await api.notify('test-browser').info('Second realtime result');
    await host.getByText('Second realtime result').waitFor();
    await host.evaluate((el) => {
      el.realtime = false;
    });
    await host.getByText('Second realtime result').waitFor({ state: 'detached' });
    console.log(name, 'HTTP JSON, expansion, action, dismissal and global realtime passed');
    await page.close();
  }
  const p = await browser.newPage();
  p.setDefaultTimeout(4500);
  await p.goto(base + '/HTML');
  const host = p.locator('sonner-notifications');
  await host.getByText('Receipt saved').waitFor();
  await host.evaluate((el, flow) => {
    el.dismiss();
    el.play(flow, 'local');
    el.progress('local', 60);
  }, flowTemplate());
  await host.locator('progress[value="60"]').waitFor();
  await host.evaluate((el) => el.send('local', 'fail'));
  await host.getByRole('button', { name: 'Retry' }).click();
  await host.getByText('Preparing report').waitFor();
  await host.evaluate((el) => {
    el.dismiss();
    el.src = '/events';
  });
  await host.getByRole('button', { name: 'Accept' }).click();
  await host.getByText('Access granted').waitFor();
  assert.deepEqual(command, { event: 'accept', id: 'request', seq: 1 });
  assert.equal(requests, 1);
  await host.evaluate((el) => {
    el.removeAttribute('src');
    const sock = new WebSocket(location.origin.replace('http', 'ws'));
    sock.onmessage = (e) => el.receive(e.data);
  });
  await host.getByText('Your report is ready').waitFor();
  await p.setViewportSize({ width: 375, height: 780 });
  await host.locator('.stack[data-place="top-center"]').waitFor();
  assert.ok(
    await host.evaluate((el) => {
      try {
        el.show({ version: 1, type: 'info', content: [{ kind: 'icon', svg: '<svg onload="alert(1)"/>' }] });
      } catch {
        return true;
      }
      return false;
    }),
  );
  await host.evaluate((el, d) => {
    el.dismiss();
    el.setAttribute('notification', JSON.stringify(d));
    el.show({ ...d, content: [{ kind: 'title', text: 'Updated' }] });
  }, design);
  await host.getByText('Updated').waitFor();
  assert.equal(await host.locator('[data-sonner-toast]').count(), 1);
  await host.evaluate((el) => {
    el.remove();
    document.body.append(el);
  });
  await host.getByText('Receipt saved').waitFor();
  await host.evaluate((el) => {
    el.dismiss();
    el.show({ version: 1, type: 'info', behavior: { duration: 150 }, content: [{ kind: 'title', text: 'Temporary' }] });
  });
  await host.getByText('Temporary').waitFor({ state: 'detached' });
  console.log(
    'Local transitions, SSE, POST, WebSocket, stale frames, mobile, SVG validation, timer and remount passed',
  );
} finally {
  await browser?.close();
  for (const socket of ws?.clients ?? []) socket.terminate();
  ws?.close();
  server?.closeAllConnections();
  server?.close();
  rmSync(root, { recursive: true, force: true });
}
