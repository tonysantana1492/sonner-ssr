import { test, block, intercept } from './browser.mjs';
for (const fail of [true, false]) {
  for (const field of ['actions', 'description', 'type', 'icon', 'behavior']) {
    test(`invalid-${field}-${fail ? 'fallback' : 'normal'}`, ['rejected', 0], async (p) => {
      if (fail) await block(p);
      return p.evaluate(async (field) => {
        const invalid = {
          actions: { type: 'custom', value: 'a', label: 'Approve' },
          description: false,
          type: 'not-a-type',
          icon: 0,
          behavior: { duration: -50 },
        };
        const result = await toast.send({ ...short('x', 'Job'), [field]: invalid[field] }).then(
          () => 'accepted',
          () => 'rejected',
        );
        return [result, toast.getToasts().length];
      }, field);
    });
  }
  test(`stale-content-same-key-${fail}`, [['x', 'Latest']], async (p) => {
    const g = await intercept(p);
    await p.evaluate(() => {
      window.sent = toast.send(short('x', 'First'));
    });
    await g.requested;
    await p.evaluate(() => {
      toast.success('Latest', { id: 'x', duration: Infinity });
    });
    g.done(!fail);
    return p.evaluate(async () => {
      await sent;
      return plain();
    });
  });
  test(`two-sends-one-id-${fail}`, ['Latest', 1], async (p) => {
    if (fail) await block(p);
    await p.evaluate(
      async () => await Promise.all([toast.send(short('x', 'First')), toast.send(short('x', 'Latest'))]),
    );
    await p.locator('[data-toast-id=x]').getByText('Latest', { exact: true }).waitFor();
    return ['Latest', await p.locator('[data-toast-id=x]').count()];
  });
  test(`sticky-beats-duration-${fail}`, 1, async (p) => {
    if (fail) await block(p);
    await p.evaluate(() =>
      toast.send({ type: 'info', id: 'job', title: 'In progress', behavior: { duration: 250, sticky: true } }),
    );
    await p.waitForTimeout(800);
    return p.locator('[data-toast-id=job]').count();
  });
}
test('timer-focus-pauses', [true, false], async (p) => {
  await p.evaluate(() => {
    toast('Stay', { id: 'hold', duration: 1000, action: { label: 'Pause', onClick: () => {} } });
  });
  const el = p.locator('[data-toast-id=hold]');
  await el.locator('[data-action]').focus();
  await p.waitForTimeout(1300);
  const held = await el.isVisible();
  await p.locator('#typing').focus();
  await p.waitForTimeout(1350);
  return [held, await el.isVisible()];
});
test('non-dismissible-escape', [true, 0], async (p) => {
  await p.evaluate(() => {
    toast('Pinned', {
      id: 'pin',
      duration: Infinity,
      action: { label: 'Action', onClick: () => {} },
      dismissible: false,
      closeButton: true,
    });
  });
  const el = p.locator('[data-toast-id=pin]');
  await el.locator('[data-action]').focus();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(110);
  return [await el.isVisible(), await el.locator('[data-close-button]').count()];
});
test('dismiss-escape-once', [['dismiss'], false], async (p) => {
  await p.evaluate(() => {
    toast('Closable', {
      id: 'esc',
      duration: Infinity,
      action: { label: 'Action', onClick: () => {} },
      onDismiss: () => log.push('dismiss'),
      onAutoClose: () => log.push('auto'),
    });
  });
  const el = p.locator('[data-toast-id=esc]');
  await el.locator('[data-action]').focus();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(110);
  return [await p.evaluate(() => log), await el.isVisible()];
});
test('progress-escapes-replacement', [['id', 'Newest']], async (p) => {
  await p.evaluate(() => {
    toast('Old', {
      id: 'id',
      duration: Infinity,
      action: {
        label: 'Confirm',
        onClick: () => toast.success('Newest', { id: 'id', duration: Infinity, replace: true }),
      },
    });
  });
  await p.locator('[data-action]').click();
  return p.evaluate(() => plain());
});
for (const away of ['offline', 'typing']) {
  test(`queue-defer-${away}`, [[], ['Deferred']], async (p) => {
    if (away === 'offline') await p.context().setOffline(true);
    else await p.locator('#typing').focus();
    try {
      const before = await p.evaluate(async () => {
        window.q = createQueue({ ...opts, delay: 100, deliver: (d) => log.push(d.content.at(-1).text) });
        q.send(short('q', 'Deferred'));
        await q.flush();
        await pause(200);
        return log;
      });
      if (away === 'offline') await p.context().setOffline(false);
      else await p.locator('#typing').blur();
      await p.waitForFunction(() => log.length > 0);
      return [before, await p.evaluate(() => log)];
    } finally {
      await p.context().setOffline(false);
    }
  });
}
test('queue-failed-delivery-retry', [3, 2, 0], (p) =>
  p.evaluate(async () => {
    let count = 0,
      errors = 0;
    const q = createQueue({
      ...opts,
      delay: 10,
      retryMs: 20,
      onError: () => errors++,
      deliver: () => {
        count++;
        if (count < 3) throw Error('wait');
      },
    });
    q.send(short('x', 'Data'));
    await pause(600);
    return [count, errors, pending()];
  }),
);
test('queue-dispose-recover-once', [['Data'], 0], async (p) => {
  await p.evaluate(() => {
    const q = createQueue(opts);
    q.send(short('x', 'Data'));
    q.dispose();
  });
  await p.reload();
  await p.waitForFunction(() => window.ready);
  return p.evaluate(async () => {
    const q = createQueue({ ...opts, deliver: (d) => log.push(d.content.at(-1).text) });
    await q.flush();
    await q.flush();
    return [log, pending()];
  });
});
test('clear-scope-boundary', [['B'], []], async (p) => {
  await p.evaluate(() => {
    note('a', 'A');
    clearInbox('project');
    note('b', 'B');
    clearInbox('project-other');
  });
  const own = await p.evaluate(() => rows());
  await p.evaluate(() => disconnectRealtime());
  await p.reload();
  await p.waitForFunction(() => window.ready);
  return [own, await p.evaluate(() => rows())];
});
test('observer-superseded-card', [['owner', 'Latest'], ['Outdated']], async (p) => {
  await p.evaluate(async () => {
    const off = toast.subscribe((type, id) => {
      if (id === 'owner' && type === 'info') toast.success('Latest', { id: 'owner', replace: true });
    });
    await toast.send(short('owner', 'Outdated'));
    off();
  });
  await p.waitForTimeout(180);
  return p.evaluate(() => [plain()[0], rows()]);
});
test('old-during-aborted-new-promise', [['slot', 'Saved']], (p) =>
  p.evaluate(async () => {
    const end = gate(),
      old = toast.promise(end.promise, { id: 'slot', loading: 'Saving', success: 'Saved' });
    await toast.promise(Promise.resolve(2), {
      id: 'slot',
      signal: AbortSignal.abort(),
      loading: 'Second',
      success: 'Other',
    });
    end.resolve();
    await old;
    return plain();
  }),
);
