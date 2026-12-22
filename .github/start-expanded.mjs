import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch(
  process.env.CHROME ? { channel: "chrome" } : {},
);
try {
  const p = await browser.newPage({
    permissions: ["clipboard-write", "clipboard-read"],
    viewport: { width: 1440, height: 960 },
  });
  p.setDefaultTimeout(4500);
  p.on("pageerror", console.error);
  await p.goto(
    (process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html") + "#playground",
  );
  const read = () => p.evaluate(() => navigator.clipboard.readText());
  const option = p.getByRole("checkbox", { name: "Start expanded" });
  const preview = p.locator("#quick-preview");
  await p.getByLabel("Quick actions", { exact: true }).check();
  await preview.getByLabel("Expand notification").waitFor();
  assert.equal(await option.isChecked(), false);
  await option.check();
  await preview.getByLabel("Collapse notification").waitFor();
  await p.click("#copy-json");
  const json = await read();
  assert.equal(JSON.parse(json).behavior.startExpanded, true);
  await p.click("#copy-design");
  assert.match(await read(), /"startExpanded":\s*true/);
  const cards = p.locator("[data-sonner-toast]");
  await p.click("[value=batch]");
  await cards.nth(2).waitFor();
  await p.waitForTimeout(950);
  assert.deepEqual(
    await cards.evaluateAll((els) =>
      els.map((el) => new DOMMatrix(getComputedStyle(el).transform).a),
    ),
    [1, 0.95, 0.9],
  );
  const open = cards.locator(".qa-toggle[aria-expanded=true]");
  assert.equal(await open.count(), 3);
  const first = cards.first();
  await first.locator(".qa-buttons button").first().waitFor();
  await first.getByLabel("Collapse notification").click();
  assert.equal(await open.count(), 2);
  await first.getByLabel("Expand notification").click();
  assert.equal(await open.count(), 3);
  await p.click("#clear");
  await cards.first().waitFor({ state: "detached" });
  await p.click("#share-design");
  await p.getByText("Design link copied.", { exact: false }).waitFor();
  const link = await read();
  await p.goto("about:blank");
  await p.goto(link);
  await preview.getByLabel("Collapse notification").waitFor();
  assert.equal(await option.isChecked(), true);
  await p.click("#open-json");
  await p.fill("#json-input", json);
  await p.click("#apply-json");
  assert.equal(await option.isChecked(), true);
  await p.click(".send");
  await cards.getByLabel("Collapse notification").click();
  await cards.getByLabel("Expand notification").click();
  await p.locator("#json-actions label.check").click();
  await preview.getByLabel("Expand notification").waitFor();
  await p.click("#copy-json");
  assert.equal(JSON.parse(await read()).behavior.startExpanded, false);
  console.log(
    "Start expanded: preview, JSON, AI, batch, collapse and import passed",
  );
} finally {
  await browser.close();
}
