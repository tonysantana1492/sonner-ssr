import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/";
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 920 } });
  p.setDefaultTimeout(4500);
  await p.goto(base);
  async function frames(locator, start, metric = "height") {
    await locator.evaluate((node, metric) => {
      window.samples = [];
      const begin = performance.now();
      function sample() {
        window.samples.push(Math.round(node.getBoundingClientRect()[metric]));
        if (performance.now() - begin < 600) requestAnimationFrame(sample);
      }
      sample();
    }, metric);
    await start();
    await p.waitForTimeout(650);
    const samples = await p.evaluate(() => window.samples);
    const values = [...new Set(samples)];
    console.log(metric, values.join(" "));
    assert.ok(values.length >= 5, "expected several intermediate frames");
    const sign = Math.sign(samples.at(-1) - samples[0]);
    assert.ok(
      sign && samples.every((v, i) => !i || (v - samples[i - 1]) * sign >= -1),
      "motion reversed",
    );
  }
  const kit = p.locator("#expand-kit");
  for (let i = 0; i < 2; i++)
    await frames(p.locator("#kit"), () => kit.click());
  assert.equal(
    await kit
      .locator("strong")
      .evaluate((el) => getComputedStyle(el).textDecorationLine),
    "none",
  );
  await p.goto(base + "#playground");
  await p
    .locator("[name=message]")
    .fill(
      "El informe trimestral de tu equipo ya está listo para descargar y compartir",
    );
  await p
    .locator("input[name=description]")
    .fill(
      "Revisa los resultados y comparte la nueva versión del informe con todas las personas de tu equipo.",
    );
  await p.getByLabel("Quick actions", { exact: true }).check();
  const preview = p.locator("#quick-preview .demo-toast");
  const title = preview.locator(".qa-text strong");
  assert.ok(
    await title.evaluate(
      (el) =>
        el.scrollWidth > el.clientWidth &&
        getComputedStyle(el).textOverflow === "ellipsis",
    ),
  );
  const toggle = preview.locator(".qa-toggle");
  await frames(preview, () => toggle.click());
  assert.ok(
    await title.evaluate(
      (el) =>
        el.scrollHeight <= el.clientHeight + 1 &&
        el.scrollWidth <= el.clientWidth + 1,
    ),
  );
  await frames(preview, () => toggle.click());
  const cards = p.locator("[data-sonner-toast]");
  await p.locator("[value=batch]").click();
  await cards.nth(2).waitFor();
  await p.waitForTimeout(920);
  const first = cards.first();
  // A batch must stay stacked well beyond the old auto-open delay.
  const assertStacked = async () => {
    const scales = await cards.evaluateAll((els) =>
      els.map((el) => new DOMMatrix(getComputedStyle(el).transform).a),
    );
    assert.deepEqual(scales, [1, 0.95, 0.9]);
  };
  await assertStacked();
  await frames(cards.nth(2), () => first.hover(), "top");
  const stack = await cards.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect()),
  );
  assert.equal(stack.length, 3);
  assert.ok(
    stack[1].top >= stack[0].bottom + 5 && stack[2].top >= stack[1].bottom + 5,
  );
  await frames(cards.nth(2), () => p.mouse.move(650, 470), "top");
  await assertStacked();
  await first.hover();
  await p.waitForTimeout(450);
  await first.evaluate((el) => {
    window.gaps = [];
    // Read after layout and the viewport's observer, just before paint.
    const observer = new ResizeObserver(() => {
      const gap =
        el.nextElementSibling.getBoundingClientRect().top -
        el.getBoundingClientRect().bottom;
      window.gaps.push(Math.round(gap));
    });
    observer.observe(el);
    setTimeout(() => observer.disconnect(), 1200);
  });
  await first.locator(".qa-toggle").click();
  await first.locator(".qa-buttons").waitFor();
  await p.waitForTimeout(550);
  const controls = await first.evaluate((el) => {
    const origin = el.getBoundingClientRect();
    const close = el
      .querySelector("[data-close-button]")
      .getBoundingClientRect();
    const arrow = el.querySelector(".qa-toggle").getBoundingClientRect();
    return [
      close.left - origin.left,
      origin.right - arrow.right,
      arrow.top - origin.top,
    ];
  });
  assert.ok(Math.abs(controls[0]) < 12 && controls[1] < 22 && controls[2] < 25);
  const space = await first.evaluate((el) => {
    const icon = el.querySelector(".qa-buttons svg").getBoundingClientRect();
    return [
      icon.top - el.querySelector("small").getBoundingClientRect().bottom,
      el.getBoundingClientRect().bottom - icon.bottom,
    ];
  });
  console.log("Action spacing", space);
  assert.ok(Math.abs(space[0] - space[1]) < 3);
  const gaps = await p.evaluate(() => window.gaps);
  console.log("During expansion", gaps.join(" "));
  assert.ok(
    gaps.length >= 5 && gaps.every((g) => g >= 4 && g <= 8),
    "cards overlapped",
  );
  await first.locator("[data-close-button]").click();
  await p.waitForFunction(
    () => document.querySelectorAll("[data-sonner-toast]").length === 2,
  );
  await p.locator("#clear").click();
  await first.waitFor({ state: "detached" });
  await p.getByLabel("Quick actions", { exact: true }).uncheck();
  await p.locator(".delivery-settings summary").click();
  await p.locator("label:has(input[value=top-left])").click();
  assert.equal(await p.locator("[name=group]").isChecked(), false);
  await p
    .locator(".tuning summary")
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  const toolbar = await p.locator("[value=one]").boundingBox();
  assert.ok(toolbar.y > 50 && toolbar.y < 120, "send toolbar scrolled away");
  await p.locator("[name=message]").fill("Demo");
  await p.locator("input[name=description]").fill("Saved");
  for (let i = 0; i < 3; i++) await p.locator("[value=one]").click();
  await cards.nth(2).waitFor();
  await p.mouse.move(650, 470);
  await p.waitForTimeout(600);
  const close = cards.first().locator("[data-close-button]");
  assert.equal(await close.evaluate((el) => getComputedStyle(el).opacity), "0");
  await frames(cards.nth(2), () => cards.first().hover(), "top");
  const bounds = await cards.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect()),
  );
  for (let i = 1; i < 3; i++)
    assert.ok(Math.abs(bounds[i].top - bounds[i - 1].bottom - 6) < 1);
  assert.equal(await close.evaluate((el) => getComputedStyle(el).opacity), "1");
  await p.mouse.move(bounds[1].x + 80, bounds[1].y - 3);
  await p.waitForTimeout(100);
  assert.equal(
    Math.round((await cards.nth(1).boundingBox()).y),
    Math.round(bounds[1].y),
  );
  await frames(cards.nth(2), () => p.mouse.move(680, 430), "top");
  await p.locator("#clear").click();
  await first.waitFor({ state: "detached" });
  for (const direction of [-1, 1]) {
    const mobile = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    mobile.setDefaultTimeout(3800);
    await mobile.goto(base + "#playground");
    await mobile.getByLabel("Quick actions", { exact: true }).check();
    if (direction > 0) await mobile.getByLabel("Start expanded").check();
    await mobile.locator(".delivery-settings summary").click();
    await mobile.locator("[name=duration]").press("End");
    await mobile.locator(".delivery-settings summary").click();
    await mobile.locator("[value=batch]").tap();
    const pile = mobile.locator("[data-sonner-toast]");
    await pile.nth(2).waitFor();
    const card = pile.first();
    await card.waitFor();
    await mobile.waitForTimeout(430);
    assert.equal(
      await card
        .locator("[data-close-button]")
        .evaluate((el) => getComputedStyle(el).opacity),
      "0",
    );
    const checkPile = async (expected) => {
      await mobile.waitForFunction((expected) => {
        const pile = document.querySelectorAll("[data-sonner-toast]");
        return pile.length === expected.length && expected.every((scale, i) =>
          new DOMMatrix(getComputedStyle(pile[i]).transform).a === scale
        );
      }, expected, { timeout: 1600 });
      const widths = await pile.evaluateAll((nodes) =>
        nodes.map((el) => new DOMMatrix(getComputedStyle(el).transform).a),
      );
      assert.deepEqual(widths, expected);
    };
    await checkPile([1, 0.95, 0.9]);
    const tapBody = () => card.locator(".qa-text").tap();
    await tapBody();
    await checkPile([1, 1, 1]);
    assert.equal(
      await card.locator(".qa-toggle").getAttribute("aria-expanded"),
      String(direction > 0),
    );
    await mobile.touchscreen.tap(5, 350);
    await checkPile([1, 0.95, 0.9]);
    if (direction > 0) {
      await tapBody();
      await checkPile([1, 1, 1]);
    }
    const ids = await pile.evaluateAll((els) =>
      els.map((el) => el.dataset.toastId),
    );
    const box = await (direction > 0 ? pile.nth(1) : card).boundingBox();
    const cdp = await mobile.context().newCDPSession(mobile);
    for (const [type, dx] of [
      ["touchStart", 0],
      ["touchMove", 30],
      ["touchMove", 105],
      ["touchEnd", 0],
    ])
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [{ x: 190 + dx * direction, y: box.y + 36 }],
      });
    await pile.nth(2).waitFor({ state: "detached", timeout: 1100 });
    await checkPile(direction > 0 ? [1, 1] : [1, 0.95]);
    assert.deepEqual(
      await pile.evaluateAll((els) => els.map((el) => el.dataset.toastId)),
      ids.filter((_, i) => i !== (direction > 0 ? 1 : 0)),
    );
    if (direction > 0) {
      await mobile.touchscreen.tap(5, 350);
      await checkPile([1, 0.95]);
    }
    await mobile.close();
  }
  console.log(
    "Expansion, ellipsis, hover, touch stacks, outside taps and swipes passed",
  );
} finally {
  await browser.close();
}
