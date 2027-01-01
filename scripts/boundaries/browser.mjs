import { createServer } from 'node:http';
import { once } from 'node:events';
import { basename, resolve } from 'node:path';
import { build } from 'esbuild';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
const engine = process.env.BROWSER || 'chromium';
// Split the installed demo exactly as a consumer would. Only the rich card chunk is intercepted.
const { metafile, outputFiles } = await build({
  metafile: true,
  stdin: {
    resolveDir: resolve('demo'),
    loader: 'jsx',
    contents: `
import {createRoot} from 'react-dom/client';
import {useState,useEffect} from 'react';
import {Toaster,NotificationCenter,createQueue,toast,disconnectRealtime} from 'sonner-ssr';
import {mountInbox,clearInbox,notifyInbox} from 'sonner-ssr/inbox';
window.live=()=>import('sonner-ssr');
window.agentClient=()=>import("sonner-ssr/agent/client");window.loadWeb=()=>import('sonner-ssr/web');
window.log=[];
addEventListener('sonner-ssr:logout',()=>window.signedOut=true);
window.alerts=[];
window.frameEvents=[];
addEventListener('sonner-ssr:delivered',e=>alerts.push([e.detail.id,e.detail.title]));
addEventListener('sonner-ssr:frame',e=>frameEvents.push(e.detail.seq));
const short=(id,title)=>({id,type:'info',title,behavior:{sticky:true}});
const rich=(id,title)=>({version:1,type:'info',id,behavior:{sticky:true},content:[{kind:'title',text:title}]});
const note=(id,title,seq=0,active=false)=>notifyInbox({id,title,seq,active},'project');
const rows=()=>[...document.querySelector('aside').shadowRoot.querySelectorAll('article button:first-child')].map(x=>x.firstChild.textContent);
const historyRows=()=>[...document.querySelectorAll('.ssr-center > button')].map(x=>x.textContent);
const storeRows=()=>Object.keys(localStorage).filter(k=>k.startsWith('sonner-ssr:inbox-row:')).map(k=>JSON.parse(localStorage[k])).sort((a,b)=>a.id.localeCompare(b.id));
const pending=()=>Object.keys(localStorage).filter(k=>k.startsWith('sonner-ssr:pending:')).length;
const plain=()=>toast.getToasts().map(x=>[x.id,typeof x.title==='string'?x.title:'card']);
const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
const opts={scope:'project',persist:true,delay:60000};
const gate=()=>{let resolve;let promise=new Promise(done=>resolve=done);return {resolve,promise}};
function App(){
 const [limit,resize]=useState(40);

 useEffect(()=>{
   const stop=mountInbox(document.querySelector('aside'),undefined,{scope:'project',onOpen:item=>log.push(item.title),onError:e=>window.onInboxError?window.onInboxError(e):log.push(e.message)});
   Object.assign(window,{toast,createQueue,disconnectRealtime,clearInbox,notifyInbox,note,short,rich,rows,historyRows,storeRows,pending,plain,opts,pause,gate,resize,ready:true});
   return stop;
 },[]);
 return <><NotificationCenter limit={limit} storageKey={location.search==='?ram'?undefined:'history'}/><Toaster closeButton duration={1000}/></>
}
createRoot(document.querySelector('main')).render(<App/>);
`,
  },
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  write: false,
  outdir: 'out',
  bundle: true,
  format: 'esm',
  splitting: true,
});
assert.ok(
  Object.keys(metafile.inputs).some((p) => resolve(p) === resolve('demo/node_modules/sonner-ssr/dist/index.js')),
);
const assets = new Map(outputFiles.map((f) => [`/${basename(f.path)}`, f.contents]));
const chunk = [...assets.keys()].find((s) => s.startsWith('/cards-'));
assert.ok(chunk);
export const handlers = new Map();
const server = createServer((req, res) => {
  if (handlers.has(req.url)) return handlers.get(req.url)(req, res, origin);
  if (assets.has(req.url)) {
    res.setHeader('content-type', 'application/javascript');
    return res.end(assets.get(req.url));
  }
  res.setHeader('content-type', 'text/html');
  res.end(
    '<!doctype html><meta charset=utf-8><main></main><aside></aside><input id="typing"><script type="module" src="/stdin.js"></script>',
  );
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await { chromium, firefox, webkit }[engine].launch();
console.error(engine, browser.version(), chunk);
let failed = 0;
const cases = [];
export const test = (name, expected, run, query = '') => cases.push({ name, expected, run, query });
export const block = async (p) => p.route(origin + chunk, (r) => r.abort());
// The test releases the first card import only after making a competing edit.
export async function intercept(p) {
  const requested = p.waitForRequest(origin + chunk);
  let done;
  const gate = new Promise((resolve) => (done = resolve));
  await p.route(origin + chunk, async (r) => {
    if (await gate) await r.continue();
    else await r.abort();
  });
  return { requested, done };
}
export async function peer(p) {
  const [other] = await Promise.all([
    p.waitForEvent('popup'),
    p.evaluate(() => {
      window.other = open('/', '_blank');
    }),
  ]);
  await other.waitForFunction(() => window.ready);
  await p.waitForFunction(() => other.ready);
  await p.bringToFront();
  return other;
}
export async function iframe(p) {
  await p.evaluate(() => {
    const f = document.createElement('iframe');
    document.body.append(f);
    f.src = '/';
    window.other = f.contentWindow;
  });
  await p.waitForFunction(() => other.ready);
}
export async function run() {
  let total = 0;
  try {
    for (const { name, expected, run, query } of cases) {
      if (process.argv.length > 2 && !process.argv.slice(2).some((a) => name.includes(a))) continue;
      total++;
      const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1100, height: 850 } });
      ctx.setDefaultTimeout(10000);
      const errors = [];
      const tab = async () => {
        const page = await ctx.newPage();
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`${origin}/${query}`);
        await page.waitForFunction(() => window.ready);
        return page;
      };
      try {
        const page = await tab();
        const actual = await run(page, tab);
        const pass = isDeepStrictEqual(expected, actual) && !errors.length;
        if (!pass) failed++;
        console.log(JSON.stringify({ engine, name, pass, expected, actual, errors }));
      } catch (e) {
        failed++;
        console.log(JSON.stringify({ engine, name, pass: false, expected, error: e.message.slice(0, 550), errors }));
      } finally {
        handlers.clear();
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
  assert.ok(total, 'No E2E case matched');
  console.error(engine, `${total} boundary cases, ${failed} failed`);
  if (failed) process.exitCode = 1;
}
