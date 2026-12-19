import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const pkg = JSON.parse(
  readFileSync("node_modules/sonner-ssr/package.json", "utf8"),
);
if (pkg.name !== "sonner-ssr" || pkg.version !== "2.0.0")
  throw Error("Unexpected playground package");
const deps = ["sonner-ssr", "react", "react-dom", "sonner"];
const licenses = deps
  .map(
    (name) =>
      name +
      "\n" +
      readFileSync(
        "node_modules/" +
          name +
          (name === "sonner" ? "/LICENSE.md" : "/LICENSE"),
        "utf8",
      ),
  )
  .join("\n\n");
writeFileSync("licenses.txt", licenses);
await build({
  entryPoints: ["playground.mjs"],
  outfile: "runtime.js",
  bundle: true,
  minify: true,
  charset: "ascii",
  legalComments: "inline",
  format: "esm",
  define: { "process.env.NODE_ENV": '"production"' },
});
