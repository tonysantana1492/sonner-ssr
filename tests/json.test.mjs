import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parseNotification,
  composeNotification,
  encodeNotification,
  decodeNotification,
  resolveTemplate,
} from 'sonner-ssr/json';
import { createTransport } from 'sonner-ssr/transport';
const example = parseNotification(readFileSync('docs/notification.proposal.json', 'utf8'));
test('JSON round trip through a signed cookie and template reference', async () => {
  const transport = createTransport({ secret: 'private-fixture-only-do-not-reuse-123456', scope: 'fixture' });
  for (const data of [example, { template: 'release', variables: {} }]) {
    const jar = {
      entries: [],
      getAll() {
        return this.entries;
      },
      set(name, value) {
        this.entries.push({ name, value });
      },
    };
    await transport.write(jar, 'success', 'Published', { metadata: encodeNotification(data) });
    const [delivery] = await transport.read(jar);
    assert.deepEqual(decodeNotification(delivery.event, { release: example }), example);
  }
});
test('shorthand, parameter interpolation and large template payloads', () => {
  const doc = composeNotification({
    title: 'Hola {{name}}',
    type: 'info',
    icon: '/logo.svg',
    actions: [{ type: 'link', url: '/item/{{name}}', label: 'Abrir' }],
  });
  const result = resolveTemplate({ notice: doc }, 'notice', { name: 'a/b' });
  assert.equal(result.content[1].text, 'Hola a/b');
  assert.equal(result.expanded[0].items[0].url, '/item/a%2Fb');
  assert.throws(() => resolveTemplate({ notice: doc }, 'notice', {}), /variables/);
  assert.throws(() => encodeNotification('a'.repeat(1900)), /template/);
});
test('invalid blocks, action targets and active SVG never reach the renderer', () => {
  for (const block of [
    { kind: 'script', text: 'bad' },
    { kind: 'icon', url: 'javascript:alert(1)' },
    { kind: 'image', url: '//outside' },
    { kind: 'icon', svg: '<svg><foreignObject/></svg>' },
    { kind: 'icon', svg: '<svg onload="bad()"/>' },
    { kind: 'actions', items: [{ type: 'share', url: 'data:text/html,abc', label: 'Share' }] },
    { kind: 'actions', items: [{ type: 'custom', label: 'Code', onClick: 'bad()' }] },
    { kind: 'progress', value: 101 },
  ])
    assert.throws(() => parseNotification({ ...example, content: [block] }), TypeError);
  assert.throws(() => parseNotification({ ...example, version: 2 }));
});
test('startExpanded survives JSON delivery and requires a boolean', () => {
  const doc = composeNotification({
    type: 'success',
    title: 'Saved',
    actions: [{ type: 'dismiss', label: 'Done' }],
    behavior: { startExpanded: true },
  });
  assert.deepEqual(decodeNotification({ metadata: encodeNotification(doc) }), doc);
  assert.throws(() => parseNotification({ ...doc, behavior: { startExpanded: 'false' } }));
});
test('the arrival light and the line above the actions are plain switches', () => {
  const doc = (glow, divider) => ({
    version: 1,
    type: 'info',
    appearance: { glow },
    content: [{ kind: 'actions', divider, items: [{ type: 'custom', label: 'Open' }] }],
  });
  assert.equal(parseNotification(doc(true, true)).content[0].divider, true);
  assert.throws(() => parseNotification(doc('yes', true)), /glow/);
  assert.throws(() => parseNotification(doc(true, 'thin')), /divider/);
});
