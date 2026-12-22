import { renderToString } from "react-dom/server";
import PAGES from "./docs-pages.json";
import { fileOf, titleOf } from "./docs-files.js";
import { Docs } from "./Docs.jsx";
import { Home } from "./Home.jsx";
import { Playground } from "./Playground.jsx";

const views = { home: <Home />, playground: <Playground /> };

export function render({ view, page, root }) {
  globalThis.siteRoot = root;
  return renderToString(view === "docs" ? <Docs page={page} /> : views[view]);
}

export const pages = [
  {
    file: "index.html",
    view: "home",
    title: "Sonner SSR: notifications your server controls",
    description:
      "Your server sends a message, changes it while it is on the screen and hears the answer. For Next.js, React, Vue, Svelte, Angular and plain HTML.",
  },
  {
    file: "playground.html",
    view: "playground",
    title: titleOf("Playground"),
    description: "Pick something that happens, send it, change it while it is on the screen, and copy the code.",
  },
  ...PAGES.flatMap(([, list]) => list).map(([title, lead], page) => ({
    file: "docs/" + fileOf(title),
    view: "docs",
    page,
    title: titleOf(title),
    description: lead,
  })),
];
