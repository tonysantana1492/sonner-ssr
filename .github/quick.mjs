import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    hasTouch: true,
    permissions: ["clipboard-write", "clipboard-read"],
  });
  page.setDefaultTimeout(3500);
  page.on("pageerror", (e) => console.error(e));
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  await page.goto("http://127.0.0.1:3180/studio.html#playground");
  await page.getByLabel("Quick actions", { exact: true }).check();
  await page.getByLabel("Label", { exact: true }).fill("Abrir proyecto");
  await page.getByLabel("URL", { exact: true }).fill("/proyecto");
  await page.getByLabel("Move down Abrir proyecto").click();
  const preview = page.locator("#quick-preview");
  await preview.getByLabel("Expand notification").tap();
  await preview.getByLabel("Abrir proyecto").waitFor();
  assert.equal(await preview.locator(".qa-buttons svg").count(), 3);
  assert.equal(
    await preview
      .locator(".qa-buttons button")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await page.click("#copy-design");
  const prompt = await read();
  assert.ok(prompt.includes("Abrir proyecto") && prompt.includes("/proyecto"));
  await page.click("#share-design");
  await page.getByText("Design link copied.", { exact: false }).waitFor();
  const url = await read();
  await page.goto("about:blank");
  await page.goto(url);
  await page.click("#copy-design");
  assert.equal(await read(), prompt);
  await page.click(".send");
  const toast = page.locator("[data-sonner-toast]").first();
  const text = toast.locator(".qa-text");
  await text.tap();
  await toast.getByLabel("Collapse notification").tap();
  const rect = await text.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  async function touch(type, y) {
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd" ? [] : [{ x: rect.x + 10, y: rect.y + y }],
    });
  }
  await touch("touchStart", 5);
  await touch("touchMove", 45);
  await touch("touchEnd", 45);
  await page.waitForTimeout(550);
  await toast.getByLabel("Collapse notification").waitFor();
  await toast.getByLabel("Abrir proyecto").waitFor();
  assert.deepEqual(
    await toast
      .locator(".qa-buttons button")
      .evaluateAll((nodes) => nodes.map((n) => n.ariaLabel)),
    ["Copy", "Abrir proyecto", "Share"],
  );
  await toast.getByLabel("Abrir proyecto").tap();
  await toast.waitFor({ state: "detached" });
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  await page
    .getByLabel("Templates", { exact: true })
    .selectOption("Item deleted");
  await preview.getByLabel("Undo").waitFor();
  console.log("Actions passed");
} finally {
  await browser.close();
}
