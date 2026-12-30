// Exercise both cookie readers, a real HTTP redirect, hydration and a second navigation.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { createElement as h, Fragment } from 'react';
import { renderToString } from 'react-dom/server';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';
import { createTransport } from '../demo/node_modules/sonner-ssr/dist/entry-transport.js';
import { FlashReceiver, Toaster } from '../demo/node_modules/sonner-ssr/dist/index.js';
const engine = process.env.BROWSER || 'chromium';
const app = await build({
  stdin: {
    resolveDir: resolve('demo'),
    contents: `
import {createElement as h,Fragment,useEffect} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {FlashReceiver,Toaster,disconnectRealtime,toast} from 'sonner-ssr';
const opts=JSON.parse(document.getElementById('props').textContent);
window.events=[];
window.toast=toast;
opts.onEvent=(event,status)=>{
 events.push([event.id,status]);
 if(location.search.includes('stop')&&events.length===1)disconnectRealtime();
};
function Ready() {
 useEffect(()=>{ window.ready=true; },[]);
 return null;
}
hydrateRoot(document.querySelector('main'),h(Fragment,null,h(FlashReceiver,opts),h(Toaster),h(Ready)));
`,
  },
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const secret = crypto.randomUUID();
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/app.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(app.outputFiles[0].contents);
    return;
  }
  if (!['/write', '/view'].includes(url.pathname)) {
    res.writeHead(404);
    res.end();
    return;
  }
  const cookies = (req.headers.cookie || '')
    .split('; ')
    .filter(Boolean)
    .map((kv) => {
      const [name, value] = kv.split('=');
      return { name, value };
    });
  const set = [];
  const jar = {
    getAll: () => cookies,
    set(name, value, opts) {
      cookies.push({ name, value });
      set.push(name + '=' + value + '; SameSite=Lax; Path=/; Max-Age=' + opts.maxAge);
    },
  };
  const scoped = url.search.includes('scoped');
  const transport = createTransport({ secret, scope: scoped ? 'team' : 'public', secure: false, ttl: 180 });
  if (url.pathname === '/write') {
    for (const id of ['first', 'second']) await transport.write(jar, 'info', 'Result ' + id, { id, duration: 30000 });
    res.writeHead(303, { 'Set-Cookie': set, Location: '/view' + url.search });
    res.end();
    return;
  }
  const opts = { secure: false, ...(scoped ? { deliveries: await transport.read(jar) } : {}) };
  const html = renderToString(h(Fragment, null, h(FlashReceiver, opts), h(Toaster)));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(
    '<!doctype html><main>' +
      html +
      '</main><script type="application/json" id="props">' +
      JSON.stringify(opts).replaceAll('<', '\\u003c') +
      '</script><script src="/app.js"></script>',
  );
});
const browser = await { chromium, firefox, webkit }[engine].launch();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  for (const label of ['public', 'scoped', 'public-stop', 'scoped-stop']) {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const check = async (expected) => {
      await p.waitForFunction(() => window.ready);
      const state = await p.evaluate(() => ({
        events: window.events,
        open: toast.getToasts().map((x) => x.id),
        pending: document.cookie.split(';').filter((k) => k.trim().startsWith('ssrflash-')).length,
      }));
      assert.deepEqual(state, {
        events: expected.map((id) => [id, 'delivered']),
        open: expected.length === 2 ? expected : [],
        pending: 0,
      });
      if (expected.length === 2) await p.getByText('Result second', { exact: true }).waitFor();
      else assert.equal(await p.locator('[data-sonner-toast]').count(), 0);
    };
    try {
      await p.goto('http://127.0.0.1:' + server.address().port + '/write?' + label);
      assert.equal(new URL(p.url()).pathname, '/view');
      await check(label.endsWith('stop') ? ['first'] : ['first', 'second']);
      await p.reload();
      await check([]);
      assert.deepEqual(errors, []);
      console.log(engine, label, 'redirect and reload passed');
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
