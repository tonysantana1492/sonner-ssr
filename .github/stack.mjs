import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html";
try {
  const p = await browser.newPage({ viewport: { width: 1320, height: 920 } });
  p.setDefaultTimeout(5000);
  await p.goto(base + "#playground");
  await p.locator(".delivery-settings summary").click();
  const cards = p.locator("[data-sonner-toast]");
  for (const vertical of ["top", "bottom"])
    for (const horizontal of ["left", "center", "right"]) {
      const place = vertical + "-" + horizontal;
      await p.locator("label:has(input[value=" + place + "])").click();
      await p.evaluate(() => {
        window.trace = [];
        const start = performance.now();
        const record = () => {
          const els = Array.from(
            document.querySelectorAll("[data-sonner-toast]"),
          );
          if (els.length)
            window.trace.push(
              els.map((el) => {
                const rect = el.getBoundingClientRect(),
                  style = getComputedStyle(el);
                return {
                  x: rect.x,
                  y: rect.y,
                  w: rect.width,
                  h: rect.height,
                  opacity: +style.opacity,
                  scale: new DOMMatrix(style.transform).a,
                  transition: style.transitionDuration,
                };
              }),
            );
          if (performance.now() - start < 3500) requestAnimationFrame(record);
        };
        record();
      });
      for (let i = 0; i < 3; i++) {
        await p.locator("[value=one]").click();
        await cards.nth(i).waitFor();
        await p.waitForTimeout(460);
      }
      const frames = await p.evaluate(() => window.trace);
      const dir = vertical === "top" ? 1 : -1;
      for (let i = 1; i <= 3; i++) {
        const stages = frames.filter((f) => f.length === i);
        const first = stages[0][0],
          last = stages.at(-1)[0];
        const distance = ((last.y - first.y) * dir) / last.h;
        console.log(
          place,
          i,
          "height ratio",
          distance.toFixed(2),
          "scale",
          stages.at(-1).map((c) => c.scale),
        );
        assert.ok(distance >= 0.85 && distance < 1.05);
        assert.ok(first.opacity < 0.15 && last.opacity > 0.99);
        assert.ok(first.transition.startsWith("0.4s"));
        assert.ok(
          stages.length > 6 &&
            stages.every(
              (stage, n) =>
                n === 0 || (stage[0].y - stages[n - 1][0].y) * dir >= -0.1,
            ),
        );
        for (const [j, c] of stages.at(-1).entries()) {
          assert.ok(Math.abs(c.scale - (1 - j * 0.05)) < 0.002);
          assert.ok(
            Math.abs(c.y + c.h / 2 - last.y - last.h / 2 - dir * j * 14) < 1,
          );
          assert.ok(Math.abs(c.x + c.w / 2 - last.x - last.w / 2) < 1);
        }
        if (horizontal === "left") assert.ok(last.x < 30);
        if (horizontal === "center")
          assert.ok(Math.abs(last.x + last.w / 2 - 660) < 1);
        if (horizontal === "right") assert.ok(last.x + last.w > 1290);
      }
      await p.locator("#clear").click();
      await cards.first().waitFor({ state: "detached" });
    }
} finally {
  await browser.close();
}
