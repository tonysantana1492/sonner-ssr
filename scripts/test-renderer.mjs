import { build } from 'esbuild';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const bundle = await build({
  jsx: 'automatic',
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {NotificationCenter,Toaster,registerActions,toast as native} from 'sonner-ssr';
registerActions({undo:async event=>document.body.dataset.undo=event.title});
window.native=native;
window.custom=()=>native.custom(id=><button onClick={()=>native.dismiss(id)}>Custom {id}</button>,{id:'content'});
function send(){
 const id='publish';
 native.loading('Saving',{id});
 setTimeout(()=>native.send({id,type:'success',title:'Published',behavior:{duration:9000,startExpanded:true},appearance:{preset:'glass'},actions:[{label:'Undo',type:'undo'},{type:'copy',label:'Copy',value:'Shared',close:false}]}),120);
}
const root=createRoot(document.querySelector('main'));
window.configure=props=>root.render(<>{props&&<Toaster closeButton {...props}/>}<NotificationCenter storageKey="test"/><button onClick={send}>Test</button></>);window.configure({});`,
  },
  bundle: true,
  outdir: 'out',
  write: false,
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ permissions: ['clipboard-write', 'clipboard-read'] });
  page.setDefaultTimeout(4500);
  await page.route('http://localhost/**', (r) => r.fulfill({ contentType: 'text/html', body: '<main></main>' }));
  async function load() {
    await page.goto('http://localhost/');
    for (const f of bundle.outputFiles)
      if (f.path.endsWith('.css')) await page.addStyleTag({ content: f.text });
      else await page.addScriptTag({ content: f.text });
  }
  await load();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => window.native.info('First', { id: 'key', duration: 500 }));
  const item = page.locator('[data-toast-id="key"]');
  const close = item.getByRole('button');
  await close.focus();
  await page.waitForTimeout(580);
  await page.evaluate(() => window.native.success('Updated', { id: 'key', duration: 420 }));
  await page.waitForTimeout(490);
  assert.equal(await close.evaluate((el) => el === document.activeElement), true);
  await page.getByText('Test').focus();
  await page.waitForTimeout(160);
  assert.equal(await item.count(), 1);
  await item.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    window.native.info('Leaving', { id: 'key', duration: 30 });
    window.native.dismiss('key');
    window.native.info('New', { id: 'key', duration: 1000 });
    window.native.success('latest'.repeat(40), { id: 'key', duration: 1000 });
  });
  await page.waitForTimeout(100);
  assert.equal(await item.locator('[data-title]').textContent(), 'latest'.repeat(40));
  assert.ok(
    await item.evaluate((el) => el.getBoundingClientRect().right <= innerWidth && el.scrollWidth <= el.clientWidth),
  );
  await item.hover();
  await close.click();
  await item.waitFor({ state: 'detached' });
  console.log('Focus, timer reset, ID reuse, latest update and mobile width passed.');
  await page.evaluate(() =>
    window.configure({
      theme: 'system',
      id: 'demo',
      position: 'bottom-center',
      mobileOffset: 20,
      containerAriaLabel: 'Updates',
      closeButtonPosition: 'left',
      popover: true,
    }),
  );
  const box = page.locator('[data-toaster-id=demo]');
  await box.waitFor({ state: 'attached' });
  await page.evaluate(() => window.native.success('Scoped', { id: 's', toasterId: 'demo', duration: Infinity }));
  assert.equal(await box.locator('..').getAttribute('aria-label'), 'Updates alt+T');
  assert.ok(await box.evaluate((n) => n.matches(':popover-open')));
  const rect = await box.boundingBox();
  assert.ok(Math.abs(rect.x + rect.width / 2 - 160) < 1);
  const hrefs = await page.locator('style[data-href]').evaluateAll((all) => all.map((el) => el.dataset.href).join(' '));
  assert.equal(hrefs.match(/\bsonner-ssr-\d+\b/g)?.length, 1);
  assert.equal(await page.locator('style[data-href*="sonner-ssr-center"]').count(), 1);
  assert.equal(await page.locator('.ssr-center').evaluate((el) => getComputedStyle(el).borderRadius), '14px');
  const scoped = box.locator('[data-toast-id=s]');
  await scoped.dispatchEvent('pointerdown', { pointerType: 'mouse', isPrimary: true, clientX: 1 });
  await scoped.dispatchEvent('pointerup', { pointerType: 'mouse', clientX: 250 });
  // A mouse closes it too, as in Sonner.
  assert.equal(await scoped.getAttribute('data-removed'), 'true');
  await page.evaluate(() => window.configure(null));
  await box.waitFor({ state: 'detached' });
  await page.waitForFunction(() => window.native.getToasts().length === 0);
  await page.evaluate(() => window.configure({ id: 'demo', theme: 'light' }));
  await box.waitFor({ state: 'attached' });
  assert.equal(await scoped.count(), 0);
  await page.evaluate(() =>
    window.configure({ position: 'top-right', mobileOffset: { right: 27 }, closeOnHover: true }),
  );
  await page.getByRole('region', { name: 'Notifications alt+T' }).waitFor({ state: 'attached' });
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.evaluate(() => window.native.loading('Loading', { id: 'pending' }));
  const spinner = page.locator('[data-loading]');
  await spinner.waitFor();
  assert.equal(await spinner.evaluate((el) => getComputedStyle(el).animationName), 'none');
  const right = await page.locator('[data-sonner-toaster]').boundingBox();
  assert.equal(Math.round(right.x + right.width), 293);
  await page.evaluate(() => window.native.dismiss('pending'));
  await spinner.waitFor({ state: 'detached' });
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
  await page.evaluate(() => window.configure({}));
  await page.evaluate(() => {
    for (let i = 0; i < 80; i++) window.native.info('stress ' + i);
    window.native.dismiss();
  });
  await page.waitForFunction(() => !document.querySelector('[data-sonner-toast]'));
  await page.waitForTimeout(200);
  assert.equal(await page.locator('[data-sonner-toast]').count(), 0);
  console.log('Popover, remount, scopes, forced colors, reduced motion, offsets and teardown passed.');
  // Timed cards leave through their nearest edge as the rest move into place.
  for (const position of ['top-left', 'bottom-right']) {
    await page.mouse.move(500, 350);
    await page.evaluate((position) => {
      window.configure({ position, expand: true });
      window.native.success('Keep', { id: 'keep', duration: Infinity });
      window.native.success('Timed', { id: 'timed', duration: 650 });
    }, position);
    await page.locator('[data-toast-id=timed]').waitFor();
    await page.waitForTimeout(440);
    const frames = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const timed = document.querySelector('[data-toast-id=timed]');
          const keep = document.querySelector('[data-toast-id=keep]');
          const samples = [],
            start = performance.now();
          function record() {
            samples.push([
              timed.isConnected ? Number(getComputedStyle(timed).opacity) : 0,
              timed.getBoundingClientRect().top,
              keep.getBoundingClientRect().top,
            ]);
            if (performance.now() - start < 1020) requestAnimationFrame(record);
            else resolve(samples);
          }
          record();
        }),
    );
    const [opacity, y, start] = frames[0],
      end = frames.at(-1)[2];
    assert.ok(Math.abs(frames.filter(([alpha]) => alpha > 0).at(-1)[1] - y) > 35);
    assert.ok(opacity > 0.95 && frames.at(-1)[0] === 0 && Math.abs(start - end) > 35);
    assert.ok(frames.filter(([a]) => a > 0 && a < 1).length >= 4);
    frames.forEach(([a, b, c], i) => {
      if (a > 0 && i) {
        const step = (b - frames[i - 1][1]) * (position.startsWith('top') ? -1 : 1);
        assert.ok(step >= -0.1 && step < 24, 'timed toast jumped');
      }
      if (!i) return;
      const [prev, , prior] = frames[i - 1];
      assert.ok(a <= prev + 0.01, 'opacity reversed');
      const delta = (c - prior) / (end - start);
      assert.ok(delta >= -0.01 && delta < 0.6, 'survivor jumped');
    });
    console.log(position, 'expiry and reflow passed', frames.length, 'frames');
    await page.evaluate(() => window.native.dismiss());
    await page.locator('[data-toast-id=keep]').waitFor({ state: 'detached' });
  }
  await page.evaluate(() => {
    window.configure({ position: 'top-center', expand: false, theme: 'system', icons: { loading: '…' } });
    window.native.success('short', { id: 'base', duration: Infinity });
    window.native.loading('upload', { id: 'front' });
  });
  const front = page.locator('[data-toast-id=front]');
  await front.getByText('…').waitFor();
  const oldHeight = (await front.boundingBox()).height;
  await page.evaluate(() => window.native.success('Long content '.repeat(20), { id: 'front', duration: Infinity }));
  await page.waitForFunction((h) => document.querySelector('[data-toast-id=front]').offsetHeight > h, oldHeight);
  assert.equal(await page.locator('[data-toast-id=base]').evaluate((el) => getComputedStyle(el).overflow), 'hidden');
  await page.mouse.move(0, 0);
  await front.hover();
  assert.equal(await page.locator('[data-toast-id=base]').evaluate((el) => getComputedStyle(el).position), 'relative');
  await page.evaluate(() => window.native.dismiss());
  await front.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    window.native.info('press', { id: 'press', duration: 1250 });
  });
  const pressed = page.locator('[data-toast-id=press]');
  await pressed.hover();
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await pressed.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    window.native.info('cancel', { id: 'cancel', duration: Infinity });
  });
  const cancelled = page.locator('[data-toast-id=cancel]');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const bounds = await cancelled.boundingBox();
  for (const [type, delta] of [
    ['touchStart', 0],
    ['touchMove', 90],
    ['touchCancel', 0],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchCancel' ? [] : [{ x: bounds.x + 20 + delta, y: bounds.y + 20 }],
    });
  }
  assert.equal(await cancelled.evaluate((el) => el.style.translate), '');
  await page.evaluate(() => {
    const host = document.createElement('div');
    document.body.append(host);
    const button = document.createElement('button');
    host.attachShadow({ mode: 'open' }).append(button);
    button.focus();
    window.native.dismiss();
  });
  await cancelled.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement.shadowRoot?.activeElement?.tagName), 'BUTTON');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  console.log('Stack resizing, expansion, drag release, cancelled touch and shadow focus passed.');
  await page.getByText('Test').click();
  await page.getByText('Saving').waitFor();
  await page.getByRole('button', { name: 'Copy' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Shared');
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.locator('body[data-undo=Published]').waitFor();
  await load();
  await page.locator('summary').click();
  await page.getByText('● Published').click();
  await page.locator('[data-sonner-toast]').getByText('Published').waitFor();
  assert.equal(await page.locator('summary span').textContent(), '0');
  console.log('Action registry, clipboard, loading update, center persistence and replay passed.');
  await page.evaluate(() => {
    window.native.dismiss();
    window.configure({
      hotkey: ['ctrlKey', 'KeyJ'],
      customAriaLabel: 'Updates',
      dir: 'rtl',
      offset: '2rem',
      icons: { close: 'X' },
      toastOptions: {
        closeButtonAriaLabel: 'Remove',
        classNames: { title: 'heading', actionButton: 'confirm' },
        duration: Infinity,
      },
    });
  });
  await page.locator('[aria-label^=Updates]').waitFor({ state: 'attached' });
  await page.evaluate(() => {
    window.native(() => 'Editable', {
      id: 0,
      testId: 'notice',
      description: () => 'Details',
      action: { label: 'Keep', onClick: (e) => e.preventDefault() },
      cancel: { label: 'Cancel', onClick: () => {} },
      onDismiss: () => document.body.toggleAttribute('data-dismissed', true),
    });
    window.native.info('Pinned', { id: 'pinned', position: 'top-left', dismissible: false, invert: true });
  });
  const notice = page.getByTestId('notice');
  assert.equal(await notice.locator('.heading').textContent(), 'Editable');
  assert.equal(await notice.locator('[data-description]').textContent(), 'Details');
  assert.equal(await notice.locator('[aria-label=Remove]').textContent(), 'X');
  assert.equal(await page.locator('[data-x-position=left] [data-invert=true]').textContent(), 'iPinned');
  assert.equal(await page.locator('[data-toast-id=pinned] button').count(), 0);
  await page.keyboard.press('Control+j');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('dir')), 'rtl');
  await notice.locator('.confirm').click();
  assert.equal(await notice.getAttribute('data-removed'), 'false');
  await notice.getByText('Cancel').click();
  await notice.waitFor({ state: 'detached' });
  // An Undo button would otherwise also run the final step that waits in onDismiss.
  assert.equal(await page.locator('body[data-dismissed]').count(), 0);
  await page.evaluate(() =>
    window.native('Closed', { id: 'closed', onDismiss: () => document.body.toggleAttribute('data-dismissed', true) }),
  );
  await page.locator('[data-toast-id=closed]').hover();
  await page.locator('[data-toast-id=closed] [data-close-button]').click();
  await page.locator('body[data-dismissed]').waitFor({ state: 'attached' });
  await page.evaluate(() => window.custom());
  await page.getByRole('button', { name: 'Custom content' }).click();
  await page.locator('[data-toast-id=content]').waitFor({ state: 'detached' });
  await page.evaluate(() => {
    window.native.dismiss();
    window.configure({ position: 'bottom-right', mobile: { position: 'top-center' }, mobileBreakpoint: 740 });
  });
  await page.locator('[data-toast-id=pinned]').waitFor({ state: 'detached' });
  for (const [width, place] of [
    [1000, 'bottom-right'],
    [700, 'top-center'],
    [1000, 'bottom-right'],
  ]) {
    await page.setViewportSize({ width, height: 640 });
    await page.locator('[data-sonner-toaster][data-place=' + place + ']').waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-sonner-toaster]').count(), 1);
  }
  console.log('Custom JSX, callbacks, cancel, preventDefault, class names, hotkey, RTL, icons and positions passed.');
} finally {
  await browser.close();
}
