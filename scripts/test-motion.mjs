// Updates, arrivals and departures in both JSON renderers. Set BROWSER to firefox or webkit to repeat the checks.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import 'sonner-ssr/web';
import {createRoot} from 'react-dom/client';
import {createElement} from 'react';
import {createFlash,toast,Toaster} from 'sonner-ssr';
import {showCard} from './dist/cards.js';
createRoot(document.querySelector('main')).render(createElement(Toaster,{theme:'system',closeButton:true,appearance:{preset:'glass'}}));
let version=0;
window.api={
  react:{
    show:(doc)=>{const {id,...rest}=doc;showCard(rest,{event:createFlash(doc.type,'Title',{id}),instanceKey:id+version++})},
    tick:(doc)=>{const {id,...rest}=doc;showCard(rest,{event:createFlash(doc.type,'Title',{id})})},
    dismiss:(id)=>toast.dismiss(id)},
  web:{
    show:(doc)=>document.querySelector('sonner-notifications').show(doc),
    tick:(doc)=>document.querySelector('sonner-notifications').show(doc),
    dismiss:(id)=>document.querySelector('sonner-notifications').dismiss(id)},
};
window.panels=(name)=>[...(name==='web'?document.querySelector('sonner-notifications').shadowRoot:document).querySelectorAll('[data-sonner-toast]')];
// Resolves in the same task as the update, before a frame can pass. The first card may not be there yet.
window.says=(name,text)=>new Promise((done)=>{const look=()=>window.panels(name)[0]?.textContent.includes(text)?done():setTimeout(look);look()});
window.moving=(el)=>el.getAnimations({subtree:true}).filter(a=>a.id==='ssr-motion').length;
`,
  },
  bundle: true,
  write: false,
  platform: 'browser',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const icon = (name) => ({ kind: 'icon', name, size: 28 });
const doc = (id, name, title, more = [], extra = {}) => ({
  version: 1,
  id,
  type: name === 'info' ? 'info' : 'success',
  behavior: { sticky: true },
  content: [
    {
      kind: 'row',
      gap: 10,
      children: [icon(name), { kind: 'column', children: [{ kind: 'title', text: title }] }],
    },
    ...more,
  ],
  ...extra,
});
const long = {
  kind: 'description',
  text: 'The table by the window is yours. Ask for Elena when you arrive, she has the details.',
};
const progress = (value) => [
  { kind: 'description', text: value + '% uploaded' },
  { kind: 'progress', value },
];
const actions = {
  kind: 'actions',
  items: [
    {
      type: 'custom',
      value: 'one',
      label: 'Remind me',
      icon: 'none',
      close: false,
    },
    {
      type: 'custom',
      value: 'two',
      label: 'Later',
      icon: 'none',
      close: false,
    },
  ],
};
const type = process.env.BROWSER ?? 'chromium';
const browser = await { chromium, firefox, webkit }[type].launch();
async function open(options = {}) {
  const page = await browser.newPage({
    viewport: { width: 900, height: 700 },
    ...options,
  });
  // Only a page that is stuck should reach this. A slow runner is not a failure.
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => assert.fail(e));
  await page.route('http://localhost/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://localhost/');
  await page.setContent('<main></main><sonner-notifications></sonner-notifications>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => addEventListener('sonner-ssr:action', (e) => e.preventDefault()));
  return page;
}
const call = (page, name, method, value) =>
  page.evaluate(([name, method, value]) => window.api[name][method](value), [name, method, value]);
const count = (page, name) => page.evaluate((name) => window.panels(name).length, name);
// Wait until nothing moves and past the 400 ms window that treats changes as a burst.
const settle = async (page) => {
  await page.waitForTimeout(450);
  await page.waitForFunction(() =>
    ['react', 'web'].every((name) =>
      window.panels(name).every((p) => !window.moving(p) && !p.querySelector('.qa-ghost') && !p.inert),
    ),
  );
};
try {
  for (const name of ['react', 'web']) {
    const page = await open();
    await call(page, name, 'show', doc('order', 'info', 'Order received'));
    await settle(page);

    // A new state keeps the icon, grows from the old height and fades only what changed.
    const start = await page.evaluate(
      async ([name, next]) => {
        const height = window.panels(name)[0].offsetHeight;
        // Hold every animation as it is created and walk its timeline by hand.
        // Software rendering can take longer than the whole change to paint one frame.
        const animate = Element.prototype.animate;
        const held = [];
        const made = new Promise((resolve) => {
          Element.prototype.animate = function (frames, options) {
            const a = animate.call(this, frames, options);
            if (options?.id === 'ssr-motion') {
              a.pause();
              held.push(a);
              queueMicrotask(resolve);
            }
            return a;
          };
        });
        window.api[name].show(next);
        await made;
        Element.prototype.animate = animate;
        const panel = window.panels(name)[0];
        const ghost = panel.querySelector('.qa-ghost');
        const samples = [];
        for (let time = 0; time < 520; time += 40) {
          for (const a of held) a.currentTime = time;
          samples.push(panel.offsetHeight);
        }
        const copy = {
          hidden: ghost?.getAttribute('aria-hidden'),
          inert: ghost?.inert,
          text: ghost?.textContent,
        };
        for (const a of held) a.finish();
        await Promise.all(held.map((a) => a.finished));
        samples.push(panel.offsetHeight);
        return {
          height,
          samples,
          ...copy,
          left: panel.querySelectorAll('.qa-ghost').length,
        };
      },
      [name, doc('order', 'info', 'Your table is ready', [long, actions])],
    );
    const end = start.samples.at(-1);
    assert.ok(end > start.height + 30, name + ' grows ' + JSON.stringify(start));
    assert.ok(
      Math.abs(start.samples[0] - start.height) <= 1,
      name + ' starts at the old height ' + JSON.stringify(start),
    );
    assert.ok(
      start.samples.every((h, i, all) => !i || h >= all[i - 1] - 1),
      name + ' grows without jumping',
    );
    assert.equal(start.hidden, 'true');
    assert.equal(start.inert, true);
    assert.ok(start.text.includes('Order received'));
    // Fails here if the outgoing copy is not removed.
    await settle(page);

    // Actions stay usable during the change and confirm in place.
    await call(page, name, 'show', doc('order', 'success', 'Confirmed', [actions]));
    await page.getByRole('button', { name: 'Remind me' }).click();
    const pressed = page.getByRole('button', { name: 'Remind me' });
    assert.equal(await pressed.getAttribute('data-done'), '');
    assert.ok((await page.getByText('Remind me ✓').count()) === 1, name + ' announces the action');
    await page.waitForFunction((name) => !window.panels(name)[0].querySelector('[data-done]'), name);

    // Numbers tick in place. No copies, no fading.
    await call(page, name, 'tick', doc('order', 'info', 'Uploading', progress(10)));
    await settle(page);
    for (const value of [30, 55, 80]) {
      const result = await page.evaluate(
        ([name, next]) => {
          window.api[name].tick(next);
          return window.says(name, next.content.at(-1).value + '% uploaded').then(() => {
            const panel = window.panels(name)[0];
            return {
              moving: window.moving(panel),
              ghost: !!panel.querySelector('.qa-ghost'),
              value: panel.querySelector('progress').value,
              text: panel.textContent.includes(next.content.at(-1).value + '% uploaded'),
            };
          });
        },
        [name, doc('order', 'info', 'Uploading', progress(value))],
      );
      assert.deepEqual(result, { moving: 0, ghost: false, value, text: true }, name + ' ticks in place');
    }

    // Between two numbers light keeps running along the bar, the same light from one number to the next.
    const flow = (page) =>
      page.evaluate((name) => {
        const [run] = window.panels(name)[0].querySelector('progress').getAnimations();
        return run ? [run.playState, run.effect.getTiming().iterations === Infinity, run.startTime] : [];
      }, name);
    await call(page, name, 'tick', doc('order', 'info', 'Uploading', progress(42)));
    await settle(page);
    const running = await flow(page);
    assert.deepEqual(running.slice(0, 2), ['running', true], name + ' keeps the bar alive while it waits');
    // Held at two moments, the light has moved in the filled part and never enters the rest, which is still to do.
    // The rounded end is out, because its edge can change by a shade.
    const bar = page.locator('progress');
    const strip = async (time) => {
      await bar.evaluate((el, time) => {
        const [run] = el.getAnimations();
        run.pause();
        run.currentTime = time;
      }, time);
      const { x, y, width, height } = await bar.boundingBox();
      const half = (from, to) =>
        page.screenshot({ clip: { x: x + width * from, y, width: width * (to - from), height } });
      return [await half(0.06, 0.4), await half(0.45, 0.97)];
    };
    const [early, late] = [await strip(200), await strip(1100)];
    assert.ok(!early[0].equals(late[0]), name + ' moves light over the filled part');
    assert.ok(early[1].equals(late[1]), name + ' leaves the rest still');
    await bar.evaluate(async (el) => {
      const [run] = el.getAnimations();
      run.play();
      await run.ready;
    });
    const before = (await flow(page))[2];
    await call(page, name, 'tick', doc('order', 'info', 'Uploading', progress(43)));
    await settle(page);
    const [state, repeats, after] = await flow(page);
    assert.deepEqual([state, repeats], ['running', true], name + ' still animates after a tick');
    // Firefox can round a startTime assigned to a replacement element by a fraction of a millisecond.
    // We sought to 1100 ms above, so a restart is well outside this tolerance.
    const tolerance = type === 'firefox' ? 0.1 : 0;
    assert.ok(
      Number.isFinite(before) && Number.isFinite(after) && Math.abs(after - before) <= tolerance,
      `${name} changed the light's start time from ${before} to ${after} ms`,
    );
    // Nothing runs once it is full, or when the card says it stopped.
    await call(page, name, 'tick', doc('order', 'info', 'Uploading', progress(100)));
    await settle(page);
    assert.deepEqual(await flow(page), [], name + ' rests when full');
    await call(page, name, 'show', { ...doc('order', 'info', 'Stopped', progress(62)), type: 'error' });
    await settle(page);
    assert.deepEqual(await flow(page), [], name + ' rests on an error');

    // A burst always ends on the last state, without leftovers.
    await page.evaluate(
      ([name, docs]) => {
        for (const d of docs) window.api[name].show(d);
      },
      [name, ['One', 'Two', 'Three', 'Final'].map((t) => doc('order', 'info', t, t === 'Two' ? [long] : []))],
    );
    await settle(page);
    const burst = await page.evaluate((name) => {
      const panel = window.panels(name)[0];
      return [panel.textContent.includes('Final'), panel.querySelectorAll('.qa-ghost').length, window.moving(panel)];
    }, name);
    assert.deepEqual(burst, [true, 0, 0], name + ' burst');

    // Departures close the gap and leave nothing behind.
    await call(page, name, 'show', doc('second', 'success', 'Second'));
    await settle(page);
    assert.equal(await count(page, name), 2);
    await call(page, name, 'dismiss', 'second');
    await settle(page);
    assert.equal(await count(page, name), 1);
    await call(page, name, 'dismiss');
    await settle(page);
    assert.equal(await count(page, name), 0);

    // The arrival light runs once and cleans up. An update with the same ID keeps it going on the new card.
    const lights = (page) =>
      page.evaluate((name) => {
        const root = name === 'web' ? document.querySelector('sonner-notifications').shadowRoot : document;
        return root.querySelectorAll('canvas[data-light]').length;
      }, name);
    const lit = { appearance: { glow: true } };
    // The light is there before the card, and sits exactly around it. Its clock stands still while it is
    // measured, because it lasts under a second and a busy machine can take longer than that.
    const [drawn, offset, hidden] = await page.evaluate(
      async ([name, next]) => {
        const root = name === 'web' ? document.querySelector('sonner-notifications').shadowRoot : document,
          now = performance.now();
        performance.now = () => now;
        window.api[name].show(next);
        await window.says(name, 'Look here');
        const panel = window.panels(name)[0],
          canvases = root.querySelectorAll('canvas[data-light]'),
          own = panel.getAnimations().find((a) => a.id === 'ssr-motion');
        own.pause();
        own.currentTime = 100;
        const opacity = getComputedStyle(panel).opacity;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const b = canvases[0].getBoundingClientRect();
        own.finish();
        const a = panel.getBoundingClientRect();
        delete performance.now;
        return [
          canvases.length,
          Math.abs(a.left - b.left - 48) + Math.abs(a.top - b.top - 48) + Math.abs(a.width - b.width + 96),
          opacity,
        ];
      },
      [name, doc('lit', 'info', 'Look here', [], lit)],
    );
    assert.equal(drawn, 1, name + ' lights the border');
    assert.ok(offset < 1.5, name + ' light is off by ' + offset);
    assert.equal(hidden, '0');
    await call(page, name, 'show', doc('lit', 'info', 'Still here', [], lit));
    await page.evaluate((name) => window.says(name, 'Still here'), name);
    assert.ok((await lights(page)) <= 1, name + ' lights once');
    await page.waitForFunction(
      (name) =>
        !(name === 'web' ? document.querySelector('sonner-notifications').shadowRoot : document).querySelector(
          'canvas[data-light]',
        ),
      name,
    );
    await call(page, name, 'show', doc('lit', 'info', 'And again', [], lit));
    await page.evaluate((name) => window.says(name, 'And again'), name);
    assert.equal(await lights(page), 0, name + ' does not light an update');
    await settle(page);
    await call(page, name, 'dismiss', 'lit');
    await settle(page);

    // still and reduced motion change instantly.
    const still = { appearance: { still: true, glow: true } };
    await call(page, name, 'show', doc('still', 'info', 'Before', [], still));
    const instant = (page, id, extra) =>
      page.evaluate(
        async ([name, next]) => {
          window.api[name].show(next);
          await window.says(name, 'After');
          const panel = window.panels(name)[0];
          return [
            window.moving(panel),
            panel.querySelectorAll('.qa-ghost').length,
            panel.textContent.includes('After'),
          ];
        },
        [name, doc(id, 'info', 'After', [long], extra)],
      );
    assert.deepEqual(await instant(page, 'still', still), [0, 0, true]);
    assert.equal(await lights(page), 0);
    await page.close();
    const quiet = await open({ reducedMotion: 'reduce' });
    await call(quiet, name, 'show', doc('quiet', 'info', 'Before', [], lit));
    assert.deepEqual(await instant(quiet, 'quiet', lit), [0, 0, true]);
    assert.equal(await lights(quiet), 0);
    await call(quiet, name, 'show', doc('quiet', 'info', 'Uploading', progress(42)));
    await quiet.evaluate((name) => window.says(name, '42% uploaded'), name);
    assert.deepEqual(await flow(quiet), [], name + ' keeps the bar still with reduced motion');
    await call(quiet, name, 'dismiss');
    await quiet.waitForTimeout(50);
    assert.equal(await count(quiet, name), 0);
    await quiet.close();
    console.log(type, name, 'state changes, ticks, bursts, departures and reduced motion passed');
  }

  // The rest of a Web Component stack glides from where it was painted.
  const page = await open();
  for (const id of ['a', 'b', 'c']) await call(page, 'web', 'show', doc(id, 'info', 'Card ' + id));
  await settle(page);
  const stack = await page.evaluate(
    async (next) => {
      const top = () =>
        Object.fromEntries(
          window
            .panels('web')
            .map((p) => [p.textContent.match(/Card (\w)/)?.[1] ?? 'new', p.getBoundingClientRect().top]),
        );
      const before = top();
      window.api.web.show(next);
      const at0 = top();
      // Wait for the movement itself. A busy WebKit can go 800 ms without painting one frame.
      await Promise.all(
        document
          .querySelector('sonner-notifications')
          .shadowRoot.getAnimations()
          .filter((a) => a.id === 'ssr-motion')
          .map((a) => a.finished),
      );
      const added = top();
      window.api.web.dismiss('b');
      return { before, at0, added, gone: top() };
    },
    doc('d', 'info', 'Fourth', [long]),
  );
  for (const id of ['b', 'c']) {
    assert.ok(Math.abs(stack.before[id] - stack.at0[id]) < 2, 'card ' + id + ' starts where it was');
    assert.ok(stack.added[id] < stack.before[id] - 20, 'card ' + id + ' makes room');
  }
  assert.ok(Math.abs(stack.gone.c - stack.added.c) < 2);
  // Disconnecting mid-exit leaves no card behind.
  assert.equal(
    await page.evaluate(async () => {
      const host = document.querySelector('sonner-notifications');
      host.dismiss();
      host.remove();
      // It waits a moment, because to move in the page is to leave it too.
      await null;
      return host.shadowRoot.querySelectorAll('.entry').length;
    }),
    0,
  );
  console.log(type, 'stack and disconnect passed');
} finally {
  await browser.close();
}
