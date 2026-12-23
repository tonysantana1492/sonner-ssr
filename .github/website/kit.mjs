// Serves the built site and opens pages for the tests. Any page error fails the run.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import * as browsers from "playwright";
// GitHub Pages serves the site from this folder, so an address that skips it must fail here too.
const folder = "/sonner-ssr/";
const root = new URL("../../", import.meta.url).pathname;
const pages = { Main: "index.html", Playground: "playground.html", Docs: "docs/index.html" };
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", webp: "image/webp", jpg: "image/jpeg", json: "application/json", xml: "application/xml", txt: "text/plain", woff2: "font/woff2" };
const server = createServer((request, response) => {
  try {
    const { pathname } = new URL(request.url, "http://x");
    if (!pathname.startsWith(folder)) throw Error("outside the site");
    let path = decodeURIComponent(pathname.slice(folder.length));
    if (!path || path.endsWith("/")) path += "index.html";
    if (path.includes("..")) throw Error("path");
    const body = readFileSync(root + path);
    response.setHeader("content-type", types[path.split(".").pop()] ?? "application/octet-stream");
    response.end(body);
  } catch {
    response.statusCode = 404;
    response.end();
  }
}).listen(0, "127.0.0.1");
await new Promise((done) => server.once("listening", done));
export const base = process.env.SITE_URL ?? `http://127.0.0.1:${server.address().port}${folder}`;
// BROWSER=firefox or BROWSER=webkit runs the same checks there.
const browser = await browsers[process.env.BROWSER ?? "chromium"].launch();
let failed = 0;
export const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(pass ? "ok  " : "FAIL", name, pass ? "" : detail);
};
export const open = async (name, width, height = 900, options = {}) => {
  const page = await (await browser.newContext({ viewport: { width, height }, ...options })).newPage();
  page.on("close", () => page.context().pages().length || page.context().close().catch(() => {}));
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => ok(name + " page error", false, e.message));
  page.on("response", (r) => r.status() >= 400 && ok("missing file", false, r.url()));
  await page.goto(base + (pages[name] ?? name));
  await page.waitForFunction(() => Object.keys(document.getElementById("app") ?? {}).some((k) => k.startsWith("__react")) || !document.getElementById("app"));
  await page.waitForTimeout(1500);
  return page;
};
// Runs the named checks, or all of them, a few at a time so timings stay honest.
export const run = async (checks, width = 3) => {
  const names = process.argv.slice(2).filter((n) => checks[n]);
  const queue = names.length ? names : Object.keys(checks);
  const worker = async () => {
    for (let name; (name = queue.shift()); )
      await checks[name]().catch((e) => ok(name, false, e.message.slice(0, 500)));
  };
  await Promise.all(Array.from({ length: width }, worker));
};
export const end = async () => {
  await browser.close();
  server.close();
  if (failed) {
    console.log(failed + " failed");
    process.exitCode = 1;
  }
};
