// Writes the home, playground and docs pages from src/. The Studio has its own build in build.mjs.
import "./src/build-benchmark.mjs";
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const pkg = JSON.parse(readFileSync("node_modules/sonner-ssr/package.json", "utf8"));
if (pkg.name !== "sonner-ssr" || pkg.version !== "2.5.1") throw Error("Unexpected sonner-ssr version");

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

// The address of a file changes with its content, so a browser never mixes a new page with an old script.
const asset = (name) => `assets/${name}?v=${createHash("sha256").update(readFileSync("assets/" + name)).digest("hex").slice(0, 10)}`;

// Fonts come from the same site, so opening a page asks nobody else for anything.
const fonts = [
  ["Host Grotesk", "@fontsource-variable/host-grotesk/index.css", "host-grotesk-latin-wght-normal"],
  ["Inter", "@fontsource-variable/inter/opsz.css", "inter-latin-opsz-normal"],
  ["JetBrains Mono", "@fontsource-variable/jetbrains-mono/index.css", "jetbrains-mono-latin-wght-normal"],
  ["Newsreader", "@fontsource-variable/newsreader/opsz.css", "newsreader-latin-opsz-normal"],
  ["Nunito", "@fontsource-variable/nunito/index.css", "nunito-latin-wght-normal"],
  ["Anton", "@fontsource/anton/latin-400.css", "anton-latin-400-normal"],
];
rmSync("fonts", { recursive: true, force: true });
mkdirSync("fonts");
const faces = fonts.map(([family, css, name]) => {
  const folder = "node_modules/" + css.replace(/[^/]+$/, "");
  const face = readFileSync("node_modules/" + css, "utf8").match(/@font-face\s*\{[^}]*\}/g).find((f) => f.includes("/" + name + ".woff2"));
  if (!face) throw Error("Missing font " + name);
  copyFileSync(folder + "files/" + name + ".woff2", "fonts/" + name + ".woff2");
  return face
    .replace(/font-family:[^;]+;/, `font-family: '${family}';`)
    .replace(/src:[^;]+;/, `src: url(../fonts/${name}.woff2) format('woff2');`);
});
writeFileSync("src/fonts.css", "/* Written by build-site.mjs from the @fontsource packages. */\n" + faces.join("\n") + "\n");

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
  external: ["../img/*", "../fonts/*"],
});

const site = "https://tonysantana1492.github.io/sonner-ssr/";
const repo = "https://github.com/tonysantana1492/sonner-ssr";
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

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
// The npm README of older versions opens these views of the old Studio. Designs shared from it still open there.
const studio = {
  "playground?flow=1": "playground.html#flow",
  "playground?templates=demo": "playground.html",
  "playground?json=1": "docs/your-own-design.html",
  "playground?agent=1": "docs/approvals-and-forms.html",
};
const forward = `(function(){var h=location.hash.slice(1),k=h.split("?")[0],m=${JSON.stringify(moved)},o=${JSON.stringify(studio)};if(h in o)location.replace(o[h]);else if(k==="playground"&&h.indexOf("?")>0)location.replace("studio.html#"+h);else if(Object.prototype.hasOwnProperty.call(m,k))location.replace(m[k])})();`;
// The page hides the native bar before it paints, so nothing moves when the script adds its own.
const own = `document.documentElement.classList.add("own");setTimeout(function(){if(!document.querySelector(".bar"))document.documentElement.classList.remove("own")},6000);`;
// The markup is written for a wide screen. Smaller screens wait for the script to measure them.
const wait = `if(innerWidth<1200){var d=document.documentElement;d.classList.add("wait");setTimeout(function(){d.classList.remove("wait")},2500)}`;

// The date of a page changes only when its words do, so a rebuild on another day writes the same files.
const kept = JSON.parse(readFileSync("src/updated.json", "utf8"));
const updated = {};
const dateOf = (file, words) => {
  const hash = createHash("sha256").update(words).digest("hex").slice(0, 16);
  updated[file] = kept[file]?.[0] === hash ? kept[file] : [hash, new Date().toISOString().slice(0, 10)];
  return updated[file][1];
};
const releases = JSON.parse(readFileSync("src/releases.json", "utf8"));
if (releases[0].version !== pkg.version) throw Error("Add " + pkg.version + " to src/releases.json");

const author = { "@type": "Person", name: "Tony Santana", url: "https://github.com/tonysantana1492" };
const app = {
  "@type": "SoftwareApplication",
  "@id": site + "#app",
  name: "Sonner SSR",
  url: site,
  description: pages[0].description,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  softwareVersion: pkg.version,
  license: "https://opensource.org/license/mit",
  downloadUrl: "https://www.npmjs.com/package/sonner-ssr",
  image: site + pages[0].picture,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  author,
};
const source = {
  "@type": "SoftwareSourceCode",
  name: "sonner-ssr",
  codeRepository: repo,
  programmingLanguage: "TypeScript",
  runtimePlatform: "Node.js",
  version: pkg.version,
  license: "https://opensource.org/license/mit",
  targetProduct: { "@id": site + "#app" },
  author,
};
const website = { "@type": "WebSite", "@id": site + "#site", name: "Sonner SSR", url: site, inLanguage: "en", author };
const crumbs = (...steps) => ({
  "@type": "BreadcrumbList",
  itemListElement: steps.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
});
const facts = ({ view, name, description, picture }, url, date) => {
  const about = {
    home: [website, app, source],
    playground: [
      { "@type": "WebApplication", name: "Sonner SSR Playground", url, description, applicationCategory: "DeveloperApplication", operatingSystem: "Any", offers: app.offers, isPartOf: website, author },
      crumbs(["Sonner SSR", site], ["Playground", url]),
    ],
    docs: [
      { "@type": "TechArticle", headline: name, description, url, image: site + picture, dateModified: date, inLanguage: "en", isPartOf: website, author },
      crumbs(["Sonner SSR", site], ["Docs", site + "docs/"], ...(url === site + "docs/" ? [] : [[name, url]])),
    ],
  }[view];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": about }).replace(/</g, "\\u003c");
};

const icons = (root) => `<meta name="theme-color" content="#f5f5f7">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="alternate icon" href="${root}icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="manifest" href="${root}site.webmanifest">`;
const styles = (root) => `<link rel="preload" href="${root}fonts/${fonts[0][2]}.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}${asset("site.css")}">`;

for (const entry of pages) {
  const { file, view, page, title, description, picture, pictureSays } = entry;
  const root = "../".repeat(file.split("/").length - 1);
  const url = site + file.replace(/(^|\/)index\.html$/, "$1");
  const html = render({ view, page, root });
  const date = dateOf(file, title + description + html.replace(/<[^>]+>/g, " "));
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
<meta property="og:site_name" content="Sonner SSR">
<meta property="og:type" content="${view === "docs" ? "article" : "website"}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${site}${picture}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(pictureSays)}">
<meta name="twitter:card" content="summary_large_image">
${icons(root)}
<link rel="alternate" type="application/rss+xml" title="Sonner SSR releases" href="${site}feed.xml">
<script type="application/ld+json">${facts(entry, url, date)}</script>
<script>${view === "home" ? forward : ""}${own}${wait}</script>
${styles(root)}
<script type="module" src="${root}${asset(view + ".js")}"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div id="app">${html}</div>
<noscript><p class="plain">This page is a live demo and needs JavaScript. The guides are also in the <a href="${repo}#readme">README</a>.</p></noscript>
</body>
</html>
`,
  );
}
for (const name of readdirSync("docs"))
  if (!pages.some((p) => p.file === "docs/" + name)) throw Error("Unknown file in docs/: " + name);
const text = pages
  .map((p) => `  <url><loc>${site + p.file.replace(/(^|\/)index\.html$/, "$1")}</loc><lastmod>${updated[p.file][1]}</lastmod></url>`)
  .join("\n");
writeFileSync(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${text}\n</urlset>\n`,
);
writeFileSync("src/updated.json", JSON.stringify(updated, null, 2) + "\n");

const items = releases.map(
  ({ version, date, notes }) => `<item>
<title>Sonner SSR ${version}</title>
<link>${repo}/releases/tag/v${version}</link>
<guid isPermaLink="true">${repo}/releases/tag/v${version}</guid>
<pubDate>${new Date(date).toUTCString()}</pubDate>
<description>${escape("<ul>" + notes.map((n) => "<li>" + escape(n) + "</li>").join("") + "</ul>")}</description>
</item>`,
);
writeFileSync(
  "feed.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Sonner SSR releases</title>
<link>${site}</link>
<description>What changes in each version of Sonner SSR.</description>
<language>en</language>
<lastBuildDate>${new Date(releases[0].date).toUTCString()}</lastBuildDate>
<atom:link href="${site}feed.xml" rel="self" type="application/rss+xml"/>
${items.join("\n")}
</channel>
</rss>
`,
);

// This page answers for any address, at any depth, so its own addresses start at the root of the site.
const top = new URL(site).pathname;
writeFileSync(
  "404.html",
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | Sonner SSR</title>
<meta name="robots" content="noindex">
${icons(top)}
${styles(top)}
</head>
<body>
${render({ view: "lost", root: top })}
</body>
</html>
`,
);
console.log(pages.length + " pages");
export { pages };
