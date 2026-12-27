import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parseNotification,
  composeNotification,
  encodeNotification,
  decodeNotification,
  flowTemplate,
  parseFlow,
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
    { kind: 'icon', svg: '<svg><svg:script/></svg>' },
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

test('the schema for editors and the validator accept the same texts', () => {
  const schema = JSON.parse(readFileSync('dist/notification.schema.json', 'utf8'));
  const { text } = schema.$defs.block.oneOf[0].properties;
  const fits = (value) =>
    [...value].length >= text.minLength &&
    [...value].length <= text.maxLength &&
    new RegExp(text.pattern, 'u').test(value);
  const accepts = (value) => {
    try {
      return !!parseNotification({ version: 1, type: 'info', content: [{ kind: 'title', text: value }] });
    } catch {
      return false;
    }
  };
  for (const [value, valid] of [
    ['Saved', true],
    [' ', false],
    ['\n\t', false],
    ['👍'.repeat(480), true],
    ['👍'.repeat(481), false],
    ['x'.repeat(481), false],
  ])
    assert.deepEqual([fits(value), accepts(value)], [valid, valid], value.slice(0, 8));
});
test('a title that is cut never ends in half of an emoji', async () => {
  const { notificationTitle } = await import('../dist/json.js');
  const doc = (text) => ({ version: 1, type: 'info', content: [{ kind: 'title', text }] });
  const title = notificationTitle(doc('x' + '👍'.repeat(300)));
  assert.ok(title.isWellFormed() && title.length <= 240 && title.endsWith('…'), title.slice(-4));
});
test('a flow can name its schema, as a notification can', () => {
  const $schema = 'https://unpkg.com/sonner-ssr/dist/flow.schema.json';
  const flow = { $schema, ...flowTemplate('rating') };
  assert.equal(parseFlow(flow).$schema, $schema);
  for (const wrong of [1, null, '', ' ']) assert.throws(() => parseFlow({ ...flow, $schema: wrong }), TypeError);
  assert.ok(JSON.parse(readFileSync('dist/flow.schema.json', 'utf8')).properties.$schema);
});
test('the schemas for editors refuse the addresses and names that the validators refuse', () => {
  const schema = JSON.parse(readFileSync('dist/notification.schema.json', 'utf8'));
  const { url, svg } = Object.assign({}, ...schema.$defs.block.oneOf.map((entry) => entry.properties));
  const accepted = (value) => {
    try {
      parseNotification({ version: 1, type: 'info', content: [{ kind: 'image', url: value }] });
      return true;
    } catch {
      return false;
    }
  };
  for (const [value, expected] of Object.entries({
    '/a.png': true,
    '/a@b.png?x=1#y': true,
    'https://example.com': true,
    'https://example.com:8080/@user?q=a@b': true,
    '//example.com/a.png': false,
    'https://a b.com': false,
    '/a b.png': false,
    '/a\\b.png': false,
    'https://user:pass@example.com/a.png': false,
    'https://user@example.com': false,
    'javascript:alert(1)': false,
    'https://e.co:8443/a': true,
    '/\\e.co': false,
  })) {
    assert.equal(new RegExp(url.pattern, 'u').test(value), expected, 'schema ' + value);
    assert.equal(accepted(value), expected, 'validator ' + value);
  }
  // What a pattern cannot say in an editor is there in words.
  assert.match(svg.description, /shapes/);
  assert.match(schema.$defs.block.description, /8 levels/);
  const flow = JSON.parse(readFileSync('dist/flow.schema.json', 'utf8'));
  const { propertyNames, additionalProperties } = flow.properties.states;
  for (const names of [propertyNames, additionalProperties.properties.on.propertyNames, flow.properties.initial])
    for (const name of ['constructor', 'toString', 'prototype']) {
      assert.ok(names.not.enum.includes(name));
      assert.throws(() => parseFlow({ version: 1, initial: name, states: {} }), TypeError);
    }
});

test('a card takes the ids that a toast takes', () => {
  for (const id of ['order:42', 'user@acme.test', 'a/b', 'pedido-ñ', 'x'.repeat(64)])
    assert.equal(parseNotification({ version: 1, id, type: 'info', content: [{ kind: 'title', text: 'Hi' }] }).id, id);
  for (const id of ['', 'a b', 'a\nb', 'a\0', 'x'.repeat(65)])
    assert.throws(
      () => parseNotification({ version: 1, id, type: 'info', content: [{ kind: 'title', text: 'Hi' }] }),
      /id/,
    );
});

test('nothing is not a card that is too large', () => {
  for (const input of [undefined, () => {}])
    assert.throws(
      () => parseNotification(input),
      (error) => !/KiB/.test(error.message) && /notification/.test(error.message),
    );
});
