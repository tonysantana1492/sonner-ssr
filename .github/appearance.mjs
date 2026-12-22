import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const p = await browser.newPage({
  viewport: { width: 1360, height: 940 },
  colorScheme: "dark",
  reducedMotion: "reduce",
});
p.setDefaultTimeout(4000);
try {
  await p.goto(
    (process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html") + "#playground",
  );
  const template = p.getByLabel("Templates", { exact: true });
  const templates = await template
    .locator("option")
    .evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
  const preset = p.locator("[name=variant]");
  const presets = await preset
    .locator("option")
    .evaluateAll((els) => els.map((e) => e.value));
  const preview = p.locator("#quick-preview .demo-toast");
  const card = p.locator("[data-sonner-toast]");
  async function metrics(loc) {
    const toggle = loc.locator(".qa-toggle[aria-expanded=false]");
    if (await toggle.count()) await toggle.click();
    return loc.evaluate((el) => {
      const row = el.querySelector(".qa-buttons");
      const button = row.querySelector("button:last-child");
      const range = document.createRange();
      range.selectNodeContents(button);
      const bounds = el.getBoundingClientRect();
      const action = range.getBoundingClientRect();
      const text = el.querySelector(".qa-text").getBoundingClientRect();
      return [
        Math.round(bounds.bottom - action.bottom),
        Math.round(action.top - text.bottom),
        Math.round(button.offsetHeight),
        getComputedStyle(el).borderRadius,
      ];
    });
  }
  for (const theme of ["dark", "light"]) {
    if ((await p.locator("html").getAttribute("data-theme")) !== theme)
      await p.locator("#theme").click();
    await preset.selectOption("glass");
    for (const name of templates) {
      await template.selectOption(name);
      await preview.locator(".qa-buttons").waitFor({ state: "attached" });
      const expected = await metrics(preview);
      await p.locator("[value=one]").click();
      await card.hover();
      const actual = await metrics(card);
      assert.deepEqual(actual, expected, name);
      await card.hover();
      await card.locator("[data-close-button]").click();
      await card.waitFor({ state: "detached" });
      const [below, above, height] = actual;
      console.log(name, below, above, height);
      assert.ok(height >= 40);
      // Inline controls share the text baseline. All other layouts have a footer.
      if (above >= 0)
        assert.ok(below <= 19 && Math.abs(above - below) <= 3, name);
    }
    await template.selectOption("Added to cart");
    for (const style of presets) {
      await preset.selectOption(style);
      await p.locator("[value=one]").click();
      await card.hover();
      const dims = await metrics(card);
      const control = await card.evaluate((el) => {
        const a = getComputedStyle(el),
          b = getComputedStyle(el.querySelector("[data-close-button]"));
        return [
          a.backgroundColor,
          b.backgroundColor,
          b.color,
          b.backdropFilter,
          b.opacity,
        ];
      });
      assert.ok(
        dims[0] <= 18 && Math.abs(dims[0] - dims[1]) <= 2 && dims[2] >= 40,
        style,
      );
      assert.equal(control[0], control[1]);
      assert.equal(control[4], "1");
      if (style === "glass") {
        assert.equal(dims[3], "19px");
        assert.match(control[3], /blur/);
        assert.match(
          control[1],
          theme === "dark" ? /^rgba\(19,/ : /^rgba\(255,/,
        );
      }
      if (process.env.REVIEW_PATH && style === "glass") {
        const box = await card.boundingBox();
        await p.screenshot({
          path: process.env.REVIEW_PATH + "/cart-" + theme + ".png",
          clip: {
            x: box.x - 16,
            y: box.y - 16,
            width: box.width + 32,
            height: box.height + 32,
          },
        });
      }
      await card.locator("[data-close-button]").click();
      await card.waitFor({ state: "detached" });
    }
  }
  console.log(
    templates.length,
    "templates and",
    presets.length,
    "presets in light and dark passed",
  );
} finally {
  await browser.close();
}
