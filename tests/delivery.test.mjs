import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlash } from '../dist/create-flash.js';
import { documentText } from '../dist/core.js';
import { composeNotification, encodeNotification } from '../dist/json.js';
import { wantsGrouping } from '../dist/delivery.js';

const carrying = (message) =>
  createFlash('info', 'Title', { metadata: encodeNotification(composeNotification({ type: 'info', ...message })) });

test('a message gives back the text of its document', () => {
  const card = composeNotification({ type: 'info', title: 'Long '.repeat(60) });
  const event = createFlash('info', 'Title', { metadata: encodeNotification(card) });
  assert.deepEqual(JSON.parse(documentText(event)), card);
  assert.equal(documentText(createFlash('info', 'Plain')), undefined);
  assert.equal(documentText(createFlash('info', 'Own data', { metadata: { json0: '{}' } })), undefined);
});
test('grouping is read from the document, never from its words', () => {
  assert.equal(wantsGrouping(carrying({ title: 'Grouped', behavior: { grouping: true } })), true);
  assert.equal(wantsGrouping(carrying({ title: '"grouping":true' })), false);
  assert.equal(wantsGrouping(createFlash('info', 'Plain')), false);
  assert.equal(wantsGrouping(createFlash('info', 'Broken', { metadata: { jsonFormat: 'v1', json0: '{' } })), false);
  const card = composeNotification({ type: 'info', title: 'From a template', behavior: { grouping: true } });
  assert.equal(wantsGrouping(createFlash('info', 'Plain'), card), true);
});
