import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html";
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await context.newPage();
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const clipboard = () => p.evaluate(() => navigator.clipboard.readText());
  const studio = p.locator(".fs");
  const button = (name) => studio.getByRole("button", { name, exact: true });
  const read = async () => {
    await button("Copy JSON").click();
    return JSON.parse(await clipboard());
  };
  await p.goto(base + "#playground?templates=1");
  await studio.getByLabel("Agent framework").selectOption("Vue");
  await studio.getByLabel("Search templates").fill("Access approval");
  const card = studio.locator(".studio-library article");
  await card.getByText("Access approval").waitFor();
  assert.equal(await card.count(), 1);
  await card.getByText("JSON", { exact: true }).click();
  const design = JSON.parse(await clipboard());
  await card.getByText("Copy for AI").click();
  const prompt = await clipboard();
  assert(prompt.includes("Vue"));
  assert.deepEqual(JSON.parse(prompt.split("\nflow.json\n")[1]), design);
  await card.getByText("Use design").click();
  assert.deepEqual(await read(), design);
  await button("Global styles").click();
  await studio
    .getByLabel("Design tokens")
    .fill(
      ":root { --primary: rgb(17, 34, 51); --card:#ffe; --radius:.75rem; --font-sans: ui-monospace; --other: url(https://ignored.invalid); }",
    );
  await button("Apply theme").click();
  const themed = await read();
  for (const [key, state] of Object.entries(themed.states)) {
    const { appearance, content } = state.notification;
    assert.equal(appearance.accent, "#112233");
    assert.equal(appearance.radius, 12);
    assert.equal(appearance.font, "mono");
    assert.equal(appearance.background, "#ffffee");
    assert.deepEqual(content, design.states[key].notification.content);
    assert.deepEqual(state.on, design.states[key].on);
  }
  await button("Undo").click();
  assert.deepEqual(await read(), design);
  await button("Redo").click();
  await studio
    .locator(".fs-path button")
    .filter({ hasText: "declined" })
    .click();
  await button("Mobile").click();
  await button("Share link").click();
  await studio.getByText("link copied", { exact: true }).waitFor();
  const url = await clipboard();
  assert(url.startsWith(base + "#playground?flow=z1."));
  assert(!url.includes("Maya"));
  await p.goto("about:blank");
  await p.goto(url);
  await studio.getByText("Shared flow loaded").waitFor();
  assert.equal(await studio.getByLabel("Agent framework").inputValue(), "Vue");
  assert.equal(await button("Mobile").getAttribute("aria-pressed"), "true");
  await studio
    .locator(".fs-path [aria-pressed=true]")
    .getByText("declined")
    .waitFor();
  assert.deepEqual(await read(), themed);
  await p.goto(base + "#playground?flow=z1.invalid");
  await p.locator("#link-error").waitFor();
  assert.deepEqual(await read(), themed);
  await p.goto(
    base + "#playground?flow=" + encodeURIComponent(JSON.stringify(design)),
  );
  await studio.getByText("Shared flow loaded").waitFor();
  assert.deepEqual(await read(), design);
  await p.setViewportSize({ width: 375, height: 820 });
  await p.click("#template-mode");
  await studio.getByLabel("Template category").selectOption("Product");
  await button("Show more templates").click();
  assert.equal(await studio.locator(".studio-library article").count(), 8);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  await p.click("#notice-mode");
  // Closing the JSON editor discards its uncommitted draft, including for theme imports.
  await p.click("#open-json");
  await p.fill("#json-input", "{broken");
  await p.click("#open-json");
  await p.click("#notice-theme summary");
  const theme = p.locator("#notice-theme");
  await theme
    .getByLabel("Design tokens")
    .fill('{"radius":0,"accent":"#809abc"}');
  await theme.getByText("Apply theme").click();
  await p.click("#copy-json");
  const doc = JSON.parse(await clipboard());
  assert.equal(doc.appearance.radius, 0);
  assert.equal(doc.appearance.accent, "#809abc");
  await p.evaluate(() =>
    document.documentElement.style.setProperty("--primary", "#224466"),
  );
  await theme.getByText("Read page theme").click();
  await theme.getByText("Apply theme").click();
  await p.click("#copy-json");
  assert.equal(JSON.parse(await clipboard()).appearance.accent, "#224466");
  const other = await p.context().newPage();
  other.setDefaultTimeout(4500);
  await other.goto(base + "#playground?templates=1");
  await other.getByLabel("Template name").waitFor();
  await p.click("#template-mode");
  await Promise.all(
    [other, p].map(async (tab, i) => {
      await tab.getByLabel("Template name").fill("Project " + i);
      await tab.getByText("Save on device").click();
    }),
  );
  for (const tab of [p, other]) {
    await tab.getByText("Project 0", { exact: true }).waitFor();
    await tab.getByText("Project 1", { exact: true }).waitFor();
  }
  await other
    .locator(".studio-library article")
    .filter({ hasText: "Project 0" })
    .getByText("Delete")
    .click();
  await p
    .getByText("Project 0", { exact: true })
    .waitFor({ state: "detached" });
  await other.close();
  await p.reload();
  await p.click("#template-mode");
  await p.getByText("Project 1", { exact: true }).waitFor();
  assert.equal(await p.getByText("Project 0", { exact: true }).count(), 0);
  await p.evaluate((flow) => {
    localStorage.setItem(
      "sonner-ssr:studio:library-v1",
      JSON.stringify([
        ["Legacy approval", flow],
        ["Corrupt", {}],
      ]),
    );
  }, design);
  await p.reload();
  await p.click("#template-mode");
  const legacy = studio
    .locator(".studio-library article")
    .filter({ hasText: "Legacy approval" });
  await legacy.getByText("JSON", { exact: true }).click();
  assert.deepEqual(JSON.parse(await clipboard()), design);
  await legacy.getByText("Delete").click();
  await p.getByText("Project 1", { exact: true }).waitFor();
  assert.equal(await legacy.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Gallery, concurrent saves, legacy templates, agent, themes, undo, mobile and links passed",
  );
} finally {
  await browser.close();
}
