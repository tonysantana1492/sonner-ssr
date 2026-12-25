// Install reference packages outside the project. Keep production dependencies unchanged.
import { build, version } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { firstLoad } from './first-load.mjs';
const dir = mkdtempSync(join(tmpdir(), 'sonner-compare-'));
try {
  execFileSync('npm', [
    'install',
    '--prefix',
    dir,
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--no-save',
    'sonner@2.0.8',
    'react-toastify@11.0.5',
    'react@19.2.9',
    'react-dom@19.2.9',
  ]);
  console.log('Node', process.version, 'esbuild', version, 'browser ESM · minified · React external');
  for (const [entry, names] of [
    ['sonner-ssr/sonner', 'toast, Toaster'],
    ['sonner', 'toast, Toaster'],
    ['react-toastify', 'toast, ToastContainer'],
    ['sonner-ssr/agent/client', 'mountAgent'],
    ['sonner-ssr/agent/client', 'mountWorkspace'],
    ['sonner-ssr/inbox', 'mountInbox'],
  ]) {
    const result = await build({
      stdin: {
        contents: 'export {' + names + '} from ' + JSON.stringify(entry),
        resolveDir: entry.startsWith('sonner-ssr/') ? process.cwd() : dir,
      },
      format: 'esm',
      platform: 'browser',
      bundle: true,
      // Next.js, Vite and webpack also keep a dynamic import out of the first download.
      splitting: true,
      metafile: true,
      outdir: 'out',
      external: ['react', 'react-dom'],
      minify: true,
      write: false,
    });
    const { initial, lazy } = firstLoad(result);
    console.log(entry, names, initial.bytes, 'bytes', initial.gzip, 'gzip');
    if (lazy.gzip) console.log('  on demand:', lazy.bytes, 'bytes', lazy.gzip, 'gzip');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
