import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const pkg = JSON.parse(
  readFileSync("node_modules/sonner-ssr/package.json", "utf8"),
);
if (pkg.name !== "sonner-ssr" || pkg.version !== "2.5.1")
  throw Error("Unexpected playground package");
const deps = ["sonner-ssr", "react", "react-dom"];
const licenses = deps
  .map(
    (name) =>
      name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n\n");
const photos = `Photos
The photographs in img/ come from Unsplash under the Unsplash License (https://unsplash.com/license):
${[
  "1494790108377-be9c29b29330", "1539571696357-5a69c17a67c6", "1507003211169-0a1dd7228f2d",
  "1520408222757-6f9f95d87d5d", "1495100497150-fe209c585f50", "1603199506016-b9a594b593c0",
  "1578749556568-bc2c40e68b61", "1612196808214-b8e1d6145a8c", "1513735492246-483525079686",
  "1572726729207-a78d6feb18d7", "1597696929736-6d13bed8e6a8", "1631125915902-d8abe9225ff2",
  "1577140917170-285929fb55b7", "1576020799627-aeac74d58064", "1565193566173-7a0ee3dbe261",
]
  .map((id) => "photo-" + id)
  .join("\n")}
`;
const fonts = ["-variable/host-grotesk", "-variable/inter", "-variable/jetbrains-mono", "-variable/newsreader", "-variable/nunito", "/anton"]
  .map((name) => "@fontsource" + name)
  .map((name) => name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"))
  .join("\n\n");
const logos = `Logos
The marks of Claude Code, Codex and Cursor come from lobe-icons (MIT License, Copyright (c) 2023 LobeHub, https://github.com/lobehub/lobe-icons). The marks of Copilot and Gemini come from simple-icons (CC0 1.0, https://github.com/simple-icons/simple-icons). The names and logos belong to their owners, who do not endorse this project.
`;
writeFileSync("licenses.txt", licenses + "\n\n" + fonts + "\n\n" + photos + "\n" + logos);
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
