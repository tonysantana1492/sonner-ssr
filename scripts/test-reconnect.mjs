// Exercise the browser's real EventSource retry, independently of the Next.js fixture.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createJob } from 'sonner-ssr/live/server';
import { flowTemplate } from 'sonner-ssr/json';

const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `
  import {createRoot} from 'react-dom/client';
  import {JsonHost} from 'sonner-ssr/json/client';
  import {LiveNotifications} from 'sonner-ssr/live/client';
  window.framesSeen=[];
  createRoot(document.querySelector('main')).render(<><JsonHost/><LiveNotifications url="/job" onFrame={frame=>window.framesSeen.push(frame.seq)}/></>);`,
  },
  jsx: 'automatic',
  bundle: true,
  write: false,
  minify: true,
});
const job = createJob(flowTemplate());
const connections = [];
const server = createServer((req, res) => {
  if (req.url !== '/job') {
    res.setHeader('Content-Type', 'text/html');
    res.end('<main></main>');
    return;
  }
  const abort = new AbortController();
  res.on('close', () => abort.abort());
  connections.push({ last: req.headers['last-event-id'], abort, res });
  const response = job.stream(abort.signal);
  res.writeHead(200, Object.fromEntries(response.headers));
  Readable.fromWeb(response.body).pipe(res);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.addScriptTag({ content: outputFiles[0].text });
  const toast = page.locator('[data-sonner-toast]');
  await toast.getByText('Preparing report').waitFor();
  job.progress(15);
  await toast.locator('progress[value="15"]').waitFor();
  connections[0].abort.abort();
  job.progress(57);
  job.progress(89);
  await toast.locator('progress[value="89"]').waitFor();
  assert.equal(connections.length, 2);
  assert.equal(connections[1].last, '2');
  // An old terminal event may be replayed after reconnect. It must not close the new stream.
  const stale = { ...job.snapshot(), seq: 2, notification: null, done: true };
  connections[1].res.write('data: ' + JSON.stringify(stale) + '\n\n');
  job.progress(94);
  await toast.locator('progress[value="94"]').waitFor();
  job.send('complete');
  await toast.getByText('Your report is ready').waitFor();
  assert.deepEqual(await page.evaluate(() => window.framesSeen), [1, 2, 4, 5, 6]);
  assert.equal(await toast.count(), 1);
  console.log('EventSource reconnected with the last event ID, recovered the latest snapshot, and rendered one toast.');
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
