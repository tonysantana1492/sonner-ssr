// Chromium only. Count IDs in the page heap, not allocations in the Node test server.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { WebSocketServer } from 'ws';

const { outputFiles, metafile } = await build({
  metafile: true,
  stdin: {
    loader: 'jsx',
    resolveDir: resolve('demo'),
    contents: `
import {createRoot} from 'react-dom/client';
import {toast,Toaster,connectSocket} from 'sonner-ssr';
createRoot(document.querySelector('main')).render(<Toaster/>);
window.received = 0;
const socket = new WebSocket('ws://'+location.host);
window.stopListening = connectSocket(socket, {onFrame:()=>window.received++,onError:e=>{throw e}});
window.dismissAll = () => toast.dismiss();
window.session = new AbortController();
window.replace = (count) => {
  for(let i=0;i<count;i++){
    const id='replaced_'+i;
    toast.promise(new Promise(()=>{}),{id,signal:session.signal,loading:'Saving'});
    toast.success('Current',{id});
    toast.dismiss(id);
  }
};
window.cancel = (count) => {
  for(let i=0;i<count;i++){
    const controller=new AbortController();
    toast.promise(new Promise(()=>{}),{id:'pending_'+i,signal:controller.signal,loading:'Saving'});
    controller.abort();
  }
};
`,
  },
  bundle: true,
  minify: true,
  jsx: 'automatic',
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
// Fail if a workspace self-reference bypasses the tarball.
assert.ok(
  Object.keys(metafile.inputs).some((file) => resolve(file) === resolve('demo/node_modules/sonner-ssr/dist/index.js')),
  'Expected the installed package',
);
const http = createServer((req, res) => {
  if (req.url === '/app.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(outputFiles[0].contents);
  } else {
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><main></main><script src="/app.js"></script>');
  }
});
const wss = new WebSocketServer({ server: http });
const browser = await chromium.launch();
http.listen(0, '127.0.0.1');
await once(http, 'listening');
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const connection = once(wss, 'connection');
  await page.goto('http://127.0.0.1:' + http.address().port);
  await page.waitForFunction(() => typeof window.stopListening === 'function');
  const [socket] = await connection;
  const cdp = await page.context().newCDPSession(page);
  async function retained() {
    const parts = [];
    const collect = (e) => parts.push(e.chunk);
    await cdp.send('HeapProfiler.collectGarbage');
    cdp.on('HeapProfiler.addHeapSnapshotChunk', collect);
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    cdp.off('HeapProfiler.addHeapSnapshotChunk', collect);
    const { strings } = JSON.parse(parts.join(''));
    return {
      promises: strings.filter((s) => /^pending_[0-9]+$/.test(s)).length,
      replaced: strings.filter((s) => /^replaced_[0-9]+$/.test(s)).length,
      jobs: strings.filter((s) => /^socketjob_[0-9]+$/.test(s)).length,
    };
  }
  await page.evaluate(() => window.cancel(2000));
  const pending = await retained();
  // The renderer intentionally keeps the most recent 100 scalar summaries.
  assert.ok(pending.promises <= 150, 'Aborted IDs still retained: ' + pending.promises);
  console.log('Aborted promises retained', pending.promises, 'IDs');
  // A session signal can outlive thousands of operations. Do not abort it to free obsolete IDs.
  await page.evaluate(() => window.replace(2500));
  const { replaced } = await retained();
  assert.ok(replaced <= 150, 'Superseded IDs retained by the shared signal: ' + replaced);
  assert.equal(await page.evaluate(() => session.signal.aborted), false);
  console.log('Replaced promises retained', replaced, 'IDs');
  for (let i = 1; i <= 2000; i++) {
    socket.send(
      JSON.stringify({
        id: 'socketjob_' + i,
        seq: 1,
        sentAt: i,
        state: 'working',
        done: false,
        notification: {
          version: 1,
          type: 'info',
          behavior: { sticky: true },
          content: [{ kind: 'title', text: 'Working' }],
        },
      }),
    );
    if (i % 100 === 0) await page.waitForFunction((n) => window.received === n, i);
  }
  await page.locator('[data-toast-id="socketjob_2000"]').waitFor();
  await page.evaluate(() => window.dismissAll());
  await page.locator('li[data-sonner-toast]').first().waitFor({ state: 'detached' });
  // Leave both the connection and its cleanup callback reachable through GC.
  const active = await retained();
  assert.ok(active.jobs <= 320, 'Socket retained IDs beyond the 256-entry frame history: ' + active.jobs);
  await page.evaluate(() => window.stopListening());
  assert.deepEqual(errors, []);
  console.log('WebSocket retained', active.jobs, 'IDs');
} finally {
  for (const client of wss.clients) client.terminate();
  wss.close();
  http.closeAllConnections();
  http.close();
  await browser.close();
}
