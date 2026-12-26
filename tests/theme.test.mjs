import test from 'node:test';
import assert from 'node:assert/strict';
import { flowTemplate, parseFlow, readTheme, themeFlow, themeNotification } from 'sonner-ssr/json';

test('theme extracts only supported tokens and resolves local aliases', () => {
  assert.deepEqual(
    readTheme(
      ':root {--primary: #fff; --brand-blue:#369;--sonner-accent:var(--brand-blue); --card:#fefefe; --radius: .75rem; --font-family: Georgia, serif}',
    ),
    { accent: '#336699', background: '#fefefe', radius: 12, font: 'serif' },
  );
  assert.deepEqual(readTheme('{"foreground":"#FFF","radius":0,"unknown":"x","font":"mono"}'), {
    foreground: '#ffffff',
    radius: 0,
    font: 'mono',
  });
  assert.deepEqual(
    readTheme('--primary:var(--brand);--brand:var(--primary);--background:url(/invalid);--radius:80px;'),
    {},
  );
  assert.throws(() => readTheme('a'.repeat(65537)));
  assert.throws(() => readTheme('{oops'));
  assert.deepEqual(readTheme(), {});
});
test('theme preserves input, actions, transitions, custom fields and validated output', () => {
  const source = flowTemplate('approval'),
    snapshot = structuredClone(source);
  const updated = themeFlow(source, { accent: '#f03', radius: 0 });
  assert.deepEqual(source, snapshot);
  for (const [key, state] of Object.entries(updated.states)) {
    const original = source.states[key].notification;
    assert.deepEqual(state.notification, {
      ...original,
      appearance: { ...original.appearance, accent: '#ff0033', radius: 0 },
    });
    assert.deepEqual(state.on, source.states[key].on);
  }
  assert.deepEqual(parseFlow(updated), updated);
  assert.throws(() =>
    themeNotification({ version: 1, type: 'error', content: [{ kind: 'icon', svg: '<svg onload="oops"/>' }] }, {}),
  );
});
test('unsupported tokens fall through to usable aliases and an empty theme leaves JSON intact', () => {
  const css = '--primary: transparent; --accent: #123; --radius: calc(8px); --radius-lg: 0px;';
  assert.deepEqual(readTheme(css), { accent: '#112233', radius: 0 });
  const notification = { version: 1, type: 'info', content: [{ kind: 'title', text: 'Hello' }] };
  const flow = { version: 1, initial: 'notice', states: { notice: { notification, on: {} } } };
  assert.deepEqual(themeNotification(notification, {}), notification);
  assert.deepEqual(themeFlow(flow, {}), flow);
});

test('the theme also applies to the short form of a card', () => {
  const card = themeNotification({ type: 'success', title: 'Saved' }, { accent: '#f03' });
  assert.deepEqual(card, {
    version: 1,
    type: 'success',
    content: [{ kind: 'title', text: 'Saved' }],
    appearance: { accent: '#ff0033' },
  });
});
