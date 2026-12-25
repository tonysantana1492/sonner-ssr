import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// What people copy must exist in this version. These three pages describe the past.
const past = ['launch.md', 'renderer-2.2.md', 'superpowers'];
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const guides = readdirSync(new URL('../docs', import.meta.url)).filter(
  (name) => name.endsWith('.md') && !past.includes(name),
);
const pages = ['README.md', 'AGENTS.md', 'skills/sonner-ssr/SKILL.md', ...guides.map((name) => 'docs/' + name)];
const published = JSON.parse(read('package.json')).exports;
// The entries that only join modules say `export * from`.
const declarations = (path) =>
  read(path).replace(/export \* from '\.\/(.+)\.js';/g, (_, name) => declarations(`dist/${name}.d.ts`));
const typesOf = (entry) => declarations(published['.' + entry.slice('sonner-ssr'.length)].types.slice(2));
const removed =
  /\b(?:JsonHost|JsonServer|createJsonServer|RealtimeToaster|RealtimeNotifications|FlashViewport|FlashToaster|SonnerReceiver|sonnerAdapter|showNotification|toastChannel|createSmart|createLiveReceiver)\b|presets\.css|toast\.(?:live|redirect)\b/;
const examples = (text) =>
  Array.from(text.matchAll(/```(?:jsx?|tsx?|vue|svelte|html)\n([\s\S]*?)```/g), ([, code]) => code);

for (const page of pages) {
  const text = read(page);
  test(page + ' names only what the package exports', () => {
    // Not the addresses and folders that contain the name.
    for (const [entry] of text.matchAll(/(?<![\w./~-])sonner-ssr\/[a-z]+(?:[./][a-z]+)*/g))
      assert.ok(published['.' + entry.slice('sonner-ssr'.length)], entry + ' is not an entry');
    for (const code of examples(text))
      for (const [, names, entry] of code.matchAll(
        /import\s+(?:type\s+)?\{([^}]+)\}\s*from\s*['"](sonner-ssr(?:\/[^'"]+)?)['"]/g,
      ))
        for (const member of names.split(',')) {
          const [name] = member
            .trim()
            .replace(/^type /, '')
            .split(' as ');
          if (name)
            assert.match(typesOf(entry), new RegExp('export[^;]*\\b' + name + '\\b'), name + ' is not in ' + entry);
        }
  });
  // benchmarks.md keeps the figures of 2.5.1, with its names.
  if (page !== 'docs/benchmarks.md')
    test(page + ' does not mention what 3.0 removed', () => {
      assert.doesNotMatch(text, removed);
    });
  test(page + ' has examples with names that say what they hold', () => {
    for (const code of examples(text))
      for (const short of [
        /\b(?:const|let|var|function)\s+[A-Za-z]\b(?!\w)/,
        /\b[A-Za-z]\s*=>/,
        /[(,]\s*[A-Za-z]\s*[:,)][^=\n]*=>/,
      ])
        assert.doesNotMatch(code, short);
  });
}
test('the guides have examples to check', () => {
  assert.ok(pages.length > 10);
  assert.ok(examples(read('README.md')).length > 10);
});
