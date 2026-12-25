// Install reference packages outside the project. Keep production dependencies unchanged.
import { build, version } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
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
      // Next.js, Vite and webpack also keep a dynamic import out of the first download.
      splitting: true,
      metafile: true,
      outdir: 'out',
      external: ['react', 'react-dom'],
      minify: true,
      write: false,
    });
    const lazy = Object.values(result.metafile.outputs).flatMap((o) =>
      o.imports.filter((i) => i.kind === 'dynamic-import').map((i) => basename(i.path)),
    );
    const size = (files) =>
      files.reduce((n, f) => n + f.contents.length, 0) +
      ' bytes ' +
      files.reduce((n, f) => n + gzipSync(f.contents).length, 0) +
      ' gzip';
    const optional = result.outputFiles.filter((f) => lazy.includes(basename(f.path)));
    console.log(entry, names, size(result.outputFiles.filter((f) => !optional.includes(f))));
    if (optional.length) console.log('  loaded only with realtime:', size(optional));
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
