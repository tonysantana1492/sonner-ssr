import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { toast } from 'sonner-ssr/server';

test('rejects unsafe redirect destinations before accessing cookies', async () => {
  for (const path of ['//host', 'https://host', '/\\host', '/\n/host']) {
    await assert.rejects(toast.success('Saved', { redirect: path }), /local redirect/);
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
    write('node_modules/sonner-ssr/dist/index.server.js', '');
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
    assert.match(
      updated,
      existing ? /<FlashReceiver / : /import \{ Toaster \} from 'sonner-ssr\/next';[\s\S]*<Toaster /,
    );
    assert.match(env, /SONNER_SSR_SECRET=[a-f0-9]{64}/);
    assert.equal(run('init').status, 0);
    assert.equal(read(layout), updated);
    assert.equal(read('.env.local'), env);
    assert.equal(run('doctor').status, 0);
    write(
      'app/receiver.tsx',
      "import {FlashReceiver} from 'sonner-ssr';export function Receiver(){return <FlashReceiver deliveries={[]} adapter={()=>{}}/>}",
    );
    assert.equal(run('doctor').status, 0);
    assert.equal(run('init').status, 0);
    assert.equal(read(layout), updated);
    write('app/duplicate.tsx', "import { Toaster } from 'sonner-ssr/next';export const Duplicate=()=> <Toaster />");
    assert.equal(run('doctor').status, 1);
  });
test('a standalone Sonner import switches both the viewport and the publisher', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ssr-client-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'app'));
  mkdirSync(join(cwd, 'node_modules/sonner-ssr/dist'), { recursive: true });
  const write = (p, s) => writeFileSync(join(cwd, p), s);
  write('node_modules/sonner-ssr/dist/index.server.js', '');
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
    assert.match(readFileSync(join(cwd, 'app', file + '.tsx'), 'utf8'), /from 'sonner-ssr'/);
});

test('the Toaster of Next.js, also renamed, stays the only one after doctor, init and migrate', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ssr-json-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'app'));
  mkdirSync(join(cwd, 'node_modules/sonner-ssr/dist'), { recursive: true });
  const write = (name, data) => writeFileSync(join(cwd, name), data);
  write('node_modules/sonner-ssr/dist/index.server.js', '');
  write('node_modules/sonner-ssr/package.json', '{"version":"2.2.0"}');
  write(
    'package.json',
    JSON.stringify({ dependencies: { next: '16.5.3', react: '19.3.1', 'react-dom': '19.3.1', 'sonner-ssr': '2.2.0' } }),
  );
  for (const name of ['Toaster', 'MessageToaster']) {
    const source =
      'import { Toaster' +
      (name === 'Toaster' ? '' : ' as ' + name) +
      " } from 'sonner-ssr/next';\nexport default function Layout(){return <html><body><" +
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
  write(join(top, 'node_modules/sonner-ssr/dist/index.server.js'), '');
  write(join(top, 'node_modules/sonner-ssr/package.json'), '{"version":"2.4.0"}');
  const dependencies = {
    next: '16.5.3',
    react: '19.3.1',
    'react-dom': '19.3.1',
    'sonner-ssr': '2.4.0',
    sonner: '2.0.8',
  };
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
test('the setup accepts Next.js 15 and 16, as the package does', (t) => {
  const { peerDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(peerDependencies.next, '^15.0.0 || ^16.0.0');
  for (const [version, status] of [
    ['14.2.35', 1],
    ['15.0.8', 0],
    ['15.5.31', 0],
    ['16.5.3', 0],
  ]) {
    const app = project(t, page('sonner-ssr/next'));
    const manifest = join(app.cwd, 'package.json');
    writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('16.5.3', version));
    const run = app.run('init');
    assert.equal(run.status, status, version + ' ' + run.stderr + run.stdout);
  }
});
test('a Toaster in a comment or in a text is not mounted', (t) => {
  const body = (inside) => `export default function Layout(){return <html><body>${inside}</body></html>}`;
  for (const layout of [
    body('{/* TODO: <Toaster /> */}'),
    '// <Toaster /> goes here\n' + body(''),
    "// import { Toaster } from 'sonner-ssr/next';\n" + body('{/* <Toaster /> */}'),
    body("<a href='https://example.test/*'>Don't</a><code>{'<Toaster />'}</code>"),
  ]) {
    const app = project(t, layout);
    assert.equal(app.run('doctor').status, 1, layout);
    const { status, stdout, stderr } = app.run('init');
    assert.equal(status, 0, stderr + stdout);
    assert.match(app.layout(), /import \{ Toaster(?: as SonnerToaster)? \} from 'sonner-ssr\/next';/, layout);
    assert.doesNotMatch(app.layout(), /FlashReceiver/);
    assert.equal(app.run('doctor').status, 0, layout);
  }
  // An address is not a comment: the Toaster after it counts.
  const mounted = "import { Toaster } from 'sonner-ssr/next';\n" + body('<a>https://example.test</a><Toaster />');
  const app = project(t, mounted);
  assert.equal(app.run('init').status, 0);
  assert.equal(app.layout(), mounted);
});
test('init gives messages a viewport next to the Toaster of another library', (t) => {
  const app = project(t, page('react-hot-toast'));
  assert.equal(app.run('init').status, 0);
  // Both are called Toaster, so ours gets a name of its own.
  assert.match(app.layout(), /import \{ Toaster as SonnerToaster \} from 'sonner-ssr\/next';/);
  assert.match(app.layout(), /<SonnerToaster \/>/);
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
  const ours = project(t, page('../components/ui/sonner'), wrapper('sonner-ssr'));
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

const wrapper = `"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  return <Sonner theme={theme as ToasterProps["theme"]} {...props} />
}

export { Toaster }
`;
for (const root of ['', 'src/'])
  test('migrate moves a whole shadcn/ui project in ' + (root || 'its root'), (t) => {
    const app = project(t, page('@/components/ui/sonner'), {
      [root + 'components/ui/sonner.tsx']: wrapper,
      [root + 'components/save.tsx']:
        `'use client';\nimport { toast } from 'sonner';\nexport const Save = () => <button onClick={() => toast('Saved')} />;`,
      [root + 'lib/notify.ts']: `import type { ExternalToast } from 'sonner';\nexport { toast } from 'sonner';`,
      [root + 'lib/lazy.ts']: `export const load = () => import('sonner');`,
      'tests/save.test.tsx': `vi.mock('sonner', () => ({}));\nimport * as Sonner from 'sonner';`,
      'node_modules/other/index.js': `import { toast } from 'sonner';`,
      'packages/other/package.json': '{}',
      'packages/other/index.ts': `import { toast } from 'sonner';`,
    });
    if (root) {
      mkdirSync(join(app.cwd, 'src/app'), { recursive: true });
      writeFileSync(join(app.cwd, 'src/app/layout.tsx'), app.layout());
      rmSync(join(app.cwd, 'app'), { recursive: true });
    }
    const read = (path) => readFileSync(join(app.cwd, path), 'utf8');
    const dry = app.run('migrate', '--dry-run');
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /components\/ui\/sonner\.tsx/);
    assert.equal(read(root + 'components/ui/sonner.tsx'), wrapper);
    const { status, stdout, stderr } = app.run('migrate');
    assert.equal(status, 0, stderr);
    assert.equal(read(root + 'components/ui/sonner.tsx'), wrapper.replace('"sonner"', '"sonner-ssr"'));
    for (const file of ['components/save.tsx', 'lib/notify.ts', 'lib/lazy.ts']
      .map((f) => root + f)
      .concat('tests/save.test.tsx')) {
      assert.doesNotMatch(read(file), /['"]sonner['"]/, file);
      assert.match(read(file), /'sonner-ssr'/, file);
    }
    for (const file of ['node_modules/other/index.js', 'packages/other/index.ts']) assert.match(read(file), /'sonner'/);
    assert.match(read(root + 'app/layout.tsx'), /<Toaster \/><FlashReceiver \/>/);
    assert.match(stdout, /uninstall sonner|remove sonner/);
    assert.equal(app.run('doctor').status, 0);
  });
test('migrate names what it cannot move and changes nothing', (t) => {
  const action = `'use server';\nimport { toast } from 'sonner';\nexport async function save() { toast('Saved'); }`;
  const app = project(t, page('sonner'), { 'app/actions.ts': action });
  const { status, stderr } = app.run('migrate');
  assert.equal(status, 1);
  assert.match(stderr, /app\/actions\.ts/);
  assert.match(stderr, /sonner-ssr\/server/);
  assert.equal(app.layout(), page('sonner'));
});

test('realtime init configures one host, refuses conflicting routes and preserves user auth', (t) => {
  for (const layout of [page('sonner-ssr/next'), 'export default function L(){return <html><body></body></html>}']) {
    const app = project(t, layout);
    const dry = app.run('init', '--realtime', '--dry-run');
    assert.equal(dry.status, 0, dry.stderr);
    assert.equal(app.layout(), layout);
    const setup = app.run('init', '--realtime');
    assert.equal(setup.status, 0, setup.stderr);
    const updated = app.layout();
    assert.equal(updated.match(/ realtime/g).length, 1);
    assert.doesNotMatch(updated, /presets.css/);
    const unfinished = app.run('doctor', '--realtime');
    assert.equal(unfinished.status, 1);
    assert.match(unfinished.stdout, /HTTP\/2/);
    const config = join(app.cwd, 'sonner.config.ts');
    const route = join(app.cwd, 'app/api/sonner-ssr/realtime/route.ts');
    assert.match(readFileSync(config, 'utf8'), /from 'sonner-ssr\/realtime';/);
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
      "import { FlashReceiver, Toaster } from 'sonner-ssr';\nexport default function L(){return <html><body><FlashReceiver /><Toaster /></body></html>}";
    const app = project(t, layout);
    const setup = app.run('init', '--realtime');
    assert.equal(setup.status, 0, setup.stderr);
    const updated = app.layout();
    assert.equal(updated, layout.replace('<Toaster />', '<Toaster realtime />'));
  }
});

test('realtime init follows the Toaster of shadcn/ui to its wrapper', (t) => {
  const wrapped = (props) => ({
    'components/ui/sonner.tsx': `'use client';\nimport { Toaster as Sonner } from 'sonner-ssr';\nconst Toaster = (${props ? '{ ...props }' : ''}) => <Sonner theme="dark" ${props ? '{...props} ' : ''}/>;\nexport { Toaster };`,
  });
  const app = project(t, page('@/components/ui/sonner'), wrapped(true));
  const setup = app.run('init', '--realtime');
  assert.equal(setup.status, 0, setup.stderr);
  assert.match(app.layout(), /<Toaster realtime \/>/);
  assert.match(app.run('doctor', '--realtime').stdout, /Realtime receiver: detected/);
  // Without the props the setting would be lost, so nothing changes and the file is named.
  const closed = project(t, page('@/components/ui/sonner'), wrapped(false));
  const refused = closed.run('init', '--realtime');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /components\/ui\/sonner\.tsx/);
  assert.equal(closed.layout(), page('@/components/ui/sonner'));
});

test('doctor names the new entry of an old import', (t) => {
  const layout = page('sonner-ssr/json/next');
  const files = {
    'components/save.tsx': `'use client';\nimport 'sonner-ssr/presets.css';\nimport { toast } from "sonner-ssr/sonner";`,
    'components/panel.tsx': `import { Notifications } from 'sonner-ssr/next';\nimport { defineConfig } from 'sonner-ssr/realtime';`,
  };
  const app = project(t, layout, files);
  const { status, stdout } = app.run('doctor');
  assert.equal(status, 1);
  assert.match(stdout, /app\/layout\.tsx: sonner-ssr\/json\/next is now sonner-ssr\/next\n/);
  assert.match(stdout, /components\/save\.tsx: sonner-ssr\/presets\.css is no longer needed\n/);
  assert.match(stdout, /components\/save\.tsx: sonner-ssr\/sonner is now sonner-ssr\n/);
  assert.match(stdout, /components\/panel\.tsx: Notifications is now Toaster\n/);
  assert.doesNotMatch(stdout, /sonner-ssr\/realtime is/);
  // A second Toaster next to the old one would not help.
  for (const command of ['init', 'migrate']) assert.equal(app.run(command).status, 1);
  assert.equal(app.layout(), layout);
});
test('migrate changes only the name of the package', (t) => {
  const code = `'use client';\nimport { toast as notify } from 'sonner';\n\n// sonner shows it\nexport const save = () => notify('Saved',{id:'sonner'});\n`;
  const app = project(t, page('sonner'), { 'components/save.tsx': code });
  const { status, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  assert.equal(
    readFileSync(join(app.cwd, 'components/save.tsx'), 'utf8'),
    code.replace("from 'sonner'", "from 'sonner-ssr'"),
  );
});
test('init leaves a project alone when its own Toaster already receives the messages', (t) => {
  const layout = page('../components/toaster');
  const app = project(t, layout, {
    'components/toaster.tsx': `import { Toaster as Base } from 'sonner-ssr/next';\nexport const Toaster = () => <Base richColors />;`,
  });
  const { status, stderr } = app.run('init');
  assert.equal(status, 0, stderr);
  assert.equal(app.layout(), layout);
  assert.equal(app.run('doctor').status, 0);
});
test('init installs again a package without the entries of this version', (t) => {
  const app = project(t, page('sonner-ssr/next'));
  rmSync(join(app.cwd, 'node_modules/sonner-ssr/dist/index.server.js'));
  const { stdout } = app.run('init', '--dry-run');
  assert.match(stdout, /npm install sonner-ssr@/);
});

const providers = `'use client';\nimport { Toaster } from 'sonner';\nexport function Providers({ children }) { return <>{children}<Toaster /></>; }`;
const plainToaster = `'use client';\nimport { Toaster as Base } from 'sonner';\n`;
for (const [title, imports, body, files] of [
  [
    'inside a component of providers',
    "import { Providers } from '../components/providers';",
    '<Providers>{children}</Providers>',
    { 'components/providers.tsx': providers },
  ],
  [
    'inside the providers of the app folder',
    "import { Providers } from './providers';",
    '<Providers>{children}</Providers>',
    { 'app/providers.tsx': providers },
  ],
  [
    'with another name',
    "import { Toaster as Sonner } from '@/components/ui/sonner';",
    '{children}<Sonner />',
    { 'components/ui/sonner.tsx': plainToaster + 'export const Toaster = (props) => <Base {...props} />;' },
  ],
  [
    'as the default export',
    "import AppToaster, { type Theme } from '@/components/app-toaster';",
    '{children}<AppToaster />',
    { 'components/app-toaster.tsx': plainToaster + 'export default function AppToaster() { return <Base />; }' },
  ],
  [
    'behind an index file and a second component',
    "import { Shell } from '@/components';",
    '<Shell>{children}</Shell>',
    {
      'components/index.ts': "export { Button } from './button';\nexport * from './shell';",
      'components/button.tsx': 'export const Button = () => <button />;',
      'components/shell.tsx':
        "import { Providers } from './providers';\nexport const Shell = (props) => <Providers {...props} />;",
      'components/providers.tsx': providers,
    },
  ],
])
  test('migrate finds the Toaster ' + title, (t) => {
    const layout = `${imports}\nexport default function Layout({ children }){return <html><body>${body}</body></html>}`;
    const app = project(t, layout, files);
    const { status, stderr } = app.run('migrate');
    assert.equal(status, 0, stderr);
    assert.match(app.layout(), /import \{ FlashReceiver \} from 'sonner-ssr\/next';/);
    assert.doesNotMatch(app.layout(), /Toaster \} from 'sonner-ssr\/next'/);
    const doctor = app.run('doctor');
    assert.equal(doctor.status, 0, doctor.stdout + doctor.stderr);
  });
test('init asks for a review when it cannot tell where a Toaster is mounted', (t) => {
  const layout = `import dynamic from 'next/dynamic';\nimport { load } from '@/lib/load';\nconst Shell = dynamic(load);\nexport default function Layout({ children }){return <html><body><Shell>{children}</Shell></body></html>}`;
  const shell = `'use client';\nimport { Toaster } from 'sonner-ssr';\nexport default ({ children }) => <>{children}<Toaster /></>;`;
  const files = {
    'components/shell.tsx': shell,
    'lib/load.ts': "export const load = () => import('@/components/shell');",
  };
  const app = project(t, layout, files);
  const { status, stderr } = app.run('init');
  assert.equal(status, 1);
  assert.match(stderr, /components\/shell\.tsx/);
  assert.equal(app.layout(), layout);
  const direct = project(t, layout.replace('dynamic(load)', "dynamic(() => import('@/components/shell'))"), files);
  assert.equal(direct.run('init').status, 0);
  assert.match(direct.layout(), /<FlashReceiver \/>/);
});
test('init does not mistake a component next to the Toaster for one', (t) => {
  const layout = `import { Button } from '@/components';\nexport default function Layout(){return <html><body><Button /></body></html>}`;
  const app = project(t, layout, {
    'components/index.ts': "export { Button } from './button';\nexport { Card } from './card';",
    'components/button.tsx': 'export const Button = () => <button />;',
    'components/card.tsx': 'export const Card = () => <article />;',
    // A test draws its own.
    'tests/card.test.tsx': "import { Toaster } from 'sonner-ssr';\nrender(<Toaster />);",
  });
  const { status, stderr } = app.run('init');
  assert.equal(status, 0, stderr);
  assert.match(app.layout(), /import \{ Toaster \} from 'sonner-ssr\/next';/);
});
test('migrate finds the directive of a Server Action behind a comment and inside a component', (t) => {
  for (const action of [
    `// Profile actions\n'use server';\nimport { toast } from 'sonner';\nexport async function save() { toast('Saved'); }`,
    `/* License */\n"use server"\nimport { toast } from 'sonner';`,
    `import { toast } from 'sonner';\nexport const Save = () => {\n  async function save() {\n    'use server';\n    toast('Saved');\n  }\n  return <form action={save} />;\n};`,
  ]) {
    const app = project(t, page('sonner'), { 'components/save.tsx': action });
    const { status, stderr } = app.run('migrate');
    assert.equal(status, 1);
    assert.match(stderr, /components\/save\.tsx/);
    assert.equal(app.layout(), page('sonner'));
  }
  // A layout with an action of its own only mounts the Toaster.
  const layout = page('sonner').replace('return', "async function leave() {\n  'use server';\n}\nreturn");
  const app = project(t, layout);
  const { status, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
});

test('init and doctor follow the Toaster into another package of the workspace', (t) => {
  const wrapper = (from) => `import { Toaster as Sonner } from '${from}';\nexport const Toaster = () => <Sonner />;`;
  const layout = page('@acme/ui/sonner');
  const shared = (app, from) => {
    const dir = resolve(app.cwd, '../../packages/ui');
    mkdirSync(join(dir, 'src'), { recursive: true });
    writeFileSync(join(dir, 'package.json'), '{"name":"@acme/ui","exports":{"./*":"./src/*.tsx"}}');
    writeFileSync(join(dir, 'src/sonner.tsx'), wrapper(from));
    return dir;
  };
  // Linked by the package manager, or named in the paths of TypeScript.
  const link = (app, dir) => {
    mkdirSync(join(app.cwd, 'node_modules/@acme'), { recursive: true });
    symlinkSync(dir, join(app.cwd, 'node_modules/@acme/ui'), 'junction');
  };
  const paths = (app) =>
    writeFileSync(
      join(app.cwd, 'tsconfig.json'),
      '{\n  // Shared code\n  "compilerOptions": { "paths": { "@acme/ui/*": ["../../packages/ui/src/*"], }, },\n}',
    );
  for (const connect of [link, paths]) {
    const old = project(t, layout, {}, 'apps/web');
    connect(old, shared(old, 'sonner'));
    for (const command of ['init', 'migrate', 'doctor']) {
      const { status, stderr, stdout } = old.run(command);
      assert.equal(status, 1, command + stdout);
      assert.match(stderr, /packages\/ui\/src\/sonner\.tsx/);
    }
    assert.equal(old.layout(), layout);
    const ours = project(t, layout, {}, 'apps/web');
    connect(ours, shared(ours, 'sonner-ssr'));
    const setup = ours.run('init');
    assert.equal(setup.status, 0, setup.stderr);
    assert.match(ours.layout(), /<FlashReceiver \/>/);
    assert.equal(ours.run('doctor').status, 0);
  }
  // A Toaster that nobody can find is not a project that is ready.
  const unknown = project(t, layout);
  const { status, stderr } = unknown.run('init');
  assert.equal(status, 1);
  assert.match(stderr, /@acme\/ui\/sonner/);
  assert.equal(unknown.layout(), layout);
  assert.equal(unknown.run('doctor').status, 1);
});
test('init does not take the body of a comment for the one of the page', (t) => {
  for (const comment of ['// Shell renders <html><body></body></html>', '/* <body></body> */']) {
    const shell = `import { Shell } from './shell';\n${comment}\nexport default function L({ children }){return <Shell>{children}</Shell>}`;
    const app = project(t, shell);
    assert.equal(app.run('init').status, 1);
    assert.equal(app.layout(), shell);
    const real = comment + '\nexport default function L(){return <html><body><p>Hi</p></body></html>}';
    const whole = project(t, real);
    assert.equal(whole.run('init').status, 0);
    assert.match(whole.layout(), /<p>Hi<\/p><Toaster \/><\/body>/);
    assert.ok(whole.layout().includes(comment + '\n'));
  }
});
test('realtime init looks for the setting on the Toaster alone', (t) => {
  for (const other of ['<Dash realtime />', '{/* <Toaster realtime /> */}']) {
    const app = project(
      t,
      `import { Toaster } from 'sonner-ssr/next';\nimport { Dash } from './dash';\nexport default function L(){return <html><body>${other}<Toaster position="top-center" /></body></html>}`,
    );
    assert.match(app.run('doctor', '--realtime').stdout, /Realtime receiver: missing/);
    const setup = app.run('init', '--realtime');
    assert.equal(setup.status, 0, setup.stderr);
    assert.match(app.layout(), /<Toaster realtime position="top-center" \/>/);
    assert.ok(app.layout().includes(other));
    assert.match(app.run('doctor', '--realtime').stdout, /Realtime receiver: detected/);
  }
  // The wrapper can have the setting itself.
  const inside = project(t, page('@/components/ui/sonner'), {
    'components/ui/sonner.tsx': `import { Toaster as Sonner } from 'sonner-ssr';\nexport const Toaster = () => <Sonner className={() => 'a'} realtime />;`,
  });
  assert.equal(inside.run('init', '--realtime').status, 0);
  assert.doesNotMatch(inside.layout(), /realtime/);
});

test('migrate changes the imports of a project without the App Router', (t) => {
  const app = project(t, '');
  rmSync(join(app.cwd, 'app'), { recursive: true });
  const main = `import { Toaster, toast } from 'sonner';\nimport 'sonner/dist/styles.css';\nexport const save = async () => {\n  await toast.promise(send(), { loading: 'Saving' });\n};\n`;
  const file = join(app.cwd, 'src/main.tsx');
  mkdirSync(join(app.cwd, 'src'));
  writeFileSync(file, main);
  const manifest = join(app.cwd, 'package.json');
  writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('"next":"16.5.3",', ''));
  const { status, stdout, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /toast\.promise.*src\/main\.tsx:4/);
  const updated = readFileSync(file, 'utf8');
  assert.match(updated, /from 'sonner-ssr';/);
  assert.doesNotMatch(updated, /styles\.css/);
  assert.equal(existsSync(join(app.cwd, '.env.local')), false);
  assert.equal(app.run('init').status, 1);
});
test('migrate goes on when an action only reaches a file with a toast, and names it', (t) => {
  const app = project(t, page('sonner'), {
    'app/actions.ts': `'use server';\nimport { getErrorMessage } from '../lib/errors';\nimport type { Values } from '../components/form';\nexport async function save() { return getErrorMessage(); }`,
    'lib/errors.ts': `import { toast } from 'sonner';\nexport const getErrorMessage = () => 'x';\nexport const showError = () => toast.error('x');`,
    'components/form.tsx': `import { toast } from 'sonner';\nexport type Values = {};\nexport const Form = () => <button onClick={() => toast('Hi')} />;`,
  });
  const { status, stdout, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /sonner-ssr\/server.*lib\/errors\.ts/);
  assert.doesNotMatch(stdout, /sonner-ssr\/server.*form/);
  for (const file of ['lib/errors.ts', 'components/form.tsx'])
    assert.match(readFileSync(join(app.cwd, file), 'utf8'), /from 'sonner-ssr'/);
});
test('init keeps the comments that open a layout, its children and a secret of production', (t) => {
  const body = 'export default function L({ children }){return <html><body>{children}</body></html>}';
  const checked = project(t, '// @ts-nocheck\n' + body, { '.env.production': 'SONNER_SSR_SECRET=' + 'x'.repeat(40) });
  const { status, stdout } = checked.run('init');
  assert.equal(status, 0);
  assert.match(stdout, /\.env\.production/);
  assert.match(checked.layout(), /^\/\/ @ts-nocheck\nimport \{ Toaster \}/);
  const prop = 'export default function L({ children }){return <html><body children={children}></body></html>}';
  const app = project(t, prop);
  assert.equal(app.run('init').status, 1);
  assert.equal(app.layout(), prop);
  // Comments never make it slow.
  const long = project(t, '/* a */\n'.repeat(400) + body);
  const start = performance.now();
  assert.equal(long.run('migrate').status, 0);
  assert.ok(performance.now() - start < 5000);
});

const body = (inside, head = '') =>
  `${head}export default function Layout({ children }){return <html><body>${inside}</body></html>}`;
const file = (app, path) => readFileSync(join(app.cwd, path), 'utf8');
test('migrate finds the Toaster that a provider loads later, by its namespace or without JSX', (t) => {
  for (const provider of [
    `import dynamic from 'next/dynamic';\nconst Toaster = dynamic(() => import('sonner').then((module) => module.Toaster), { ssr: false });\nexport function Providers({ children }) { return <>{children}<Toaster richColors /></>; }`,
    `import { lazy } from 'react';\nconst Messages = lazy(async () => ({ default: (await import('sonner')).Toaster }));\nexport function Providers({ children }) { return <>{children}<Messages /></>; }`,
    `import * as Sonner from 'sonner';\nexport function Providers({ children }) { return <>{children}<Sonner.Toaster /></>; }`,
    `import { createElement } from 'react';\nimport { Toaster } from 'sonner';\nexport function Providers({ children }) { return createElement('div', null, children, createElement(Toaster)); }`,
  ]) {
    const app = project(
      t,
      body('<Providers>{children}</Providers>', "import { Providers } from '../components/providers';\n"),
      { 'components/providers.tsx': "'use client';\n" + provider },
    );
    const { status, stderr } = app.run('migrate');
    assert.equal(status, 0, stderr);
    assert.match(file(app, 'components/providers.tsx'), /['"]sonner-ssr['"]/);
    assert.match(app.layout(), /import \{ FlashReceiver \} from 'sonner-ssr\/next';/, provider);
    assert.doesNotMatch(app.layout(), /<Toaster/);
    assert.equal(app.run('doctor').status, 0);
  }
});
test('migrate follows a file of the project that only passes sonner on', (t) => {
  const app = project(t, body('{children}<Toaster />', "import { Toaster } from '../lib/toast';\n"), {
    'lib/toast.ts': "export { Toaster, toast } from 'sonner';",
  });
  const { status, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  assert.match(file(app, 'lib/toast.ts'), /from 'sonner-ssr'/);
  assert.match(app.layout(), /<FlashReceiver \/>/);
});
test('migrate changes every folder of source and names what it leaves', (t) => {
  const button =
    "'use client';\nimport { toast } from 'sonner';\nexport default () => <button onClick={() => toast('x')} />;";
  const app = project(t, page('sonner'), {
    'app/public/page.tsx': button,
    'components/build/panel.tsx': button,
    '.storybook/preview.tsx': button,
    'build/page.js': button,
    'tests/save.test.ts':
      "vi.mock<typeof import('sonner')>('sonner', async () => ({ ...(await vi.importActual('sonner')) }));\njest.requireActual('sonner');",
    'types/sonner.d.ts': "declare module 'sonner' {}",
    'content/post.mdx': "import { toast } from 'sonner'\n",
    'app/globals.css': "@import 'sonner/dist/styles.css';\n",
  });
  const { status, stdout, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  for (const path of ['app/public/page.tsx', 'components/build/panel.tsx', '.storybook/preview.tsx'])
    assert.match(file(app, path), /from 'sonner-ssr'/, path);
  for (const path of ['tests/save.test.ts', 'types/sonner.d.ts'])
    assert.doesNotMatch(file(app, path), /'sonner'/, path);
  assert.equal(file(app, 'build/page.js'), button);
  assert.match(stdout, /still name sonner.*app\/globals\.css:1.*content\/post\.mdx:1/i);
});
test('the only layout with a body is the one to change, also inside a language', (t) => {
  const locale = body('{children}<Toaster />', "import { Toaster } from 'sonner';\n");
  for (const root of [undefined, 'export default ({ children }) => children;']) {
    const app = project(t, root ?? '', { 'app/[locale]/layout.tsx': locale });
    if (root === undefined) rmSync(join(app.cwd, 'app/layout.tsx'));
    const { status, stderr } = app.run('migrate');
    assert.equal(status, 0, stderr);
    assert.match(file(app, 'app/[locale]/layout.tsx'), /<FlashReceiver \/>/);
    assert.equal(app.run('doctor').status, 0);
  }
});
test('migrate changes the imports and says what is left when it cannot place the receiver', (t) => {
  const group =
    "import { Toaster } from 'sonner';\nexport default ({ children }) => <main>{children}<Toaster /></main>;";
  const layout = body('{children}');
  for (const files of [
    { 'app/(shop)/layout.tsx': group },
    { 'app/(shop)/layout.tsx': group, 'app/(admin)/layout.tsx': group },
    {
      'components/ui/sonner.tsx':
        "import { Toaster as Sonner } from 'sonner';\nexport const Toaster = () => <Sonner />;",
    },
  ]) {
    const app = project(t, layout, files);
    const dry = app.run('migrate', '--dry-run');
    assert.equal(dry.status, 0, dry.stderr);
    for (const [path, code] of Object.entries(files)) assert.equal(file(app, path), code);
    const { status, stdout, stderr } = app.run('migrate');
    assert.equal(status, 0, stderr);
    for (const path of Object.keys(files)) assert.match(file(app, path), /from 'sonner-ssr'/);
    assert.equal(app.layout(), layout);
    assert.match(stdout, /by hand.*FlashReceiver/is);
    assert.match(file(app, '.env.local'), /SONNER_SSR_SECRET=/);
  }
});
test('migrate works with one layout for each group of routes and none in the root', (t) => {
  const layout = body('{children}<Toaster />', "import { Toaster } from 'sonner';\n");
  const paths = ['app/(shop)/layout.tsx', 'app/(admin)/layout.tsx'];
  const app = project(t, '', Object.fromEntries(paths.map((path) => [path, layout])));
  rmSync(join(app.cwd, 'app/layout.tsx'));
  assert.equal(app.run('init').status, 1);
  const { status, stdout, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  assert.equal(stderr, '');
  assert.doesNotMatch(stdout, /undefined/);
  assert.match(stdout, /by hand.*FlashReceiver/is);
  for (const path of paths) assert.match(file(app, path), /from 'sonner-ssr'/);
});

test('init and doctor find the package in a project of Yarn without node_modules', (t) => {
  // What .pnp.cjs of Yarn 4 answers, from the versions that yarn add writes.
  const plugAndPlay = `
    const { readFileSync, existsSync } = require('node:fs');
    const versions = existsSync('versions.json') ? JSON.parse(readFileSync('versions.json')) : {};
    module.exports = {
      findPackageLocator: () => ({ name: 'app', reference: 'workspace:.' }),
      getPackageInformation: () => ({
        packageDependencies: new Map([
          ['next', 'virtual:abc#npm:16.5.3'],
          ['react', 'npm:19.3.1'],
          ['react-dom', ['react-dom', 'virtual:abc#npm:19.3.1']],
          ...Object.entries(versions),
        ]),
      }),
    };`;
  const yarn = `#!${process.execPath}
    require('node:fs').writeFileSync('versions.json', JSON.stringify({ 'sonner-ssr': 'virtual:abc#npm:' + (process.env.OLD ?? '2.6.0') }));`;
  const plain = 'export default function Layout(){return <html><body></body></html>}';
  const app = project(t, plain, { 'yarn.lock': '', '.pnp.cjs': plugAndPlay, 'bin/yarn': yarn });
  rmSync(join(app.cwd, 'node_modules'), { recursive: true });
  chmodSync(join(app.cwd, 'bin/yarn'), 0o755);
  const run = (command, env) =>
    spawnSync(process.execPath, [resolve('dist/cli.mjs'), command], {
      cwd: app.cwd,
      encoding: 'utf8',
      env: { PATH: join(app.cwd, 'bin') + delimiter + process.env.PATH, ...env },
    });
  const old = run('init', { OLD: '2.5.1' });
  assert.equal(old.status, 1);
  assert.match(old.stderr, /does not have the entries/);
  const { status, stderr } = run('init');
  assert.equal(status, 0, stderr);
  assert.match(app.layout(), /<Toaster /);
  const report = run('doctor');
  assert.equal(report.status, 0, report.stderr);
  assert.match(report.stdout, /sonner-ssr 2\.6\.0/);
});

// The file that shadcn/ui adds today.
const shadcn = (more = '') => `"use client"

import { CircleCheckIcon, InfoIcon, Loader2Icon } from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner-ssr"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      ${more}{...props}
    />
  )
}

export { Toaster }
`;
test('realtime init understands the current wrapper of shadcn/ui', (t) => {
  const app = project(t, page('@/components/ui/sonner'), { 'components/ui/sonner.tsx': shadcn() });
  const setup = app.run('init', '--realtime');
  assert.equal(setup.status, 0, setup.stderr);
  assert.match(app.layout(), /<Toaster realtime \/>/);
  assert.match(app.run('doctor', '--realtime').stdout, /Realtime receiver: detected/);
  // The setting can be in the wrapper too, after any other property.
  const inside = project(t, page('@/components/ui/sonner'), { 'components/ui/sonner.tsx': shadcn('realtime ') });
  const again = inside.run('init', '--realtime');
  assert.equal(again.status, 0, again.stderr);
  assert.doesNotMatch(inside.layout(), /realtime/);
  assert.match(inside.run('doctor', '--realtime').stdout, /Realtime receiver: detected/);
});
test('realtime init never writes the property twice, whatever comes before it', (t) => {
  for (const props of [
    'icons={{ success: <Check /> }} realtime',
    'containerAriaLabel="a > b" realtime',
    'gap={wide > 3 ? 1 : 2} realtime',
    "icons={{ info: <b>don't</b> }} realtime={{ sessionKey: `a>${key}` }}",
  ]) {
    const layout = page('sonner-ssr/next').replace('<Toaster />', '<Toaster ' + props + ' />');
    const app = project(t, layout);
    const { status, stderr } = app.run('init', '--realtime');
    assert.equal(status, 0, stderr);
    assert.equal(app.layout(), layout);
  }
  // A property of something inside is not a property of the Toaster.
  const app = project(
    t,
    page('sonner-ssr/next').replace('<Toaster />', '<Toaster icons={{ info: <I realtime /> }} />'),
  );
  assert.equal(app.run('init', '--realtime').status, 0);
  assert.match(app.layout(), /<Toaster realtime icons/);
});
test('init does not add a second Toaster next to one that loads on demand or has another name', (t) => {
  for (const mount of [
    "import dynamic from 'next/dynamic';\nconst Lazy = dynamic(() => import('sonner-ssr').then(({ Toaster }) => Toaster));",
    "import dynamic from 'next/dynamic';\nconst Lazy = dynamic(() =>\n  import('sonner-ssr').then((mod) => ({\n    default: mod.Toaster,\n  })),\n);",
    "import { Toaster as Base } from 'sonner-ssr';\nconst Lazy = Base;",
  ]) {
    const app = project(
      t,
      page('sonner-ssr')
        .replace(/^import.*\n/, mount + '\n')
        .replace('<Toaster />', '<Lazy />'),
    );
    const { status, stderr } = app.run('init');
    assert.equal(status, 0, stderr);
    assert.match(app.layout(), /<FlashReceiver \/>/);
    assert.doesNotMatch(app.layout(), /<Toaster/);
  }
});

const secret = { '.env.local': 'SONNER_SSR_SECRET=' + 'a'.repeat(64) };
const html = (imports, inside) =>
  `${imports}\nexport default function Layout({ children }) {\n  return <html><body>{children}${inside}</body></html>;\n}\n`;
const nextToaster = html("import { Toaster } from 'sonner-ssr/next';", '<Toaster />');
const emptyPage = 'export default function Page() {\n  return null;\n}\n';

test('several root layouts, each with its Toaster, are ready', (t) => {
  const app = project(t, nextToaster, {
    ...secret,
    'app/(shop)/layout.tsx': nextToaster,
    'app/(shop)/page.tsx': emptyPage,
    'app/(admin)/layout.tsx': nextToaster,
    'app/(admin)/admin/page.tsx': emptyPage,
  });
  rmSync(join(app.cwd, 'app/layout.tsx'));
  for (const command of ['doctor', 'init']) {
    const result = app.run(command);
    assert.equal(result.status, 0, command + result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /duplicate/);
  }
  // One of them without it.
  writeFileSync(join(app.cwd, 'app/(admin)/layout.tsx'), html('', ''));
  assert.match(app.run('init').stderr, /\(admin\)/);
});

test('Toasters in several places need one receiver per page', (t) => {
  const own = "'use client';\nimport { Toaster } from 'sonner-ssr';\nexport default () => <Toaster id=\"board\" />;\n";
  const app = project(t, nextToaster, {
    ...secret,
    'app/page.tsx': emptyPage,
    'app/board/page.tsx': own,
    'app/other/page.tsx': own,
  });
  for (const command of ['doctor', 'init', 'migrate']) {
    const result = app.run(command);
    assert.equal(result.status, 0, command + result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /Add FlashReceiver/);
  }
  assert.equal(app.layout(), nextToaster);
  // Two in one layout get one receiver.
  const two = html("import { Toaster } from 'sonner';", '<Toaster /><Toaster id="canvas" />');
  const other = project(t, two, { ...secret, 'app/page.tsx': emptyPage });
  assert.equal(other.run('migrate').status, 0);
  assert.equal(other.layout().match(/<FlashReceiver \/>/g).length, 1);
  assert.equal(other.run('doctor').status, 0);
});

test('realtime at an address of the project is not missing', (t) => {
  const layout = html(
    "import { Toaster } from 'sonner-ssr/next';",
    "<Toaster realtime={{ url: '/api/notifications' }} />",
  );
  const app = project(t, layout, {
    ...secret,
    'app/page.tsx': emptyPage,
    'app/api/notifications/route.ts':
      "import { notifications } from '../../../sonner.config';\nexport const GET = notifications.GET;\n",
    'sonner.config.ts': 'export const notifications = defineConfig({ auth: (request) => user(request) });\n',
  });
  for (const args of [['doctor'], ['doctor', '--realtime'], ['init', '--realtime']]) {
    const result = app.run(...args);
    assert.equal(result.status, 0, args.join(' ') + result.stdout + result.stderr);
  }
  assert.ok(!existsSync(join(app.cwd, 'app/api/sonner-ssr')));
  // Another server can answer there.
  rmSync(join(app.cwd, 'app/api'), { recursive: true });
  rmSync(join(app.cwd, 'sonner.config.ts'));
  assert.equal(app.run('doctor').status, 0);
  assert.equal(app.run('init', '--realtime').status, 0);
  assert.ok(!existsSync(join(app.cwd, 'app/api')));
  // Turned off by hand.
  writeFileSync(join(app.cwd, 'app/layout.tsx'), layout.replace(/realtime=.*?\}\}/, 'realtime={false}'));
  const off = app.run('init', '--realtime');
  assert.equal(off.status, 1);
  assert.match(off.stderr, /realtime=\{false\}/);
});

test('a Toaster of Sonner that a file passes on is not joined by another one', (t) => {
  for (const [ui, layout] of [
    ["export { toast, Toaster } from 'sonner';\n", html("import { Toaster } from '../ui';", '<Toaster />')],
    ["export * from 'sonner';\n", html("import { Toaster as Viewport } from '../ui';", '<Viewport />')],
    ['', html("const Toaster = dynamic(() => import('sonner').then((module) => module.Toaster));", '<Toaster />')],
  ]) {
    const app = project(t, layout, { ...secret, 'ui.ts': ui, 'app/page.tsx': emptyPage });
    const result = app.run('init');
    assert.equal(result.status, 1, ui + result.stdout);
    assert.match(result.stderr, /migrate/);
    assert.equal(app.layout(), layout);
    const moved = app.run('migrate');
    assert.equal(moved.status, 0, ui + moved.stdout + moved.stderr);
    assert.match(app.layout(), /<FlashReceiver \/>/);
    assert.equal(app.run('doctor').status, 0, ui);
  }
});

test('the Toaster of pages/_app says nothing about the App Router', (t) => {
  const app = project(t, html('', ''), {
    ...secret,
    'app/page.tsx': emptyPage,
    'pages/_app.tsx':
      "import { Toaster } from 'sonner-ssr';\nexport default ({ Component }) => <><Component /><Toaster /></>;\n",
  });
  assert.equal(app.run('init').status, 0);
  assert.match(app.layout(), /import \{ Toaster \} from 'sonner-ssr\/next'/);
});

test('baseUrl alone also resolves the imports of the project', (t) => {
  const layout = html("import { Toaster } from 'components/ui/sonner';", '<Toaster />');
  const app = project(t, layout, {
    ...secret,
    'tsconfig.json': '{ "compilerOptions": { "baseUrl": "." } }',
    'app/page.tsx': emptyPage,
    'components/ui/sonner.tsx':
      "'use client';\nimport { Toaster as Sonner } from 'sonner';\nexport const Toaster = (props) => <Sonner {...props} />;\n",
  });
  const result = app.run('migrate');
  assert.doesNotMatch(result.stdout, /by hand/);
  assert.match(app.layout(), /<FlashReceiver \/>/);
});

test('the secret is the one that Next.js reads', (t) => {
  const long = 'b'.repeat(40);
  for (const [text, status] of [
    ['SONNER_SSR_SECRET=short # ' + long, 1],
    ['SONNER_SSR_SECRET=' + long + '\nSONNER_SSR_SECRET=short', 1],
    ['SONNER_SSR_SECRET=short\nSONNER_SSR_SECRET=' + long, 0],
    ['SONNER_SSR_SECRET: ' + long, 0],
    ['SONNER_SSR_SECRET="' + long + '" # mine', 0],
    ['SONNER_SSR_SECRET=$OTHER_VERY_LONG_VARIABLE_NAME_THAT_IS_MISSING', 1],
    ['OTHER=' + long + '\nSONNER_SSR_SECRET=${OTHER}', 0],
    ["export SONNER_SSR_SECRET='" + long + "'", 0],
  ]) {
    const app = project(t, nextToaster, { 'app/page.tsx': emptyPage, '.env.local': text + '\n' });
    assert.equal(app.run('doctor').status, status, text);
  }
});

test('a layout with Windows line endings keeps them', (t) => {
  const app = project(t, html('', '').replaceAll('\n', '\r\n'), { ...secret, 'app/page.tsx': emptyPage });
  assert.equal(app.run('init').status, 0);
  assert.doesNotMatch(app.layout(), /[^\r]\n/);
});

test('init and doctor find the receiver inside a component of the project', (t) => {
  const receive = "import { FlashReceiver } from 'sonner-ssr/next';\nexport const Messages = () => <FlashReceiver />;";
  const both =
    "import { Toaster } from 'sonner-ssr';\nimport { FlashReceiver } from 'sonner-ssr/next';\n" +
    'export const Messages = () => <><Toaster /><FlashReceiver /></>;';
  const first = "import { Toaster } from 'sonner-ssr';\nimport { Messages } from '../components/messages';\n";
  const second = "import { Messages } from '../components/messages';\n";
  const passed = "export { FlashReceiver as Messages } from 'sonner-ssr/next';";
  for (const [imports, body, component] of [
    [first, '<Toaster /><Messages />', receive],
    [first, '<Toaster /><Messages />', passed],
    [second, '<Messages />', both],
  ]) {
    const app = project(t, html(imports, body), {
      ...secret,
      'app/page.tsx': emptyPage,
      'components/messages.tsx': component,
    });
    const doctor = app.run('doctor');
    assert.equal(doctor.status, 0, doctor.stdout + doctor.stderr);
    assert.match(doctor.stdout, /Toasters: app\/layout\.tsx:\d+ · receivers: app\/layout\.tsx:\d+/);
    assert.doesNotMatch(doctor.stderr, /shows nothing alone/);
    const before = app.layout();
    assert.equal(app.run('init').status, 0);
    assert.equal(app.layout(), before);
  }
  // Without indentation, a variable inside of a component looks like the start of another one.
  const flat = project(t, html(second, '<Messages />'), {
    ...secret,
    'app/page.tsx': emptyPage,
    'components/messages.tsx':
      "import { Toaster } from 'sonner-ssr/next';\nexport function Messages() {\nconst theme = 'dark';\nreturn <Toaster />;\n}",
  });
  assert.equal(flat.run('doctor').status, 0);
  // One file for both. Each counts where it is mounted.
  const pair = "import { Toaster, FlashReceiver } from '../components/notifications';\n";
  const own =
    "import { Toaster as Sonner } from 'sonner-ssr';\nimport { FlashReceiver as Receiver } from 'sonner-ssr/next';\n";
  for (const component of [
    "export { Toaster } from 'sonner-ssr';\nexport { FlashReceiver } from 'sonner-ssr/next';",
    own + 'export { Sonner as Toaster, Receiver as FlashReceiver };',
    own +
      'const Box = () => <Sonner />;\nexport const Toaster = () => <Box />;\nexport const FlashReceiver = () => <Receiver />;',
  ]) {
    const app = project(t, html(pair, '<Toaster /><FlashReceiver />'), {
      ...secret,
      'app/page.tsx': emptyPage,
      'components/notifications.tsx': component,
    });
    const { status, stdout, stderr } = app.run('doctor');
    assert.equal(status, 0, component + stdout + stderr);
    assert.doesNotMatch(stderr, /duplicate/);
  }
  // The setting goes on the Toaster, not on the receiver next to it.
  const app = project(t, html(first, '<Toaster /><Messages />'), {
    ...secret,
    'app/page.tsx': emptyPage,
    'components/messages.tsx': receive,
  });
  const live = app.run('init', '--realtime');
  assert.equal(live.status, 0, live.stderr);
  assert.match(app.layout(), /<Toaster realtime \/><Messages \/>/);
});

test('doctor and init name a client file with the Toaster of the server', (t) => {
  const provider =
    "'use client';\nimport { Toaster } from 'sonner-ssr/next';\n" +
    'export const Providers = ({ children }) => <>{children}<Toaster /></>;';
  const files = { ...secret, 'app/page.tsx': emptyPage, 'components/providers.tsx': provider };
  const app = project(t, html("import { Providers } from '../components/providers';\n", '<Providers />'), files);
  for (const command of ['doctor', 'init']) {
    const { status, stderr } = app.run(command);
    assert.equal(status, Number(command === 'doctor'), stderr);
    assert.match(stderr, /'use client'.*components\/providers\.tsx/);
  }
  const good = project(t, nextToaster, { ...secret, 'app/page.tsx': emptyPage });
  assert.doesNotMatch(good.run('doctor').stderr, /use client/);
});

test('migrate names the other packages of the workspace that use sonner', (t) => {
  const app = project(
    t,
    html("import { Toaster } from 'sonner';\n", '<Toaster />'),
    {
      'package.json': '{"workspaces":["apps/*","packages/*"]}',
      'packages/ui/package.json': '{"name":"@acme/ui"}',
      'packages/ui/src/save.tsx': "import { toast } from 'sonner';\nexport const save = () => toast('Saved');",
      'packages/ui/node_modules/other/package.json': '{}',
      'packages/ui/node_modules/other/index.js': "import 'sonner';",
      'packages/ok/package.json': '{"name":"@acme/ok"}',
      'packages/ok/index.ts': 'export {};',
    },
    'apps/web',
  );
  const { status, stdout, stderr } = app.run('migrate');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Other packages of this workspace still use sonner[^\n]*packages\/ui\/src\/save\.tsx/);
  assert.doesNotMatch(stdout, /packages\/ok|node_modules\/other/);
  // A project that is its own workspace, with a folder that belongs to a database.
  const alone = project(t, html("import { Toaster } from 'sonner';\n", '<Toaster />'), {
    'pnpm-workspace.yaml': 'onlyBuiltDependencies: []',
    'data/package.json': '{}',
    'data/pg/base.js': '',
  });
  chmodSync(join(alone.cwd, 'data/pg'), 0);
  const result = alone.run('migrate');
  chmodSync(join(alone.cwd, 'data/pg'), 0o700);
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /Other packages/);
});

test('migrate finds an action written in one line', (t) => {
  const app = project(t, page('sonner'), {
    'app/save.tsx':
      "import { toast } from 'sonner';\n" +
      "export const Save = () => <form action={async () => { 'use server'; await toast.success('Saved'); }} />;",
  });
  const { status, stderr } = app.run('migrate');
  assert.equal(status, 1);
  assert.match(stderr, /app\/save\.tsx/);
  // A page about them has the words, not an action.
  for (const page of [
    "'use client';\nimport { toast } from 'sonner';\nexport const Docs = () => <code>{'use server'}</code>;",
    "import { toast } from 'sonner';\nexport const Docs = () => <code>{ 'use server' }</code>;",
  ])
    assert.equal(project(t, html('', ''), { 'app/docs.tsx': page }).run('migrate').status, 0);
});

test('init writes the receiver with the indentation of the layout', (t) => {
  const layout = (more) =>
    'export default function Layout({ children }) {\n  return (\n    <html>\n      <body>\n        {children}\n' +
    more +
    '      </body>\n    </html>\n  );\n}\n';
  const app = project(t, layout(''), { ...secret, 'app/page.tsx': emptyPage });
  assert.equal(app.run('init').status, 0);
  assert.equal(app.layout(), "import { Toaster } from 'sonner-ssr/next';\n" + layout('        <Toaster />\n'));
});

test('doctor warns about a secret that Git keeps', (t) => {
  const line = 'SONNER_SSR_SECRET=' + 'b'.repeat(40) + '\n';
  const app = project(t, nextToaster, { 'app/page.tsx': emptyPage, '.env': line });
  const git = (...args) => assert.equal(spawnSync('git', args, { cwd: app.cwd }).status, 0);
  git('init', '-q');
  assert.doesNotMatch(app.run('doctor').stderr, /Git/);
  const empty = project(t, nextToaster, {
    ...secret,
    'app/page.tsx': emptyPage,
    '.env': 'SONNER_SSR_SECRET=\nOTHER=1\n',
  });
  for (const args of [
    ['init', '-q'],
    ['add', '.env'],
  ])
    spawnSync('git', args, { cwd: empty.cwd });
  assert.doesNotMatch(empty.run('doctor').stderr, /Git/);
  git('add', '.env');
  const { status, stderr, stdout } = app.run('doctor');
  assert.equal(status, 1);
  assert.match(stdout, /To do:\n- .*out of Git.*\.env/);
  assert.match(stderr, /Git.*\.env/);
  assert.doesNotMatch(stderr, /bbbb/);
});
test('doctor ends with Ready, or with what to do', (t) => {
  const ready = project(t, page('sonner-ssr/next'));
  assert.equal(ready.run('init').status, 0);
  assert.match(ready.run('doctor').stdout, /\nReady\.\n$/);
  const missing = project(t, body(''));
  const { status, stdout } = missing.run('doctor');
  assert.equal(status, 1);
  assert.match(stdout, /\nTo do:\n- .*npx sonner-ssr init.*\n- .*SONNER_SSR_SECRET.*\n$/);
  assert.doesNotMatch(stdout, /Ready/);
});
test('doctor calls the Toaster of Next.js a Toaster, and says when a page has two', (t) => {
  const one = project(t, page('sonner-ssr/next'));
  assert.match(one.run('doctor').stdout, /Toasters: app\/layout\.tsx:2 · receivers: app\/layout\.tsx:2/);
  assert.doesNotMatch(one.run('doctor').stderr, /twice/);
  const both = "import { Toaster } from 'sonner-ssr/next';\nimport { Toaster as Mine } from 'sonner-ssr';\n";
  const two = project(t, body('<Toaster />', "import { Toaster } from 'sonner-ssr/next';\n"), {
    'app/page.tsx': "import { Toaster } from 'sonner-ssr';\nexport default () => <Toaster />;",
  }).run('doctor');
  assert.match(two.stderr, /show each toast twice.*layout\.tsx:2/);
  assert.match(two.stdout, /To do:\n- Keep one Toaster on each page.*page\.tsx:2/);
  assert.equal(two.status, 1);
  // In one file they can be the two sides of a condition.
  const either = project(t, body('{wide ? <Toaster /> : <Mine />}', both), secret).run('doctor');
  assert.match(either.stderr, /Check that only one of these shows/);
  assert.match(either.stdout, /Ready\. Check the warnings above\./);
  // One with an id only shows its own toasts.
  const apart = project(t, body('<Toaster /><Mine id="editor" />', both));
  assert.doesNotMatch(apart.run('doctor').stderr, /twice/);
});
test('doctor is not ready while a warning says that nothing shows', (t) => {
  const alone = project(t, body('<FlashReceiver />', "import { FlashReceiver } from 'sonner-ssr/next';\n")).run(
    'doctor',
  );
  assert.match(alone.stdout, /To do:\n- Mount the Toaster of sonner-ssr next to FlashReceiver/);
  const inBrowser = project(t, "'use client';\n" + page('sonner-ssr/next')).run('doctor');
  assert.match(inBrowser.stdout, /To do:\n- Do not import sonner-ssr\/next.*layout\.tsx/);
  assert.deepEqual([alone.status, inBrowser.status], [1, 1]);
});
test('doctor reads a long page in no time', (t) => {
  const row = '<div className="row" data-x={1}><span>Text</span></div>\n';
  const app = project(t, page('sonner-ssr/next'), {
    ...secret,
    'app/page.tsx': 'export default () => <div>\n' + row.repeat(2500) + '</div>;',
  });
  const start = performance.now();
  assert.equal(app.run('doctor').status, 0);
  assert.ok(performance.now() - start < 5000);
});
test('doctor says what a redirect without a message can do', (t) => {
  const app = project(t, page('sonner-ssr/next'), {
    'app/save.ts':
      "'use server';\nimport { redirect } from 'next/navigation';\nexport async function save() {\n  redirect('/');\n}",
  });
  assert.match(app.run('doctor').stdout, /toast\.success\(title, \{ redirect \}\).*app\/save\.ts:4/);
});
test('the first message says why this folder is not enough', (t) => {
  const run = (files) => {
    const cwd = mkdtempSync(join(tmpdir(), 'ssr-none-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(join(cwd, path, '..'), { recursive: true });
      writeFileSync(join(cwd, path), text);
    }
    return spawnSync(process.execPath, [resolve('dist/cli.mjs'), 'init'], { cwd, encoding: 'utf8' }).stderr;
  };
  const deps = (dependencies) => JSON.stringify({ dependencies });
  assert.match(run({}), /No package\.json/);
  assert.match(run({ 'package.json': deps({ next: '16.5.3', react: '19.3.1' }) }), /pages\/_app/);
  assert.match(run({ 'package.json': deps({ react: '19.3.1' }) }), /mount <Toaster \/> from 'sonner-ssr'/);
});
test('init and migrate write the import with the quotes and the semicolons of the project', (t) => {
  const text = body('{children}', 'import "./globals.css"\nimport { Inter } from "next/font/google"\n');
  const app = project(t, text);
  assert.equal(app.run('init', '--realtime').status, 0);
  assert.match(app.layout(), /^import \{ Toaster \} from "sonner-ssr\/next"\nimport/);
  assert.match(file(app, 'sonner.config.ts'), /^import \{ defineConfig \} from "sonner-ssr\/realtime"\n/);
  assert.doesNotMatch(file(app, 'sonner.config.ts'), /;$/m);
  assert.doesNotMatch(file(app, 'app/api/sonner-ssr/realtime/route.ts'), /[';]/);
});
test('init leaves a layout of CommonJS to its author', (t) => {
  const text = body('{children}').replace('export default', 'module.exports =');
  const app = project(t, text);
  const { status, stderr } = app.run('init');
  assert.equal(status, 1);
  assert.match(stderr, /Review this layout manually/);
  assert.equal(app.layout(), text);
});
test('init adds nothing to a .gitignore that already covers the secret', (t) => {
  for (const [rule, changed] of [
    ['.env*', false],
    ['.env*.local', false],
    ['.env.production', true],
  ]) {
    const app = project(t, page('sonner-ssr/next'), { '.gitignore': rule + '\n' });
    assert.equal(app.run('init').status, 0);
    assert.equal(file(app, '.gitignore') !== rule + '\n', changed, rule);
  }
});
test('migrate names the settings that list sonner, and nothing as changed when it stops', (t) => {
  const app = project(t, page('sonner'), {
    'next.config.mjs': "export default {\n  experimental: { optimizePackageImports: ['sonner'] },\n};\n",
    'vitest.config.ts': "export default { resolve: { alias: { 'sonner': './mock.ts' } } };\n",
  });
  assert.match(app.run('migrate').stdout, /still name sonner.*next\.config\.mjs:2.*vitest\.config\.ts:1/i);
  const stopped = project(t, page('sonner'), {
    'app/save.ts': "'use server';\nimport { toast } from 'sonner';\nexport async function save() {\n  toast('x');\n}",
  });
  const { status, stdout, stderr } = stopped.run('migrate');
  assert.equal(status, 1);
  assert.match(stderr, /No files changed/);
  assert.doesNotMatch(stdout, /Update client imports/);
});
