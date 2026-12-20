// Install reference packages outside the project. Keep production dependencies unchanged.
import { build, version } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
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
      external: ['react', 'react-dom'],
      minify: true,
      write: false,
    });
    const bytes = result.outputFiles[0].contents;
    console.log(entry, names, bytes.length, 'bytes', gzipSync(bytes).length, 'gzip');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
