import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const { packages, optional, esbuild, react, browser } = read(
  "benchmarks/benchmark.json",
);
const size = (n) => (n / 1000).toFixed(1) + " KB";
const ms = (n) => n.toFixed(1) + " ms";
const names = {
  "sonner-ssr": "Sonner SSR",
  preview: "Sonner SSR",
  sonner: "Sonner",
  "react-hot-toast": "React Hot Toast",
  "react-toastify": "React Toastify",
};
const rows = Object.entries(names).map(([id, name]) => {
  const { version, gzip, median, p95, heap, runs } = packages[id];
  const quantile = (a, q) =>
    a.toSorted((x, y) => x - y)[Math.ceil(q * a.length) - 1];
  const samples = runs.flatMap((r) => r.ms);
  if (
    runs.length !== 5 ||
    runs.some((r) => r.ms.length !== 30) ||
    quantile(samples, 0.5) !== median ||
    quantile(samples, 0.95) !== p95 ||
    quantile(
      runs.map((r) => r.heap),
      0.5,
    ) !== heap
  )
    throw Error("Invalid benchmark for " + id);
  return {
    name,
    version:
      version +
      (id === "preview" ? " preview" : id === "sonner-ssr" ? " npm" : ""),
    gzip: { value: gzip, label: size(gzip) },
    median: ms(median),
    p95: { value: p95, label: ms(p95) },
    heap: { value: heap, label: (heap / 1e6).toFixed(2) + " MB" },
  };
});
writeFileSync("src/benchmark.json", JSON.stringify(rows, null, 2) + "\n");
const docs = read("src/docs-pages.json");
const page = docs
  .flatMap(([, pages]) => pages)
  .find(([title]) => title === "Size");
const label = (r) => r.name + " " + r.version;
page[1] = "How much JavaScript does a toast need?";
page[2] = [
  {
    p: "We measured the first download, the time to update one visible toast and the JavaScript heap. Sonner SSR 2.5.1 is the npm build used on this site. The 2.6.0 preview comes from commit 67bad2b.",
  },
  { h: "First download" },
  {
    p:
      "We bundled toast and its viewport with esbuild " +
      esbuild +
      " in production mode. Each size sums the gzipped entry and static imports. React, React DOM and chunks loaded later are excluded. One KB is 1,000 bytes.",
  },
  {
    table: [
      ["Package", "Gzip", "Page heap"],
      rows.map((r) => [label(r), r.gzip.label, r.heap.label + " heap"]),
    ],
  },
  {
    p:
      "Heap is the median of five fresh pages after garbage collection with one toast visible. It includes React " +
      react +
      " and the test page. Small differences can vary between runs. One MB is 1,000,000 bytes.",
  },
  { h: "Updating one toast" },
  {
    table: [
      ["Package", "Median", "95th percentile"],
      rows.map((r) => [label(r), r.median + " median", r.p95.label + " p95"]),
    ],
  },
  {
    p:
      "In headless Chromium " +
      browser +
      " on Linux with reduced motion, we rotated the order over five rounds. Each page created one toast and warmed up with five changes. We timed the next 30 changes from the API call until a MutationObserver saw the new text. The 95th percentile covers 95% of the 150 samples. This excludes paint and network delivery. Timings depend on the machine and browser.",
  },
  { h: "Optional imports in 2.5.1" },
  {
    p: "These modules share code, so their individual sizes do not add up to the combined size.",
  },
  {
    table: [
      ["Part", "Gzip"],
      ["Questions and approvals", "Inbox", "Both together"].map((n, i) => [
        n,
        size(optional[["mountAgent", "mountInbox", "mountWorkspace"][i]].gzip),
      ]),
    ],
  },
  { h: "Measure it yourself" },
  {
    p: "Start in an empty directory with Node 24 and pnpm 12.23.0. The script writes all samples to benchmark.json.",
  },
  {
    code: [
      [
        "Terminal",
        `git clone https://github.com/tonysantana1492/sonner-ssr.git source
cd source
git checkout 67bad2b7c3bd0095befcd7657950d5cee06c8a38
pnpm install --frozen-lockfile --ignore-scripts
npm run build
npm pack --ignore-scripts --pack-destination ..
cd ..
npm init -y
npm install --ignore-scripts sonner-ssr@2.5.1 preview@file:sonner-ssr-2.6.0.tgz react@19.2.9 react-dom@19.2.9 esbuild@0.28.2 playwright@1.66.1 sonner@2.0.8 react-hot-toast@2.6.1 react-toastify@11.0.5
npx playwright install chromium
curl -fsSLO https://tonysantana1492.github.io/sonner-ssr/benchmarks/benchmark.mjs
node benchmark.mjs`,
      ],
    ],
    at: "term",
  },
];
writeFileSync("src/docs-pages.json", JSON.stringify(docs, null, 1));
