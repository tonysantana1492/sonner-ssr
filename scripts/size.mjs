import { build } from 'esbuild';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { firstLoad } from './first-load.mjs';
const entries = [
  'core',
  'transport',
  'server',
  'client',
  'renderer',
  'sonner',
  'studio-client',
  'web',
  'realtime-server',
  'realtime-client',
  'channels-aws',
].map((n) => ['dist/' + n + '.js', n]);
// What most applications import. The receiver of server messages must not reach their first download.
entries.push(["export { toast, Toaster } from 'sonner-ssr'", 'toaster']);
// The two client components of sonner-ssr/json/next.
entries.push([
  "export { PageJsonHost } from './dist/json-next-client.js'; export { RealtimeNotifications } from './dist/realtime-notifications.js'",
  'json-next',
]);
// The two client components of sonner-ssr/next.
entries.push([
  "export { Toaster } from './dist/renderer.js'; export { PageReceiver } from './dist/next-client.js'",
  'next',
]);
if (process.env.LEGACY_ENTRY && existsSync(process.env.LEGACY_ENTRY))
  entries.push([process.env.LEGACY_ENTRY, 'legacy']);
for (const [file, name] of entries) {
  const result = await build({
    splitting: true,
    ...(file.startsWith('export ')
      ? { stdin: { contents: file, resolveDir: process.cwd() } }
      : { entryPoints: name === 'studio-client' ? [file, 'dist/presets.css'] : [file] }),
    bundle: true,
    write: false,
    format: 'esm',
    minify: true,
    external: ['react', 'react-dom', 'next'],
    outdir: 'out',
    metafile: true,
  });
  const { initial, lazy, sources, added } = firstLoad(result);
  if (['toaster', 'json-next', 'next'].includes(name))
    assert(!sources.includes('dist/cards.js'), name + ' has the code of the cards in its first download');
  if (lazy.gzip) console.log(name, 'on demand', lazy.gzip, 'gzip');
  // JSON cards with their styles, and the realtime connection.
  assert(lazy.gzip <= 18200, 'code on demand exceeded budget');
  const { bytes, gzip } = initial;
  console.log(name, bytes, 'bytes minified,', gzip, 'gzip');
  const budget =
    {
      renderer: 8000,
      web: 16300,
      next: 10000,
      sonner: 10500,
      client: 4650,
      toaster: 8000,
      'json-next': 10700,
      'studio-client': 21800,
      server: 4890,
      'realtime-server': 7900,
      'realtime-client': 27600,
      'channels-aws': 1250,
    }[name] ?? 4096;
  if (name === 'toaster') {
    const cards = added('dist/cards.js').gzip;
    console.log('the first card adds', cards, 'gzip');
    assert(cards > 0 && cards <= 17500, 'cards exceed the budget on demand');
  }
  if (name !== 'legacy') assert(gzip <= budget, name + ' exceeds gzip budget of ' + budget);
}

// The small React entry omits the JSON host, live transport and preset styles.
const rich = await build({
  stdin: {
    contents: `export { JsonHost, showNotification } from 'sonner-ssr/json/client';
    export { LiveNotifications, connectSocket } from 'sonner-ssr/live/client';
    import 'sonner-ssr/presets.css';`,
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
console.log(
  'React JSON + live + presets',
  rich.outputFiles.reduce((n, f) => n + f.contents.length, 0),
  'minified,',
  rich.outputFiles.reduce((n, f) => n + gzipSync(f.contents).length, 0),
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
assert(br <= 14750, 'web exceeds Brotli budget');

// Keep the comparison on identical public imports, bundler options and external peers.
if (process.env.SONNER_REFERENCE_ENTRY) {
  for (const entry of [process.env.SONNER_REFERENCE_ENTRY, 'sonner-ssr/sonner', 'sonner-ssr/web']) {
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
