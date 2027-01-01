import { test } from './browser.mjs';

// Use independent top-level pages, not frames on a single JS event loop.
// Hold each page at the start line and release every writer without awaiting any other.
for (const mode of ['reload', 'live', 'copies', 'clear', 'logout']) {
  const copies = mode === 'copies';
  const expected = mode === 'clear' || mode === 'logout' ? ['Fresh'] : [copies ? 'Shared' : '× 400'];
  test('parallel-writers-' + mode, [expected, 0], async (p, tab) => {
    const pages = [p, ...(await Promise.all([tab(), tab(), tab()]))];
    await p.context().setOffline(true);
    await Promise.all(
      pages.map((page, writer) =>
        page.evaluate(
          ({ writer, copies }) => {
            window.q = createQueue({ ...opts, deliver: (d) => log.push(d.content[0].text) });
            window.write = () => {
              for (let i = 0; i < (copies ? 1 : 100); i++)
                q.send(short('x', copies ? 'Shared' : writer + '-' + i), { critical: writer === 0 && i === 0 });
            };
          },
          { writer, copies },
        ),
      ),
    );
    await Promise.all(pages.map((page) => page.evaluate(() => write())));
    if (mode !== 'live') {
      await Promise.all(pages.map((page) => page.evaluate(() => q.dispose())));
      await p.context().setOffline(false);
      await p.reload();
      await p.context().setOffline(true);
      await p.waitForFunction(() => window.ready);
      await p.evaluate((mode) => {
        window.q = createQueue({ ...opts, deliver: (d) => log.push(d.content[0].text) });
        if (mode === 'clear') q.clear();
        if (mode === 'logout') disconnectRealtime();
        if (mode === 'clear' || mode === 'logout') q.send(short('x', 'Fresh'), { critical: true });
      }, mode);
    }
    await p.context().setOffline(false);
    const readers = mode === 'live' ? pages : [p];
    const events = await Promise.all(
      readers.map(async (page) => {
        await page.waitForFunction(() => navigator.onLine);
        await page.locator('#typing').fill('editing');
        return page.evaluate(async () => {
          await q.flush();
          q.dispose();
          return log;
        });
      }),
    );
    return [
      events.flat(),
      await p.evaluate(
        () => Object.keys(localStorage).filter((k) => /^sonner-ssr:(pending|counter|cancelled):/.test(k)).length,
      ),
    ];
  });
}

for (const mode of ['restore', 'online', 'urgent']) {
  test('resume-window-' + mode, ['Ready'], async (p) => {
    const at = new Date('2026-01-01T00:00:00Z');
    await p.clock.install({ time: at });
    await p.clock.pauseAt(new Date(+at + 1000));
    await p.evaluate(async (mode) => {
      Object.defineProperty(navigator, 'locks', { value: undefined });
      Object.defineProperty(crypto, 'subtle', { value: undefined });
      Object.defineProperty(navigator, 'onLine', { value: mode === 'restore', configurable: true });
      window.makeQueue = () => createQueue({ ...opts, delay: 500, deliver: (d) => log.push(d.content[0].text) });
      window.q = makeQueue();
      await q.send(short('x', 'Ready'), { critical: mode === 'urgent' });
      if (mode === 'restore') q.dispose();
    }, mode);
    await p.clock.runFor(mode === 'online' ? 550 : 350);
    await p.evaluate((mode) => {
      if (mode === 'restore') window.q = makeQueue();
      else {
        Object.defineProperty(navigator, 'onLine', { value: true });
        window.dispatchEvent(new Event('online'));
      }
    }, mode);
    await p.clock.runFor(mode === 'restore' ? 151 : 5);
    return p.evaluate(() => {
      q.dispose();
      return log;
    });
  });
}
for (const count of [2, 4, 6]) {
  test('parallel inbox and shared stream ' + count, [count * 4, 1, true], async (p, tab) => {
    const pages = [p, ...(await Promise.all(Array.from({ length: count - 1 }, tab)))];
    await Promise.all(
      pages.map((pg, i) =>
        pg.evaluate((i) => {
          for (let j = 0; j < 4; j++) note('tab-' + i + '-' + j, 'Notification ' + j);
          for (let j = 0; j < 15; j++) {
            const seq = i * 15 + j + 1;
            notifyInbox({ id: 'shared', seq, sentAt: 100 + seq, title: 'Update ' + seq, active: false }, 'project');
          }
        }, i),
      ),
    );
    await p.waitForFunction(
      (n) => storeRows().length === n * 4 + 1 && storeRows().find((r) => r.id === 'shared')?.seq === 15 * n,
      count,
    );
    await p.reload();
    await p.waitForFunction(() => window.ready);
    return p.evaluate((n) => {
      const rows = storeRows();
      return [
        rows.filter((r) => r.id.startsWith('tab-')).length,
        rows.filter((r) => r.id === 'shared').length,
        rows.find((r) => r.id === 'shared')?.seq === 15 * n,
      ];
    }, count);
  });
  test('parallel flush ' + count, [1, 0], async (p, tab) => {
    const pages = [p, ...(await Promise.all(Array.from({ length: count - 1 }, tab)))];
    await p.evaluate(() => {
      const q = createQueue(opts);
      q.send(short('x', 'One'));
      q.dispose();
    });
    await Promise.all(
      pages.map((pg) =>
        pg.evaluate(() => {
          window.q = createQueue({ ...opts, deliver: (d) => log.push(d.content[0].text) });
        }),
      ),
    );
    const results = await Promise.all(
      pages.map((pg) =>
        pg.evaluate(async () => {
          await q.flush();
          q.dispose();
          return log;
        }),
      ),
    );
    return [results.flat().length, await p.evaluate(() => pending())];
  });
}
