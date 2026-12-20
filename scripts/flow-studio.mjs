// Local single-user demo only. No business actions are performed.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { design } from 'sonner-ssr/designer';
import { createJob } from 'sonner-ssr/live/server';
import { vision, localVision } from './vision.mjs';
const base = new URL('../../sonner-ssr-pages/', import.meta.url);
const jobs = new Map();
const key = process.env.OPENAI_API_KEY;
const local = process.env.SONNER_VISION_URL;
const provider = process.env.SONNER_DESIGN_URL;
async function generate({ description, image }) {
  if (
    (!provider && !local && !key) ||
    typeof description !== 'string' ||
    description.length > 4000 ||
    (image !== undefined &&
      (typeof image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)))
  )
    throw Error('Check designer settings or reference image');
  return design({ description, image }, async (request) => {
    if (!provider && local) return localVision(request, local);
    if (!provider) return vision(request, key);
    const response = await fetch(provider, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(60000),
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.SONNER_DESIGN_TOKEN && { Authorization: 'Bearer ' + process.env.SONNER_DESIGN_TOKEN }),
      },
      body: JSON.stringify(request),
    });
    if (!response.ok) throw Error('Designer request failed');
    return response.json();
  });
}
const port = Number(process.env.PORT || 3181);
const origin = 'http://127.0.0.1:' + port;
const types = {
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  webp: 'image/webp',
  zip: 'application/zip',
  svg: 'image/svg+xml',
  json: 'application/json',
  txt: 'text/plain',
};
const app = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const json = (value) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(value));
  };
  try {
    if (req.headers.host !== origin.slice(7) || (req.headers.origin && req.headers.origin !== origin))
      throw Error('Origin denied');
    const { pathname } = new URL(req.url, origin);
    if (pathname === '/_flow' && req.method === 'GET')
      return json({
        live: true,
        designer: !!(provider || local || key),
        provider: provider ? 'custom provider' : local ? 'local vision server' : key ? 'OpenAI' : null,
      });
    if (pathname.startsWith('/_flow')) {
      const id = pathname.split('/')[2];
      const entry = jobs.get(id);
      if (req.method === 'GET' && entry) {
        const ctrl = new AbortController();
        res.on('close', () => ctrl.abort());
        const stream = entry.job.stream(ctrl.signal);
        res.writeHead(200, Object.fromEntries(stream.headers));
        Readable.fromWeb(stream.body).pipe(res);
        return;
      }
      if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') throw Error('Unknown session');
      let raw = '';
      req.setEncoding('utf8');
      for await (const bytes of req) {
        raw += bytes;
        if (raw.length > (id === 'design' ? 5500000 : 280000)) throw Error('Too large');
      }
      const data = JSON.parse(raw);
      if (id === 'design') {
        if (req.headers.origin !== origin) throw Error('Origin denied');
        return json(await generate(data));
      }
      if (!id) {
        if (jobs.size >= 64) throw Error('Too many sessions');
        const job = createJob(data);
        const token = crypto.randomUUID();
        const timer = setTimeout(() => {
          if (!job.snapshot().done) job.dismiss();
          jobs.delete(token);
        }, 600000);
        jobs.set(token, { job, timer });
        return json({ token });
      }
      if (!entry) throw Error('Expired demo');
      const { job, timer } = entry;
      if (data.stop) {
        if (!job.snapshot().done) job.dismiss();
        clearTimeout(timer);
        jobs.delete(id);
        return json({ ok: true });
      }
      if (data.seq !== job.snapshot().seq) throw Error('Stale update');
      if (data.actor === 'action') job.action(data.event, data.seq);
      else if (data.progress !== undefined) job.progress(data.progress);
      else job.send(data.event);
      return json({ ok: true });
    }
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    const ext = file.split('.').pop();
    if (!/^[a-z0-9.-]+$/i.test(file) || !Object.hasOwn(types, ext)) throw Error('Not found');
    const body =
      typeof studioBundle === 'undefined'
        ? await readFile(new URL(file, base))
        : Buffer.from(studioBundle[file], 'base64');
    res.setHeader('content-type', types[ext]);
    res.end(
      file === 'index.html' ? body.toString().replace('<html lang="en">', '<html lang="en" data-flow-server>') : body,
    );
  } catch (e) {
    res.statusCode = 400;
    json({ error: e.message });
  }
});
app.listen(port, '127.0.0.1', () => console.log(origin + '/#playground?flow=1'));
