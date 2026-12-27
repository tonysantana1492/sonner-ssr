#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync, appendFileSync, readdirSync, lstatSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { basename, join, dirname, resolve, relative, sep } from 'node:path';

const [command, ...args] = process.argv.slice(2);
if (command === 'web' && args.length === 1 && !args[0].startsWith('-')) {
  // A new directory keeps precompressed siblings in sync without overwriting user files.
  const { mkdirSync } = await import('node:fs');
  const { gzipSync, brotliCompressSync } = await import('node:zlib');
  const js = readFileSync(new URL('./web.js', import.meta.url));
  const files = { 'web.js': js, 'web.js.gz': gzipSync(js, { level: 9 }), 'web.js.br': brotliCompressSync(js) };
  const dir = args[0];
  if (!mkdirSync(dir, { recursive: true })) {
    console.error('Choose a new output directory for the Web Component.');
    process.exit(1);
  }
  for (const [name, data] of Object.entries(files)) {
    const file = join(dir, name);
    writeFileSync(file, data, { flag: 'wx' });
    console.log(file, data.length, 'bytes');
  }
} else if (command === 'mcp') {
  await import('./mcp.mjs');
  process.exitCode = 0;
} else {
  const dry = args.includes('--dry-run');
  const realtime = args.includes('--realtime');
  const read = (file) => (file && existsSync(file) ? readFileSync(file, 'utf8') : '');
  function stop(message) {
    console.error(message);
    process.exit(1);
  }
  if (
    !['init', 'doctor', 'migrate'].includes(command) ||
    args.some((v) => v !== '--dry-run' && v !== '--realtime') ||
    (realtime && command === 'migrate')
  ) {
    console.log(
      'Usage: npx sonner-ssr init [--realtime] | migrate | mcp | doctor [--realtime] [--dry-run] | web <new-directory>',
    );
    process.exit(command === '--help' ? 0 : 1);
  }
  const pkg = JSON.parse(read('package.json') || '{}');
  const own = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const deps = { ...pkg.devDependencies, ...pkg.dependencies };
  const app = ['app', 'src/app'].find(existsSync);
  // Without the App Router there is no message of the server to receive, and migrate only changes the imports.
  const plainReact = command === 'migrate' && !!deps.react && (!app || !deps.next);
  if (!existsSync('package.json')) stop('No package.json in this folder. Run this from the root of your project.');
  if (!deps.next && !plainReact)
    stop(
      "This command sets up the App Router of Next.js. In another React project, install sonner-ssr and mount <Toaster /> from 'sonner-ssr' once. npx sonner-ssr migrate moves a project from Sonner.",
    );
  if (!app && !plainReact)
    stop(
      "No app folder here. Run this from the root of the application. With the Pages Router, mount <Toaster /> from 'sonner-ssr' in pages/_app: only the App Router receives the messages of a server.",
    );
  // In a workspace the lockfile and most packages live in a parent folder.
  const parents = ['.'];
  for (let dir = process.cwd(); dir !== dirname(dir); dir = dirname(dir)) parents.push(dirname(dir));
  const find = (path) => parents.map((dir) => join(dir, path)).find(existsSync) ?? path;
  // Yarn can work without node_modules. This file then knows the version of each package, and yarn add rewrites it.
  function plugged(name) {
    const file = resolve(find('.pnp.cjs'));
    if (!existsSync(file)) return;
    const load = createRequire(import.meta.url);
    delete load.cache[file];
    const project = load(file);
    const { packageDependencies } = project.getPackageInformation(project.findPackageLocator(process.cwd() + '/'));
    return /npm:(\d[\w.-]*)/.exec([packageDependencies.get(name)].flat().at(-1))?.[1];
  }
  const installed = (name) =>
    JSON.parse(read(find('node_modules/' + name + '/package.json')) || '{}').version ?? plugged(name);
  // Only a package with the entries of this version has this file.
  const current = () =>
    existsSync(find('node_modules/sonner-ssr/dist/index.server.js')) ||
    /^(2\.([6-9]|\d\d)|[3-9])\b/.test(plugged('sonner-ssr'));
  for (const [name, major] of [
    ['next', '15 or 16'],
    ['react', 19],
    ['react-dom', 19],
  ]) {
    const version = installed(name) || deps[name];
    if (name === 'next' && plainReact) continue;
    if (!version || !new RegExp('^[~^]?(' + String(major).replace(' or ', '|') + ')[.]').test(version))
      stop('Check compatibility: expected ' + name + ' ' + major + '.x');
  }
  // Usually app/layout. With a language in the address it can be app/[locale]/layout, the only one with a body.
  const root = app && ['tsx', 'jsx', 'js', 'ts'].map((ext) => join(app, 'layout.' + ext)).find(existsSync);
  const bodies =
    !app || read(root).includes('</body>')
      ? []
      : scan(app).filter((file) => /[\\/]layout\.[jt]sx?$/.test(file) && read(file).includes('</body>'));
  const layout = bodies.length === 1 ? bodies[0] : root;
  // What migrate leaves to its author. The imports of the project change anyway.
  let manual = '';
  function review(message) {
    if (command !== 'migrate') stop(message);
    manual = message;
  }
  if (!layout && !bodies.length && !plainReact) review('No shared layout found. Review route group layouts manually.');
  const managers = { pnpm: 'pnpm-lock.yaml', yarn: 'yarn.lock', bun: 'bun.lock', npm: 'package-lock.json' };
  const manager =
    pkg.packageManager?.split('@')[0] ||
    parents
      .map((dir) =>
        existsSync(join(dir, 'bun.lockb'))
          ? 'bun'
          : Object.keys(managers).find((m) => existsSync(join(dir, managers[m]))),
      )
      .find(Boolean) ||
    'npm';
  if (!Object.hasOwn(managers, manager)) stop('Unsupported package manager');
  /** The files of code. With `whole`, those of the other packages of a workspace. */
  function scan(dir, files = [], names = /\.[cm]?[jt]sx?$/, whole = false) {
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      // A workspace can hold the folder of a database that only its own user reads.
      if (!whole) throw error;
    }
    for (const item of entries) {
      const file = join(dir, item.name);
      // A folder with its own package.json is another project.
      if (
        item.isDirectory() &&
        !/^(\.(?!storybook$).*|node_modules)$/.test(item.name) &&
        // Generated in the root of the project. Deeper, such as in app/public, it is a folder of its own code.
        !(
          (whole ? existsSync(join(dir, 'package.json')) : dir === '.') &&
          /^(dist|build|out|coverage|public)$/.test(item.name)
        ) &&
        (whole ? resolve(file) !== process.cwd() : !existsSync(join(file, 'package.json')))
      )
        scan(file, files, names, whole);
      // A larger one is generated.
      if (item.isFile() && names.test(file) && lstatSync(file).size < 262144) files.push(file);
    }
    return files;
  }
  const files = plainReact ? [] : scan(app);
  // What 2.5 called it, and what it is called now.
  const oldEntries = {
    ...Object.fromEntries(
      ['actions', 'center', 'client', 'core', 'inbox/react', 'json/client', 'live/client', 'realtime/client']
        .concat('smart', 'sonner')
        .map((entry) => [entry, 'sonner-ssr']),
    ),
    'json/next': 'sonner-ssr/next',
    studio: 'sonner-ssr/next',
    'json/server': 'sonner-ssr/server',
    'live/server': 'sonner-ssr/realtime',
    'realtime/server': 'sonner-ssr/realtime',
    designer: 'sonner-ssr/json',
    flow: 'sonner-ssr/json',
    theme: 'sonner-ssr/json',
    'channels/aws': 'sonner-ssr/channels',
    'agent/server': 'sonner-ssr/agent',
    'presets.css': '',
  };
  const oldNames = {
    Notifications: 'Toaster',
    FlashToaster: 'Toaster',
    FlashViewport: 'Toaster',
    JsonHost: 'Toaster',
    RealtimeToaster: 'Toaster',
    RealtimeNotifications: 'Toaster',
    SonnerReceiver: 'FlashReceiver',
    sonnerAdapter: 'FlashReceiver',
    showNotification: 'toast.send',
    toastChannel: 'toast.send',
  };
  const outdated = new Set();
  for (const file of scan('.')) {
    const code = read(file);
    for (const [, entry] of code.matchAll(/(?:\bfrom|\bimport|\()\s*\(?\s*['"]sonner-ssr\/([^'"]+)['"]/g))
      if (Object.hasOwn(oldEntries, entry))
        outdated.add(
          `${file}: sonner-ssr/${entry} is ${oldEntries[entry] ? 'now ' + oldEntries[entry] : 'no longer needed'}`,
        );
    for (const [, members] of code.matchAll(/\{([^}]+)\}\s*from\s*['"]sonner-ssr(?:\/[^'"]+)?['"]/g))
      for (const member of members.split(',')) {
        const [name] = member.trim().split(/\s+as\s+/);
        if (Object.hasOwn(oldNames, name)) outdated.add(`${file}: ${name} is now ${oldNames[name]}`);
      }
  }
  for (const line of outdated) console.log(line);
  if (outdated.size && command !== 'doctor') stop('No files changed. Update the imports above first.');
  const migrations = new Map();
  const content = (file) => migrations.get(file) ?? read(file);
  // Blank the comments and keep every position. A string can hold // or /*, and so can an address in the text of the page.
  const plain = (code) =>
    code.replace(/(['"])(?:\\.|(?!\1)[^\\\n])*\1|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, (hit, quote) =>
      quote ? hit : hit.replace(/[^\n]/g, ' '),
    );
  const parsed = (file) => plain(content(file));
  // The paths of TypeScript, such as { '@acme/ui/*': ['../../packages/ui/src/*'] }.
  const aliases = [];
  for (const file of ['tsconfig.json', 'jsconfig.json'].filter(existsSync)) {
    try {
      const { baseUrl, paths = {} } = JSON.parse(plain(read(file)).replace(/,(\s*[}\]])/g, '$1')).compilerOptions;
      for (const [name, targets] of Object.entries(paths))
        aliases.push([name.split('*'), targets.map((target) => resolve(baseUrl ?? '.', target))]);
      if (baseUrl) aliases.push([['', ''], [resolve(baseUrl, '*')]]);
    } catch {
      // A file that extends another one, or that we cannot read, adds no paths.
    }
  }
  const ends = ['.tsx', '.jsx', '.ts', '.js', '/index.tsx', '/index.jsx', '/index.ts', '/index.js', ''];
  // Follow './x', the usual '@/x', a path of TypeScript or another package of the workspace to its file.
  function source(file, from) {
    const bases = from.startsWith('.')
      ? [resolve(dirname(file), from)]
      : /^[@~]\//.test(from)
        ? ['', 'src'].map((dir) => resolve(dir, from.slice(2)))
        : [];
    for (const [[head, tail], targets] of aliases)
      if (tail === undefined ? from === head : from.startsWith(head) && from.endsWith(tail))
        for (const target of targets)
          bases.push(target.replace('*', () => from.slice(head.length, from.length - (tail?.length ?? 0))));
    const found = bases
      .flatMap((base) => ends.map((end) => base + end))
      .map((path) => relative('', path))
      .find((path) => existsSync(path) && !lstatSync(path).isDirectory());
    if (found || from.startsWith('.')) return found;
    try {
      const path = createRequire(resolve(file)).resolve(from);
      // What the project installs is not its own code.
      if (/\.[cm]?[jt]sx?$/.test(path) && !/[\\/]node_modules[\\/]/.test(path)) return relative('', path);
    } catch {
      // Not a package that this project can load.
    }
  }
  /** The opening tags of a component: where the name ends, its own properties without their values, and what it spreads. */
  function tags(code, local, first = false) {
    const found = [];
    for (const hit of code.matchAll(new RegExp('<' + local.replace(/[$.]/g, '\\$&') + '(?=[\\s/>])', 'g'))) {
      const at = hit.index + hit[0].length;
      let depth = 0,
        raw = '',
        own = '';
      // A value can hold > in a comparison, in a text or in another element.
      for (const [part] of code.slice(at).matchAll(/(['"])(?:\\.|(?!\1)[^\\\n])*\1|`(?:\\.|[^`\\])*`|[\s\S]/g)) {
        if (part === '{') depth++;
        if (!depth && part === '>') break;
        raw += part;
        if (!depth) own += part.length > 1 ? '""' : part;
        else if (depth === 1 && part.length === 1) own += part;
        if (part === '}') depth--;
      }
      const spread = /\{\s*\.\.\.[^}]*\}/.test(own);
      const off = /\srealtime\s*=\s*\{\s*false\s*\}/.test(raw);
      // An address of its own: realtime={{ url: '/api/notifications' }}
      const url = /\srealtime\s*=\s*\{\s*\{[^}]*\burl\b(?:\s*:\s*(['"`])(\/[^'"`$?#]*)\1)?/.exec(raw);
      const realtime = !off && /\srealtime(?=[\s=/]|$)/.test(own.replace(/\{[^}]*\}/g, ' {} '));
      const named = /\sid\s*=/.test(own);
      found.push({ at, spread, realtime, off, named, url: url && (url[2] ?? 'another address') });
      if (first) break;
    }
    return found;
  }
  const external = [],
    rejecting = [],
    calls = [];
  // sonner-ssr has every name of Sonner, so only the package name changes. The wrapper of shadcn/ui, hooks
  // and tests live outside the app folder. On the server the toast is another one, with its own import.
  if (command === 'migrate') {
    // Files of actions, components with an action inside that import the toast, and the helpers that they call.
    const server = new Set(),
      near = new Set();
    // The browser can be the only one that calls the toast of such a file, so its author decides.
    const mark = (file) => {
      if (!file || near.has(file) || /^\s*['"]use client['"]/.test(parsed(file))) return;
      near.add(file);
      for (const [, type, from] of parsed(file).matchAll(
        /\b(?:import|export)\s*(type\s+[\w{*])?[^'";]*?\bfrom\s*['"]([^'"]+)['"]/g,
      ))
        if (!type) mark(source(file, from));
    };
    for (const file of scan('.')) {
      const code = parsed(file);
      if (/^\s*['"]use server['"]/.test(code)) {
        server.add(file);
        mark(file);
      } else if (
        // The words alone, as in <code>{'use server'}</code>, are not an action.
        !/^\s*['"]use client['"]/.test(code) &&
        /(?:^|\{)\s*['"]use server['"](?!\s*\})/m.test(code) &&
        /\{[^}]*\btoast\b[^}]*\}\s*from\s*['"]sonner['"]/.test(code)
      )
        server.add(file);
      for (const hit of code.matchAll(/(?:\bawait|\breturn|=>)\s*toast\.promise\s*\(/g))
        rejecting.push(file + ':' + code.slice(0, hit.index).split('\n').length);
    }
    for (const file of scan('.')) {
      const code = read(file);
      // Tests name it too, as in vi.mock<typeof import('sonner')>('sonner'), so the second pass finds the inner one.
      const names =
        /(\bfrom\s*|\bimport\s*\(?\s*|\bmodule\s+|\b(?:require|(?:un|do|dont|setUp)?mock|\w+(?:Actual|Mock))(?:<[^;]*?>)?\s*\(\s*)(['"])sonner\2/gi;
      const updated = code
        .replace(/^[ \t]*import\s*['"]sonner\/dist\/styles\.css['"];?[ \t]*\r?\n?/gm, '')
        .replace(names, '$1$2sonner-ssr$2')
        .replace(names, '$1$2sonner-ssr$2');
      if (updated === code) continue;
      if (server.has(file)) external.push(file);
      else migrations.set(file, updated);
      if (!server.has(file) && near.has(file)) calls.push(file);
    }
  }
  // Styles and texts with code, or a way to load it that this command does not know.
  const left = [];
  if (command === 'migrate')
    for (const file of scan('.', [], /\.([cm]?[jt]sx?|mdx?|s?css|vue|svelte|astro)$/)) {
      const code = content(file);
      for (const hit of code.matchAll(/(?:\bfrom|\bimport|\bmodule|\()\s*\(?\s*['"]sonner(?:\/[^'"]*)?['"]/g))
        left.push(file + ':' + code.slice(0, hit.index).split('\n').length);
    }
  // A list of packages or an alias names it without an import.
  if (command === 'migrate')
    for (const file of scan('.', [], /(?:\.config\.[cm]?[jt]s|[jt]sconfig[\w.-]*\.json|[\\/]main\.[cm]?[jt]s)$/)) {
      const code = plain(content(file));
      for (const hit of code.matchAll(/['"]sonner(?:\/[^'"]*)?['"]/g)) {
        const at = file + ':' + code.slice(0, hit.index).split('\n').length;
        if (!left.includes(at)) left.push(at);
      }
    }
  // They keep the Toaster that this project no longer has.
  const workspace =
    command === 'migrate' &&
    parents.find(
      (dir) => existsSync(join(dir, 'pnpm-workspace.yaml')) || /"workspaces"\s*:/.test(read(join(dir, 'package.json'))),
    );
  const mine = new Set(workspace ? scan('.').map((file) => resolve(file)) : []);
  const neighbours = !workspace
    ? []
    : scan(workspace, [], undefined, true).filter((file) => {
        if (mine.has(resolve(file))) return false;
        try {
          const code = read(file);
          return code.includes('sonner') && /(?:\bfrom|\bimport|\()\s*\(?\s*['"]sonner['"]/.test(plain(code));
        } catch {
          return false;
        }
      });
  if (external.length)
    stop(
      'No files changed. Server Actions send toasts with sonner-ssr/server. Change the import from sonner in ' +
        external.join(', '),
    );
  if (calls.length)
    console.log(
      'A Server Action imports these. If it calls their toast, use the one of sonner-ssr/server there:',
      ...calls,
    );
  if (rejecting.length)
    console.log('Review toast.promise. It returns the result, and rejects when the operation fails:', ...rejecting);
  if (left.length) console.log('These still name sonner. Review them before you uninstall it:', ...left.sort());
  if (neighbours.length)
    console.log(
      'Other packages of this workspace still use sonner. What this app shows of them needs sonner-ssr too:',
      ...neighbours.map((file) => relative('', file)).slice(0, 20),
      ...(neighbours.length > 20 ? ['and ' + (neighbours.length - 20) + ' more'] : []),
    );
  const target = 'sonner-ssr@' + own.version;
  const needsInstall = !deps['sonner-ssr'] || !current();
  function install() {
    const result = spawnSync(manager, [manager === 'npm' ? 'install' : 'add', target], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (result.status !== 0 || !current())
      stop('The installed package does not have the entries of this version. Check the registry version.');
  }
  if (plainReact) {
    for (const file of migrations.keys()) console.log('Update client imports:', file);
    if (needsInstall) console.log(manager, manager === 'npm' ? 'install' : 'add', target);
    if (!dry) {
      if (needsInstall) install();
      for (const [file, code] of migrations) writeFileSync(file, code);
      console.log('Ready. Your Toaster stays where it is.');
    }
    process.exit(0);
  }
  const ours = /^sonner(-ssr(\/next)?)?$/;
  const parts = ['Toaster', 'FlashReceiver'];
  /** The local names of a file, and where each one comes from. */
  function imports(code) {
    const found = [];
    for (const [, clause, from] of code.matchAll(
      /\bimport\s*(?!type\s+[\w{*])([\w$*{][^'";]*?)\s*from\s*['"]([^'"]+)['"]/g,
    )) {
      const [, first, members = ''] = clause.match(/^([^{]*)(?:\{([^}]*)\})?/);
      const main = first.replace(/,\s*$/, '').trim();
      const space = /^\*\s*as\s+([\w$]+)$/.exec(main)?.[1];
      if (space) for (const name of parts) found.push({ name, local: space + '.' + name, from });
      if (/^[\w$]+$/.test(main)) found.push({ name: 'default', local: main, from });
      for (const member of members.split(',')) {
        const [name, local = name] = member.trim().split(/\s+as\s+/);
        if (name && !/^type\s/.test(name)) found.push({ name, local, from });
      }
    }
    // const Toaster = dynamic(() => import('sonner-ssr').then((module) => module.Toaster))
    for (const [, local, from, rest] of code.matchAll(
      /\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:[\w$]+\.)?(?:dynamic|lazy)\b[^;]*?\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)([^;\n]*)/g,
    ))
      found.push({
        // The package has no default export, so whatever this loads from it is drawn as one of them.
        name: ours.test(from)
          ? /\bFlashReceiver\b/.test(rest)
            ? 'FlashReceiver'
            : 'Toaster'
          : (/\.(?!then\b)([\w$]+)/.exec(rest)?.[1] ?? 'default'),
        local,
        from,
      });
    // const Notifications = Toaster
    for (const [, local, name] of code.matchAll(/\b(?:const|let|var)\s+([\w$]+)\s*=\s*([\w$]+)\s*(?:;|$)/gm)) {
      const same = found.find((item) => item.local === name);
      if (same) found.push({ ...same, local });
    }
    return found;
  }
  // <Toaster />, or createElement(Toaster).
  const mounted = (code, local) =>
    new RegExp('(?:<|\\bcreateElement\\s*\\(\\s*)' + local.replace(/[$.]/g, '\\$&') + '(?=[\\s/>,)])').test(code);
  /** The file that defines a name, through the index files on the way. */
  function origin(file, name, seen = new Set()) {
    if (!file || seen.has(file)) return;
    seen.add(file);
    const code = parsed(file);
    for (const [, members, from] of code.matchAll(/\bexport\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g))
      for (const member of members.split(',')) {
        const [inner, outer = inner] = member.trim().split(/\s+as\s+/);
        if (outer === name) return ours.test(from) ? file : origin(source(file, from), inner, seen);
      }
    if (name === 'default' || new RegExp('\\bexport\\b[^;=(]*\\b' + name.replaceAll('$', '\\$') + '\\b').test(code))
      return file;
    for (const [, from] of code.matchAll(/\bexport\s*\*\s*from\s*['"]([^'"]+)['"]/g)) {
      const found = ours.test(from) && parts.includes(name) ? file : origin(source(file, from), name, seen);
      if (found) return found;
    }
  }
  const named = (code, name) => new RegExp('(?<![\\w$])' + name.replace(/[$.]/g, '\\$&') + '(?![\\w$])').test(code);
  /** The inner names that a list of exports gives a component. All of them when the file does not know that name. */
  const given = (code, members, component) =>
    members
      .split(',')
      .map((member) => member.trim().split(/\s+as\s+/))
      .filter(([inner, outer = inner]) => !component || outer === component || !named(code, component))
      .map(([inner]) => inner);
  /** The package whose Toaster a file only passes on, as in export { Toaster } from 'x' and export * from 'x'. */
  function passedOn(code, name, part = 'Toaster') {
    for (const [, members, from] of code.matchAll(/\bexport\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g))
      if (ours.test(from) && given(code, members, name).includes(part)) return from;
    if (name === part && !new RegExp(String.raw`\b(?:function|class|const|let|var)\s+${part}\b`).test(code))
      return /\bexport\s*\*\s*from\s*['"](sonner(?:-ssr(?:\/next)?)?)['"]/.exec(code)?.[1];
  }
  /** The code of one component of a file, with the others of the file that it names. All of it when it is not found. */
  function body(code, component) {
    const starts = [
      ...code.matchAll(
        /^(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+)/gm,
      ),
    ];
    const blocks = new Map(starts.map((hit, i) => [hit[1], code.slice(hit.index, starts[i + 1]?.index)]));
    if (!blocks.has(component)) return code;
    const used = new Set([component]);
    for (const name of used) for (const other of blocks.keys()) if (named(blocks.get(name), other)) used.add(other);
    const own = Array.from(used, (name) => blocks.get(name)).join('\n');
    // In code without indentation a variable of the component looks like the next one, and cuts it.
    return own.split('{').length === own.split('}').length ? own : code;
  }
  /** Where a component of the project gets the Toaster or the receiver that it mounts: 'next', 'browser' or 'sonner'. */
  const reached = new Set();
  function renders(file, component, part = 'Toaster', seen = new Set()) {
    if (!file || seen.has(file)) return;
    seen.add(file);
    reached.add(file);
    const code = parsed(file);
    const passed = passedOn(code, component, part);
    if (passed === 'sonner') return external.push(file) && 'sonner';
    if (passed) return passed === 'sonner-ssr' ? 'browser' : 'next';
    const own = body(code, component);
    const exported = Array.from(code.matchAll(/\bexport\s*\{([^}]*)\}(?!\s*from\b)/g), ([, members]) =>
      given(code, members, component),
    ).flat();
    for (const { name, local, from } of imports(code)) {
      if (!mounted(own, local) && !exported.includes(local)) continue;
      if (name === part && from === 'sonner-ssr/next') return 'next';
      if (name === part && from === 'sonner-ssr') return 'browser';
      if (name === part && from === 'sonner') return external.push(file) && 'sonner';
      const found = renders(origin(source(file, from), name), name, part, seen);
      if (found) return found;
    }
  }
  const receivers = [],
    deliveryAdapters = [],
    toasters = [],
    // Every Toaster, of the browser and of sonner-ssr/next.
    viewports = [],
    // The ones with an id only show their own toasts.
    apart = new Set(),
    legacy = [],
    redirects = [],
    unknown = [],
    bare = new Set();
  for (const file of files) {
    const code = parsed(file);
    if (/\b(?:from|import\s*\()\s*['"]sonner['"]/.test(code)) external.push(file);
    // Classify the JSX binding, including aliases, rather than inferring it from unrelated imports.
    const mounts = new Map([
      ['Toaster', [toasters, viewports]],
      ['FlashReceiver', [receivers]],
      ['ToasterServerRegister', [legacy]],
    ]);
    const known = imports(code);
    // An example in a text names a component that this file does not have.
    for (const name of parts)
      if (
        !known.some(({ local }) => local === name) &&
        !new RegExp('\\b(?:function|class|const|let|var)\\s+' + name + '\\b').test(code)
      )
        mounts.delete(name);
    for (const { name, local, from } of known) {
      const ours = /^sonner-ssr(\/next)?$/.exec(from);
      if (ours && name === 'Toaster') mounts.set(local, [ours[1] ? receivers : toasters, viewports]);
      else if (ours && name === 'FlashReceiver') mounts.set(local, [ours[1] ? receivers : deliveryAdapters]);
      else if (from !== 'sonner' && mounted(code, local)) {
        const inner = origin(source(file, from), name);
        const kind = renders(inner, name),
          receiver = renders(inner, name, 'FlashReceiver');
        const buckets = [
          kind && kind !== 'next' && toasters,
          (kind === 'next' || receiver === 'next') && receivers,
          receiver === 'browser' && deliveryAdapters,
          kind && viewports,
        ].filter(Boolean);
        if (buckets.length) mounts.set(local, buckets);
        // A Toaster of another library does not show our messages.
        else if (local === 'Toaster' && (inner || !/^[@~#.]/.test(from))) mounts.delete(local);
        else if (local === 'Toaster') unknown.push(from + ' in ' + file);
      }
    }
    for (const hit of code.matchAll(
      /(?:<|\bcreateElement\s*\(\s*)([A-Za-z_$][\w$.]*)(?=[\s/>,)])|self\.__toasts\b|\bredirect\s*\(/g,
    )) {
      const buckets = hit[1] ? mounts.get(hit[1]) : [hit[0].startsWith('redirect') ? redirects : legacy];
      if (!buckets) continue;
      const path = file + ':' + code.slice(0, hit.index).split('\n').length;
      for (const bucket of buckets) bucket.push(path);
      if (hit[1] === 'FlashReceiver') bare.add(path);
      if (buckets.includes(viewports) && hit[0][0] === '<' && tags(code.slice(hit.index), hit[1], true)[0]?.named)
        apart.add(path);
    }
  }
  // What another component mounts counts where that component is used.
  for (const list of [receivers, toasters, deliveryAdapters, viewports])
    list.splice(0, list.length, ...list.filter((path) => !reached.has(path.replace(/:\d+$/, ''))));
  // An explicit delivery adapter can coexist with a server receiver (for example in an unused recipe).
  // If it is the only integration, do not silently install a competing receiver.
  if (deliveryAdapters.length) {
    console.log('Client delivery adapters:', ...deliveryAdapters);
    if (!receivers.length) receivers.push(...deliveryAdapters);
  }
  // Each page shows its own layouts, so what counts is what one page mounts. A component that no page seems to use counts in all.
  const holder = (path) => path.replace(/:\d+$/, '');
  const isPage = /[\\/]page\.[jt]sx?$/,
    isLayout = /[\\/](?:layout|template)\.[jt]sx?$/;
  const wraps = (file, end) => isLayout.test(file) && end.startsWith(dirname(file) + sep);
  const layouts = files.filter((file) => isLayout.test(file));
  const pages = files.filter((file) => isPage.test(file));
  // Before the first page there are only layouts.
  if (!pages.length) pages.push(...layouts.filter((file) => !layouts.some((x) => x !== file && wraps(file, x))));
  const on = (page, list) =>
    list.filter((path) => {
      const file = holder(path);
      return file === page || wraps(file, page) || !(isPage.test(file) || isLayout.test(file));
    });
  const doubled = [
    ...new Set(
      pages
        .map((page) => on(page, receivers))
        .filter((x) => x.length > 1)
        .flat(),
    ),
  ];
  const twice = new Set(
    pages
      .map((page) =>
        on(page, viewports).filter(
          (path) => !apart.has(path) && (isPage.test(holder(path)) || isLayout.test(holder(path))),
        ),
      )
      .filter((x) => x.length > 1)
      .flat(),
  );
  // Two in one file can be the two sides of a condition.
  const sure = [...twice].filter((path) =>
    pages.some((page) => {
      const shown = on(page, [...twice]);
      return shown.includes(path) && shown.some((other) => holder(other) !== holder(path));
    }),
  );
  const silent = pages.filter((page) => !on(page, receivers).length);
  const depth = (file) => (isPage.test(file) ? 99 : isLayout.test(file) ? file.split(sep).length : 0);
  // Where a receiver goes: next to the Toaster that covers the most.
  const lacking = [
    ...new Set(
      silent.flatMap((page) =>
        on(page, toasters)
          .sort((a, b) => depth(holder(a)) - depth(holder(b)))
          .slice(0, 1),
      ),
    ),
  ];
  const page = layout ? content(layout) : '';
  // Quotes and semicolons as in the imports of the layout, or of the other files.
  const [, quote, end] =
    [page, ...files.map(content)]
      .map((code) => /^import\b[^;'"]*(['"])[^'"]+['"](;?)[ \t]*\r?$/m.exec(code))
      .find(Boolean) ?? [];
  const styled = (code) => {
    const quoted = quote === '"' ? code.replaceAll("'", '"') : code;
    return end === '' ? quoted.replace(/;$/gm, '') : quoted;
  };
  // The files of next dev, in its order and with its syntax: the last line of a file wins, and $NAME is another variable.
  const variables = Object.assign(
    {},
    ...['.env', '.env.development', '.env.local', '.env.development.local'].map((file) =>
      Object.fromEntries(
        Array.from(
          read(file).matchAll(
            /^\s*(?:export\s+)?([\w.-]+)(?:\s*=\s*?|:\s+?)(\s*'(?:\\'|[^'])*'|\s*"(?:\\"|[^"])*"|\s*`(?:\\`|[^`])*`|[^#\r\n]+)?/gm,
          ),
          ([, name, value = '']) => [name, value.trim().replace(/^(['"`])([\s\S]*)\1$/, '$2')],
        ),
      ),
    ),
    process.env,
  );
  const expand = (value, level = 0) =>
    value?.replace(/(\\?)\$(?:\{([\w]+)(?::?-([^}]*))?\}|(\w+))/g, (hit, escaped, braced, other = '', simple) =>
      escaped ? hit.slice(1) : level > 9 ? '' : expand(variables[braced ?? simple] || other, level + 1),
    );
  const key = expand(variables.SONNER_SSR_SECRET);
  const valid = key !== undefined && Buffer.byteLength(key) >= 32;
  const version = installed('sonner-ssr');
  console.log('Next.js App Router ·', manager, '·', layout ?? bodies.join(' '));
  console.log(
    'sonner-ssr',
    version ?? 'missing',
    '· secret',
    valid ? 'configured' : key === undefined ? 'missing' : 'too short',
  );
  console.log('Toasters:', ...viewports, '· receivers:', ...receivers);
  if (redirects.length)
    console.log(
      'These redirects can bring a message to the next page with toast.success(title, { redirect }):',
      ...redirects,
    );
  if (legacy.length) console.log('Review legacy bootstrap:', ...legacy);
  const alone = receivers.length > 0 && !toasters.length && receivers.every((path) => bare.has(path));
  if (alone)
    console.warn(
      'FlashReceiver shows nothing alone. Mount Toaster from sonner-ssr too, or only the one from sonner-ssr/next.',
    );
  if (doubled.length) console.warn('Possible duplicate receivers:', ...doubled);
  if (sure.length) console.warn('These show each toast twice. Keep one Toaster on each page:', ...sure);
  else if (twice.size)
    console.warn('Check that only one of these shows at a time, or each toast shows twice:', ...twice);
  const inBrowser = scan('.').filter(
    (file) =>
      /^\s*['"]use client['"]/.test(parsed(file)) &&
      imports(parsed(file)).some(({ name, from }) => from === 'sonner-ssr/next' && parts.includes(name)),
  );
  if (inBrowser.length)
    console.warn(
      "Files with 'use client' cannot run what sonner-ssr/next does on the server:",
      ...inBrowser,
      '· Use Toaster from sonner-ssr there, and FlashReceiver from sonner-ssr/next in the layout.',
    );
  const tracked =
    command !== 'doctor'
      ? []
      : ['', '.local', '.development', '.development.local', '.production', '.production.local']
          .map((end) => '.env' + end)
          .filter(
            (file) =>
              /^\s*(?:export\s+)?SONNER_SSR_SECRET[ \t]*[=:][ \t]*['"`]?[^\s'"`$#]/m.test(read(file)) &&
              spawnSync('git', ['ls-files', '--error-unmatch', file]).status === 0,
          );
  if (tracked.length)
    console.warn('Git keeps SONNER_SSR_SECRET in', ...tracked, '· Move it to .env.local and use a new one.');
  if (command === 'doctor' && receivers.length && silent.length)
    console.warn('These pages do not show the messages of the server:', ...silent.slice(0, 9));
  if (unknown.length)
    stop(
      'Cannot find the file behind the Toaster of ' +
        unknown.join(', ') +
        '. Check that it renders the Toaster of sonner-ssr, and import it by a path that this project resolves.',
    );
  // The rest of the project is already moved at this point.
  if (command === 'migrate' && external.length)
    stop(
      'No files changed. Outside this project, change the import of sonner to sonner-ssr first in ' +
        [...new Set(external)].join(', '),
    );
  if (external.length)
    stop(
      'Run npx sonner-ssr migrate to move this project from Sonner. It is still used in ' +
        [...new Set(external)].join(', '),
    );
  const roots = layout ? [layout] : bodies;
  const extension = roots.some((file) => /\.tsx?$/.test(file)) ? 'ts' : 'js';
  const routeBase = join(app, 'api', 'sonner-ssr', 'realtime', 'route');
  const selectFile = (base) =>
    ['ts', 'js', 'mjs', 'tsx', 'jsx'].map((ext) => base + '.' + ext).find(existsSync) ?? base + '.' + extension;
  let route = selectFile(routeBase);
  const config = selectFile('sonner.config');
  const stub = 'TODO: return a trusted user from your session';
  const configured =
    read(config).includes('defineConfig') &&
    !/auth\s*\([^)]*\)\s*\{\s*(?:\/\/[^\n]*\n\s*)?return null;?\s*\}/.test(read(config));
  let address;
  /** Whether the Toaster of a file has `realtime`, there or in the wrapper that it mounts. */
  function connected(file, seen = new Set()) {
    if (!file || seen.has(file)) return false;
    seen.add(file);
    const code = parsed(file);
    return imports(code).some(({ name, local, from }) => {
      if (!mounted(code, local)) return false;
      const ours = name === 'Toaster' && /^sonner-ssr(\/next)?$/.test(from);
      const inner = ours ? undefined : origin(source(file, from), name);
      if (!ours && !renders(inner, name)) return false;
      const tag = tags(code, local).find((x) => x.realtime);
      if (!tag || !(ours || passes(inner, name))) return connected(inner, seen);
      address ??= tag.url;
      return true;
    });
  }
  /** Whether a component gives its properties to the Toaster that it mounts. */
  function passes(file, component, seen = new Set()) {
    if (!file || seen.has(file)) return false;
    seen.add(file);
    const code = parsed(file);
    if (passedOn(code, component)) return true;
    return imports(code).some(({ name, local, from }) => {
      if (!tags(code, local).some((tag) => tag.spread)) return false;
      return name === 'Toaster' && from.startsWith('sonner-ssr')
        ? true
        : passes(origin(source(file, from), name), name, seen);
    });
  }
  const hasReceiver = roots.length > 0 && roots.every((file) => connected(file));
  if (address)
    route =
      files.find(
        (file) =>
          /^route\.[cm]?[jt]sx?$/.test(basename(file)) &&
          // The folders in parentheses are not part of the address.
          '/' +
            relative(app, dirname(file))
              .split(sep)
              .filter((part) => !/^\(.*\)$/.test(part))
              .join('/') ===
            address,
      ) ?? address;
  // Another server or a configuration elsewhere answers there, which this command cannot check.
  const outside = !!address && !read(route).includes('sonner.config');
  const hasRoute = read(route).includes('GET');
  const checkRealtime = realtime || hasReceiver || existsSync(route);
  if (command === 'doctor' && checkRealtime) {
    console.log('Realtime package:', current() ? 'available' : 'missing');
    console.log('Realtime receiver:', hasReceiver ? 'detected' : 'missing', layout);
    console.log('Realtime endpoint:', outside ? 'yours' : hasRoute ? 'detected' : 'missing', route);
    if (!outside)
      console.log('Realtime session:', configured ? 'check your auth callback' : 'connect your session in ' + config);
    if (!outside && !read(config).includes('broker'))
      console.warn('Memory delivery works in one runtime. Use a shared broker for multiple workers or replicas.');
    console.log(
      'Realtime hosting: serve the site over HTTP/2 or newer. With HTTP/1.1 a browser opens six connections per site across all tabs.',
    );
  }
  if (command === 'doctor') {
    const steps = [
      needsInstall && `Install this version: ${manager} ${manager === 'npm' ? 'install' : 'add'} ${target}`,
      outdated.size > 0 && 'Change the old names above.',
      legacy.length > 0 && 'Remove the bootstrap of version 1: ' + legacy.join(', '),
      !receivers.length &&
        'No page shows the messages of your server. Run npx sonner-ssr init, or mount Toaster from sonner-ssr/next in a shared layout.',
      doubled.length > 0 && 'Keep one receiver on each page: ' + doubled.join(', '),
      sure.length > 0 && 'Keep one Toaster on each page: ' + sure.join(', '),
      alone && 'Mount the Toaster of sonner-ssr next to FlashReceiver.',
      inBrowser.length > 0 && 'Do not import sonner-ssr/next where it says use client: ' + inBrowser.join(', '),
      tracked.length > 0 && 'Take the secret out of Git, and use a new one: ' + tracked.join(', '),
      !valid &&
        (key === undefined
          ? 'Set SONNER_SSR_SECRET. npx sonner-ssr init writes a random one in .env.local.'
          : 'Use a SONNER_SSR_SECRET of at least 32 bytes.'),
      checkRealtime &&
        !hasReceiver &&
        'Add realtime to the Toaster of the layout. npx sonner-ssr init --realtime does it.',
      checkRealtime && !outside && !hasRoute && 'Create ' + route + '. npx sonner-ssr init --realtime does it.',
      checkRealtime && !outside && !configured && 'Return the user of your session in auth, in ' + config + '.',
    ].filter(Boolean);
    const doubts = twice.size > 0 || (receivers.length > 0 && silent.length > 0);
    console.log(steps.length ? '\nTo do:' : doubts ? '\nReady. Check the warnings above.' : '\nReady.');
    for (const step of steps) console.log('- ' + step);
    process.exitCode = Number(steps.length > 0);
  } else {
    if (
      legacy.length ||
      (version?.startsWith('1.') &&
        (!migrations.size || files.some((file) => /from\s*['"]sonner-ssr['"]/.test(read(file)))))
    )
      stop('Review v1 imports and remove legacy bootstrap before upgrading. See the migration guide.');
    if (key !== undefined && !valid) stop('Fix the existing SONNER_SSR_SECRET first (minimum 32 bytes).');
    const uncovered = roots.filter((file) => silent.some((page) => file === page || wraps(file, page)));
    if (doubled.length) review('Keep one receiver on each page. Some have more than one: ' + doubled.join(', '));
    else if (!layout && uncovered.length)
      review(
        'No shared layout found. Mount Toaster from sonner-ssr/next, or FlashReceiver next to the Toaster, in each of: ' +
          uncovered.join(', '),
      );
    else if (!receivers.length && lacking.length > 1)
      review('Add FlashReceiver from sonner-ssr/next next to the Toaster of: ' + lacking.join(', '));
    let updated = page;
    if (!receivers.length && !manual) {
      const component = toasters.length ? 'FlashReceiver' : 'Toaster';
      // One more Toaster would show each toast twice. Tests and stories draw their own.
      const unplaced = toasters.length
        ? []
        : scan('.').filter(
            (file) =>
              !reached.has(file) &&
              // It never covers the App Router.
              !/^(src[\\/])?pages[\\/]/.test(file) &&
              !/(^|\/)(tests?|__tests__|stories|e2e)\/|\.(test|spec|stories)\./.test(file) &&
              renders(file),
          );
      if (unplaced.length)
        review(
          'Check where the Toaster of ' +
            unplaced.join(', ') +
            ' is mounted. If it is in every page, add FlashReceiver from sonner-ssr/next to ' +
            layout,
        );
      const code = plain(page);
      // The layout can have a Toaster of another library.
      const local = component === 'Toaster' && /\bToaster\b/.test(code) ? 'SonnerToaster' : component;
      if (manual) {
        // Its author places the receiver.
      } else if (
        /^\s*['"]use (?:client|cache\b)/m.test(code) ||
        // An import next to it breaks the module.
        /\bmodule\.exports\b/.test(code) ||
        code.split('</body>').length !== 2 ||
        /<body\b[^>]*\schildren\s*=/.test(code) ||
        lacking.some((path) => holder(path) !== layout) ||
        new RegExp('\\b' + local + '\\b').test(code)
      )
        review(
          'Review this layout manually. Mount Toaster from sonner-ssr/next in a shared server layout, or FlashReceiver next to the existing Toaster.',
        );
      else {
        console.log('Add', component, 'before </body> in', layout);
        // After the comments that open the file, such as @ts-nocheck.
        const top = code.search(/\S/);
        const line = page.includes('\r\n') ? '\r\n' : '\n';
        const [before] = code.split('</body>'),
          tag = '<' + local + ' />';
        // A closing tag on a line of its own has the last child above it.
        const [, above = '', indent] = /(?:\n([ \t]*)\S[^\n]*)?\n(?:[ \t\r]*\n)*([ \t]*)$/.exec(before) ?? [];
        const at = before.length - (indent?.length ?? 0);
        const child = above.length > indent?.length ? above : indent + '  ';
        updated =
          page.slice(0, top) +
          styled(`import { ${component === local ? local : component + ' as ' + local} } from 'sonner-ssr/next';`) +
          line +
          page.slice(top, at) +
          (indent === undefined ? tag : child + tag + line) +
          page.slice(at);
      }
    }
    const additions = new Map();
    if (realtime) {
      if (!hasReceiver) {
        if (!layout) stop('Add realtime to the Toaster of each of: ' + roots.join(', ') + '. No files changed.');
        const candidates = [];
        const visible = plain(updated);
        for (const { name, local, from } of imports(visible)) {
          if (!mounted(visible, local)) continue;
          if (name !== 'Toaster' || !/^sonner-ssr(\/next)?$/.test(from)) {
            const wrapper = origin(source(layout, from), name);
            if (!renders(wrapper, name)) continue;
            // The wrapper of shadcn/ui passes its props on, so the setting goes on the Toaster of the layout.
            if (!passes(wrapper, name))
              stop('No files changed. Pass the props of Toaster on, or add realtime to it, in ' + wrapper);
          }
          candidates.push(...tags(visible, local));
        }
        if (candidates.length !== 1)
          stop('Enable realtime on one Toaster of sonner-ssr in the shared layout. No files changed.');
        const [{ at, off }] = candidates;
        if (off) stop('Remove realtime={false} from the Toaster in ' + layout + ' first. No files changed.');
        updated = updated.slice(0, at) + ' realtime' + updated.slice(at);
        console.log('Enable realtime in', layout);
      }
      for (const part of [
        app.split('/')[0],
        app,
        join(app, 'api'),
        join(app, 'api', 'sonner-ssr'),
        dirname(route),
        config,
        route,
      ])
        if (existsSync(part) && lstatSync(part).isSymbolicLink()) stop('Review symlink ' + part);
      if (!outside && existsSync(config) && !read(config).includes('defineConfig'))
        stop('Existing ' + config + ' was not changed. Connect defineConfig manually.');
      if (!outside && existsSync(route) && (!hasRoute || !read(route).includes('sonner.config')))
        stop('Existing ' + route + ' was not changed. Review your endpoint manually.');
      if (outside) console.log('Realtime uses your own endpoint:', address);
      if (!outside && !existsSync(config))
        additions.set(
          config,
          `import { defineConfig } from 'sonner-ssr/realtime';

export const notifications = defineConfig({
  async auth(_request${extension === 'ts' ? ': Request' : ''}) {
    // ${stub}. Leave unauthorized requests as null.
    return null;
  },
});
export const notify = notifications.notify;
`,
        );
      const from = relative(dirname(route), config.replace(/\.[^.]+$/, '')).replaceAll('\\', '/');
      if (!outside && !existsSync(route))
        additions.set(
          route,
          `import { notifications } from '${from}';

export const GET = notifications.GET;
`,
        );
      for (const path of additions.keys()) console.log('Create', path);
      if (!outside && !configured)
        console.log('Required: connect auth in', config, '(denies access until configured).');
    }
    for (const file of migrations.keys()) console.log('Update client imports:', file);
    if (needsInstall) console.log(manager, manager === 'npm' ? 'install' : 'add', target);
    if (command === 'migrate' && deps.sonner)
      console.log(
        'Afterwards, if nothing else needs it:',
        manager,
        manager === 'npm' ? 'uninstall' : 'remove',
        'sonner',
      );
    if (key === undefined) {
      console.log('Generate private SONNER_SSR_SECRET in .env.local and exclude it from Git');
      if (read('.env.production').includes('SONNER_SSR_SECRET'))
        console.log('Your server keeps the one of .env.production. On this computer .env.local wins over it.');
    }
    if (manual)
      console.log(
        'One step is left to do by hand, for the messages of your server. Those of the browser work already. ' + manual,
      );
    if (!dry) {
      for (const file of [layout ?? app, '.gitignore', '.env.local'])
        if (existsSync(file) && lstatSync(file).isSymbolicLink()) stop('Review symlink ' + file);
      if (key === undefined && spawnSync('git', ['ls-files', '--error-unmatch', '.env.local']).status === 0)
        stop('Untrack .env.local before generating a secret.');
      if (needsInstall) install();
      for (const [path, content] of additions) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, styled(content), { flag: 'wx' });
      }
      if (key === undefined) {
        // Outside a repository Git cannot answer, and these are the usual lines.
        const covered =
          spawnSync('git', ['check-ignore', '-q', '.env.local']).status === 0 ||
          /^\/?(?:\.env\*(?:\.local)?|\.env\.local|\.env\.\*|\*\.local)\s*$/m.test(read('.gitignore'));
        if (!covered) appendFileSync('.gitignore', '\n.env.local\n');
        appendFileSync('.env.local', '\nSONNER_SSR_SECRET=' + randomBytes(32).toString('hex') + '\n', { mode: 0o600 });
      }
      if (updated !== page) migrations.set(layout, updated);
      for (const [file, code] of migrations) writeFileSync(file, code);
      console.log('Ready. Restart Next.js and configure the same private secret on production replicas.');
    }
  }
}
