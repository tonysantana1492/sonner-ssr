import { copyFileSync } from 'node:fs';
// The website takes presets.css from here. Cards bring their own styles.
for (const file of ['presets.css', 'quick.mjs', 'primitives.mjs']) copyFileSync('studio/' + file, 'dist/' + file);
copyFileSync('scripts/cli.mjs', 'dist/cli.mjs');
import { readFileSync, writeFileSync } from 'node:fs';
import { build, transformSync } from 'esbuild';
// esbuild leaves the spaces in the value of a variable. Between a sign and the next word they mean nothing.
const small = (css) =>
  transformSync(css, { loader: 'css', minify: true })
    .code.replace(/(--[\w-]+:|,) +/g, '$1')
    .trim();
for (const [file, name] of [
  ['renderer', 'renderer'],
  ['presets', 'cards'],
]) {
  const css = small(readFileSync('studio/' + file + '.css', 'utf8'));
  writeFileSync('dist/' + name + '-css.js', 'export default ' + JSON.stringify(css) + ';\n');
}
import './schema.mjs';
copyFileSync('scripts/mcp.mjs', 'dist/mcp.mjs');

// The shadow tree never renders React viewport wrappers, the inbox or the preset icon slot.
const shared = readFileSync('studio/presets.css', 'utf8')
  .replace(/\/\* react-only \*\/[\s\S]*?\/\* end-react-only \*\//g, '')
  .replaceAll('[data-sonner-toast][data-styled="true"]', '')
  .replaceAll('[data-sonner-toast][data-styled=true]', '')
  .replaceAll(', .demo-toast.style-preview, .demo-toast.hero-sample', '')
  .replaceAll(',.demo-toast--compact.style-preview', '')
  .replaceAll('.demo-toast[data-type=', '[data-type=')
  .replaceAll(':is([data-theme="dark"],[data-sonner-theme="dark"])', '[data-theme="dark"]')
  .replace('.qa-summary,.qa-inline,.qa-buttons', '.qa-summary,.qa-buttons')
  .replace('.qa-inline{flex-wrap:wrap}', '')
  // Only built-in glyphs use inline SVG in the shadow root.
  .replace('.qa-toggle svg,.qa-buttons button span>svg', 'svg')
  .replaceAll('.demo-toast[data-type] [data-close-button]', '[data-close-button]')
  // The shadow host always supplies a themed preset, including its close control.
  .replace('var(--demo-bg,Canvas)', 'var(--demo-bg)')
  .replace('var(--toast-text,CanvasText)', 'var(--toast-text)')
  .replaceAll(',strong,small', '')
  .replaceAll('.json-block progress', 'progress')
  .replace(',.demo-toast--progress .toast-fill', '')
  // The glow sits directly on the panel, outside the scrollable body.
  .replace('z-index:-1;border-radius:var(--demo-radius)', 'z-index:-1;border-radius:inherit')
  .replace('.fold:has(>.qa-buttons,.json-expanded', '.fold:has(.json-expanded')
  .replace('--card-gap:8px;', '')
  .replace(/--(?:icon-[\w-]+|tone-glow|tone-top|tone-deep|surface-alt)\s*:[^;}]+;?/g, '');
const webCss = small(shared + readFileSync('studio/web.css', 'utf8'));
writeFileSync('dist/web-css.js', 'export default ' + JSON.stringify(webCss) + ';\n');
const web = await build({
  entryPoints: ['dist/web.js'],
  format: 'esm',
  platform: 'browser',
  define: { __SONNER_WEB__: 'true' },
  bundle: true,
  minify: true,
  write: false,
});
writeFileSync('dist/web.js', web.outputFiles[0].contents);
