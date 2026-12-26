import test from 'node:test';
import assert from 'node:assert/strict';
import { adopt } from '../dist/adopt.js';

test('styles without a sheet do not break a DOM that has no constructed sheets, such as jsdom', () => {
  assert.doesNotThrow(() => adopt({ sheet: null, dataset: {} }, 'a{}', {}));
});
