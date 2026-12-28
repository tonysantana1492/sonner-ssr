// Exercise the installed tarball via a production Next.js app, public controls and actual HTTP/SSE.
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';

const url = new URL('/recovery', process.env.JSON_URL ?? 'http://127.0.0.1:3246').href;
const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const card = (page, title) => page.locator('[data-sonner-toast]').getByText(title, { exact: true });
const pending = (page, count) =>
  page.waitForFunction((n) => Object.keys(localStorage).filter((key) => key.startsWith('sonner-ssr:pending:')).length === n, count);
const receipts = (page) => page.locator('ol[aria-label="Delivered"] li');

async function open(page) {
  const stream = page.waitForResponse((res) => res.url().includes('/api/sonner-ssr/realtime') && res.status() === 200);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Queue reports' }).waitFor();
  await stream;
}

async function form(page) {
  const issued = page.locator('output[aria-label="Issued"]');
  await click(page, 'Save profile');
  await card(page, 'Name required').waitFor();
  const time = await issued.textContent();
  assert.match(time, /^\d+$/);
  await page.getByLabel('Name', { exact: true }).fill('Ada');
  await click(page, 'Save profile');
  await card(page, 'Profile saved').waitFor();
  assert.equal(await issued.textContent(), time);
  assert.equal(await page.locator('[data-toast-id="profile"]').count(), 1);
  assert.equal(await card(page, 'Name required').count(), 0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Queue reports' }).waitFor();
  assert.equal(await page.locator('[data-sonner-toast]').count(), 0);
}

async function realtime(page, browser, engine) {
  const current = async (title) => {
    await page.locator('[data-toast-id="report"]').getByText(title, { exact: true }).waitFor();
    await page.locator('article').filter({ hasText: title }).waitFor();
    assert.equal(await page.locator('[data-toast-id="report"]').count(), 1);
    assert.equal(await page.getByText(/Obsolete/).count(), 0);
  };
  await click(page, 'First run');
  await current('First result');
  await click(page, 'Restart');
  await current('Export restarted');
  // A separate visible card is the barrier for all earlier messages on this SSE connection.
  for (const step of ['Late events', 'Burst']) {
    await click(page, step);
    await card(page, step + ' delivered').waitFor();
    await current('Export restarted');
  }
  if (engine === 'chromium') {
    // Publish from another logged-in client while this tab has no network.
    const publisher = await browser.newPage();
    try {
      await open(publisher);
      await page.context().setOffline(true);
      await page.waitForFunction(() => !navigator.onLine);
      await click(publisher, 'Finish');
      await card(publisher, 'Export completed').waitFor();
      await current('Export restarted');
    } finally {
      await page.context().setOffline(false);
      await publisher.close();
    }
  } else await click(page, 'Finish');
  await current('Export completed');
  await click(page, 'Sign out');
  await page.locator('[data-sonner-toast]').first().waitFor({ state: 'detached' });
  assert.equal(await page.locator('article').count(), 0);
}

// Keep real browser storage and fail just one read during hydration of the next document.
async function recovery(page) {
  await page.addInitScript(() => {
    if (!location.search.includes('interrupted')) return;
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key.startsWith('sonner-ssr:pending:') && key.endsWith('Two')) {
        Storage.prototype.getItem = read;
        throw new DOMException('Storage temporarily unavailable', 'InvalidStateError');
      }
      return read.call(this, key);
    };
  });
  await click(page, 'Queue reports');
  await pending(page, 3);
  await page.goto(url + '?interrupted', { waitUntil: 'domcontentloaded' });
  await page.locator('output[aria-label="Errors"]').filter({ hasText: /^1$/ }).waitFor();
  for (const title of ['One', 'Two', 'Three']) await card(page, title).waitFor();
  await pending(page, 0);
  assert.deepEqual((await receipts(page).allTextContents()).sort(), ['One', 'Three', 'Two']);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Queue reports' }).waitFor();
  await click(page, 'Queue save');
  await card(page, 'Saved').waitFor();
  assert.deepEqual(await receipts(page).allTextContents(), ['Saved']);
}

async function clear(page, fail) {
  // Hold an actual server response until the replacement has been written. Never stub the response body or status.
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  await page.route('**/recovery/delivery', async (route) => {
    const response = await route.fetch();
    held.resolve(response.status());
    await release.promise;
    await route.fulfill({ response });
  }, { times: 1 });
  try {
    if (fail) await click(page, 'Fail next delivery');
    await click(page, 'Queue save');
    const status = await Promise.race([held.promise, page.waitForTimeout(12000).then(() => -1)]);
    assert.equal(status, fail ? 503 : 204);
    await click(page, 'Clear queue');
    await pending(page, 0);
    await click(page, 'Queue save');
    await pending(page, 1);
  } finally {
    release.resolve();
  }
  await pending(page, 0);
  await card(page, 'Saved').first().waitFor();
  await receipts(page).nth(fail ? 0 : 1).waitFor();
  assert.deepEqual(await receipts(page).allTextContents(), fail ? ['Saved'] : ['Saved', 'Saved']);
  assert.equal(await page.getByText('× 2', { exact: true }).count(), 0);
}

const drivers = { chromium, firefox, webkit };
const selected = process.env.BROWSER ? [process.env.BROWSER] : Object.keys(drivers);
for (const engine of selected) {
  const driver = drivers[engine];
  const browser = await driver.launch();
  const cases = { form, realtime, recovery, clearSuccess: (p) => clear(p, false), clearFailure: (p) => clear(p, true) };
  try {
    for (const [name, run] of Object.entries(cases)) {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      console.log(engine, name, 'starting');
      try {
        await open(page);
        await run(page, browser, engine);
        assert.deepEqual(errors, []);
        console.log(engine, name, 'passed');
      } catch (error) {
        console.error(engine, name, errors, (await page.locator('body').innerText()).slice(0, 600));
        throw error;
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
