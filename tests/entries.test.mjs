import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { exports: published, typesVersions } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const entries = {
  '.': `FlashReceiver LiveNotifications NotificationCenter NotificationInbox Toaster connectLive connectSocket
    createFlash createQueue disconnectRealtime inboxChannel registerActions toast useFlash useSonner`,
  './next': 'FlashReceiver Toaster',
  './server': 'createServer readFlashes toast',
  './realtime': `createJob createRealtime defineConfig live liveRoutes memoryBroker postgresBroker postgresSchema
    redisBroker redisPublisher redisStreamsBroker redisSubscriber`,
  './channels': `ChannelError createDelivery createNotifier email payload push resend ses sms sns webPush webhook`,
  './json': `composeNotification decodeNotification designFlow encodeNotification flowPrompt flowTemplate formatFlow
    formatNotification notificationTitle parseFlow parseFrame parseNotification readTheme resolveTemplate suggestFlow
    themeFlow themeNotification transition`,
  './transport': 'createTransport',
  './inbox': 'clearInbox mountInbox notifyInbox',
  './agent': `agentFlow agentHandoff agentRoutes agentTemplate checkInbox createAgentJob defaultInbox parseAgent
    validateAnswers`,
  './agent/client': 'mountAgent mountWorkspace',
  './devtools': 'NotificationDevTools NotificationPreview inspectNotification',
};
const load = (path) => import(path === '.' ? 'sonner-ssr' : 'sonner-ssr' + path.slice(1));

for (const [path, names] of Object.entries(entries))
  test('sonner-ssr' + path.slice(1) + ' exports what the documentation says', async () => {
    assert.deepEqual(Object.keys(await load(path)).sort(), names.split(/\s+/).sort());
  });
test('there are no other entries', () => {
  const schemas = ['./flow.schema.json', './notification.schema.json', './package.json'];
  assert.deepEqual(Object.keys(published).sort(), [...Object.keys(entries), './web', ...schemas].sort());
});
test('the Web Component entry has its types', () => {
  // It defines an element, so it only loads in a browser.
  const types = readFileSync(new URL('../' + published['./web'].types, import.meta.url), 'utf8');
  for (const name of ['SonnerNotifications', 'WebAction'])
    assert.match(types, new RegExp('export .*\\b' + name + '\\b'));
});
test('the root entry explains itself in server code', async () => {
  assert.equal(published['.']['react-server'], './dist/index.server.js');
  assert.deepEqual(Object.keys(published['.']), ['types', 'react-server', 'import', 'default']);
  const browser = await import('../dist/index.js');
  const { Toaster, createFlash, toast, FlashReceiver, ...guards } = await import('../dist/index.server.js');
  assert.deepEqual(
    ['Toaster', 'createFlash', 'toast', 'FlashReceiver', ...Object.keys(guards)].sort(),
    Object.keys(browser).sort(),
  );
  assert.equal(Toaster, browser.Toaster);
  assert.equal(createFlash('info', 'Sent').title, 'Sent');
  const { success } = toast;
  for (const send of [toast, success, toast.send])
    assert.throws(() => send('Saved'), {
      message: "toast from 'sonner-ssr' runs in the browser. In server code import it from 'sonner-ssr/server'.",
    });
  assert.equal(await toast, toast);
  assert.throws(() => FlashReceiver({}), {
    message:
      "FlashReceiver from 'sonner-ssr' needs a Client Component. In server code import it from 'sonner-ssr/next'.",
  });
  for (const [name, guard] of Object.entries(guards)) {
    const use = /^[A-Z]/.test(name) ? 'renders' : 'calls';
    assert.throws(guard, {
      message: `${name} needs a Client Component. Add 'use client' to the file that ${use} it.`,
    });
  }
});
test('generated instructions name entries that exist', async () => {
  const { flowPrompt, flowTemplate } = await load('./json');
  const { agentHandoff, agentTemplate } = await load('./agent');
  for (const target of ['React', 'HTML', 'Vue', 'Svelte', 'Angular'])
    for (const text of [flowPrompt(flowTemplate(), target), agentHandoff(agentTemplate(), target)]) {
      const paths = [...text.matchAll(/sonner-ssr((?:\/[a-z]+)+)/g)].map(([, path]) => '.' + path);
      assert(paths.length);
      for (const path of paths) assert(entries[path] || path === './web', path);
      assert.doesNotMatch(text, /JsonHost|presets\.css|\/live\/|\/json\/client|agent\/server/);
    }
});

test('projects with moduleResolution node find the types of every entry', () => {
  const expected = Object.entries(published)
    .filter(([entry, { types }]) => entry !== '.' && types)
    .map(([entry, { types }]) => [entry.slice(2), [types]]);
  assert.deepEqual(typesVersions, { '*': Object.fromEntries(expected) });
});
