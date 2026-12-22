import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROME ? { channel: "chrome" } : {},
);
try {
  const p = await browser.newPage({
    permissions: ["clipboard-write", "clipboard-read"],
    viewport: { width: 1380, height: 940 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(4100);
  await p.goto(
    (process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html") +
      "#playground?templates=1",
  );
  const read = () => p.evaluate(() => navigator.clipboard.readText());
  const label = (name) =>
    p.locator(".template-editor").getByLabel(name, { exact: true });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const config = (text) => JSON.parse(text.split("\n\ndesign.json\n")[1]);
  const cards = p.locator(".studio-library article");
  await p.getByLabel("Template category").selectOption("Try demo");
  assert.equal(await cards.count(), 10);
  for (const card of await cards.all()) {
    const name = await card.locator("b").innerText();
    await click("Copy " + name + " for AI");
    assert.equal(config(await read()).name, name);
  }
  await click("Customize Group chat");
  await label("Source").fill("Product team");
  await label("Title").fill("Ali, Mia & Pau");
  await label("Message").fill("Mia invited you to review the design");
  await label("Initials 1").fill("AL");
  await label("Avatar color 1").fill("#1245ab");
  await label("Style").selectOption("glass");
  await label("Layout").selectOption("expandable");
  await label("Start expanded").check();
  await label("Action 1").fill("Review");
  await label("Type 1").selectOption("link");
  await label("URL 1").fill("javascript:alert(1)");
  assert(await p.locator(".template-editor .fs-primary").isDisabled());
  await label("URL 1").fill("https://example.org/design");
  await click("Copy for AI");
  const message = await read();
  const design = config(message);
  assert.equal(design.variant, "glass");
  assert.equal(design.sample.source, "Product team");
  assert.equal(design.sample.startExpanded, true);
  assert.equal(design.sample.people[0], "AL");
  assert.equal(design.sample.colors[0], "#1245ab");
  assert.equal(design.sample.actions[0].url, "https://example.org/design");
  await click("Send notification");
  const card = p.locator("[data-sonner-toast].demo-group");
  await card.getByText("Product team").waitFor();
  await card.getByLabel("Review").waitFor();
  await card.getByLabel("Collapse notification").click();
  await card.getByLabel("Dismiss notification").click();
  await click("← Gallery");
  await click("Customize AI meeting notes");
  await label("Title").fill("AI project brief");
  await click("+ Add step");
  await label("Step 4").fill("Sending to reviewers");
  for (let i = 1; i <= 4; i++) await label("Delay " + i + " (ms)").fill("400");
  await label("Result title").fill("Brief sent");
  await label("Action 1").fill("View brief");
  await click("▶ Play job");
  const preview = p.locator(".template-preview");
  await preview.getByText("Sending to reviewers").waitFor();
  await preview.getByText("Brief sent").waitFor();
  await preview.getByLabel("View brief").waitFor();
  await click("Copy for AI");
  const job = await read();
  const { sample } = config(job);
  assert.deepEqual(sample.delays, [400, 400, 400, 400]);
  assert.equal(sample.flow.states.step4.on.next, "done");
  assert.equal(
    sample.flow.states.step4.notification.content[1].text,
    "Sending to reviewers",
  );
  assert.equal(
    sample.flow.states.done.notification.expanded[0].items[0].label,
    "View brief",
  );
  if (process.env.VERIFY_HANDOFF) {
    const { build } = await import("esbuild");
    for (const [text, expected] of [
      [message, "Product team"],
      [job, "Brief sent"],
    ]) {
      const code = text
        .split("Reference client module\n")[1]
        .split("\n\ndesign.json")[0];
      const css = text
        .split("Reference CSS\n")[1]
        .split("\n\nReference client module")[0];
      const result = await build({
        stdin: {
          contents:
            code +
            '\nimport {createRoot} from "react-dom/client"; import {createElement} from "react"; import {Toaster} from "sonner-ssr/sonner";import "sonner-ssr/presets.css";createRoot(document.querySelector("main")).render(createElement(Toaster,{className:"ssr-studio",closeButton:true}));const design=' +
            JSON.stringify(config(text)) +
            ';setTimeout(()=>demoRenderer(design,()=>{})({...design,id:"example"}),150)',
          resolveDir: fileURLToPath(new URL("../", import.meta.url)),
        },
        bundle: true,
        write: false,
        outdir: "check",
        format: "iife",
      });
      const standalone = await browser.newPage();
      standalone.on("pageerror", (e) => errors.push(e.message));
      await standalone.setContent("<main></main>");
      await standalone.addStyleTag({
        content:
          result.outputFiles.find((f) => f.path.endsWith(".css")).text + css,
      });
      await standalone.addScriptTag({
        content: result.outputFiles.find((f) => f.path.endsWith(".js")).text,
      });
      await standalone
        .getByText(expected, { exact: true })
        .waitFor({ timeout: 4100 });
      await standalone
        .getByLabel(text === job ? "View brief" : "Review")
        .waitFor({ timeout: 2000 });
      await standalone.close();
    }
  }
  await click("Remove last step");
  await p.setViewportSize({ width: 375, height: 812 });
  await label("Agent framework").selectOption("Vue");
  await click("Copy for AI");
  assert.match(await read(), /Vue/);
  assert.equal(config(await read()).sample.steps.length, 4);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Ten templates, editing, send, timed job, agent handoff and mobile passed",
  );
} finally {
  await browser.close();
}
