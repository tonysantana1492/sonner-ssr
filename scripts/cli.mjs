#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync, appendFileSync, readdirSync, lstatSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve, relative } from 'node:path';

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
  const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
  function stop(message) {
    console.error(message);
    process.exit(1);
  }
  if (!['init', 'doctor', 'migrate'].includes(command) || args.some((v) => v !== '--dry-run')) {
    console.log('Usage: npx sonner-ssr init | migrate | mcp | doctor [--dry-run] | web <new-directory>');
    process.exit(command === '--help' ? 0 : 1);
  }
  const pkg = JSON.parse(read('package.json') || '{}');
  const deps = { ...pkg.devDependencies, ...pkg.dependencies };
  const app = ['app', 'src/app'].find(existsSync);
  if (!app || !deps.next) stop('Run from a Next.js App Router project root.');
  // In a workspace the lockfile and most packages live in a parent folder.
  const parents = ['.'];
  for (let dir = process.cwd(); dir !== dirname(dir); dir = dirname(dir)) parents.push(dirname(dir));
  const find = (path) => parents.map((dir) => join(dir, path)).find(existsSync) ?? path;
  const installed = (name) => JSON.parse(read(find('node_modules/' + name + '/package.json')) || '{}').version;
  const bundled = () => existsSync(find('node_modules/sonner-ssr/dist/renderer.js'));
  for (const [name, major] of [
    ['next', 16],
    ['react', 19],
    ['react-dom', 19],
  ]) {
    const version = installed(name) || deps[name];
    if (!version || !new RegExp('^[~^]?' + major + '[.]').test(version))
      stop('Check compatibility: expected ' + name + ' ' + major + '.x');
  }
  const layout = ['tsx', 'jsx', 'js', 'ts'].map((ext) => join(app, 'layout.' + ext)).find(existsSync);
  if (!layout) stop('No shared layout found. Review route group layouts manually.');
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
  function scan(dir, files = []) {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, item.name);
      // A folder with its own package.json is another project.
      if (
        item.isDirectory() &&
        !/^(\..*|node_modules|dist|build|out|coverage|public)$/.test(item.name) &&
        !existsSync(join(file, 'package.json'))
      )
        scan(file, files);
      if (item.isFile() && /\.[cm]?[jt]sx?$/.test(file)) files.push(file);
    }
    return files;
  }
  const files = scan(app);
  const migrations = new Map();
  const current = (file) => migrations.get(file) ?? read(file);
  function migrateClientImports(file, code) {
    if (command !== 'migrate') return code;
    // Restrict automatic rewrites to named client APIs with the same semantics.
    const updated = code.replace(/^(import\s*\{([^}]+)\}\s*from\s*)['"]sonner-ssr['"]/gm, (match, prefix, names) => {
      const members = names
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      if (!members.length || !members.every((name) => /^(Toaster|toast|useSonner)( as \w+)?$/.test(name))) return match;
      if (members.some((name) => !name.startsWith('Toaster')) && !/^\s*['"]use client['"]/m.test(code)) return match;
      return prefix + "'sonner-ssr/sonner'";
    });
    if (updated !== code) migrations.set(file, updated);
    return updated;
  }
  const external = [],
    bare = new Set();
  // sonner-ssr/sonner has every name of Sonner, so only the package name changes. The wrapper of shadcn/ui, hooks
  // and tests live outside the app folder. On the server the toast is another one, with its own import.
  if (command === 'migrate')
    for (const file of scan('.')) {
      const code = read(file);
      const updated = code.replace(
        /(\bfrom\s*|\bimport\s*\(?\s*|\b(?:require|mock)\s*\(\s*)(['"])sonner\2/g,
        '$1$2sonner-ssr/sonner$2',
      );
      if (updated === code) continue;
      if (/^\s*['"]use server['"]/.test(code)) external.push(file);
      else migrations.set(file, updated);
    }
  if (external.length)
    stop(
      'No files changed. Server Actions send toasts with sonner-ssr/server. Change the import from sonner in ' +
        external.join(', '),
    );
  // Follow './x', '../x' and the usual '@/x' to a file of this project.
  function source(file, from) {
    const bases = from.startsWith('.')
      ? [resolve(dirname(file), from)]
      : /^[@~]\//.test(from)
        ? ['', 'src'].map((dir) => resolve(dir, from.slice(2)))
        : [];
    return bases
      .flatMap((base) =>
        ['.tsx', '.jsx', '.ts', '.js', '/index.tsx', '/index.jsx', '/index.ts', '/index.js'].map((end) => base + end),
      )
      .map((path) => relative('', path))
      .find(existsSync);
  }
  const receivers = [],
    deliveryAdapters = [],
    toasters = [],
    legacy = [],
    redirects = [];
  for (const file of files) {
    const code = migrateClientImports(file, current(file));
    if (/from\s*['"]sonner['"]/.test(code)) external.push(file);
    // Classify the JSX binding, including aliases, rather than inferring it from unrelated imports.
    const mounts = new Map([
      ['Toaster', toasters],
      ['JsonHost', toasters],
      ['Notifications', receivers],
      ['FlashReceiver', receivers],
      ['FlashToaster', receivers],
      ['ToasterServerRegister', legacy],
    ]);
    // A Toaster of another library does not show our messages. One of the project can wrap either.
    for (const [, members, from] of code.matchAll(/import\s*(?:type\s*)?\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      const local = members.match(/(?:^|,)\s*(?:\w+\s+as\s+)?(Toaster)\s*(?:,|$)/);
      if (!local || /^sonner(-ssr)?($|\/)/.test(from)) continue;
      const wrapper = source(file, from);
      if (wrapper && /from\s*['"]sonner['"]/.test(current(wrapper))) external.push(wrapper);
      else if (wrapper ? !/from\s*['"]sonner-ssr\//.test(current(wrapper)) : !/^[@~#.]/.test(from))
        mounts.delete('Toaster');
      else if (!wrapper) console.warn('Check that Toaster from', from, 'renders sonner-ssr/sonner:', file);
    }
    for (const [, members, entry] of code.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]sonner-ssr\/([^'"]+)['"]/g)) {
      for (const member of members.split(',')) {
        const [name, local = name] = member.trim().split(/\s+as\s+/);
        if (name === 'Toaster')
          mounts.set(local, ['next', 'json/next', 'studio'].includes(entry) ? receivers : toasters);
        else if ((name === 'FlashReceiver' && entry === 'client') || (name === 'SonnerReceiver' && entry === 'sonner'))
          mounts.set(local, deliveryAdapters);
        else if (['Notifications', 'FlashReceiver', 'FlashToaster'].includes(name)) mounts.set(local, receivers);
        else if (['JsonHost', 'FlashViewport'].includes(name)) mounts.set(local, toasters);
      }
    }
    for (const hit of code.matchAll(/<([A-Za-z_$][\w$]*)(?=[\s/>])|self\.__toasts\b|\bredirect\s*\(/g)) {
      const bucket = hit[1] ? mounts.get(hit[1]) : hit[0].startsWith('redirect') ? redirects : legacy;
      const path = file + ':' + code.slice(0, hit.index).split('\n').length;
      if (bucket) bucket.push(path);
      if (hit[1] === 'FlashReceiver') bare.add(path);
    }
  }
  // An explicit delivery adapter can coexist with a server receiver (for example in an unused recipe).
  // If it is the only integration, do not silently install a competing receiver.
  if (deliveryAdapters.length) {
    console.log('Client delivery adapters:', ...deliveryAdapters);
    if (!receivers.length) receivers.push(...deliveryAdapters);
  }
  const page = current(layout);
  for (const file of migrations.keys()) console.log('Update client imports:', file);
  const envFiles = ['.env.local', '.env'];
  const key =
    process.env.SONNER_SSR_SECRET ??
    envFiles
      .map((file) => read(file).match(/^\s*(?:export\s+)?SONNER_SSR_SECRET[ \t]*=[ \t]*([^\n]*)/m)?.[1])
      .find((value) => value !== undefined);
  const valid = key !== undefined && Buffer.byteLength(key.trim().replace(/^['"]|['"]$/g, '')) >= 32;
  const version = installed('sonner-ssr');
  const needsInstall = !deps['sonner-ssr'] || !/^2\.(?:[2-9]|[1-9]\d+)\./.test(version ?? '') || !bundled();
  console.log('Next.js App Router ·', manager, '·', layout);
  console.log(
    'sonner-ssr',
    version ?? 'missing',
    '· secret',
    valid ? 'configured' : key === undefined ? 'missing' : 'too short',
  );
  console.log('Toasters:', ...toasters, '· receivers:', ...receivers);
  if (redirects.length) console.log('Review redirect feedback:', ...redirects);
  if (legacy.length) console.log('Review legacy bootstrap:', ...legacy);
  if (receivers.length && !toasters.length && receivers.every((path) => bare.has(path)))
    console.warn('FlashReceiver shows nothing alone. Mount Toaster from sonner-ssr/sonner, or use Notifications.');
  if (receivers.length > 1) console.warn('Possible duplicate receivers:', ...receivers);
  if (external.length)
    stop('Run npx sonner-ssr migrate to move this project from Sonner. It is still used in ' + external.join(', '));
  if (command === 'doctor') {
    process.exitCode = Number(needsInstall || !valid || receivers.length !== 1 || legacy.length > 0);
  } else {
    if (
      legacy.length ||
      (version?.startsWith('1.') &&
        (!migrations.size || files.some((file) => /from\s*['"]sonner-ssr['"]/.test(current(file)))))
    )
      stop('Review v1 imports and remove legacy bootstrap before upgrading. See the migration guide.');
    if (key !== undefined && !valid) stop('Fix the existing SONNER_SSR_SECRET first (minimum 32 bytes).');
    if (receivers.length > 1 || toasters.length > 1) stop('Review multiple notification mounts before editing.');
    let updated = page;
    if (!receivers.length) {
      if (
        /^\s*['"]use (?:client|cache\b)/m.test(page) ||
        page.split('</body>').length !== 2 ||
        toasters.some((path) => !path.startsWith(layout + ':')) ||
        /\b(FlashReceiver|Notifications)\b/.test(page)
      )
        stop(
          'Review this layout manually. Mount Notifications in a shared server layout or FlashReceiver next to the existing Toaster.',
        );
      const component = toasters.length ? 'FlashReceiver' : 'Notifications';
      console.log('Add', component, 'before </body> in', layout);
      updated =
        'import { ' +
        component +
        " } from 'sonner-ssr/next';\n" +
        page.replace('</body>', '<' + component + ' />\n</body>');
    }
    if (needsInstall) console.log(manager, manager === 'npm' ? 'install' : 'add', 'sonner-ssr@2.5.1');
    if (command === 'migrate' && deps.sonner)
      console.log(
        'Afterwards, if nothing else needs it:',
        manager,
        manager === 'npm' ? 'uninstall' : 'remove',
        'sonner',
      );
    if (key === undefined) console.log('Generate private SONNER_SSR_SECRET in .env.local and exclude it from Git');
    if (!dry) {
      for (const file of [layout, '.gitignore', '.env.local'])
        if (existsSync(file) && lstatSync(file).isSymbolicLink()) stop('Review symlink ' + file);
      if (key === undefined && spawnSync('git', ['ls-files', '--error-unmatch', '.env.local']).status === 0)
        stop('Untrack .env.local before generating a secret.');
      if (needsInstall) {
        const result = spawnSync(manager, [manager === 'npm' ? 'install' : 'add', 'sonner-ssr@2.5.1'], {
          stdio: 'inherit',
          shell: process.platform === 'win32',
        });
        if (result.status !== 0 || !bundled())
          stop('The installed package does not include Studio. Check the registry version.');
      }
      if (key === undefined) {
        if (!read('.gitignore').split('\n').includes('.env.local')) appendFileSync('.gitignore', '\n.env.local\n');
        appendFileSync('.env.local', '\nSONNER_SSR_SECRET=' + randomBytes(32).toString('hex') + '\n', { mode: 0o600 });
      }
      if (updated !== page) migrations.set(layout, updated);
      for (const [file, code] of migrations) writeFileSync(file, code);
      console.log('Ready. Restart Next.js and configure the same private secret on production replicas.');
    }
  }
}
