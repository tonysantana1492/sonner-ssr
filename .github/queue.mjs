import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html";
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 940 },
    colorScheme: "dark",
  });
  p.setDefaultTimeout(4500);
  await p.goto(base + "#playground");
  const template = p.getByLabel("Templates", { exact: true });
  await template.selectOption("Added to cart");
  const preview = p.locator("#quick-preview .demo-toast");
  const cards = p.locator("[data-sonner-toast]");
  const sample = (el) => {
    const action = el.querySelector(".qa-buttons button:last-child");
    const rect = action.getBoundingClientRect(),
      end = el.getBoundingClientRect().bottom;
    const range = document.createRange();
    range.selectNodeContents(action);
    const content = range.getBoundingClientRect();
    return [
      +(end - content.bottom).toFixed(1),
      +(end - rect.bottom).toFixed(1),
      rect.height,
    ];
  };
  console.log("cart preview", await preview.evaluate(sample));
  await p.locator(".delivery-settings summary").click();
  await p.locator("[name=duration]").press("End");
  for (const place of [
    "top-right",
    "top-left",
    "top-center",
    "bottom-left",
    "bottom-center",
    "bottom-right",
  ]) {
    await p.locator("label:has(input[value=" + place + "])").click();
    for (let i = 0; i < 4; i++) await p.locator("[value=one]").click();
    await p.waitForTimeout(500);
    await cards.first().hover();
    await p.waitForTimeout(500);
    assert.deepEqual(await cards.first().evaluate(sample), [16.5, 5, 40]);
    if (process.env.REVIEW_PATH && place === "top-right")
      await cards
        .nth(1)
        .screenshot({ path: process.env.REVIEW_PATH + "/cart.png" });
    await cards.nth(1).hover();
    await cards.nth(1).locator("[data-close-button]").click();
    const trace = await p.evaluate(
      () =>
        new Promise((resolve) => {
          const data = [],
            start = performance.now(),
            list = document.querySelector("[data-sonner-toast]").parentElement;
          const original = list.lastElementChild;
          function sample() {
            const el = list.lastElementChild;
            if (el !== original)
              data.push(Math.round(el.getBoundingClientRect().top));
            if (performance.now() - start < 1000) requestAnimationFrame(sample);
            else resolve(data);
          }
          sample();
        }),
    );
    console.log(place, [...new Set(trace)].join(" "));
    assert.ok(
      trace.length > 5 &&
        trace[0] - trace.at(-1) > 20 &&
        trace.every((y, i) => !i || y <= trace[i - 1] + 1),
      "replacement should rise from below",
    );
    await p.locator("#clear").click();
    await cards.first().waitFor({ state: "detached" });
  }
} finally {
  await browser.close();
}
