import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    permissions: ["clipboard-write", "clipboard-read"],
  });
  page.setDefaultTimeout(4500);
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  await page.goto("http://127.0.0.1:3180/studio.html#playground");
  await page.selectOption("[name=variant]", "compact");
  await page.fill("[name=message]", 'Guardado "éxito" 🎉');
  await page.locator(".tuning summary").click();
  await page.selectOption("[name=radius]", "18");
  await page.selectOption("[name=mobile]", "top-center");
  await page.check("[name=tint]");
  await page.check("[name=border]");
  await page.click("#copy-code");
  const code = await read();
  assert.match(code, /"preset": "compact"/);
  assert.match(code, /"accent": "#2266cc"/);
  await page.click("#copy-design");
  assert.ok((await read()).includes(code));
  await page.click("#share-design");
  await page.getByText("Design link copied.", {exact:false}).waitFor();
  const url = await read();
  await page.goto("about:blank");
  await page.goto(url);
  await page.click("#copy-code");
  assert.equal(await read(), code);
  await page.click(".send");
  await page.locator("[data-sonner-toast].demo-toast--compact").waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  console.log("Round trip passed");
} finally {
  await browser.close();
}
