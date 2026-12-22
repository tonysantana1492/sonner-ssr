import { readFileSync, readdirSync } from "node:fs";
import { base, end, ok, open, run } from "./kit.mjs";
const files = ["index.html", "playground.html", ...readdirSync(new URL("../../docs", import.meta.url)).map((f) => "docs/" + f)];
const links = async () => {
  const seen = new Set(), bad = [];
  for (const file of files) {
    const html = readFileSync(new URL("../../" + file, import.meta.url), "utf8");
    for (const [, url] of html.matchAll(/(?:href|src)="([^"#]+)/g)) if (!/^(https?|data):/.test(url)) seen.add(new URL(url, base + file).href);
    if (/\.dc\.html|_blob|undefined/.test(html.replace(/<code[\s\S]*?<\/code>|<pre[\s\S]*?<\/pre>/g, ""))) bad.push(file);
  }
  for (const url of seen) if (!(await fetch(url)).ok) bad.push(url);
  ok("every local link and file exists", !bad.length, bad.join(" "));
};
const old = async () => {
  for (const [hash, to] of [["playground", "playground.html"], ["agent", "docs/set-up-with-ai.html"], ["installation", "docs/index.html"], ["troubleshooting", "docs/troubleshooting.html"], ["playground?flow=1", "studio.html#playground?flow=1"], ["playground?agent=1", "studio.html#playground?agent=1"], ["playground?templates=demo", "studio.html#playground?templates=demo"], ["playground?json=1", "studio.html#playground?json=1"]]) {
    const p = await open("studio.html", 1200);
    await p.goto(base + "#" + hash);
    await p.waitForURL((u) => u.href.startsWith(base + to)).catch(() => {});
    ok("old address #" + hash, p.url().startsWith(base + to), p.url());
    await p.close();
  }
};
const browse = async () => {
  const p = await open("Main", 1280);
  await p.getByRole("link", { name: "Docs" }).first().click();
  await p.waitForURL("**/docs/index.html");
  const nav = p.getByRole("navigation", { name: "Documentation" });
  await nav.getByRole("link", { name: "Live jobs" }).click();
  await p.waitForURL("**/docs/live-jobs.html");
  ok("title follows the page", (await p.title()) === "Live jobs | Sonner SSR");
  await nav.getByRole("link", { name: "Size" }).click();
  await p.waitForURL("**/docs/size.html");
  await p.goBack();
  await p.waitForTimeout(400);
  ok("back works", (await p.locator("h1").innerText()) === "Live jobs");
  await p.reload();
  await p.waitForTimeout(900);
  ok("reload keeps the page", (await p.locator("h1").innerText()) === "Live jobs");
  await p.getByRole("link", { name: "Playground" }).first().click();
  await p.waitForURL("**/playground.html");
  await p.getByRole("link", { name: "Open the Studio" }).click();
  await p.waitForURL("**/studio.html");
  ok("studio opens", (await p.locator("h1").innerText()) === "Studio");
};
// The page must read well before the script runs, and hydrate without a mismatch.
const plain = async () => {
  for (const [name, text] of [["Main", "Notifications your"], ["Playground", "You are the server"], ["docs/redirects.html", "Redirects"]]) {
    const p = await open("studio.html", 1300, 900);
    await p.route("**/assets/*.js", (r) => r.abort());
    await p.goto(base + ({ Main: "index.html", Playground: "playground.html" }[name] ?? name));
    ok("server HTML shows " + name, (await p.locator("h1").innerText()).replace(/\s+/g, " ").includes(text), await p.locator("h1").innerText());
    await p.close();
    const small = await open(name, 390, 844);
    ok("shown after start " + name, await small.locator("#app").evaluate((e) => getComputedStyle(e).visibility === "visible"));
    await small.close();
  }
};
await run({ links, old, browse, plain });
await end();
