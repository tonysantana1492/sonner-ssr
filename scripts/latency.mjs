import { build } from 'esbuild';
import { chromium } from 'playwright';
const browser = await chromium.launch();
try {
  const pages = [];
  {
    const { outputFiles } = await build({
      stdin: {
        resolveDir: process.cwd(),
        contents: `
 import {createElement} from 'react';
 import {createRoot} from 'react-dom/client';
 import {Toaster,toast} from 'sonner-ssr/sonner';
 createRoot(document.body).render(createElement(Toaster));
 window.send=(title)=>toast.success(title,{id:'bench',duration:Infinity});
 `,
      },
      jsx: 'automatic',
      minify: true,
      bundle: true,
      outdir: 'out',
      write: false,
    });
    const page = await browser.newPage();
    await page.route('http://localhost/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    await page.goto('http://localhost/');
    for (const file of outputFiles)
      if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    await page.waitForTimeout(150);
    await page.evaluate(() => window.send('warmup'));
    await page.waitForSelector('[data-sonner-toaster]', { state: 'attached' });
    pages.push({ page, times: [], name: 'sonner-ssr 2.2' });
  }
  for (let round = 0; round < 6; round++) {
    for (const { page, times } of pages.reverse()) {
      await page.bringToFront();
      const samples = await page.evaluate(async (round) => {
        const results = [];
        for (let i = 0; i < 20; i++) {
          const title = 'Saved ' + round + '-' + i;
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const elapsed = await new Promise((resolve, reject) => {
            const observer = new MutationObserver(() => {
              if (document.querySelector('[data-title]')?.textContent === title) {
                observer.disconnect();
                clearTimeout(timeout);
                resolve(performance.now() - start);
              }
            });
            const timeout = setTimeout(() => reject(Error('No update')), 2000);
            observer.observe(document.body, { childList: true, subtree: true, characterData: true });
            const start = performance.now();
            window.send(title);
          });
          results.push(elapsed);
        }
        return results;
      }, round);
      if (round) times.push(...samples);
    }
  }
  for (const { times, name } of pages) {
    times.sort((a, b) => a - b);
    console.log(name, 'ms to DOM change, median', times[49].toFixed(2), 'p95', times[94].toFixed(2));
  }
} finally {
  await browser.close();
}
