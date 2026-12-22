import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    permissions: ["clipboard-write", "clipboard-read"],
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    (process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html") + "#playground?flow=1",
  );
  const s = page.locator(".fs");
  const click = (name) => s.getByRole("button", { name, exact: true }).click();
  const read = async () => {
    await click("Copy JSON");
    return JSON.parse(
      await page.evaluate(() => navigator.clipboard.readText()),
    );
  };
  const label = (name) => s.getByLabel(name, { exact: true });
  const drag = async (from, to) => {
    await s.locator(".graph-scroll").scrollIntoViewIfNeeded();
    const a = await from.boundingBox();
    const b = to.boundingBox
      ? await to.boundingBox()
      : { ...to, width: 0, height: 0 };
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.mouse.up();
  };
  await s.locator(".graph-scroll").waitFor();
  await drag(label("Link working new action"), label("Connect to ready"));
  let f = await read();
  assert.equal(f.states.working.on.next, "ready");
  await drag(label("Link working next"), label("Connect to failed"));
  assert.equal((await read()).states.working.on.next, "failed");

  await s
    .locator(".fs-screen")
    .getByRole("button", { name: "next", exact: true })
    .click();
  await s.locator(".fs-screen").getByText("Export paused").waitFor();
  await click("Remove working next");
  assert.equal((await read()).states.working.on.next, undefined);
  await click("Undo");
  const h = s.locator('[data-node="working"] .node-head');
  await h.scrollIntoViewIfNeeded();
  const rect = await h.boundingBox();
  await drag(h, { x: rect.x + 118, y: rect.y + 60 });
  assert.ok((await read()).states.working.position.y > 24);
  await click("＋ Node");
  await click("Fit");
  await click("Arrange");
  await click("Global styles");
  await label("Global font").selectOption("mono");
  await label("Slide (px)").fill("-24");
  for (const state of Object.values((await read()).states)) {
    assert.equal(state.notification.appearance.font, "mono");
    assert.equal(state.notification.appearance.distance, -24);
  }
  await click("Templates");
  await label("Template name").fill("My report");
  await click("Save on device");
  await page.reload();
  await click("Templates");
  await s.getByText("My report", { exact: true }).waitFor();
  await s
    .locator(".studio-library article")
    .first()
    .getByText("Use design")
    .click();
  assert.equal(
    (await read()).states.working.notification.appearance.font,
    "mono",
  );
  for (const [name, ext] of [
    ["React · TSX", "tsx"],
    ["TypeScript", "ts"],
  ]) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      click(name),
    ]);
    assert.equal(download.suggestedFilename(), "flow." + ext);
    if (process.env.EXPORT_DIR)
      await download.saveAs(process.env.EXPORT_DIR + "/flow." + ext);
  }
  for (const name of ["HTML", "Vue", "Svelte", "Angular"]) {
    await label("Agent framework").selectOption(name);
    await click("Copy for AI");
    const prompt = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(prompt.includes("sonner-ssr/web") && prompt.includes(name));
    assert.deepEqual(
      JSON.parse(prompt.split("\nflow.json\n")[1]),
      await read(),
    );
  }
  await label("Agent framework").selectOption("React");
  const folder = mkdtempSync(join(tmpdir(), "offline-web-"));
  try {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click("HTML · Web Component"),
    ]);
    const path = join(folder, "flow.html");
    await file.saveAs(path);
    const offline = await browser.newPage({ offline: true });
    offline.on("pageerror", (e) => errors.push(e.message));
    offline.setDefaultTimeout(5000);
    await offline.goto(pathToFileURL(path).href);
    const element = offline.locator("sonner-notifications");
    await element.getByText("Preparing report").waitFor();
    await offline.locator("#events").getByText("fail", { exact: true }).click();
    await element.getByRole("button", { name: "Retry" }).click();
    await element.getByText("Preparing report").waitFor();
    await offline.close();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  await page.bringToFront();
  const img = await s.locator(".fs-screen").screenshot();
  await page.evaluate(
    async (data) => {
      window.calls = 0;
      const blob = await (await fetch(data)).blob();
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
    },
    "data:image/png;base64," + img.toString("base64"),
  );
  await page.evaluate(() => {
    window.sonnerFlowDesigner = async ({ image, example }) => {
      if (!image.startsWith("data:image/png;base64,"))
        throw Error("Missing image");
      window.calls++;
      example.states.working.notification.content.push({
        kind: "title",
        text: "AI screenshot",
      });
      return example;
    };
  });
  await page.keyboard.press("Control+v");
  await s.getByAltText("Reference").waitFor();
  assert.equal(await page.evaluate(() => window.calls), 0);
  await click("Generate with AI");
  await s.locator(".fs-screen").getByText("AI screenshot").waitFor();
  await click("Copy for AI");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(text.includes("AI screenshot") && !text.includes("base64,"));
  await click("Undo");
  assert.equal(await s.getByText("AI screenshot").count(), 0);
  await page.setViewportSize({ width: 375, height: 812 });
  await click("Nodes");
  await click("Link working new action");
  await label("Connect destination").selectOption("ready");
  assert.equal((await read()).states.working.on.next2, "ready");
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  // Start in the single-notification tab. Simulate a multimodal browser model.
  const local = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  local.setDefaultTimeout(4500);
  // Isolate the browser model fixture when the development server also offers vision.
  await local.route("**/_flow", (route) => route.fulfill({ json: { live: false, designer: false } }));
  await local.addInitScript(() => {
    Object.defineProperty(window, "LanguageModel", {
      configurable: true,
      value: {
        availability: async () => "available",
        create: async () => ({
          prompt: async ([{ content }], { responseConstraint }) => {
            if (
              !(content[1].value instanceof Blob) ||
              !responseConstraint.properties.buttons
            )
              throw Error("Invalid prompt");
            return JSON.stringify({
              title: "A local design",
              description: "On device",
              type: "success",
              icon: true,
              accent: "#aabbcc",
              background: "#123456",
              foreground: "#ffffff",
              radius: 18,
              titleSize: 16,
              descriptionSize: 13,
              buttons: ["Review"],
            });
          },
          destroy() {
            window.released = true;
          },
        }),
      },
    });
  });
  await local.goto(
    (process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html") + "#playground",
  );
  await local.locator("#notice-studio").waitFor();
  await local.evaluate(
    async (data) => {
      const blob = await (await fetch(data)).blob();
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
    },
    "data:image/png;base64," + img.toString("base64"),
  );
  await local.keyboard.press("Control+v");
  await local.getByAltText("Reference").waitFor();
  await local.getByRole("button", { name: "Generate with AI" }).click();
  await local.locator(".fs-screen").getByText("A local design").waitFor();
  assert.ok(await local.evaluate(() => window.released));

  await local.getByAltText("Reference").click({ position: { x: 2, y: 2 } });
  await local
    .locator(".fs-status")
    .getByText(/accent · #/)
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Graph, templates, exports, clipboard, AI callback and mobile linking passed",
  );
} finally {
  await browser.close();
}
