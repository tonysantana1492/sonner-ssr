import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseFlow } from 'sonner-ssr/flow';
import { parseNotification, composeNotification } from 'sonner-ssr/json';
import { createJob } from 'sonner-ssr/live/server';

// The skill is what assistants read, so everything it names must exist in this version.
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const json = (path) => JSON.parse(read(path));
const skill = read('skills/sonner-ssr/SKILL.md');
const pkg = json('package.json');
const code = [...skill.matchAll(/```\w+\n([\s\S]*?)```/g)].map((m) => m[1]).join('\n');
const literal = (start) => {
  const from = code.indexOf(start) + start.length;
  let depth = 0;
  for (let i = from; i < code.length; i++) {
    if (code[i] === '{') depth++;
    if (code[i] === '}' && !--depth) return code.slice(from, i + 1);
  }
  throw Error('No example after ' + start);
};

test('the skill is found by its name', () => {
  assert.match(skill, /^---\nname: sonner-ssr\ndescription: Use when .+\n---\n/);
  assert.ok(skill.match(/description: (.+)/)[1].length <= 1024);
});
test('every entry and export the skill names is in the package', () => {
  for (const [entry] of skill.matchAll(/sonner-ssr\/(?!dist|docs|playground)[a-z]+(?:[./][a-z]+)*/g)) {
    assert.ok(pkg.exports['.' + entry.slice(10)], entry);
  }
  const imports = [...code.matchAll(/import \{ ([^}]+) \} from '(sonner-ssr[^']*)'/g)];
  assert.ok(imports.length > 6);
  for (const [, names, entry] of imports) {
    const types = read(pkg.exports['.' + entry.slice(10)].types.slice(2));
    for (const name of names.split(','))
      assert.match(types, new RegExp('\\b' + name.trim().replace(/^type /, '') + '\\b'), entry);
  }
});
test('the commands exist', () => {
  const cli = read('scripts/cli.mjs');
  const commands = [...skill.matchAll(/npx sonner-ssr ([a-z]+)/g)];
  assert.ok(commands.length);
  for (const [, command] of commands) assert.ok(cli.includes("'" + command + "'"), command);
});
test('the examples run', async () => {
  const order = { id: 'order_1' };
  const undo = Function('order', 'return ' + literal('await toast.send('))(order);
  assert.equal(parseNotification(undo).id, 'order_1');
  const flow = Function('return ' + literal('const flow = '))();
  const job = createJob(parseFlow(flow));
  job.progress(40);
  assert.equal(job.send('fail').state, 'failed');
  await job.dispatch('retry', job.snapshot().seq, async () => {});
  assert.equal(job.send('done').done, true);
  assert.throws(() => job.progress(50));
  const other = createJob(flow);
  other.send('fail');
  assert.equal(other.send('dismiss').notification, null);
});
test('the rules it gives are still true', () => {
  const short = composeNotification({
    type: 'success',
    title: 'A',
    actions: [{ type: 'link', label: 'B', url: '/c' }],
  });
  assert.equal(short.expanded[0].kind, 'actions');
  assert.throws(() => parseNotification({ ...short, unknown: 1 }));
});
test('Claude Code can install it from this repository', () => {
  const market = json('.claude-plugin/marketplace.json'),
    plugin = json('.claude-plugin/plugin.json');
  assert.equal(market.plugins[0].name, plugin.name);
  assert.equal(market.plugins[0].source, './');
  // Without a version, an update always brings the latest commit.
  assert.equal(plugin.version ?? market.plugins[0].version, undefined);
  assert.ok(pkg.files.includes('skills') && existsSync(new URL('../skills/sonner-ssr/SKILL.md', import.meta.url)));
});
