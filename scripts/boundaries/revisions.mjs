// Use two browsing contexts so the old view cannot repair the result after closing.
import { test, intercept, iframe, block, peer } from './browser.mjs';

for (const popup of [false, true]) {
  for (const mode of ['replace', 'clear', 'untouched', 'replace-success', 'clear-success']) {
    const expected = mode.startsWith('replace') ? ['Third'] : mode.startsWith('clear') ? [] : ['Second'];
    test((popup ? 'popup-late-' : 'late-delivery-') + mode, [expected, 0], async (p) => {
      if (popup) await peer(p);
      else await iframe(p);
      return p.evaluate(async (mode) => {
        const start = gate(),
          end = gate();
        const record = (d) => log.push(d.content.at(-1).text);
        const q = createQueue({
          ...opts,
          deliver: async (d) => {
            if (d.content.at(-1).text !== 'First') return record(d);
            start.resolve();
            await end.promise;
            if (!mode.endsWith('-success')) throw Error('offline provider');
          },
        });
        const old = q.send(short('order', 'First'), { critical: true });
        await start.promise;
        q.send(short('order', 'Second'));
        const b = other.createQueue({ ...other.opts, deliver: record });
        if (mode.startsWith('replace')) b.send(other.short('order', 'Third'));
        if (mode.startsWith('clear')) b.clear();
        end.resolve();
        await old;
        await q.flush();
        await b.flush();
        q.dispose();
        b.dispose();
        return [log, pending()];
      }, mode);
    });
  }
  for (const mode of ['clear', 'replace', 'unchanged']) {
    const expected = mode === 'unchanged' ? [['× 2', 'New']] : [];
    test((popup ? 'popup-typing-' : 'priority-while-typing-') + mode, expected, async (p) => {
      if (popup) await peer(p);
      else await iframe(p);
      await p.context().setOffline(true);
      await p.evaluate(async (v) => {
        window.q = createQueue({ ...opts, deliver: (d) => log.push(d.content.map((x) => x.text)) });
        await q.send(short('x', 'Urgent'), { critical: true });
        const b = other.createQueue(other.opts);
        if (v === 'clear') b.clear();
        if (v === 'replace') {
          b.clear();
          b.send(other.short('x', 'Ordinary'));
        }
        b.dispose();
        q.send(short('x', 'New'));
      }, mode);
      await p.locator('#typing').fill('editing');
      await p.context().setOffline(false);
      await p.waitForFunction(() => navigator.onLine);
      return p.evaluate(async () => {
        await q.flush();
        if (document.activeElement?.id !== 'typing') throw Error('typing field lost focus');
        q.dispose();
        return log;
      });
    });
  }
}
for (const variant of ['clear', 'replace', 'same']) {
  test(
    'renew-group-' + variant,
    variant === 'clear' ? ['New'] : variant === 'replace' ? ['× 3', 'New'] : ['× 2', 'New'],
    async (p) => {
      await iframe(p);
      return p.evaluate(async (v) => {
        const q = createQueue({ ...opts, deliver: (d) => log.push(...d.content.map((x) => x.text)) });
        q.send(short('x', 'Old'));
        const b = other.createQueue(other.opts);
        if (v === 'clear') b.clear();
        if (v === 'replace') b.send(other.short('x', 'Middle'));
        q.send(short('x', 'New'));
        await q.flush();
        b.dispose();
        q.dispose();
        return log;
      }, variant);
    },
  );
}
for (const variant of ['close', 'stay', 'settled', 'reverse', 'restart']) {
  test(
    'two-writers-' + variant,
    [[variant === 'restart' ? 'Restart' : 'Final'], [variant === 'restart' ? 'Restart' : 'Final']],
    async (p) => {
      const b = await peer(p);
      await p.evaluate(() =>
        notifyInbox({ id: 'job', title: 'Starting', active: true, seq: 1, sentAt: 100 }, 'project'),
      );
      await b.waitForFunction(() => rows()[0] === 'Starting');
      if (variant === 'settled') {
        await b.evaluate(() =>
          notifyInbox({ id: 'job', title: 'Final', active: false, seq: 3, sentAt: 300 }, 'project'),
        );
        await p.waitForFunction(() => rows()[0] === 'Final');
        await p.evaluate(() =>
          notifyInbox({ id: 'job', title: 'Almost', active: true, seq: 2, sentAt: 200 }, 'project'),
        );
      } else {
        await p.evaluate((v) => {
          const a = { id: 'job', title: 'Almost', active: true, seq: 2, sentAt: 200 };
          const z = { id: 'job', title: 'Final', active: false, seq: 3, sentAt: 300 };
          const restart = { id: 'job', title: 'Restart', active: true, seq: 1, sentAt: 400 };
          other.notifyInbox(v === 'reverse' ? a : v === 'restart' ? restart : z, 'project');
          if (v !== 'stay') other.close();
          notifyInbox(v === 'reverse' || v === 'restart' ? z : a, 'project');
        }, variant);
      }
      await p.waitForTimeout(1400);
      const first = await p.evaluate(() => rows());
      await p.reload();
      await p.waitForFunction(() => window.ready);
      return [first, await p.evaluate(() => rows())];
    },
  );
}
for (const q of ['?ram', '?persist'])
  for (const mode of ['resize', 'unchanged', 'logout']) {
    const target = mode === 'logout' ? [] : ['Finished'];
    test(
      'pending-center-' + mode + q,
      [target, target],
      async (p) => {
        const g = await intercept(p);
        await p.evaluate(() => {
          const detail = {
            id: 'pay',
            seq: 3,
            sentAt: 300,
            state: 'done',
            done: true,
            notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Finished' }] },
          };
          window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail }));
        });
        await g.requested;
        if (mode === 'resize') await p.evaluate(() => resize(2));
        if (mode === 'logout') await p.evaluate(() => disconnectRealtime());
        await p.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(1)))),
        );
        const res = p.waitForResponse((r) => r.url().includes('/cards-'));
        g.done(true);
        await (await res).finished();
        if (mode !== 'logout') await p.waitForFunction(() => historyRows().length === 1);
        else await p.waitForTimeout(200);
        return p.evaluate(() => [rows(), historyRows().map((t) => t.replace(/^● /, ''))]);
      },
      q,
    );
  }
for (const fail of [false, true])
  for (const mode of ['replace', 'dismiss', 'independent']) {
    test('invalid-' + mode + '-' + fail, ['rejected', mode === 'dismiss' ? [] : [['slot', 'Current']]], async (p) => {
      if (fail) await block(p);
      return p.evaluate(async (mode) => {
        const bad = toast.send({ type: 'info', title: '', id: mode === 'independent' ? 'other' : 'slot' });
        if (mode === 'dismiss') toast.dismiss('slot');
        else toast.info('Current', { id: 'slot', duration: Infinity });
        return [
          await bad.then(
            () => 'resolved',
            () => 'rejected',
          ),
          plain(),
        ];
      }, mode);
    });
  }
for (const mode of ['new-run', 'complete', 'lower-seq', 'reversed', 'single', 'equal-time']) {
  const final = mode === 'new-run' ? 'Restart' : 'Final';
  test('inbox-unmount-' + mode, [[final], [final]], async (p) => {
    await iframe(p);
    await p.evaluate(() => notifyInbox({ id: 'j', title: 'Initial', active: true, seq: 1, sentAt: 100 }, 'project'));
    await p.waitForFunction(() => other.rows()[0] === 'Initial');
    await p.evaluate((v) => {
      const a = {
        id: 'j',
        title: 'Delayed',
        active: true,
        seq: v === 'lower-seq' ? 10 : 2,
        sentAt: v === 'equal-time' ? 300 : 200,
      };
      const z = { id: 'j', title: 'Final', active: false, seq: 3, sentAt: 300 };
      const restart = { id: 'j', title: 'Restart', active: true, seq: 1, sentAt: 400 };
      other.notifyInbox(v === 'reversed' ? a : v === 'new-run' ? restart : z, 'project');
      document.querySelector('iframe').remove();
      if (v !== 'single') notifyInbox(v === 'reversed' || v === 'new-run' ? z : a, 'project');
    }, mode);
    await p.waitForTimeout(1200);
    const first = await p.evaluate(() => rows());
    await p.reload();
    await p.waitForFunction(() => window.ready);
    return [first, await p.evaluate(() => rows())];
  });
}

// A newer cancellation must win even if the tab that sent the preceding update closed.
for (const state of ['newer', 'older', 'stale-sequence', 'fresh-sequence']) {
  const titles = state === 'newer' || state === 'fresh-sequence' ? [] : ['Updated'];
  test('concurrent-retire-' + state, [titles, titles], async (p) => {
    await iframe(p);
    await p.evaluate((state) => {
      other.notifyInbox({ id: 'job', title: 'Updated', seq: 3, sentAt: 300, active: true }, 'project');
      document.querySelector('iframe').remove();
      const detail = {
        id: 'job',
        seq: state === 'stale-sequence' ? 2 : 4,
        sentAt: state === 'newer' ? 400 : state === 'older' ? 200 : 300,
        done: true,
        state: 'closed',
        notification: null,
      };
      window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail }));
    }, state);
    await p.waitForTimeout(200);
    const before = await p.evaluate(() => rows());
    await p.reload();
    await p.waitForFunction(() => window.ready);
    return [before, await p.evaluate(() => rows())];
  });
}
// The application may clear its session synchronously when storage is unavailable.
for (const surface of ['inbox', 'queue']) {
  test('error-logout-' + surface, [true, 0, []], async (p) =>
    p.evaluate(async (surface) => {
      const q = createQueue({ ...opts, onError: () => disconnectRealtime() });
      if (surface === 'queue') q.send(short('x', 'First'));
      else window.onInboxError = disconnectRealtime;
      const get = Storage.prototype.getItem;
      try {
        Storage.prototype.getItem = function (k) {
          if (k.startsWith(surface === 'inbox' ? 'sonner-ssr:inbox-row:' : 'sonner-ssr:pending:')) {
            Storage.prototype.getItem = get;
            throw Error('Simulated read failure');
          }
          return get.call(this, k);
        };
        if (surface === 'queue') q.send(short('x', 'New'));
        else note('x', 'New', 2, true);
      } finally {
        Storage.prototype.getItem = get;
      }
      await pause(100);
      return [!!window.signedOut, pending(), rows()];
    }, surface),
  );
}

// A concurrent clear cancels an edit to a missing row. A later restart or result still belongs in the list.
for (const [kind, seq, sentAt, title, active, keep] of [
  ['tick', 4, 400, 'Work 4', true, false],
  ['late', 5, 200, 'Outdated', false, false],
  ['restart', 1, 400, 'Work 1', true, true],
  ['result', 4, 400, 'Complete', false, true],
]) {
  const expected = keep ? [title] : [];
  test('cleared-row-' + kind, [expected, expected], async (p) => {
    await iframe(p);
    await p.evaluate(() => notifyInbox({ id: 'j', title: 'Work 3', seq: 3, sentAt: 300, active: true }, 'project'));
    await p.waitForFunction(() => other.rows()[0] === 'Work 3');
    await p.evaluate(
      (next) => {
        other.clearInbox('project');
        notifyInbox(next, 'project');
      },
      { id: 'j', seq, sentAt, title, active },
    );
    const first = await p.evaluate(() => rows());
    await p.reload();
    await p.waitForFunction(() => window.ready);
    return [first, await p.evaluate(() => rows())];
  });
}
