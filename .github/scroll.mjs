import { chromium } from "playwright";
import assert from "node:assert/strict";

const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html";
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1522, height: 842 },
      hasTouch: mobile,
      isMobile: mobile,
      colorScheme: "dark",
    });
    const cdp = await p.context().newCDPSession(p);
    p.setDefaultTimeout(4500);
    const failures = [];
    async function check(selector, direction = 1) {
      const item = p.locator(selector).first();
      await item.evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await p.waitForTimeout(150);
      const box = await item.boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const pos = () => p.evaluate(() => scrollY);
      const start = await pos();
      if (mobile) {
        for (let i = 0; i < 9; i++) {
          await cdp.send("Input.dispatchTouchEvent", {
            type: i ? "touchMove" : "touchStart",
            touchPoints: [{ x, y: y - direction * i * 22 }],
          });
          await p.waitForTimeout(28);
        }
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      } else {
        await p.mouse.move(x, y);
        await p.mouse.wheel(0, direction * 445);
      }
      await p.waitForTimeout(420);
      const delta = Math.round((await pos()) - start);
      console.log(mobile ? "touch" : "wheel", selector, delta);
      if (direction * delta < 50) failures.push(selector);
    }
    await p.goto(base);
    if (!mobile) {
      await p.mouse.move(230, 350);
      await p.mouse.wheel(0, 500);
      await p.waitForTimeout(450);
      assert.ok(await p.evaluate(() => scrollY > 300), "Homepage wheel");
      await p.keyboard.press("End");
      await p.waitForTimeout(500);
      assert.ok(
        await p.evaluate(
          () =>
            scrollY + innerHeight >= document.documentElement.scrollHeight - 3,
        ),
        "End key",
      );
      await p.keyboard.press("Home");
      await p.waitForTimeout(500);
      assert.ok(await p.evaluate(() => scrollY < 2), "Home key");
    }
    await p.goto(base + "#playground");
    await p
      .getByLabel("Templates", { exact: true })
      .selectOption("Added to cart");
    await check(".style-choice");
    await check(".style-choice", -1);
    await check("#quick-preview .qa-summary");
    await check("#quick-preview .qa-summary", -1);
    await p.locator("#flow-mode").click();
    const graph = p.locator(".graph-scroll");
    await graph.waitFor();
    await graph.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await check(".graph-scroll");
    await graph.evaluate((el) => (el.scrollTop = 0));
    await check(".graph-scroll", -1);
    await check(".fs-screen .qa-summary");
    console.log("blocked", failures);
    assert.deepEqual(failures, []);
    await p.close();
  }
} finally {
  await browser.close();
}
