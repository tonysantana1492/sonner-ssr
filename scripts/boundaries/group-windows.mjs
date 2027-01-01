import { peer, test } from './browser.mjs';

// Both clients exist before either receives a push. Compare with a newly restored client.
for (const mode of ['open', 'restore', 'alternating', 'duplicate']) {
  const duplicate = mode === 'duplicate';
  const count = duplicate ? 1 : mode === 'alternating' ? 3 : 2;
  const title = duplicate ? 'A' : mode === 'alternating' ? 'C' : 'B';
  test('group-window-' + mode, [[true, count], [duplicate ? ['A'] : ['× ' + count, title]], 0], async (p) => {
    await peer(p);
    await p.context().setOffline(true);
    const stored = await p.evaluate(async (mode) => {
      window.a = createQueue(opts);
      if (mode !== 'restore') window.b = other.createQueue(other.opts);
      await a.send(short('x', 'A'), { critical: true });
      if (mode === 'restore') window.b = other.createQueue(other.opts);
      b.send(other.short('x', mode === 'duplicate' ? 'A' : 'B'));
      if (mode === 'alternating') a.send(short('x', 'C'));
      const key = Object.keys(localStorage).find((k) => k.startsWith('sonner-ssr:pending:'));
      const { critical, count } = JSON.parse(localStorage[key]);
      a.dispose();
      b.dispose();
      return [critical, count];
    }, mode);
    await p.context().setOffline(false);
    await p.waitForFunction(() => navigator.onLine);
    await p.locator('#typing').fill('editing');
    return [
      stored,
      ...(await p.evaluate(async () => {
        const q = createQueue({ ...opts, deliver: (d) => log.push(d.content.map((x) => x.text)) });
        await q.flush();
        q.dispose();
        return [log, pending()];
      })),
    ];
  });
}

// Advance virtual time independently of the browser's Web Locks and crypto tasks.
test('group-window-independent', [[['× 2', 'A2']], [['× 2', 'A2'], ['B']]], async (p) => {
  const at = new Date('2026-01-01T00:00:00Z');
  await p.clock.install({ time: at });
  await p.clock.pauseAt(new Date(+at + 1000));
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'locks', { value: undefined });
    Object.defineProperty(crypto, 'subtle', { value: undefined });
    window.q = createQueue({ scope: 'windows', delay: 500, deliver: (d) => log.push(d.content.map((x) => x.text)) });
    q.send(short('a', 'A'));
  });
  await p.clock.runFor(350);
  await p.evaluate(() => {
    q.send(short('b', 'B'));
    q.send(short('a', 'A2'));
  });
  await p.clock.runFor(150);
  const sample = () => p.evaluate(() => log);
  const first = await sample();
  await p.clock.runFor(350);
  const last = await sample();
  await p.evaluate(() => q.dispose());
  return [first, last];
});
