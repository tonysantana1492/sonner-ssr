import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const files = [
  'studio.html',
  'runtime.js',
  'app.js',
  'style.css',
  'presets.css',
  'presets.mjs',
  'quick.mjs',
  'primitives.mjs',
  'web.js',
  'backends.zip',
  'example.json',
  'flow.schema.json',
  'notification.schema.json',
  'mark.svg',
  'hero.webp',
  'llms.txt',
  'licenses.txt',
];
const bundle = Object.fromEntries(files.map((file) => [file, readFileSync('../sonner-ssr-pages/' + file, 'base64')]));
const result = await build({
  entryPoints: ['scripts/flow-studio.mjs'],
  platform: 'node',
  target: 'node20',
  bundle: true,
  format: 'esm',
  write: false,
  banner: {
    js:
      'const studioPackage=' +
      JSON.stringify(readFileSync('package.json', 'utf8')) +
      ';const studioBundle=' +
      JSON.stringify(bundle) +
      ';',
  },
});
mkdirSync('build', { recursive: true });
writeFileSync('build/flow-studio.mjs', result.outputFiles[0].contents);
