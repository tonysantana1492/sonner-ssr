import { test, block, intercept, iframe } from './browser.mjs';
for (const why of ['logout', 'abort', 'replace', 'normal']) {
  test(
    `description-after-async-result-${why}`,
    why === 'normal' ? [['called'], ['Done']] : [[], why === 'replace' ? ['Next'] : []],
    (p) =>
      p.evaluate(async (why) => {
        const begin = gate(),
          end = gate();
        const a = new AbortController();
        const task = toast.promise(Promise.resolve('Order'), {
          id: 'job',
          loading: 'Loading',
          signal: a.signal,
          async success() {
            begin.resolve();
            await end.promise;
            return 'Done';
          },
          description(value) {
            log.push('called');
            return value;
          },
        });
        await begin.promise;
        if (why === 'logout') disconnectRealtime();
        if (why === 'abort') a.abort();
        if (why === 'replace') toast.success('Next', { id: 'job' });
        end.resolve();
        await task;
        return [log, plain().map((x) => x[1])];
      }, why),
  );
}
test('preaborted-suppresses-publication', [[], [], []], (p) =>
  p.evaluate(async () => {
    toast.subscribe((type) => log.push(type));
    await toast.promise(Promise.resolve(1), {
      id: 'p',
      signal: AbortSignal.abort(),
      loading: 'Loading',
      success: 'Done',
    });
    return [log, plain(), toast.getHistory().map((x) => x.type)];
  }),
);
test('abort-loading-cleanly', [[], 0], (p) =>
  p.evaluate(async () => {
    const ctl = new AbortController(),
      end = gate();
    const task = toast.promise(end.promise, { id: 'p', signal: ctl.signal, loading: 'Loading', success: 'Done' });
    await pause(80);
    ctl.abort();
    end.resolve(1);
    await task;
    await pause(80);
    return [plain(), document.querySelectorAll('[data-toast-id]').length];
  }),
);
test('abort-detached-loading-and-reuse', [['a', 'other']], (p) =>
  p.evaluate(async () => {
    const ctl = new AbortController(),
      job = gate();
    const t = toast.promise(job.promise, { id: 'a', signal: ctl.signal, loading: 'Loading', success: 'Late' });
    toast.dismiss('a');
    toast.loading('other', { id: 'a' });
    ctl.abort();
    job.resolve(1);
    await t;
    return plain();
  }),
);
for (const fail of [true, false]) {
  test(`queue-preserves-controls-${fail}`, ['Replaced', 0, 0, 0], async (p) => {
    if (fail) await block(p);
    await p.evaluate(async () => {
      toast.info('Old', {
        id: 'save',
        duration: Infinity,
        action: { label: 'Undo old', onClick: () => log.push('Undo') },
        onDismiss: () => log.push('Dismissed old'),
      });
      const q = createQueue({ ...opts, persist: false });
      await q.send(
        {
          id: 'save',
          title: 'Replaced',
          type: 'info',
          behavior: { sticky: true, closeButton: false, gestures: false },
        },
        { critical: true },
      );
      q.dispose();
    });
    const el = p.locator('[data-toast-id=save]');
    await el.getByText('Replaced', { exact: true }).waitFor();
    const old = await el.getByText('Undo old').count();
    const close = await el.locator('[data-close-button]').count();
    const events = await p.evaluate(() => {
      toast.dismiss('save');
      return log.length;
    });
    return ['Replaced', old, close, events];
  });
  test(`send-preserves-controls-${fail}`, [0, 0, 1], async (p) => {
    if (fail) await block(p);
    await p.evaluate(async () => {
      toast.info('Old', {
        id: 'save',
        duration: Infinity,
        action: { label: 'Undo old', onClick: () => log.push('Undo') },
      });
      await toast.send(
        {
          id: 'save',
          title: 'Replaced',
          type: 'info',
          behavior: { sticky: true, closeButton: false, gestures: false },
        },
        { onClose: () => log.push('Close') },
      );
    });
    const el = p.locator('[data-toast-id=save]');
    await el.getByText('Replaced', { exact: true }).waitFor();
    return [
      await el.getByText('Undo old').count(),
      await el.locator('[data-close-button]').count(),
      await p.evaluate(() => {
        toast.dismiss('save');
        return log.length;
      }),
    ];
  });
}
test('queue-clear-another-handle-during-download', [[], 0], async (p) => {
  const g = await intercept(p);
  await p.evaluate(() => {
    window.a = createQueue(opts);
    a.send(short('save', 'Waiting'));
    window.b = createQueue(opts);
    window.flush = a.flush();
  });
  await g.requested;
  await p.evaluate(() => b.clear());
  g.done(true);
  return p.evaluate(async () => {
    await flush;
    return [plain(), pending()];
  });
});
test('queue-clear-own-handle-during-download', [[], 0], async (p) => {
  const g = await intercept(p);
  await p.evaluate(() => {
    window.a = createQueue(opts);
    a.send(short('save', 'Waiting'));
    window.flush = a.flush();
  });
  await g.requested;
  await p.evaluate(() => a.clear());
  g.done(true);
  return p.evaluate(async () => {
    await flush;
    return [plain(), pending()];
  });
});
test('queue-recovered-group-replacement', [['New'], 0], (p) =>
  p.evaluate(async () => {
    const cfg = { ...opts, deliver: (d) => log.push(d.content.at(-1).text) };
    const a = createQueue(cfg);
    a.send(short('key', 'Old'), { group: 'shared' });
    const b = createQueue(cfg);
    b.send(short('key', 'New'), { group: 'shared' });
    await a.flush();
    await b.flush();
    return [log, pending()];
  }),
);
test('queue-same-group-one-handle', [['New'], 0], (p) =>
  p.evaluate(async () => {
    const a = createQueue({ ...opts, deliver: (d) => log.push(d.content.at(-1).text) });
    a.send(short('key', 'Old'), { group: 'shared' });
    a.send(short('key', 'New'), { group: 'shared' });
    await a.flush();
    return [log, pending()];
  }),
);
test('queue-logout-during-download', [[], 0], async (p) => {
  const g = await intercept(p);
  await p.evaluate(() => {
    window.q = createQueue(opts);
    window.sent = q.send(short('save', 'Waiting'), { critical: true });
  });
  await g.requested;
  await p.evaluate(() => disconnectRealtime());
  g.done(false);
  return p.evaluate(async () => {
    await sent;
    return [plain(), pending()];
  });
});
for (const edit of ['mark', 'progress', 'none']) {
  test(`remote-clear-followed-by-${edit}`, [[], [], []], async (p) => {
    await iframe(p);
    await p.evaluate(() => note('A', 'Work 1', 1, true));
    await p.waitForFunction(() => other.rows().length === 1);
    return p.evaluate(async (edit) => {
      other.clearInbox('project');
      if (edit === 'mark')
        document.querySelector('aside').shadowRoot.querySelector('article button:last-child').click();
      if (edit === 'progress') note('A', 'Work 2', 2, true);
      await pause(1150);
      return [rows(), other.rows(), storeRows().map((x) => x.title)];
    }, edit);
  });
}
test('remote-progress-and-read', [['Work 2', true]], async (p) => {
  await iframe(p);
  await p.evaluate(() => note('A', 'Work 1', 1, true));
  await p.waitForFunction(() => other.rows().length === 1);
  return p.evaluate(async () => {
    other.note('A', 'Work 2', 2, true);
    document.querySelector('aside').shadowRoot.querySelector('article button:last-child').click();
    await pause(1250);
    return storeRows().map((x) => [x.title, x.read]);
  });
});
test('remote-completion-and-old-read', [['Completed', false]], async (p) => {
  await iframe(p);
  await p.evaluate(() => note('A', 'Work 1', 1, true));
  await p.waitForFunction(() => other.rows().length === 1);
  return p.evaluate(async () => {
    other.note('A', 'Completed', 2, false);
    document.querySelector('aside').shadowRoot.querySelector('article button:last-child').click();
    await pause(200);
    return storeRows().map((x) => [x.title, x.read]);
  });
});
test('remote-completion-and-old-read-after-sync', [['Completed', true]], async (p) => {
  await iframe(p);
  await p.evaluate(() => note('A', 'Work 1', 1, true));
  await p.waitForFunction(() => other.rows().length === 1);
  await p.evaluate(() => other.note('A', 'Completed', 2, false));
  await p.waitForFunction(() => rows()[0] === 'Completed');
  await p.locator('aside article button:last-child').click();
  return p.evaluate(() => storeRows().map((x) => [x.title, x.read]));
});
for (const query of ['?ram', '?persist']) {
  test(
    `center-reduce-limit${query}`,
    1,
    async (p) => {
      await p.evaluate(async () => {
        for (let i = 0; i < 3; i++) await toast.send(short(`row${i}`, `Note ${i}`));
      });
      await p.waitForFunction(() => historyRows().length === 3);
      await p.evaluate(() => resize(1));
      await p.waitForFunction(() => historyRows().length === 1);
      return p.evaluate(() => historyRows().length);
    },
    query,
  );
}
test('logout-suppresses-history-and-inbox', [[], [], []], (p) =>
  p.evaluate(async () => {
    toast.subscribe((_type, id) => {
      if (id === 'x') disconnectRealtime();
    });
    await toast.send(short('x', 'X'));
    await pause(150);
    return [plain(), rows(), historyRows()];
  }),
);

test('preaborted-keeps-unwrap-and-finally', [42, ['finally'], [['same', 'Original']]], (p) =>
  p.evaluate(async () => {
    toast.info('Original', { id: 'same', duration: Infinity });
    const task = toast.promise(async () => 42, {
      id: 'same',
      signal: AbortSignal.abort(),
      loading: 'Busy',
      success: 'Done',
      finally: () => log.push('finally'),
    });
    return [await task.unwrap(), log, plain()];
  }),
);
test('description-after-async-error-abort', ['failure', [], []], (p) =>
  p.evaluate(async () => {
    const begin = gate(),
      end = gate(),
      ctrl = new AbortController();
    const task = toast.promise(Promise.reject('failure'), {
      id: 'job',
      signal: ctrl.signal,
      loading: 'Waiting',
      async error() {
        begin.resolve();
        await end.promise;
        return 'Failed';
      },
      description() {
        log.push('late');
        return 'Details';
      },
    });
    await begin.promise;
    ctrl.abort();
    end.resolve();
    return [await task.catch((reason) => reason), log, plain()];
  }),
);
