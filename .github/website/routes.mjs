import { createHash } from "node:crypto";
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
const credit = async () => {
  for (const file of ["index.html", "playground.html", "docs/index.html"]) {
    const html = readFileSync(new URL("../../" + file, import.meta.url), "utf8");
    ok("made by, " + file, /A project by <a href="https:\/\/tonysantana\.dev"[^>]*>Tony Santana</.test(html));
    const at = html.match(/assets\/(?:site\.css|\w+\.js)\?v=\w+/g) ?? [];
    ok("new files get a new address, " + file, at.length === 2 && at.every((x) => {
      const [name, v] = x.split("?v=");
      return createHash("sha256").update(readFileSync(new URL("../../" + name, import.meta.url))).digest("hex").startsWith(v);
    }), at.join(" "));
  }
};
const old = async () => {
  for (const [hash, to] of [["playground", "playground.html"], ["agent", "docs/set-up-with-ai.html"], ["installation", "docs/index.html"], ["troubleshooting", "docs/troubleshooting.html"], ["playground?flow=1", "playground.html#flow"], ["playground?agent=1", "docs/approvals-and-forms.html"], ["playground?templates=demo", "playground.html"], ["playground?json=1", "docs/your-own-design.html"], ["playground?d=abc", "studio.html#playground?d=abc"]]) {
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
  ok("the playground does not send you to the old Studio", !(await p.locator('a[href*="studio.html"]').count()));
};
// The page must read well before the script runs, and hydrate without a mismatch.
const plain = async () => {
  for (const [name, text] of [["Main", "Your notifications, server-driven"], ["Playground", "Make a notification"], ["docs/redirects.html", "Redirects"]]) {
    const p = await open("studio.html", 1300, 900);
    await p.route("**/assets/*.js*", (r) => r.abort());
    await p.goto(base + ({ Main: "index.html", Playground: "playground.html" }[name] ?? name));
    ok("server HTML shows " + name, (await p.locator("h1").innerText()).replace(/\s+/g, " ").includes(text), await p.locator("h1").innerText());
    await p.close();
    const small = await open(name, 390, 844);
    ok("shown after start " + name, await small.locator("#app").evaluate((e) => getComputedStyle(e).visibility === "visible"));
    await small.close();
  }
};
const text = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
const site = "https://tonysantana1492.github.io/sonner-ssr/";
const search = async () => {
  const titles = new Set(), about = new Set(), pictures = new Set(), bad = [];
  for (const file of files) {
    const html = text(file), one = (re) => html.match(re)?.[1];
    titles.add(one(/<title>([^<]+)/));
    about.add(one(/name="description" content="([^"]+)/));
    const picture = one(/og:image" content="([^"]+)/);
    pictures.add(picture);
    const jpeg = readFileSync(new URL("../../" + picture.slice(site.length), import.meta.url));
    if (jpeg[0] !== 0xff || jpeg.length > 200_000) bad.push(file + " picture");
    const facts = JSON.parse(one(/ld\+json">([^<]+)/));
    if (facts["@context"] !== "https://schema.org" || !facts["@graph"].length) bad.push(file + " facts");
    if (one(/rel="canonical" href="([^"]+)/) !== site + file.replace(/(^|\/)index\.html$/, "$1")) bad.push(file + " canonical");
    if (/fonts\.g(oogleapis|static)\.com/.test(html)) bad.push(file + " fonts");
  }
  ok("each page has its own title and description, and all share one picture", [titles, about].every((s) => s.size === files.length && !s.has(undefined)) && pictures.size === 1 && !pictures.has(undefined), [titles.size, about.size, pictures.size].join());
  ok("facts, canonical and own fonts", !bad.length, bad.join("|"));
  const map = [...text("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc><lastmod>(\d{4}-\d\d-\d\d)<\/lastmod>/g)];
  ok("sitemap has every page and its date", map.length === files.length, map.length);
  const p = await open("studio.html", 1200);
  const feed = await p.evaluate((xml) => {
    const d = new DOMParser().parseFromString(xml, "application/xml"), items = [...d.querySelectorAll("item")];
    return { error: !!d.querySelector("parsererror"), first: items[0]?.querySelector("title").textContent, dates: items.map((i) => +new Date(i.querySelector("pubDate").textContent)) };
  }, text("feed.xml"));
  const { version } = JSON.parse(text("node_modules/sonner-ssr/package.json"));
  ok("feed starts with this release", !feed.error && feed.first === "Sonner SSR " + version && feed.dates.every((d, i) => d && (!i || d < feed.dates[i - 1])), JSON.stringify(feed));
  await p.close();
};
const lost = async () => {
  for (const width of [1200, 320]) {
    const p = await open("studio.html", width);
    // GitHub Pages answers a missing address with 404.html and keeps the address.
    await p.route("**/docs/old/page", (r) => r.fulfill({ status: 200, contentType: "text/html", body: text("404.html").replaceAll('"/sonner-ssr/', '"' + base) }));
    await p.goto(base + "docs/old/page");
    ok("lost page " + width, (await p.locator("h1").innerText()) === "This page isn’t here" && (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
    await p.getByRole("link", { name: "Open the docs" }).click();
    ok("lost page leads to the docs " + width, p.url() === base + "docs/index.html", p.url());
    await p.close();
  }
};
await run({ links, credit, old, browse, plain, search, lost });
await end();
