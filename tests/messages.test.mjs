import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { composeNotification, parseNotification, resolveTemplate } from 'sonner-ssr/json';
import { createTransport } from 'sonner-ssr/transport';

test('an error of the short form names the field that the application wrote', () => {
  const base = { type: 'info', title: 'Order' };
  for (const [input, message] of [
    [{ ...base, icon: 'javascript:alert(1)' }, /^notification\.icon\.url — /],
    [{ ...base, title: ' ' }, /^notification\.title — /],
    [{ ...base, icon: '/logo.svg', description: 4 }, /^notification\.description — /],
    [{ ...base, actions: [{ type: 'link', label: 'Open' }] }, /^notification\.actions\[0\]\.url — required$/],
    [{ ...base, type: 'danger' }, /^notification\.type — expected one of success, info, warning, error$/],
    [
      { ...base, behavior: { duration: 0 } },
      /^notification\.behavior\.duration — expected a whole number from 1 to 120000$/,
    ],
    [
      { ...base, appearance: { accent: 'red' } },
      /^notification\.appearance\.accent — expected a color such as #3164cd$/,
    ],
  ])
    assert.throws(() => composeNotification(input), { name: 'TypeError', message }, JSON.stringify(input));
  // A whole document has its own paths.
  const doc = { version: 1, type: 'info', content: [{ kind: 'title', text: ' ' }] };
  assert.throws(() => parseNotification(doc), /^TypeError: notification\.content\[0\]\.text — /);
});
test('an unknown template is named, next to the ones that exist', () => {
  assert.throws(() => resolveTemplate({ order: {}, release: {} }, 'relase'), {
    message: 'template — unknown name relase. This server has: order, release',
  });
  assert.throws(() => resolveTemplate({}, 'order'), {
    message: 'template — unknown name order. This server has no templates',
  });
});
test('the server entry in a browser explains the import, not the secret', (t) => {
  assert.throws(() => createTransport({ secret: '', scope: 'a' }), /random SONNER_SSR_SECRET/);
  globalThis.document = {};
  t.after(() => delete globalThis.document);
  assert.throws(() => createTransport({ secret: '', scope: 'a' }), {
    message: "sonner-ssr/server works on the server. In a Client Component import toast from 'sonner-ssr'.",
  });
});
test('tools can read the version of the package', () => {
  assert.equal(createRequire(import.meta.url)('sonner-ssr/package.json').name, 'sonner-ssr');
});
