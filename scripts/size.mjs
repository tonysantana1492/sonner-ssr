import { basename } from 'node:path';
import { build } from 'esbuild';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const lazyChunk = (f) => basename(f.path).startsWith('realtime-connect-');
const entries = [
  'core',
  'transport',
  'server',
  'client',
  'renderer',
  'sonner',
  'studio-client',
  'web',
  'next',
  'realtime-server',
  'realtime-client',
  'channels-aws',
].map((n) => ['dist/' + n + '.js', n]);
// What most applications import. The receiver of server messages must not reach their first download.
entries.push(['toast, Toaster', 'toaster']);
if (process.env.LEGACY_ENTRY && existsSync(process.env.LEGACY_ENTRY))
  entries.push([process.env.LEGACY_ENTRY, 'legacy']);
for (const [file, name] of entries) {
  const result = await build({
    splitting: true,
    ...(name === 'toaster'
      ? { stdin: { contents: `export {${file}} from './dist/sonner.js'`, resolveDir: process.cwd() } }
      : { entryPoints: name === 'studio-client' ? [file, 'dist/presets.css'] : [file] }),
    bundle: true,
    write: false,
    format: 'esm',
    minify: true,
    external: ['react', 'react-dom', 'next'],
    outdir: 'out',
  });
  // Count every initial chunk, and bound the optional realtime import separately.
  const initial = result.outputFiles.filter((f) => !lazyChunk(f));
  const lazy = result.outputFiles
    .filter((f) => !initial.includes(f))
    .reduce((sum, f) => sum + gzipSync(f.contents).length, 0);
  if (lazy) console.log(name, 'optional realtime chunk', lazy, 'gzip');
  // The cards inside it bring their styles, about 4400 bytes.
  assert(lazy <= 17000, 'realtime chunk exceeded budget');
  const bytes = initial.reduce((sum, f) => sum + f.contents.length, 0);
  const gzip = initial.reduce((sum, f) => sum + gzipSync(f.contents).length, 0);
  console.log(name, bytes, 'bytes minified,', gzip, 'gzip');
  const budget =
    {
      renderer: 7300,
      web: 16300,
      next: 11000,
      sonner: 9600,
      toaster: 7600,
      'studio-client': 20650,
      server: 7750,
      'realtime-server': 7900,
      'realtime-client': 25300,
      'channels-aws': 1250,
    }[name] ?? 4096;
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
      outdir: 'out',
    });
    const js = result.outputFiles.filter((f) => !lazyChunk(f));
    console.log(
      entry,
      js.reduce((n, f) => n + f.contents.length, 0),
      'minified,',
      js.reduce((n, f) => n + gzipSync(f.contents).length, 0),
      'gzip',
    );
  }
}
