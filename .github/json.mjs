import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    permissions: ["clipboard-write", "clipboard-read"],
  });
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto("http://127.0.0.1:3180/studio.html#playground");
  const read = () => p.evaluate(() => navigator.clipboard.readText());
  await p.click("#open-json");
  const example = JSON.parse(
    readFileSync(new URL("../example.json", import.meta.url)),
  );
  example.content[0] = {
    kind: "icon",
    svg: example.expanded[1].items[0].icon.svg,
  };
  example.content.push({
    kind: "row",
    children: [
      { kind: "badge", text: "Live" },
      { kind: "progress", value: 70 },
    ],
  });
  await p.fill("#json-input", JSON.stringify(example));
  await p.click("#apply-json");
  const preview = p.locator("#quick-preview");
  await preview.getByText("Live").waitFor();
  await preview.getByLabel("Expand notification").click();
  await preview.getByText("Abrir").waitFor();
  await p.click("#copy-json");
  assert.deepEqual(JSON.parse(await read()), example);
  await p.click("#copy-design");
  assert.ok((await read()).includes(JSON.stringify(example, null, 2)));
  await p.click(".send");
  const toast = p.locator("[data-sonner-toast]").first();
  await toast.getByText("Live").waitFor();
  await toast.getByLabel("Expand notification").click();
  await toast.getByText("Compartir").waitFor();
  await p.click("#clear");
  await p.fill("[name=message]", "Published");
  await p.click("#copy-json");
  example.content[1].text = "Published";
  assert.deepEqual(JSON.parse(await read()), example);
  await p.fill(
    "#json-input",
    JSON.stringify({
      ...example,
      content: [{ kind: "icon", svg: '<svg onload="alert(1)"></svg>' }],
    }),
  );
  await p.click("#apply-json");
  assert.match(await p.textContent("#json-error"), /SVG/);
  await preview.getByText("Published").waitFor();
  await p.fill("#json-input", JSON.stringify(example));
  await p.click("#apply-json");
  const download = p.waitForEvent("download");
  await p.click("#download-json");
  assert.deepEqual(
    JSON.parse(readFileSync(await (await download).path())),
    example,
  );
  await p.setInputFiles("#json-file", {
    name: "notice.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(example)),
  });
  await p.click("#share-design");
  await p.getByText("Design link copied.", {exact:false}).waitFor();
  const url = await read();
  await p.goto("about:blank");
  await p.goto(url);
  await p.click("#copy-json");
  assert.deepEqual(JSON.parse(await read()), example);
  console.log(
    "JSON import, SVG actions, visual edit, validation, download, agent and share passed",
  );
} finally {
  await browser.close();
}
