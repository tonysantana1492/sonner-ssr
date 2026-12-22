// Writes the home, playground and docs pages from src/. The Studio has its own build in build.mjs.
import { build } from "esbuild";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const pkg = JSON.parse(readFileSync("node_modules/sonner-ssr/package.json", "utf8"));
if (pkg.name !== "sonner-ssr" || pkg.version !== "2.3.0") throw Error("Unexpected sonner-ssr version");

const shared = { bundle: true, jsx: "automatic", charset: "utf8", define: { "process.env.NODE_ENV": '"production"' } };
const server = "node_modules/.site-server.mjs";
await build({
  ...shared,
  entryPoints: ["src/server.jsx"],
  outfile: server,
  platform: "node",
  format: "esm",
  packages: "external",
});
const { render, pages } = await import(pathToFileURL(server).href + "?t=" + Date.now());
rmSync(server);

rmSync("assets", { recursive: true, force: true });
await build({
  ...shared,
  entryPoints: {
    home: "src/home.entry.jsx",
    playground: "src/playground.entry.jsx",
    docs: "src/docs.entry.jsx",
    site: "src/site.css",
  },
  outdir: "assets",
  splitting: true,
  chunkNames: "[hash]",
  minify: true,
  format: "esm",
  target: "es2022",
  legalComments: "none",
  external: ["../img/*"],
});

const site = "https://tonysantana1492.github.io/sonner-ssr/";
const repo = "https://github.com/tonysantana1492/sonner-ssr";
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const fonts =
  "https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@400..600&family=Inter:opsz,wght@14..32,400..700&family=JetBrains+Mono:wght@400;500&display=swap";

// Addresses published in the npm README, in llms.txt and in shared designs were hashes on the home page.
const moved = {
  playground: "playground.html",
  agent: "docs/set-up-with-ai.html",
  installation: "docs/index.html",
  quickstart: "docs/index.html",
  forms: "docs/forms-on-the-same-page.html",
  handlers: "docs/redirects.html",
  redirects: "docs/redirects.html",
  scope: "docs/limits-and-security.html",
  recipes: "docs/any-backend.html",
  customization: "docs/your-own-design.html",
  adapters: "docs/your-own-design.html",
  api: "docs/server-functions.html",
  delivery: "docs/limits-and-security.html",
  benchmark: "docs/size.html",
  compatibility: repo + "/blob/main/docs/web.md",
  migration: repo + "#readme",
  troubleshooting: "docs/troubleshooting.html",
};
const forward = `(function(){var h=location.hash.slice(1),k=h.split("?")[0],m=${JSON.stringify(moved)};if(k==="playground"&&h.indexOf("?")>0)location.replace("studio.html#"+h);else if(Object.prototype.hasOwnProperty.call(m,k))location.replace(m[k])})();`;
// The markup is written for a wide screen. Smaller screens wait for the script to measure them.
const wait = `if(innerWidth<1200){var d=document.documentElement;d.classList.add("wait");setTimeout(function(){d.classList.remove("wait")},2500)}`;

for (const { file, view, page, title, description } of pages) {
  const root = "../".repeat(file.split("/").length - 1);
  const url = site + file.replace(/(^|\/)index\.html$/, "$1");
  if (root) mkdirSync("docs", { recursive: true });
  writeFileSync(
    file,
    `<!doctype html>
<html lang="en" data-root="${root}"${page === undefined ? "" : ` data-page="${page}"`}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${site}img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f5f5f7">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="alternate icon" href="${root}icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="manifest" href="${root}site.webmanifest">
<script>${view === "home" ? forward : ""}${wait}</script>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${escape(fonts)}">
<link rel="stylesheet" href="${root}assets/site.css">
<script type="module" src="${root}assets/${view}.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div id="app">${render({ view, page, root })}</div>
<noscript><p class="plain">This page is a live demo and needs JavaScript. The guides are also in the <a href="${repo}#readme">README</a>.</p></noscript>
</body>
</html>
`,
  );
}
for (const name of readdirSync("docs"))
  if (!pages.some((p) => p.file === "docs/" + name)) throw Error("Unknown file in docs/: " + name);
const text = pages
  .map((p) => `  <url><loc>${site + p.file.replace(/(^|\/)index\.html$/, "$1")}</loc></url>`)
  .join("\n");
writeFileSync(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${text}\n</urlset>\n`,
);
console.log(pages.length + " pages");
