import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { toast } from 'sonner-ssr/server';

test('rejects unsafe redirect destinations before accessing cookies', async () => {
  for (const path of ['//host', 'https://host', '/\\host', '/\n/host']) {
    await assert.rejects(toast.redirect(path, { success: 'Saved' }), /local redirect/);
  }
});
for (const existing of [true, false])
  test('CLI setup, migration and diagnosis with existing toaster ' + existing, (t) => {
    const cwd = mkdtempSync(join(tmpdir(), 'ssr-cli-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const write = (path, value) => writeFileSync(join(cwd, path), value);
    const read = (path) => readFileSync(join(cwd, path), 'utf8');
    const run = (...args) =>
      spawnSync(process.execPath, [resolve('dist/cli.mjs'), ...args], {
        cwd,
        encoding: 'utf8',
        env: { PATH: process.env.PATH },
      });
    mkdirSync(join(cwd, 'app'));
    mkdirSync(join(cwd, 'node_modules/sonner-ssr/dist'), { recursive: true });
    write('node_modules/sonner-ssr/dist/renderer.js', '');
    write('node_modules/sonner-ssr/package.json', '{"version":"2.2.0"}');
    write(
      'package.json',
      JSON.stringify({
        dependencies: { next: '^16.0.0', react: '^19.0.0', 'react-dom': '^19.0.0', 'sonner-ssr': '^2.0.0' },
      }),
    );
    const layout = 'app/layout.tsx';
    const source =
      (existing ? "import { Toaster } from 'sonner-ssr';\n" : '') +
      'export default function Layout(){return <html><body>' +
      (existing ? '<Toaster />' : '') +
      '</body></html>}';
    write(layout, source);
    assert.equal(run('migrate', '--dry-run').status, 0);
    assert.equal(read(layout), source);
    assert(!existsSync(join(cwd, '.env.local')));
    assert.equal(run('migrate').status, 0);
    const updated = read(layout),
      env = read('.env.local');
    assert.match(updated, existing ? /<FlashReceiver / : /<Notifications /);
    if (existing) assert.match(updated, /sonner-ssr\/sonner/);
    assert.match(env, /SONNER_SSR_SECRET=[a-f0-9]{64}/);
    assert.equal(run('init').status, 0);
    assert.equal(read(layout), updated);
    assert.equal(read('.env.local'), env);
    assert.equal(run('doctor').status, 0);
    write(
      'app/receiver.tsx',
      "import {FlashReceiver} from 'sonner-ssr/client';export function Receiver(){return <FlashReceiver deliveries={[]} adapter={()=>{}}/>}",
    );
    assert.equal(run('doctor').status, 0);
    assert.equal(run('init').status, 0);
    assert.equal(read(layout), updated);
    write('app/duplicate.tsx', 'export const Duplicate=()=> <Notifications />');
    assert.equal(run('doctor').status, 1);
  });
test('a standalone Sonner import switches both the viewport and the publisher', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ssr-client-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'app'));
  mkdirSync(join(cwd, 'node_modules/sonner-ssr/dist'), { recursive: true });
  const write = (p, s) => writeFileSync(join(cwd, p), s);
  write('node_modules/sonner-ssr/dist/renderer.js', '');
  write('node_modules/sonner-ssr/package.json', '{"version":"2.2.0"}');
  write(
    'package.json',
    JSON.stringify({ dependencies: { next: '16.5.3', react: '19.3.1', 'react-dom': '19.3.1', 'sonner-ssr': '2.2.0' } }),
  );
  write(
    'app/layout.tsx',
    "import { Toaster } from 'sonner';\nexport default function Layout(){return <html><body><Toaster /></body></html>}",
  );
  write('app/form.tsx', "'use client';\nimport { toast } from 'sonner';");
  const result = spawnSync(process.execPath, [resolve('dist/cli.mjs'), 'migrate'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  for (const file of ['layout', 'form'])
    assert.match(readFileSync(join(cwd, 'app', file + '.tsx'), 'utf8'), /from 'sonner-ssr\/sonner'/);
});

test('JSON layout and renamed Toaster stay single after doctor, init and migrate', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ssr-json-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'app'));
  mkdirSync(join(cwd, 'node_modules/sonner-ssr/dist'), { recursive: true });
  const write = (name, data) => writeFileSync(join(cwd, name), data);
  write('node_modules/sonner-ssr/dist/renderer.js', '');
  write('node_modules/sonner-ssr/package.json', '{"version":"2.2.0"}');
  write(
    'package.json',
    JSON.stringify({ dependencies: { next: '16.5.3', react: '19.3.1', 'react-dom': '19.3.1', 'sonner-ssr': '2.2.0' } }),
  );
  for (const name of ['Toaster', 'JsonToaster']) {
    const source =
      'import { Toaster' +
      (name === 'Toaster' ? '' : ' as ' + name) +
      " } from 'sonner-ssr/json/next';\nexport default function Layout(){return <html><body><" +
      name +
      ' /></body></html>}';
    write('app/layout.tsx', source);
    for (const cmd of ['doctor', 'init', 'init', 'migrate']) {
      const run = spawnSync(process.execPath, [resolve('dist/cli.mjs'), cmd], {
        cwd,
        encoding: 'utf8',
        env: { PATH: process.env.PATH, SONNER_SSR_SECRET: 'x'.repeat(32) },
      });
      assert.equal(run.status, 0, run.stderr + run.stdout);
      assert.equal(readFileSync(join(cwd, 'app/layout.tsx'), 'utf8'), source);
    }
  }
});

function project(t, layout, files = {}, root = '') {
  const top = mkdtempSync(join(tmpdir(), 'ssr-app-'));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  const cwd = join(top, root);
  const write = (path, text) => {
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, text);
  };
  write(join(top, 'node_modules/sonner-ssr/dist/renderer.js'), '');
  write(join(top, 'node_modules/sonner-ssr/package.json'), '{"version":"2.4.0"}');
  const dependencies = { next: '16.5.3', react: '19.3.1', 'react-dom': '19.3.1', 'sonner-ssr': '2.4.0' };
  write(join(cwd, 'package.json'), JSON.stringify({ dependencies }));
  write(join(cwd, 'app/layout.tsx'), layout);
  for (const [path, text] of Object.entries(files)) write(join(top, path), text);
  return {
    cwd,
    layout: () => readFileSync(join(cwd, 'app/layout.tsx'), 'utf8'),
    run: (...args) =>
      spawnSync(process.execPath, [resolve('dist/cli.mjs'), ...args], {
        cwd,
        encoding: 'utf8',
        env: { PATH: process.env.PATH },
      }),
  };
}
const page = (from) =>
  `import { Toaster } from '${from}';\nexport default function Layout(){return <html><body><Toaster /></body></html>}`;
test('init gives messages a viewport next to the Toaster of another library', (t) => {
  const app = project(t, page('react-hot-toast'));
  assert.equal(app.run('init').status, 0);
  assert.match(app.layout(), /<Notifications \/>/);
  assert.equal(app.run('doctor').status, 0);
});
test('init follows the Toaster of the project to the library behind it', (t) => {
  const wrapper = (from) => ({
    'components/ui/sonner.tsx': `'use client';\nimport { Toaster as Sonner } from '${from}';\nexport const Toaster = () => <Sonner />;`,
  });
  const old = project(t, page('@/components/ui/sonner'), wrapper('sonner'));
  const { status, stderr } = old.run('init');
  assert.equal(status, 1);
  assert.match(stderr, /components\/ui\/sonner\.tsx/);
  assert.equal(old.layout(), page('@/components/ui/sonner'));
  const ours = project(t, page('../components/ui/sonner'), wrapper('sonner-ssr/sonner'));
  assert.equal(ours.run('init').status, 0);
  assert.match(ours.layout(), /<FlashReceiver \/>/);
});
test('init and doctor find the package and the lockfile of a workspace', (t) => {
  const plain = 'export default function Layout(){return <html><body></body></html>}';
  const app = project(t, plain, { 'pnpm-lock.yaml': '' }, 'apps/web');
  const { status, stdout } = app.run('init');
  assert.equal(status, 0);
  assert.match(stdout, /pnpm/);
  assert.equal(app.run('doctor').status, 0);
});
test('init leaves a cached layout to its author', (t) => {
  const cached = "'use cache';\nexport default function Layout(){return <html><body></body></html>}";
  const app = project(t, cached);
  assert.equal(app.run('init').status, 1);
  assert.equal(app.layout(), cached);
});

test('realtime init configures one host, refuses conflicting routes and preserves user auth', (t) => {
  for (const layout of [page('sonner-ssr/next'), 'export default function L(){return <html><body></body></html>}']) {
    const app = project(t, layout, { 'node_modules/sonner-ssr/dist/realtime-server.js': '' });
    const dry = app.run('init', '--realtime', '--dry-run');
    assert.equal(dry.status, 0, dry.stderr);
    assert.equal(app.layout(), layout);
    const setup = app.run('init', '--realtime');
    assert.equal(setup.status, 0, setup.stderr);
    const updated = app.layout();
    assert.equal(updated.match(/ realtime/g).length, 1);
    assert.match(updated, /presets.css/);
    const unfinished = app.run('doctor', '--realtime');
    assert.equal(unfinished.status, 1);
    assert.match(unfinished.stdout, /HTTP\/2/);
    const config = join(app.cwd, 'sonner.config.ts');
    const route = join(app.cwd, 'app/api/sonner-ssr/realtime/route.ts');
    assert.match(readFileSync(route, 'utf8'), /\.\.\/\.\.\/\.\.\/\.\.\/sonner.config/);
    const edited = readFileSync(config, 'utf8')
      .replace(/ *\/\/ TODO:.*\n/, '')
      .replace('return null;', "return 'test';");
    writeFileSync(config, edited);
    const rerun = app.run('init', '--realtime');
    assert.equal(rerun.status, 0, rerun.stderr);
    assert.equal(readFileSync(config, 'utf8'), edited);
    assert.equal(app.layout(), updated);
    assert.equal(app.run('doctor').status, 0);
    writeFileSync(route, 'export function GET(){}');
    assert.equal(app.run('init', '--realtime').status, 1);
    assert.equal(readFileSync(route, 'utf8'), 'export function GET(){}');
  }
});

test('realtime init keeps the directives of a client layout first', (t) => {
  for (const head of ["'use client';\n", '// Shared layout\n"use client"\n', "/* Shared */ 'use client';"]) {
    const layout =
      head +
      "import { Toaster, SonnerReceiver } from 'sonner-ssr/sonner';\nexport default function L(){return <html><body><SonnerReceiver /><Toaster /></body></html>}";
    const app = project(t, layout, { 'node_modules/sonner-ssr/dist/realtime-server.js': '' });
    const setup = app.run('init', '--realtime');
    assert.equal(setup.status, 0, setup.stderr);
    const updated = app.layout();
    assert.ok(updated.startsWith(head.trimEnd()), updated);
    assert.match(updated, /\nimport 'sonner-ssr\/presets\.css';\n/);
    assert.match(updated, /<Toaster realtime \/>/);
  }
});
