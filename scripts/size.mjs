import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
const entries = ['core', 'transport', 'server', 'client', 'next', 'sonner'].map((n) => ['dist/' + n + '.js', n]);
if (process.env.LEGACY_ENTRY && existsSync(process.env.LEGACY_ENTRY))
  entries.push([process.env.LEGACY_ENTRY, 'legacy']);
for (const [file, name] of entries) {
  const result = await build({
    entryPoints: [file],
    bundle: true,
    write: false,
    format: 'esm',
    minify: true,
    packages: 'external',
    outdir: 'out',
  });
  const bytes = result.outputFiles.reduce((sum, f) => sum + f.contents.length, 0);
  const gzip = result.outputFiles.reduce((sum, f) => sum + gzipSync(f.contents).length, 0);
  console.log(name, bytes, 'bytes minified,', gzip, 'gzip');
  if (name !== 'legacy') assert(gzip <= 4096, 'Entry exceeds 4 KiB gzip (peers excluded)');
}
