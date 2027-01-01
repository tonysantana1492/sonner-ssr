import { test, intercept } from './browser.mjs';
import { createRequire } from 'node:module';
import { once } from 'node:events';
const require = createRequire(import.meta.url);
const { WebSocketServer } = require('next/dist/compiled/ws');
const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
await once(server, 'listening');
const url = `ws://127.0.0.1:${server.address().port}`;
async function start(p, callbackOnly = false) {
  const conn = once(server, 'connection');
  await p.evaluate(async (url) => {
    const { connectSocket } = await live();
    await loadWeb();
    const view = document.createElement('sonner-notifications');
    document.body.append(view);
    const socket = new WebSocket(url);
    const stop = connectSocket(socket, { onFrame: (f) => log.push(f.seq), onError: (_e) => log.push('invalid') });
    window.wire = 0;
    socket.addEventListener('message', (e) => {
      try {
        view.receive(e.data);
      } catch {}
      window.wire++;
    });
    Object.assign(window, {
      view,
      socket,
      stop,
      read: () => [
        document.querySelector('li[data-toast-id="j"] .json-block-title')?.textContent ?? null,
        view.shadowRoot.querySelector('.json-block-title')?.textContent ?? null,
        rows(),
        historyRows().map((x) => x.replace(/^● /, '')),
      ],
    });
  }, url);
  const [ws] = await conn;
  let count = 0;
  return async (...list) => {
    for (const item of list) {
      ws.send(JSON.stringify(item));
      count++;
    }
    await p.waitForFunction((n) => wire >= n, count); // Wait until delivery has crossed both surfaces, including a cold card import.
    if (count === list.length && list[0].notification && !callbackOnly)
      await p.waitForFunction(() => read()[0] !== null);
    await p.waitForTimeout(150);
    return p.evaluate(() => read());
  };
}
function frame(seq, title, extra = {}) {
  return {
    id: 'j',
    state: 'work',
    sentAt: seq * 100,
    seq,
    done: !title,
    notification: title
      ? { type: 'info', version: 1, behavior: { sticky: true }, content: [{ kind: 'title', text: title }] }
      : null,
    ...extra,
  };
}
const visible = (t) => [t, t, [t], [t]],
  nil = [null, null, [], []];
test('socket-duplicate-stale', visible('Current'), async (p) => {
  const send = await start(p);
  return send(frame(3, 'Current'), frame(3, 'Duplicate'), frame(7, 'Late', { sentAt: 200 }));
});
test('socket-accept-after-bad-frame', [visible('Live'), ['invalid', 2]], async (p) => {
  const send = await start(p);
  return [await send({ id: 'broken' }, frame(2, 'Live')), await p.evaluate(() => log)];
});
test('socket-restart', visible('Second'), async (p) => {
  const send = await start(p);
  return send(frame(8, 'First'), frame(1, 'Second', { sentAt: 900 }), frame(10, 'Late', { sentAt: 850 }));
});
test('socket-cancel-progress', nil, async (p) => {
  const send = await start(p);
  await send(frame(1, 'First'));
  return send(frame(2, null));
});
test('socket-cancel-after-local-replacement', visible('Local'), async (p) => {
  const send = await start(p);
  await send(frame(1, 'First'));
  await p.evaluate(async () => {
    await toast.send(short('j', 'Local'));
    view.show(rich('j', 'Local'));
  });
  return send(frame(2, null));
});
test('socket-do-not-reopen-after-user-close', [null, null, ['Update'], ['Update']], async (p) => {
  const send = await start(p);
  await send(frame(1, 'First'));
  await p.evaluate(() => {
    toast.dismiss('j');
    view.dismiss('j');
  });
  return send(frame(2, 'Update'));
});
test('socket-finish-after-user-close', visible('Success'), async (p) => {
  const send = await start(p);
  await send(frame(1, 'First'));
  await p.evaluate(() => {
    toast.dismiss('j');
    view.dismiss('j');
  });
  return send(frame(2, 'Success', { done: true, state: 'completed' }));
});
test('socket-new-run-after-user-close', visible('New'), async (p) => {
  const send = await start(p);
  await send(frame(5, 'First'));
  await p.evaluate(() => {
    toast.dismiss('j');
    view.dismiss('j');
  });
  return send(frame(1, 'New', { sentAt: 600 }));
});
test('socket-logout-unsubscribes', [[], [], [], [1]], async (p) => {
  const send = await start(p);
  await send(frame(1, 'Initial'));
  await p.evaluate(() => disconnectRealtime());
  await send(frame(2, 'Next'));
  return p.evaluate(() => [plain(), rows(), historyRows(), log]);
});
test('socket-final-survives-detach', visible('Done'), async (p) => {
  const send = await start(p);
  await send(frame(1, 'Done', { done: true }));
  await p.evaluate(() => stop());
  await p.waitForTimeout(180);
  return p.evaluate(() => read());
});
test(
  'socket-progress-read-restart',
  [
    [true, 0],
    [false, 1],
  ],
  async (p) => {
    const send = await start(p);
    await send(frame(1, 'Run 15%'));
    await p.locator('aside article button:last-child').click();
    await p.locator('.ssr-center summary').click();
    await p.locator('.ssr-center div button').first().click();
    const counters = () =>
      p.evaluate(() => [
        document.querySelector('aside').shadowRoot.querySelector('header span').textContent === '0',
        Number(document.querySelector('.ssr-center summary span').textContent),
      ]);
    await send(frame(2, 'Run 45%'));
    const tick = await counters();
    await send(frame(1, 'Run 12%', { sentAt: 300 }));
    return [tick, await counters()];
  },
);
test('socket-completion-then-restart', visible('Restarted'), async (p) => {
  const send = await start(p);
  await send(frame(5, 'First', { done: true }));
  return send(frame(1, 'Restarted', { sentAt: 601 }));
});
test('socket-detach-during-callback-replacement', ['Replacement'], async (p) => {
  const send = await start(p, true);
  await p.evaluate(() => {
    toast.subscribe((type, id) => {
      if (type === 'loading') toast.success('Replacement', { id });
    });
  });
  await send(frame(1, 'First'));
  await p.evaluate(() => stop());
  return p.evaluate(() => plain().map((x) => x[1]));
});
test('socket-logout-during-callback', [[], [], [], []], async (p) => {
  const send = await start(p, true);
  await p.evaluate(() => {
    toast.subscribe((type, _id) => {
      if (type === 'loading') disconnectRealtime();
    });
  });
  await send(frame(1, 'First'));
  return p.evaluate(() => [plain(), rows(), historyRows(), log]);
});
export function closeSockets() {
  for (const s of server.clients) s.terminate();
  server.close();
}

// A history resize must preserve a card still loading from a real socket.
for (const q of ['?ram', '?persist'])
  for (const mode of ['shrink', 'grow', 'unchanged', 'logout']) {
    const target = mode === 'logout' ? [] : ['Finished'];
    test(
      'socket-center-' + mode + q,
      [target, target],
      async (p) => {
        const conn = once(server, 'connection');
        await p.evaluate(async (url) => {
          const { connectSocket } = await live();
          window.ws = new WebSocket(url);
          window.stop = connectSocket(ws, { onError: (e) => log.push(e.message) });
        }, url);
        const [socket] = await conn;
        const g = await intercept(p);
        socket.send(
          JSON.stringify({
            id: 'pay',
            seq: 3,
            sentAt: 300,
            state: 'done',
            done: true,
            notification: { version: 1, type: 'info', content: [{ kind: 'title', text: 'Finished' }] },
          }),
        );
        await g.requested;
        if (mode === 'shrink' || mode === 'grow') await p.evaluate((n) => resize(n), mode === 'grow' ? 80 : 2);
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
