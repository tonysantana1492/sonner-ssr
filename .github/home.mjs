import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    colorScheme: "dark",
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1440, height: 920 },
  });
  page.setDefaultTimeout(5000);
  const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/";
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  const capture = async (name) => {
    if (process.env.REVIEW_PATH)
      await page.screenshot({
        path: process.env.REVIEW_PATH + "/" + name + ".png",
      });
  };
  await page.goto(base);
  await page.click("#install-now");
  assert.equal(await clipboard(), "npm i sonner-ssr");
  await page.click("#expand-kit");
  await page.locator("#kit-links").waitFor({ state: "hidden" });
  await page.click("#expand-kit");
  await page.click("#kit-copy");
  assert.equal(await clipboard(), new URL("backends.zip", base).href);
  const [archive] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#kit-links a"),
  ]);
  assert.equal(archive.suggestedFilename(), "backends.zip");
  assert.equal(await archive.failure(), null);
  await page.click("#kit-open");
  assert.ok(await page.isVisible("#backend-examples a"));
  await page.click(".site-links a[href='#playground']");
  await page.getByLabel("Quick actions", { exact: true }).check();
  await page.getByLabel("Expand notification").click();
  await page.click("#copy-design");
  assert.match(await clipboard(), /share/);
  await page.mouse.move(0, 0);
  await capture("editor");
  await page.click("#template-mode");
  await page.locator(".studio-library article").first().waitFor();
  assert.equal(
    await page.getAttribute("#template-mode", "aria-pressed"),
    "true",
  );
  await page.click("#flow-mode");
  await page.locator(".graph-scroll").waitFor();
  await page.click("#notice-mode");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "#overview");
  await page.click(".hero-intro .primary");
  await page.locator(".qa-buttons").first().waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await capture("editor-movil");
  if (process.env.REFERENCE_PATH) {
    await page.setInputFiles("#pick-image", process.env.REFERENCE_PATH);
    await page.getByAltText("Reference").waitFor();
  }
  console.log(
    "Install, kit, actions, gallery, flow navigation and mobile passed",
  );
} finally {
  await browser.close();
}
