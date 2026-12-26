import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// What people copy must exist in this version. These pages describe the past, or work inside the project.
const past = ['launch.md', 'superpowers'];
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const guides = readdirSync(new URL('../docs', import.meta.url)).filter(
  (name) => name.endsWith('.md') && !past.includes(name),
);
const pages = ['README.md', 'AGENTS.md', 'skills/sonner-ssr/SKILL.md', ...guides.map((name) => 'docs/' + name)];
const published = JSON.parse(read('package.json')).exports;
const isEntry = (path) => Object.hasOwn(published, '.' + path.slice('sonner-ssr'.length));

/** The names that a declaration file exports. */
function exportedNames(path) {
  const types = read(path);
  const names = Array.from(
    types.matchAll(/^export (?:declare )?(?:const|function|class|type|interface) (\w+)/gm),
    ([, name]) => name,
  );
  for (const [, members] of types.matchAll(/^export (?:type )?\{([^}]*)\}/gm))
    for (const member of members.split(',')) names.push(member.trim().split(/\s+/).at(-1));
  for (const [, file] of types.matchAll(/^export \* from '\.\/(.+)\.js'/gm))
    names.push(...exportedNames(`dist/${file}.d.ts`));
  return names;
}
/** The entries that a text names, without the addresses and folders that contain the name. */
const entriesIn = (text) =>
  Array.from(text.matchAll(/(?<![\w./~-])sonner-ssr\/[\w./-]*\w/g), ([entry]) => entry).filter(
    // Folders of the installed package.
    (entry) => !/^sonner-ssr\/(?:dist|docs)\//.test(entry),
  );
/** The imports of a code block that the package does not have. */
function wrongImports(code) {
  const wrong = [];
  for (const [, members, entry] of code.matchAll(
    /import\s+(?:type\s+)?\{([^}]+)\}\s*from\s*['"](sonner-ssr(?:\/[^'"]+)?)['"]/g,
  )) {
    const names = isEntry(entry) ? exportedNames(published['.' + entry.slice('sonner-ssr'.length)].types.slice(2)) : [];
    for (const member of members.split(',')) {
      const [name] = member
        .trim()
        .replace(/^type /, '')
        .split(' as ');
      if (name && !names.includes(name)) wrong.push(name + ' from ' + entry);
    }
  }
  return wrong;
}
/** The variables and parameters of one letter. Text and comments can have such words. */
const shortNames = (code) =>
  Array.from(
    code
      .replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, '')
      .replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g, "''")
      .matchAll(/(?<![\w$.<>/-])[A-Za-z](?![\w$-])/g),
    ([name]) => name,
  );
const fences = (text, languages) =>
  Array.from(text.matchAll(new RegExp('```(?:' + languages + ')\\n([\\s\\S]*?)```', 'g')), ([, code]) => code);

const removed = [
  ...['Notifications', 'FlashToaster', 'FlashViewport', 'SonnerReceiver', 'sonnerAdapter', 'JsonHost'],
  ...['showNotification', 'toastChannel', 'createSmart', 'createJsonServer', 'toast.redirect', 'toast.live'],
  ...['agentPrompt', 'presets.css', 'createInbox', 'createLiveReceiver', 'postAction', 'isFlash'],
];
// Words of their own in a sentence.
const named = (text, name) =>
  new RegExp((name === 'Notifications' ? '[<`]' : '\\b') + name.replace('.', '\\.') + '\\b').test(text);

for (const page of pages) {
  const text = read(page);
  test(page + ' names only what the package exports', () => {
    assert.deepEqual(
      entriesIn(text).filter((entry) => !isEntry(entry)),
      [],
    );
    assert.deepEqual(fences(text, 'jsx?|tsx?|vue|svelte|html').flatMap(wrongImports), []);
  });
  // benchmarks.md keeps the figures of 2.5.1, with its names.
  if (page !== 'docs/benchmarks.md')
    test(page + ' does not mention what 2.6 removed', () => {
      assert.deepEqual(
        removed.filter((name) => named(text, name)),
        [],
      );
    });
  test(page + ' has examples with names that say what they hold', () => {
    assert.deepEqual(fences(text, 'jsx?|tsx?').flatMap(shortNames), []);
  });
}
test('the changelog says what to use instead of each name of 2.5.1', () => {
  const [unreleased] = read('CHANGELOG.md').split('\n# 2.5.1');
  const moved = ['createTransport', '`Options`', '`Kind`', '`Adapter`', '`viewport`', '`server`', '`ttl`'];
  assert.deepEqual(
    [...removed, ...moved].filter((name) => !unreleased.includes(name)),
    [],
  );
});
test('the README has the errors that a large card gives', () => {
  const sources = read('src/json.ts') + read('src/server.ts');
  for (const message of ['Design too large for a cookie', 'Notification exceeds 2300 bytes']) {
    assert.ok(sources.includes(message), message);
    assert.ok(read('README.md').includes(message), message);
  }
});
test('the checks of this file find mistakes', () => {
  assert.ok(fences(read('README.md'), 'tsx?').length > 10);
  for (const entry of ['json-server', 'inbox_react', 'Next', 'live/server'])
    assert.deepEqual(
      entriesIn(`from 'sonner-ssr/${entry}'.`).filter((name) => !isEntry(name)),
      ['sonner-ssr/' + entry],
    );
  for (const [name, entry] of [
    ['Adapter', 'sonner-ssr'],
    ['redirect', 'sonner-ssr/server'],
    ['title', 'sonner-ssr/channels'],
  ])
    assert.deepEqual(wrongImports(`import { ${name} } from '${entry}';`), [name + ' from ' + entry]);
  assert.deepEqual(wrongImports("import { toast, type FlashAdapter as Show } from 'sonner-ssr';"), []);
  for (const code of [
    'function save(e) {}',
    'function save(name, e) {}',
    'const { a } = card',
    'const [a, setA] = state',
    'try {} catch (e) {}',
    '({ e }) => save()',
    'const save = (\n  card,\n  e,\n) => card',
    'let first, b',
    'items.map(x => first)',
  ])
    assert.notDeepEqual(shortNames(code), [], code);
  assert.deepEqual(shortNames("// a card\nconst card = 'a b'; <p>{card.x}</p>"), []);
});
