// Reproduce Sonner #605 with real React mounts, exit animations and V8 heap snapshots.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const { outputFiles } = await build({
  stdin: {
    loader: 'tsx',
    resolveDir: process.cwd(),
    contents: `
    import {createRoot} from 'react-dom/client';
    import {Toaster,toast} from 'sonner-ssr/sonner';
    const root=createRoot(document.querySelector('main'));
    root.render(<Toaster visibleToasts={20}/>);
    window.cycle = async (auto) => {
      const end=performance.now()+5000;
      const frame=()=>new Promise((resolve,reject)=>performance.now()>end?reject(Error('cycle timeout')):requestAnimationFrame(resolve));
      const count=()=>document.querySelectorAll('li[data-sonner-toast]').length;
      for(let i=0;i<20;i++)toast.success(<strong>Saved {i}</strong>,{duration:auto?60:Infinity});
      while(count()!==20)await frame();
      if(!auto)toast.dismiss();
      while(count()||toast.getToasts().length)await frame();
    };`,
  },
  minify: true,
  jsx: 'automatic',
  bundle: true,
  write: false,
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent('<main></main>');
  await page.addScriptTag({ content: outputFiles[0].text });
  await page.mouse.move(0, 0);
  const session = await page.context().newCDPSession(page);
  await session.send('HeapProfiler.enable');
  async function sample(total) {
    await session.send('HeapProfiler.collectGarbage');
    const { nodes, jsEventListeners } = await session.send('Memory.getDOMCounters');
    const parts = [];
    const chunk = ({ chunk }) => parts.push(chunk);
    session.on('HeapProfiler.addHeapSnapshotChunk', chunk);
    await session.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
    session.off('HeapProfiler.addHeapSnapshotChunk', chunk);
    const heap = JSON.parse(parts.join(''));
    const { node_fields: fields, node_types: types } = heap.snapshot.meta;
    let retained = 0;
    for (let i = 0; i < heap.nodes.length; i += fields.length) {
      if (types[0][heap.nodes[i + fields.indexOf('type')]] !== 'native') continue;
      const name = heap.strings[heap.nodes[i + fields.indexOf('name')]];
      if (/^(Detached )?(<li[ >]|HTMLLIElement$)/i.test(name)) retained++;
    }
    console.log({ total, retained, nodes, jsEventListeners });
    return { retained, nodes, jsEventListeners };
  }
  // Positive control: fail if Chromium changes the heap node naming convention.
  await page.evaluate(() => {
    window.retained = document.createElement('li');
    document.body.append(window.retained);
    window.retained.remove();
  });
  assert.equal((await sample('positive control')).retained, 1);
  await page.evaluate(() => {
    delete window.retained;
  });
  const results = [];
  for (let i = 1; i <= 21; i++) {
    await page.evaluate((auto) => window.cycle(auto), i % 2 === 1);
    if (i % 10 === 1) results.push(await sample(i * 20));
  }
  for (const result of results) {
    assert.equal(result.retained, 0);
    assert.ok(result.nodes <= results[0].nodes + 4);
    assert.ok(result.jsEventListeners <= results[0].jsEventListeners + 2);
  }
} finally {
  await browser.close();
}
