// Draws the picture the pages show when they are shared. Run it after build-site.mjs when src/Share.jsx changes.
import { build } from "esbuild";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { picture } from "./src/share.js";

const out = await build({
  entryPoints: ["src/share.entry.jsx"],
  bundle: true,
  write: false,
  jsx: "automatic",
  format: "esm",
  define: { "process.env.NODE_ENV": '"production"' },
});
const types = { css: "text/css", js: "text/javascript", webp: "image/webp", woff2: "font/woff2", svg: "image/svg+xml" };
const server = createServer((request, response) => {
  const path = request.url.slice(1);
  if (!path) {
    response.setHeader("content-type", "text/html");
    return response.end('<!doctype html><html data-root=""><link rel="stylesheet" href="assets/site.css"><div id="app"></div><script type="module" src="share.js"></script></html>');
  }
  response.setHeader("content-type", types[path.split(".").pop()] ?? "text/plain");
  try {
    response.end(path === "share.js" ? out.outputFiles[0].contents : readFileSync(path));
  } catch {
    response.statusCode = 404;
    response.end();
  }
}).listen(0, "127.0.0.1");
await new Promise((done) => server.once("listening", done));
mkdirSync("img/share", { recursive: true });
for (const name of readdirSync("img/share")) rmSync("img/share/" + name);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForLoadState("networkidle");
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.screenshot({ path: picture, type: "jpeg", quality: 90 });
await browser.close();
server.close();
console.log(picture);
