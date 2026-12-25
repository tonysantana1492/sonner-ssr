#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync, appendFileSync, readdirSync, lstatSync, mkdirSync } from 'node:fs';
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
  const realtime = args.includes('--realtime');
  const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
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
  const deps = { ...pkg.devDependencies, ...pkg.dependencies };
  const app = ['app', 'src/app'].find(existsSync);
  if (!app || !deps.next) stop('Run from a Next.js App Router project root.');
  // In a workspace the lockfile and most packages live in a parent folder.
  const parents = ['.'];
  for (let dir = process.cwd(); dir !== dirname(dir); dir = dirname(dir)) parents.push(dirname(dir));
  const find = (path) => parents.map((dir) => join(dir, path)).find(existsSync) ?? path;
  const installed = (name) => JSON.parse(read(find('node_modules/' + name + '/package.json')) || '{}').version;
  // Only a package with the entries of this version has this file.
  const current = () => existsSync(find('node_modules/sonner-ssr/dist/index.server.js'));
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
  // What 2.x called it, and what it is called now.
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
  const external = [];
  // sonner-ssr has every name of Sonner, so only the package name changes. The wrapper of shadcn/ui, hooks
  // and tests live outside the app folder. On the server the toast is another one, with its own import.
  if (command === 'migrate')
    for (const file of scan('.')) {
      const code = read(file);
      const updated = code.replace(
        /(\bfrom\s*|\bimport\s*\(?\s*|\b(?:require|mock)\s*\(\s*)(['"])sonner\2/g,
        '$1$2sonner-ssr$2',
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
    redirects = [],
    bare = new Set();
  for (const file of files) {
    const code = content(file);
    if (/from\s*['"]sonner['"]/.test(code)) external.push(file);
    // Classify the JSX binding, including aliases, rather than inferring it from unrelated imports.
    const mounts = new Map([
      ['Toaster', toasters],
      ['FlashReceiver', receivers],
      ['ToasterServerRegister', legacy],
    ]);
    // A Toaster of another library does not show our messages. One of the project can wrap either.
    for (const [, members, from] of code.matchAll(/import\s*(?:type\s*)?\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g)) {
      const local = members.match(/(?:^|,)\s*(?:\w+\s+as\s+)?(Toaster)\s*(?:,|$)/);
      if (!local || /^sonner(-ssr)?($|\/)/.test(from)) continue;
      const wrapper = source(file, from);
      const inside = wrapper && content(wrapper);
      if (wrapper && /from\s*['"]sonner['"]/.test(inside)) external.push(wrapper);
      else if (wrapper ? !/from\s*['"]sonner-ssr['"/]/.test(inside) : !/^[@~#.]/.test(from)) mounts.delete('Toaster');
      else if (!wrapper) console.warn('Check that Toaster from', from, 'renders the one of sonner-ssr:', file);
      // The Toaster of Next.js receives too. The files of the app folder count on their own.
      else if (/from\s*['"]sonner-ssr\/next['"]/.test(inside) && !files.includes(wrapper))
        mounts.set('Toaster', receivers);
    }
    for (const [, members, entry] of code.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]sonner-ssr(\/next)?['"]/g)) {
      for (const member of members.split(',')) {
        const [name, local = name] = member.trim().split(/\s+as\s+/);
        if (name === 'Toaster') mounts.set(local, entry ? receivers : toasters);
        else if (name === 'FlashReceiver') mounts.set(local, entry ? receivers : deliveryAdapters);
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
  const page = content(layout);
  for (const file of migrations.keys()) console.log('Update client imports:', file);
  const envFiles = ['.env.local', '.env'];
  const key =
    process.env.SONNER_SSR_SECRET ??
    envFiles
      .map((file) => read(file).match(/^\s*(?:export\s+)?SONNER_SSR_SECRET[ \t]*=[ \t]*([^\n]*)/m)?.[1])
      .find((value) => value !== undefined);
  const valid = key !== undefined && Buffer.byteLength(key.trim().replace(/^['"]|['"]$/g, '')) >= 32;
  const version = installed('sonner-ssr');
  const target = 'sonner-ssr@' + JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  const needsInstall = !deps['sonner-ssr'] || !current();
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
    console.warn(
      'FlashReceiver shows nothing alone. Mount Toaster from sonner-ssr too, or only the one from sonner-ssr/next.',
    );
  if (receivers.length > 1) console.warn('Possible duplicate receivers:', ...receivers);
  if (external.length)
    stop('Run npx sonner-ssr migrate to move this project from Sonner. It is still used in ' + external.join(', '));
  const extension = /\.tsx?$/.test(layout) ? 'ts' : 'js';
  const routeBase = join(app, 'api', 'sonner-ssr', 'realtime', 'route');
  const selectFile = (base) =>
    ['ts', 'js', 'mjs', 'tsx', 'jsx'].map((ext) => base + '.' + ext).find(existsSync) ?? base + '.' + extension;
  const route = selectFile(routeBase);
  const config = selectFile('sonner.config');
  const stub = 'TODO: return a trusted user from your session';
  const configured =
    read(config).includes('defineConfig') &&
    !/auth\s*\([^)]*\)\s*\{\s*(?:\/\/[^\n]*\n\s*)?return null;?\s*\}/.test(read(config));
  const hasRoute = read(route).includes('GET');
  const hasReceiver = /<[\w$]+\b[^>]*\srealtime(?=[\s=/>])/.test(page);
  const checkRealtime = realtime || hasReceiver || existsSync(route);
  if (command === 'doctor' && checkRealtime) {
    console.log('Realtime package:', current() ? 'available' : 'missing');
    console.log('Realtime receiver:', hasReceiver ? 'detected' : 'missing', layout);
    console.log('Realtime endpoint:', hasRoute ? 'detected' : 'missing', route);
    console.log('Realtime session:', configured ? 'check your auth callback' : 'connect your session in ' + config);
    if (!read(config).includes('broker'))
      console.warn('Memory delivery works in one runtime. Use a shared broker for multiple workers or replicas.');
    console.log(
      'Realtime hosting: serve the site over HTTP/2 or newer. With HTTP/1.1 a browser opens six connections per site across all tabs.',
    );
  }
  if (command === 'doctor') {
    process.exitCode = Number(
      needsInstall ||
        !valid ||
        receivers.length !== 1 ||
        legacy.length > 0 ||
        outdated.size > 0 ||
        (checkRealtime && (!hasRoute || !configured || !hasReceiver)),
    );
  } else {
    if (
      legacy.length ||
      (version?.startsWith('1.') &&
        (!migrations.size || files.some((file) => /from\s*['"]sonner-ssr['"]/.test(read(file)))))
    )
      stop('Review v1 imports and remove legacy bootstrap before upgrading. See the migration guide.');
    if (key !== undefined && !valid) stop('Fix the existing SONNER_SSR_SECRET first (minimum 32 bytes).');
    if (receivers.length > 1 || toasters.length > 1) stop('Review multiple notification mounts before editing.');
    let updated = page;
    if (!receivers.length) {
      const component = toasters.length ? 'FlashReceiver' : 'Toaster';
      // The layout can have a Toaster of another library.
      const local = component === 'Toaster' && /\bToaster\b/.test(page) ? 'SonnerToaster' : component;
      if (
        /^\s*['"]use (?:client|cache\b)/m.test(page) ||
        page.split('</body>').length !== 2 ||
        toasters.some((path) => !path.startsWith(layout + ':')) ||
        new RegExp('\\b' + local + '\\b').test(page)
      )
        stop(
          'Review this layout manually. Mount Toaster from sonner-ssr/next in a shared server layout, or FlashReceiver next to the existing Toaster.',
        );
      console.log('Add', component, 'before </body> in', layout);
      updated =
        `import { ${component === local ? local : component + ' as ' + local} } from 'sonner-ssr/next';\n` +
        page.replace('</body>', '<' + local + ' />\n</body>');
    }
    const additions = new Map();
    if (realtime) {
      if (!hasReceiver) {
        const candidates = [];
        for (const [, names, from] of updated.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g)) {
          // The wrapper of shadcn/ui passes its props on, so the setting goes on the Toaster of the layout.
          const wrapper = !/^sonner-ssr(\/next)?$/.test(from) && source(layout, from);
          if (wrapper === undefined || (wrapper && !/from\s*['"]sonner-ssr['"/]/.test(content(wrapper)))) continue;
          if (wrapper && /\bToaster\b/.test(names) && !/<\w+\b[^<]*\{\s*\.\.\.\w+\s*\}/.test(content(wrapper)))
            stop('No files changed. Pass the props of Toaster on, or add realtime to it, in ' + wrapper);
          for (const item of names.split(',')) {
            const [name, local = name] = item.trim().split(/\s+as\s+/);
            if (name === 'Toaster' && /^[A-Za-z_]\w*$/.test(local))
              for (const match of updated.matchAll(new RegExp('<' + local + '(?=[\\s/>])', 'g')))
                candidates.push(match);
          }
        }
        if (candidates.length !== 1)
          stop('Enable realtime on one Toaster of sonner-ssr in the shared layout. No files changed.');
        const hit = candidates[0],
          at = hit.index + hit[0].length;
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
      if (existsSync(config) && !read(config).includes('defineConfig'))
        stop('Existing ' + config + ' was not changed. Connect defineConfig manually.');
      if (existsSync(route) && (!hasRoute || !read(route).includes('sonner.config')))
        stop('Existing ' + route + ' was not changed. Review your endpoint manually.');
      if (!existsSync(config))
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
      if (!existsSync(route))
        additions.set(
          route,
          `import { notifications } from '${from}';

export const GET = notifications.GET;
`,
        );
      for (const path of additions.keys()) console.log('Create', path);
      if (!configured) console.log('Required: connect auth in', config, '(denies access until configured).');
    }
    if (needsInstall) console.log(manager, manager === 'npm' ? 'install' : 'add', target);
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
        const result = spawnSync(manager, [manager === 'npm' ? 'install' : 'add', target], {
          stdio: 'inherit',
          shell: process.platform === 'win32',
        });
        if (result.status !== 0 || !current())
          stop('The installed package does not have the entries of this version. Check the registry version.');
      }
      for (const [path, content] of additions) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, content, { flag: 'wx' });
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
