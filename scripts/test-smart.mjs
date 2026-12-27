import { chromium } from 'playwright';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createQueue, Toaster } from 'sonner-ssr';
import {flowTemplate} from 'sonner-ssr/json';
const doc=flowTemplate().states.ready.notification;
window.log=[];
const q=createQueue({scope:'test',persist:true,delay:30,deliver:doc=>window.log.push(doc.content[0])});
window.send=(group,critical=false)=>q.send(doc,{group,critical});
window.flush=q.flush;
window.showOrders=()=>{
  createRoot(document.querySelector('main')).render(createElement(Toaster));
  const orders=createQueue({scope:'orders',delay:30});
  window.sendOrder=(message)=>orders.send(message);
};`,
  },
  bundle: true,
  write: false,
  minify: true,
});
const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const pages = await Promise.all([context.newPage(), context.newPage()]);
  for (const page of pages) {
    page.setDefaultTimeout(3500);
    await page.route('http://localhost/**', (r) => r.fulfill({ contentType: 'text/html', body: '<input>' }));
    await page.goto('http://localhost/');
    await page.addScriptTag({ content: outputFiles[0].text });
  }
  const [first, second] = pages;
  await first.bringToFront();
  await first.locator('input').focus();
  await first.evaluate(async () => {
    for (let i = 0; i < 20; i++) window.send('messages');
    await window.flush();
  });
  assert.equal(await first.evaluate(() => window.log.length), 0);
  await first.evaluate(() => window.send('critical', true));
  // While the person still types.
  await first.waitForFunction(() => window.log.length === 1);
  assert.equal(await first.evaluate(() => document.activeElement.tagName), 'INPUT');
  await first.evaluate(() => document.activeElement.blur());
  await first.waitForFunction(() => window.log.length === 2);
  assert.equal(await first.evaluate(() => window.log[1].text), '× 20');
  await context.setOffline(true);
  await first.evaluate(() => window.send('offline', true));
  assert.equal(await first.evaluate(() => window.log.length), 2);
  await context.setOffline(false);
  await first.waitForFunction(() => window.log.length === 3);
  await Promise.all(pages.map((p) => p.evaluate(() => window.send('dedupe', true))));
  assert.equal((await first.evaluate(() => window.log.length)) + (await second.evaluate(() => window.log.length)), 4);
  assert.ok(!(await first.evaluate(() => JSON.stringify(localStorage))).includes('dedupe'));
  // One tab stays busy longer than the coalescing window.
  await second.locator('input').focus();
  await second.evaluate(() => window.send('delayed'));
  await first.evaluate(() => window.send('delayed', true));
  await second.waitForTimeout(1650);
  await second.bringToFront();
  await second.evaluate(async () => {
    document.activeElement.blur();
    await window.flush();
  });
  assert.equal((await first.evaluate(() => window.log.length)) + (await second.evaluate(() => window.log.length)), 5);
  await context.setOffline(true);
  await second.evaluate(() => window.send('persisted', true));
  await second.close();
  const restored = await context.newPage();
  restored.setDefaultTimeout(4000);
  await restored.route('http://localhost/**', (r) => r.fulfill({ contentType: 'text/html', body: '<main></main>' }));
  await restored.goto('http://localhost/');
  await restored.addScriptTag({ content: outputFiles[0].text });
  await context.setOffline(false);
  await restored.waitForFunction(() => window.log.length === 1);
  assert.ok(!(await restored.evaluate(() => JSON.stringify(localStorage))).includes('persisted'));
  // Without a delivery of the app, the queue shows cards. The short form is enough.
  const thrown = await restored.evaluate(async () => {
    window.showOrders();
    await new Promise((done) => setTimeout(done, 50));
    window.sendOrder({ type: 'info', title: 'Two orders' });
    try {
      window.sendOrder({ type: 'unknown', title: 'Two orders' });
    } catch (error) {
      return error.message;
    }
  });
  assert.match(thrown, /type/);
  await restored.locator('[data-sonner-toast] .json-body').getByText('Two orders', { exact: true }).waitFor();
  console.log(
    'Smart queue grouping, focus pause, critical delivery, offline recovery and cross-tab deduplication passed',
  );
} finally {
  await browser.close();
}
