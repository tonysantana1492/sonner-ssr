import { build } from 'esbuild';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { firstLoad } from './first-load.mjs';
const entries = ['core', 'transport', 'server', 'client', 'renderer', 'web', 'realtime-server', 'channels-aws'].map(
  (n) => ['dist/' + n + '.js', n],
);
// What most applications import. The receiver of server messages must not reach their first download.
entries.push(["export { toast, Toaster } from 'sonner-ssr'", 'toaster']);
// Guard tree shaking at the package boundary. A receiver doesn't use toast.promise,
// and an app that selects Redis doesn't need the default journal in memory.
for (const [symbol, entry] of [
  ['FlashReceiver', 'sonner-ssr'],
  ['Toaster', 'sonner-ssr'],
  ['redisBroker', 'sonner-ssr/realtime'],
  ['redisStreamsBroker', 'sonner-ssr/realtime'],
  ['postgresBroker', 'sonner-ssr/realtime'],
])
  entries.push([`export { ${symbol} } from '${entry}'`, symbol]);
// The two client components of sonner-ssr/next.
entries.push([
  "export { Toaster } from './dist/renderer.js'; export { PageReceiver } from './dist/next-client.js'",
  'next',
]);
if (process.env.LEGACY_ENTRY && existsSync(process.env.LEGACY_ENTRY))
  entries.push([process.env.LEGACY_ENTRY, 'legacy']);
// Report all overages together so the first failure does not hide another entry.
const overages = [];
for (const [file, name] of entries) {
  const result = await build({
    splitting: true,
    ...(file.startsWith('export ')
      ? { stdin: { contents: file, resolveDir: process.cwd() } }
      : { entryPoints: [file] }),
    bundle: true,
    write: false,
    format: 'esm',
    minify: true,
    external: ['react', 'react-dom', 'next', '#next/navigation'],
    outdir: 'out',
    metafile: true,
  });
  const { initial, lazy, sources, added } = firstLoad(result);
  if (['toaster', 'next'].includes(name))
    assert(!sources.includes('dist/cards.js'), name + ' has the code of the cards in its first download');
  if (lazy.gzip) console.log(name, 'on demand', lazy.gzip, 'gzip');
  // JSON cards with their styles, and the realtime connection.
  if (lazy.gzip > 20500) overages.push(`${name} on demand exceeds 20500 gzip bytes by ${lazy.gzip - 20500}`);
  const { bytes, gzip } = initial;
  console.log(name, bytes, 'bytes minified,', gzip, 'gzip');
  const budget =
    {
      FlashReceiver: 4200,
      // The cross-tab exit listener runs before the first realtime import.
      Toaster: 9800,
      redisBroker: 500,
      redisStreamsBroker: 1450,
      postgresBroker: 2400,
      renderer: 10650,
      web: 19050,
      next: 12400,
      client: 4850,
      toaster: 10550,
      server: 5700,
      'realtime-server': 9050,
      'channels-aws': 1250,
    }[name] ?? 4096;
  if (name === 'toaster') {
    const cards = added('dist/cards.js').gzip;
    console.log('the first card adds', cards, 'gzip');
    if (cards <= 0 || cards > 17950) overages.push(`cards must be 1–17950 gzip bytes, got ${cards}`);
  }
  if (name !== 'legacy' && gzip > budget) overages.push(`${name} exceeds ${budget} gzip bytes by ${gzip - budget}`);
}

// Everything a page with cards and live updates downloads in the end.
const rich = await build({
  stdin: {
    contents: `export { toast, Toaster, FlashReceiver, LiveNotifications, connectSocket } from 'sonner-ssr';`,
    resolveDir: process.cwd(),
  },
  format: 'esm',
  platform: 'browser',
  external: ['react', 'react-dom'],
  bundle: true,
  minify: true,
  write: false,
  outdir: 'out',
});
const total = rich.outputFiles.reduce((n, f) => n + gzipSync(f.contents).length, 0);
if (total > 31600) overages.push(`React cards + live exceeds 31600 gzip bytes by ${total - 31600}`);
console.log(
  'React cards + live',
  rich.outputFiles.reduce((n, f) => n + f.contents.length, 0),
  'minified,',
  total,
  'gzip',
);

// Direct static hosting skips the consumer's second bundling pass.
const webModule = readFileSync('dist/web.js');
const br = brotliCompressSync(webModule).length;
console.log(
  'dist/web.js',
  webModule.length,
  'bytes,',
  gzipSync(webModule, { level: 9 }).length,
  'gzip -9,',
  br,
  'Brotli',
);
// Standalone web.js includes replay, revocation and cross-tab sharing.
if (br > 16500) overages.push(`web exceeds 16500 Brotli bytes by ${br - 16500}`);
assert.equal(overages.length, 0, overages.join('\n'));

// Keep the comparison on identical public imports, bundler options and external peers.
if (process.env.SONNER_REFERENCE_ENTRY) {
  for (const entry of [process.env.SONNER_REFERENCE_ENTRY, 'sonner-ssr', 'sonner-ssr/web']) {
    const statement = entry === 'sonner-ssr/web' ? 'import ' : 'export {toast, Toaster} from ';
    const result = await build({
      stdin: { contents: statement + JSON.stringify(entry), resolveDir: process.cwd() },
      format: 'esm',
      platform: 'browser',
      external: ['react', 'react-dom'],
      bundle: true,
      splitting: true,
      minify: true,
      write: false,
      metafile: true,
      outdir: 'out',
    });
    const { initial } = firstLoad(result);
    console.log(entry, initial.bytes, 'minified,', initial.gzip, 'gzip');
  }
}
