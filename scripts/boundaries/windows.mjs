import { test, block, intercept } from './browser.mjs';
async function peer(p) {
  const [other] = await Promise.all([
    p.waitForEvent('popup'),
    p.evaluate(() => {
      window.other = open('/', '_blank');
    }),
  ]);
  await other.waitForFunction(() => window.ready);
  await p.waitForFunction(() => other.ready);
  await p.bringToFront();
  return other;
}
for (const op of ['clear', 'logout', 'complete', 'update', 'noop']) {
  test(
    `window-read-race-${op}`,
    op === 'noop'
      ? [[['Initial', true]], ['Initial']]
      : op === 'complete' || op === 'update'
        ? [[['Finished', false]], ['Finished']]
        : [[], []],
    async (p) => {
      const b = await peer(p);
      await p.evaluate(() => note('row', 'Initial', 1, true));
      await b.waitForFunction(() => rows()[0] === 'Initial');
      await p.evaluate((op) => {
        const toggle = document.querySelector('aside').shadowRoot.querySelector('article button:last-child');
        toggle.addEventListener(
          'click',
          () => {
            // Order both windows within the same turn, before the storage event runs.
            if (op === 'clear') other.clearInbox('project');
            if (op === 'logout') other.disconnectRealtime();
            if (op === 'complete' || op === 'update') {
              other.note('row', 'Finished', 2, false);
              if (op === 'complete') other.close();
            }
          },
          { capture: true, once: true },
        );
      }, op);
      await p.locator('aside article button:last-child').click();
      await p.waitForTimeout(500);
      const persisted = await p.evaluate(() => storeRows().map((x) => [x.title, x.read]));
      await p.reload();
      await p.waitForFunction(() => window.ready);
      return [persisted, await p.evaluate(() => rows())];
    },
  );
}
for (const effect of ['clear', 'logout', 'replace', 'none']) {
  test(
    `window-queue-during-import-${effect}`,
    effect === 'none' ? ['First'] : effect === 'replace' ? ['Last'] : [],
    async (p) => {
      const b = await peer(p);
      const g = await intercept(p);
      await p.evaluate(() => {
        window.q = createQueue(opts);
        window.pendingSend = q.send(short('d', 'First'), { group: 'state', critical: true });
      });
      await g.requested;
      await b.evaluate((effect) => {
        window.q = createQueue(opts);
        if (effect === 'logout') disconnectRealtime();
        if (effect === 'clear') q.clear();
        if (effect === 'replace') q.send(short('d', 'Last'), { group: 'state' });
      }, effect);
      if (effect === 'logout') await p.waitForFunction(() => window.signedOut);
      g.done(true);
      await p.evaluate(async () => await pendingSend);
      if (effect === 'replace') {
        await b.bringToFront();
        await b.evaluate(() => q.flush());
      }
      await p.waitForTimeout(90);
      return [
        ...(await p.evaluate(() => alerts.map((x) => x[1]))),
        ...(await b.evaluate(() => alerts.map((x) => x[1]))),
      ];
    },
  );
}
for (const fail of [true, false]) {
  test(`queue-click-obsolete-action-${fail}`, [], async (p) => {
    if (fail) await block(p);
    await p.evaluate(async () => {
      toast('File A', {
        id: 'job',
        duration: Infinity,
        action: { label: 'Delete A', onClick: () => log.push('deleted A') },
      });
      const q = createQueue(opts);
      await q.send(short('job', 'File B'), { critical: true });
    });
    const item = p.locator('[data-toast-id=job]');
    await item.getByText('File B', { exact: true }).waitFor();
    const btn = item.getByText('Delete A', { exact: true });
    if (await btn.count()) await btn.click();
    return p.evaluate(() => log);
  });
}
for (const strategy of ['before', 'after', 'cancel', 'replace', 'logout']) {
  test(
    `description-side-effect-${strategy}`,
    strategy === 'before' ? ['Done', 'Foreign callback'] : strategy === 'replace' ? ['New'] : [],
    (p) =>
      p.evaluate(async (s) => {
        const wait = gate(),
          started = gate(),
          cancel = new AbortController();
        const t = toast.promise(Promise.resolve('Data'), {
          id: 'r',
          loading: 'Working',
          signal: cancel.signal,
          success: async () => {
            started.resolve();
            await wait.promise;
            return 'Done';
          },
          description: () => {
            toast.info('Foreign callback', { id: 'cb' });
            return 'Details';
          },
        });
        if (s === 'after') disconnectRealtime();
        else await started.promise;
        if (s === 'logout') disconnectRealtime();
        if (s === 'cancel') cancel.abort();
        if (s === 'replace') toast('New', { id: 'r' });
        wait.resolve();
        await t;
        await pause(150);
        return toast.getToasts().map((t) => t.title);
      }, strategy),
  );
}
for (const how of ['cancelled', 'valid']) {
  test(`already-aborted-existing-owner-${how}`, how === 'cancelled' ? [['x', 'Keep']] : [['x', 'Operation']], (p) =>
    p.evaluate(async (how) => {
      toast.success('Keep', { id: 'x', duration: Infinity });
      await toast.promise(Promise.resolve('ok'), {
        id: 'x',
        loading: 'Busy',
        success: 'Operation',
        signal: how === 'cancelled' ? AbortSignal.abort() : new AbortController().signal,
      });
      await pause(100);
      return plain();
    }, how),
  );
}
for (const who of ['same', 'different']) {
  test(
    `late-promise-overwrites-new-loading-${who}`,
    who === 'same'
      ? [['q', 'Late']]
      : [
          ['z', 'New'],
          ['q', 'Late'],
        ],
    (p) =>
      p.evaluate(async (who) => {
        const a = gate();
        const t = toast.promise(a.promise, { id: 'q', loading: 'Old', success: 'Late' });
        toast.dismiss('q');
        toast.loading('New', { id: who === 'same' ? 'q' : 'z' });
        a.resolve();
        await t;
        return plain();
      }, who),
  );
}
for (const state of ['ready', 'drop']) {
  test(`delayed-import-and-clear-${state}`, [], async (p) => {
    const g = await intercept(p);
    await p.evaluate(() => {
      window.q = createQueue(opts);
      window.sent = q.send(short('save', 'Waiting'), { critical: true });
    });
    await g.requested;
    await p.evaluate(() => q.clear());
    g.done(state === 'ready');
    return p.evaluate(async () => {
      await sent;
      return plain();
    });
  });
}

// A stale click cannot open a deleted task, mark its replacement or restore the previous list.
for (const command of ['open', 'all'])
  for (const operation of ['clear', 'result']) {
    test(`read-${command}-races-${operation}`, [[], operation === 'clear' ? [] : [['Finished', false]]], async (p) => {
      const b = await peer(p);
      await p.evaluate(() => note('row', 'Initial', 1, true));
      await b.waitForFunction(() => rows()[0] === 'Initial');
      const selector = command === 'open' ? 'article button:first-child' : 'header button';
      await p.evaluate(
        ({ selector, operation }) => {
          const button = document.querySelector('aside').shadowRoot.querySelector(selector);
          button.addEventListener(
            'click',
            () => {
              if (operation === 'clear') other.clearInbox('project');
              else other.note('row', 'Finished', 2, false);
            },
            { capture: true, once: true },
          );
        },
        { selector, operation },
      );
      await p.locator(`aside ${selector}`).click();
      return p.evaluate(() => [log, storeRows().map((item) => [item.title, item.read])]);
    });
  }
for (const action of ['clear', 'replace']) {
  test(`queue-fallback-races-${action}`, action === 'clear' ? [] : ['Last'], async (p) => {
    const b = await peer(p);
    const gate = await intercept(p);
    await p.evaluate(() => {
      window.job = createQueue(opts).send(short('job', 'Old'), { critical: true });
    });
    await gate.requested;
    await b.evaluate((action) => {
      window.q = createQueue(opts);
      if (action === 'clear') q.clear();
      else q.send(short('job', 'Last'));
    }, action);
    gate.done(false);
    await p.evaluate(async () => await job);
    await b.bringToFront();
    await b.evaluate(() => q.flush());
    return [
      ...(await p.evaluate(() => plain().map((x) => x[1]))),
      ...(await b.evaluate(() => alerts.map((x) => x[1]))),
    ];
  });
}
