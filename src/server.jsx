import { renderToString } from "react-dom/server";
import PAGES from "./docs-pages.json";
import { fileOf, titleOf } from "./docs-files.js";
import { Docs } from "./Docs.jsx";
import { Home } from "./Home.jsx";
import { NotFound } from "./NotFound.jsx";
import { Playground } from "./Playground.jsx";
import { pictureOf, shareOf } from "./share.js";

const views = { home: <Home />, playground: <Playground />, lost: <NotFound /> };

export function render({ view, page, root }) {
  globalThis.siteRoot = root;
  return renderToString(view === "docs" ? <Docs page={page} /> : views[view]);
}

const list = [
  {
    file: "index.html",
    view: "home",
    title: "Sonner SSR: server-driven toast notifications for Next.js and React",
    description:
      "Your server sends a message, changes it while it is on the screen and hears the answer. For Next.js, React, Vue, Svelte, Angular and plain HTML.",
  },
  {
    file: "playground.html",
    view: "playground",
    title: titleOf("Playground"),
    description: "Write on the notification, add steps, buttons and pictures, send it, and copy the code for your server.",
  },
  ...PAGES.flatMap(([group, list]) => list.map(([title, lead]) => ({ group, title, lead }))).map(({ group, title, lead }, page) => ({
    file: "docs/" + fileOf(title),
    view: "docs",
    page,
    group,
    name: title,
    title: titleOf(title),
    description: lead,
  })),
];

export const pages = list.map((p) => ({ ...p, picture: pictureOf(p.file), card: shareOf(p.file, p.name) }));
