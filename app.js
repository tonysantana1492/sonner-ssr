"use strict";
// Page chrome for studio.html. The editor itself lives in runtime.js.
const get = (selector) => document.querySelector(selector);
const root = document.documentElement;
const icon = (name) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "#" + name);
  svg.append(use);
  return svg;
};
function theme(value) {
  root.dataset.theme = value;
  get("#theme").replaceChildren(icon(value === "dark" ? "sun" : "moon"));
}
document.addEventListener("studio-theme", (event) => theme(event.detail));
let saved;
try {
  saved = localStorage.getItem("ssr-theme");
} catch {
  /* Private browsing */
}
theme(
  saved ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
);
get("#theme").onclick = () => {
  theme(root.dataset.theme === "dark" ? "light" : "dark");
  try {
    localStorage.setItem("ssr-theme", root.dataset.theme);
  } catch {
    /* Theme applies to this visit. */
  }
};
// The local studio server only ships this page, so send visitors to the published site.
if ("flowServer" in root.dataset)
  for (const link of document.querySelectorAll("a[data-site], main a[href$='.html']"))
    link.href = new URL(
      link.getAttribute("href"),
      "https://tonysantana1492.github.io/sonner-ssr/",
    ).href;
