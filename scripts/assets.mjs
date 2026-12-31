import { copyFileSync } from 'node:fs';
// The website takes presets.css from here. Cards bring their own styles.
for (const file of ['presets.css', 'quick.mjs', 'primitives.mjs']) copyFileSync('studio/' + file, 'dist/' + file);
copyFileSync('scripts/cli.mjs', 'dist/cli.mjs');
import { readFileSync, writeFileSync } from 'node:fs';
import { build, transformSync } from 'esbuild';
import terser from 'next/dist/compiled/terser/bundle.min.js';
// esbuild leaves the spaces in the value of a variable. Between a sign and the next word they mean nothing.
const small = (css) =>
  transformSync(css, { loader: 'css', minify: true })
    .code.replace(/(--[\w-]+:|,) +/g, '$1')
    .trim();
for (const [file, name] of [
  ['renderer', 'renderer'],
  ['presets', 'cards'],
]) {
  const source = readFileSync('studio/' + file + '.css', 'utf8');
  // The Studio loads the full presets.css. Keep NotificationPreview (.style-preview)
  // but omit the Studio viewport, landing page samples and their placeholder markup.
  const css = small(
    name === 'cards'
      ? source
          .replace(/\/\* studio-only \*\/[\s\S]*?\/\* end-studio-only \*\//g, '')
          .replace(/--(?:tone-glow|surface-alt)\s*:[^;}]+;?/g, '')
          .replace(/^\.ssr-studio\b.*[,}]$/gm, '')
          .replace(/, (?:\.demo-toast)?\.hero-sample(?: strong| small)?/g, '')
          .replace(/, \.demo-toast \.preview-(?:icon(?: svg)?|copy (?:strong|small))/g, '')
          .replaceAll(',.preview-icon', '')
          .replaceAll(',strong,small', '')
          .replace('.fold:has(>.qa-buttons,.json-expanded', '.fold:has(.json-expanded')
      : source,
  );
  writeFileSync('dist/' + name + '-css.js', 'export default ' + JSON.stringify(css) + ';\n');
}
import './schema.mjs';
copyFileSync('scripts/mcp.mjs', 'dist/mcp.mjs');

// The shadow tree never renders React viewport wrappers, the inbox or the preset icon slot.
// Each one has to find its text. A change in presets.css would otherwise leave the shadow tree without a rule.
let shared = readFileSync('studio/presets.css', 'utf8');
for (const [from, to] of [
  [/\/\* react-only \*\/[\s\S]*?\/\* end-react-only \*\//g, ''],
  ['[data-sonner-toast][data-styled="true"]', ''],
  ['[data-sonner-toast][data-styled=true]', ''],
  [', .demo-toast.style-preview, .demo-toast.hero-sample', ''],
  [',.demo-toast--compact.style-preview', ''],
  ['.demo-toast[data-type=', '[data-type='],
  [':is([data-theme="dark"],[data-sonner-theme="dark"])', '[data-theme="dark"]'],
  ['.qa-summary,.qa-inline,.qa-buttons', '.qa-summary,.qa-buttons'],
  ['.qa-inline{flex-wrap:wrap}', ''],
  // Only built-in glyphs use inline SVG in the shadow root.
  ['.qa-toggle svg,.qa-buttons button span>svg', 'svg'],
  ['.demo-toast[data-type] [data-close-button]', '[data-close-button]'],
  // The shadow host always supplies a themed preset, including its close control.
  ['var(--demo-bg,Canvas)', 'var(--demo-bg)'],
  ['var(--toast-text,CanvasText)', 'var(--toast-text)'],
  [',strong,small', ''],
  ['.json-block progress', 'progress'],
  // Only JSON blocks create images, dividers and expandable text in the shadow tree.
  ['.json-block img', 'img'],
  ['.json-block hr', 'hr'],
  ['.json-block summary', 'summary'],
  ['.demo-toast .qa-card,.demo-toast .qa-card button', '.qa-card,.qa-card button'],
  [',.demo-toast--progress .toast-fill', ''],
  // The glow sits directly on the panel, outside the scrollable body.
  ['z-index:-1;border-radius:var(--demo-radius)', 'z-index:-1;border-radius:inherit'],
  ['.fold:has(>.qa-buttons,.json-expanded', '.fold:has(.json-expanded'],
  ['--card-gap:8px;', ''],
  [/--(?:icon-[\w-]+|tone-glow|tone-top|tone-deep|surface-alt)\s*:[^;}]+;?/g, ''],
]) {
  const next = shared.replaceAll(from, to);
  if (next === shared) throw Error('Nothing to replace in presets.css: ' + from);
  shared = next;
}
const webCss = small(shared + readFileSync('studio/web.css', 'utf8'));
writeFileSync('dist/web-css.js', 'export default ' + JSON.stringify(webCss) + ';\n');
const web = await build({
  entryPoints: ['dist/web.js'],
  format: 'esm',
  platform: 'browser',
  charset: 'utf8',
  // Closed over by the bundle. Keep DOM properties, JSON fields, public methods and event details intact.
  mangleProps:
    /^(doc|el|panel|renew|destroy|expand|job|wait|route|live|ghost|parts|paint|busy|flow|follow|turn|lag|tail|thick|ink)$/,
  define: { __SONNER_WEB__: 'true' },
  bundle: true,
  minify: true,
  write: false,
});
// The standalone script ships directly, without an application's final compression pass.
// Use the minifier in the pinned build toolchain. Keep property names and class semantics intact.
const { code } = await terser.minify(web.outputFiles[0].text, {
  module: true,
  ecma: 2022,
  // Keeping shared functions avoids duplicating their bodies in the compressed bundle.
  compress: { passes: 3, reduce_funcs: false },
});
writeFileSync('dist/web.js', code);
