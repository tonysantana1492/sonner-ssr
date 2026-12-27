import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [pack] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const paths = pack.files.map((f) => f.path);
for (const entry of Object.values(pkg.exports))
  for (const file of typeof entry === 'string' ? [entry] : Object.values(entry))
    assert(paths.includes(file.slice(2)), file);
assert(
  paths.every(
    (p) => /^(dist|skills)\//.test(p) || ['package.json', 'README.md', 'CHANGELOG.md', 'LICENSE'].includes(p),
  ),
);
for (const name of ['client', 'renderer'])
  assert.match(readFileSync('dist/' + name + '.js', 'utf8'), /^['"]use client['"]/);
console.log('Testing packed consumer:', pack.filename, pack.size, 'bytes');
