import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const pkg = JSON.parse(
  readFileSync("node_modules/sonner-ssr/package.json", "utf8"),
);
if (pkg.name !== "sonner-ssr" || pkg.version !== "2.2.5")
  throw Error("Unexpected playground package");
const deps = ["sonner-ssr", "react", "react-dom"];
const licenses = deps
  .map(
    (name) =>
      name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n\n");
writeFileSync("licenses.txt", licenses);
for (const file of ["web.js", "notification.schema.json", "flow.schema.json"])
  writeFileSync(file, readFileSync("node_modules/sonner-ssr/dist/" + file));
// Ship the same renderer as the preview in the agent handoff. No private package imports.
const reference = await build({
  stdin: {
    contents: 'export {demoRenderer} from "./demo-card.jsx"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  packages: "external",
  format: "esm",
  jsx: "automatic",
  write: false,
  minifyWhitespace: true,
});
const css = readFileSync("style.css", "utf8")
  .split("/* People and live tasks in the home page demo. */")[1]
  .split("/* End demo cards */")[0];
await build({
  entryPoints: ["playground.mjs"],
  jsx: "automatic",
  outfile: "runtime.js",
  bundle: true,
  minify: true,
  charset: "ascii",
  legalComments: "inline",
  format: "esm",
  define: {
    __CARD_CSS__: JSON.stringify(css),
    __CARD_MODULE__: JSON.stringify(reference.outputFiles[0].text),
    "process.env.NODE_ENV": '"production"',
  },
});
