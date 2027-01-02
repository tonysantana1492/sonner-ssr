// Run in the isolated directory described on the Size page. No dependencies are added to the site.
import { build, version } from "esbuild";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { basename } from "node:path";
import { once } from "node:events";
const packages = [
  "sonner-ssr",
  "preview",
  "sonner",
  "react-hot-toast",
  "react-toastify",
];
const readVersion = (name) =>
  JSON.parse(readFileSync("node_modules/" + name + "/package.json")).version;
const options = {
  bundle: true,
  format: "esm",
  minify: true,
  platform: "browser",
  splitting: true,
  outdir: "out",
  write: false,
  metafile: true,
  define: { "process.env.NODE_ENV": '"production"' },
};
const stdin = (contents) => ({ contents, resolveDir: process.cwd() });
async function weigh(pkg, names) {
  const r = await build({
    ...options,
    stdin: stdin("export {" + names + '} from "' + pkg + '"'),
    external: ["react", "react-dom"],
  });
  const outputs = r.metafile.outputs;
  const files = new Set(
    Object.keys(outputs).filter((k) => outputs[k].entryPoint === "<stdin>"),
  );
  for (const key of files)
    for (const dep of outputs[key].imports)
      if (!dep.external && dep.kind === "import-statement") files.add(dep.path);
  if (!files.size) throw Error("No entry");
  const initial = r.outputFiles.filter((f) =>
    files.has("out/" + basename(f.path)),
  );
  return {
    bytes: initial.reduce((n, f) => n + f.contents.length, 0),
    gzip: initial.reduce((n, f) => n + gzipSync(f.contents).length, 0),
  };
}
const apps = new Map();
const server = createServer((req, res) => {
  const [pkg, file] = req.url.slice(1).split("/");
  if (!file)
    return res.end(
      '<!doctype html><div id="root"></div><script type="module" src="stdin.js"></script>',
    );
  const js = apps.get(pkg)?.get(file);
  if (!js) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", "text/javascript");
  res.end(js);
});
let browser = await chromium.launch();
const result = {
  node: process.version,
  esbuild: version,
  react: readVersion("react"),
  browser: browser.version(),
  packages: {},
  optional: {},
};
try {
  for (const pkg of packages) {
    const entry = pkg === "sonner-ssr" ? "sonner-ssr/sonner" : pkg;
    const tf = pkg === "react-toastify";
    const names = "toast," + (tf ? "ToastContainer" : "Toaster");
    result.packages[pkg] = {
      version: readVersion(pkg),
      ...(await weigh(entry, names)),
      runs: [],
    };
    const r = await build({
      ...options,
      stdin: stdin(`
 import {createElement} from 'react';
 import {createRoot} from 'react-dom/client';
 import {${names}} from "${entry}";
 createRoot(document.getElementById('root')).render(createElement(${tf ? "ToastContainer" : "Toaster"}));
 const id='bench';
 window.show=(text,first)=>${tf ? "first?toast(text,{toastId:id,autoClose:false}):toast.update(id,{render:text,autoClose:false,delay:0})" : "toast(text,{id,duration:60000})"};
 `),
    });
    apps.set(
      pkg,
      new Map(r.outputFiles.map((f) => [basename(f.path), f.contents])),
    );
  }
  for (const name of ["mountAgent", "mountInbox", "mountWorkspace"])
    result.optional[name] = await weigh(
      name === "mountInbox" ? "sonner-ssr/inbox" : "sonner-ssr/agent/client",
      name,
    );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  // Keep the first five rounds and repeat the full rotation twice in a fresh browser.
  for (let round = 0; round < 15; round++) {
    if (round === 5) {
      await browser.close();
      browser = await chromium.launch();
    }
    for (let j = 0; j < packages.length; j++) {
      const pkg = packages[(j + round) % packages.length],
        page = await browser.newPage({ reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(
        "http://127.0.0.1:" + server.address().port + "/" + pkg + "/",
      );
      await page.waitForFunction(() => typeof window.show === "function");
      await page.waitForTimeout(150);
      const ms = await page.evaluate(async () => {
        const values = [];
        for (let i = 0; i <= 35; i++) {
          const label = "Saved " + String(i).padStart(3, "0");
          const elapsed = await new Promise((resolve, reject) => {
            const timeout = setTimeout(
              () =>
                reject(
                  Error("Missing " + label + " " + document.body.innerText),
                ),
              3000,
            );
            const observer = new MutationObserver(() => {
              if (document.body.textContent.includes(label)) {
                const end = performance.now();
                observer.disconnect();
                clearTimeout(timeout);
                resolve(end - start);
              }
            });
            observer.observe(document.body, {
              subtree: true,
              childList: true,
              characterData: true,
            });
            const start = performance.now();
            window.show(label, i === 0);
          });
          if (i > 5) values.push(elapsed);
          await new Promise((resolve) =>
            requestAnimationFrame(() => resolve()),
          );
        }
        return values;
      });
      await page.waitForTimeout(650);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("HeapProfiler.collectGarbage");
      const { usedSize } = await cdp.send("Runtime.getHeapUsage");
      if (errors.length) throw Error(errors.join(","));
      result.packages[pkg].runs.push({ ms, heap: usedSize });
      await page.close();
      console.log(round, pkg, usedSize);
    }
  }
  const percentile = (a, q) =>
    a.toSorted((a, b) => a - b)[Math.ceil(a.length * q) - 1];
  for (const info of Object.values(result.packages)) {
    const samples = info.runs.flatMap((r) => r.ms);
    info.median = percentile(samples, 0.5);
    info.p95 = percentile(samples, 0.95);
    info.heap = percentile(
      info.runs.map((r) => r.heap),
      0.5,
    );
  }
  writeFileSync("benchmark.json", JSON.stringify(result, null, 2) + "\n");
} finally {
  server.close();
  await browser.close();
}
