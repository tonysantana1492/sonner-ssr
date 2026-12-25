import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const url = process.env.BASE_URL || 'http://localhost:3100';
const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  // The server controls cookie expiry. A fast client clock must not lose messages.
  await context.addInitScript(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 61000;
  });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /hydrati|did not match/i.test(m.text())) errors.push(m.text());
  });
  page.on('request', (r) => {
    if (r.method() === 'POST') requests.push(new URL(r.url()).pathname);
  });
  const press = async (name) => page.getByRole('button', { name, exact: true }).click();
  const toast = async (title) =>
    page.locator('[data-sonner-toast]').getByText(title, { exact: true }).first().waitFor({ state: 'visible' });
  await page.goto(url, { waitUntil: 'networkidle' });
  await press('Create user');
  await toast('Enter a name from 1 to 40 characters');
  const name = 'Ada <b>Example</b>';
  await page.getByLabel('Name').fill(name);
  await press('Create user');
  await page.waitForURL('**/users');
  await toast('User created');
  await page.getByRole('heading', { name }).waitFor();
  await page.locator('[data-sonner-toast]').getByText(name, { exact: true }).waitFor();
  assert.equal(await page.locator('[data-sonner-toast] b').count(), 0);
  assert.equal((await page.context().cookies()).filter((c) => c.name.includes('ssrflash-')).length, 0);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('[data-sonner-toast]').count(), 0);
  const other = await browser.newPage();
  await other.goto(url, { waitUntil: 'networkidle' });
  assert.equal(await other.getByLabel('Name').inputValue(), '');
  await other.close();
  await page.getByRole('link', { name: /Back to playground/ }).click();
  await page.getByLabel('Name').fill('Grace');
  await press('Update user');
  await toast('User updated');
  await press('Delete user');
  await toast('User deleted');
  await page.reload({ waitUntil: 'networkidle' });
  const n = requests.length;
  const start = performance.now();
  await press('Send batch');
  await toast('Report saved');
  await toast('Export queued');
  assert.equal(await page.getByText('Export queued', { exact: true }).count(), 1);
  console.log('Batch click to visible (ms)', Math.round(performance.now() - start), 'POSTs', requests.length - n);
  assert.equal(requests.length - n, 1);
  const item = page.locator('[data-sonner-toast]').first();
  const close = item.locator('[data-close-button]');
  assert((await close.boundingBox()).x > (await item.boundingBox()).x + 150);
  await page.setViewportSize({ width: 690, height: 850 });
  await press('Simulate error');
  await toast('Upload failed');
  const mobileToast = page
    .locator('[data-sonner-toaster][data-x-position="center"][data-y-position="top"] [data-sonner-toast]')
    .filter({ hasText: 'Upload failed' });
  await mobileToast.waitFor({ state: 'visible' });
  await page.waitForFunction(
    (element) => {
      const box = element.getBoundingClientRect();
      return box.top >= 0 && box.top < innerHeight / 3 && Math.abs(box.left + box.width / 2 - innerWidth / 2) < 2;
    },
    await mobileToast.elementHandle(),
  );
  await press('Sign in');
  await toast('Signed in');
  await press('Sign out');
  await toast('Signed out');
  // A POST without navigation queues a message for the next page in this browser.
  const session = new URL('/session', url).href;
  const post = (origin) => page.request.post(session, { headers: { origin }, maxRedirects: 0 });
  assert.equal((await post('https://other.example')).status(), 403);
  assert.equal((await post(new URL(url).origin)).status(), 303);
  const tab = await context.newPage();
  await tab.goto(url);
  await tab.locator('[data-sonner-toast]').getByText('Signed in', { exact: true }).waitFor();
  assert.equal((await context.cookies()).filter((c) => c.name.includes('ssrflash-')).length, 0);
  await tab.close();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Sign out' }).waitFor();
  assert.equal(await page.locator('[data-sonner-toast]').count(), 0);
  // Queue six genuine writes without navigating. A seventh must still allow the save.
  for (let i = 0; i < 6; i++) assert.equal((await post(new URL(url).origin)).status(), 303);
  assert.equal((await context.cookies()).filter((c) => c.name.includes('ssrflash-')).length, 6);
  await page.getByLabel('Name').fill('Grace');
  await press('Create user');
  await page.waitForURL('**/users');
  await page.getByRole('heading', { name: 'Grace' }).waitFor();
  // The receiver of the layout does not make a page dynamic.
  const still = await page.goto(new URL('/static', url).href, { waitUntil: 'networkidle' });
  // Only next dev adds this element, and it renders every page on request.
  const dev = (await page.locator('nextjs-portal').count()) > 0;
  if (!dev) assert.match(still.headers()['x-nextjs-prerender'] ?? '', /^1/);
  await press('Notify here');
  await toast('Saved without leaving');
  await press('Finish and return');
  await page.waitForURL('**/static?done=1');
  await toast('Finished');
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('[data-sonner-toast]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Browser checks passed');
} finally {
  await browser.close();
}
