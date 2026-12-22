import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROME ? { channel: "chrome" } : {},
);
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    p.setDefaultTimeout(3200);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html");
    const run = p.locator("#run");
    const cards = p.locator(
      '[data-toaster-id="try-demo"] [data-sonner-toast]:not([inert])',
    );
    const seen = new Set();
    const examples = new Set();
    const draft = await p.locator("#lab [name=message]").inputValue();
    await run.scrollIntoViewIfNeeded();
    for (let i = 0; i < 10; i++) {
      const old = await cards
        .first()
        .getAttribute("data-toast-id", { timeout: 50 })
        .catch(() => null);
      await run.click();
      await p.waitForFunction((last) => {
        const first = document.querySelector(
          '[data-toaster-id="try-demo"] [data-sonner-toast]',
        );
        return first && first.dataset.toastId !== last;
      }, old);
      const title = await cards
        .first()
        .locator("[data-title] strong, [data-title]:not(:has(.qa-card))")
        .first()
        .evaluate((el) => el.firstChild.textContent);
      assert(!seen.has(title));
      seen.add(title);
      const kind = await cards
        .first()
        .locator("[data-example]")
        .getAttribute("data-example");
      examples.add(kind);
      assert.equal(
        await p
          .locator("[data-toaster-id=try-demo] .demo-toast--spotlight")
          .count(),
        0,
      );
      if (kind === "call")
        await cards
          .first()
          .getByLabel("Call back")
          .locator("svg path[d]")
          .waitFor();
      if (kind === "group")
        assert.equal(
          await cards.first().locator(".demo-portraits > span").count(),
          3,
        );
      if (i === 4)
        assert.deepEqual(
          examples,
          new Set(["slack", "call", "group", "mail", "job"]),
        );
      if (i === 4 || i === 9) {
        await p.waitForTimeout(550);
        const boxes = await cards.evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect()),
        );
        const btn = await run.boundingBox();
        console.log(
          width,
          i + 1,
          boxes.map((b) => [b.y, b.height]),
          btn.y,
        );
        if (width >= 1000) {
          assert.equal(boxes.length, 5);
          assert.equal(
            await cards.locator(".qa-toggle[aria-expanded=true]").count(),
            1,
          );
          assert.equal(await cards.locator(".qa-buttons").count(), 5);
        }
        for (const box of boxes) {
          assert(box.top >= 0 && box.bottom <= height);
          assert(
            box.right <= btn.x ||
              box.bottom <= btn.y ||
              box.top >= btn.y + btn.height,
          );
          for (const other of boxes)
            if (other !== box)
              assert(box.top >= other.bottom || box.bottom <= other.top);
        }
      }
    }
    if (width >= 1000) {
      const job = p.locator(".demo-job:not([inert])");
      const id = await job.getAttribute("data-toast-id");
      await job.locator("[data-loading]").waitFor();
      for (const state of ["analyze", "write", "done"]) {
        await job.locator('[data-step="' + state + '"]').waitFor();
        assert.equal(await job.getAttribute("data-toast-id"), id);
      }
      await job.getByLabel("Open", { exact: true }).waitFor();
      assert.equal(await job.locator("[data-loading]").count(), 0);
      for (
        let i = 0;
        i < 4 && !(await job.locator("[data-loading]").count());
        i++
      ) {
        await run.click();
        await p.locator("#run:enabled").waitFor();
      }
      const running = p
        .locator(".demo-job:not([inert])")
        .filter({ has: p.locator("[data-loading]") });
      await running.getByRole("button", { name: "Cancel" }).click();
      await running.waitFor({ state: "detached" });
      await p.waitForTimeout(1700);
      assert.equal(await running.count(), 0);
      await p.locator('.site-links a[href="#playground"]').click();
      await cards.first().waitFor({ state: "detached" });
      assert.equal(await p.locator("#lab [name=message]").inputValue(), draft);
      await p.locator("[value=batch]").click();
      await p.locator("[data-stack=true] [data-sonner-toast]").nth(2).waitFor();
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
