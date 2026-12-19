"use strict";
const get = (selector) => document.querySelector(selector);
const all = (selector) => Array.from(document.querySelectorAll(selector));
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
const nav = get("nav"),
  menu = get("#menu"),
  links = all("nav a");
function toggle(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => toggle(!nav.classList.contains("open"));
document.addEventListener("click", (e) => {
  if (
    !menu.contains(e.target) &&
    (!nav.contains(e.target) || e.target.closest("a"))
  )
    toggle(false);
});
const chapters = links.map((link) => {
  const section = get(link.hash);
  return {
    link,
    section,
    text: (link.textContent + " " + section.textContent).toLowerCase(),
  };
});
let current;
function track() {
  let active = chapters[0].link;
  for (const { section, link } of chapters)
    if (section.getBoundingClientRect().top < 128) active = link;
  if (
    Math.ceil(innerHeight + scrollY) >=
    document.documentElement.scrollHeight - 2
  )
    active = links.at(-1);
  if (active === current) return;
  for (const link of links) link.removeAttribute("aria-current");
  active.setAttribute("aria-current", "location");
  current = active;
  if (innerWidth > 880) {
    const offset = active.getBoundingClientRect().top;
    if (offset > innerHeight - 56 || offset < 90)
      nav.scrollTop += offset - innerHeight / 2;
  }
}
addEventListener("scroll", track, { passive: true });
addEventListener("resize", track);
const dialog = get("dialog"),
  field = get("dialog input"),
  results = get("#results");
function list() {
  const words = field.value.trim().toLowerCase().split(/\s+/);
  results.replaceChildren();
  for (const { link, text } of chapters) {
    if (!words.every((word) => text.includes(word))) continue;
    const el = document.createElement("a");
    el.href = link.hash;
    el.textContent = link.textContent;
    el.onclick = () => dialog.close();
    results.append(el);
  }
  if (!results.childElementCount)
    results.textContent = "No matching sections. Try “redirect” or “cookie”.";
}
function openSearch() {
  toggle(false);
  field.value = "";
  list();
  dialog.showModal();
  field.focus();
}
get("#finder").onclick = openSearch;
if (/Mac|iPhone|iPad/.test(navigator.platform)) get("kbd").textContent = "⌘ K";
field.oninput = list;
dialog.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  results.firstElementChild?.click();
};
get("dialog button").onclick = (event) => {
  event.preventDefault();
  dialog.close();
};
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (!dialog.open) openSearch();
    else dialog.close();
  }
  if (event.key === "Escape" && nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  }
  if (!dialog.open || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
  event.preventDefault();
  const items = [field, ...results.children],
    direction = event.key === "ArrowDown" ? 1 : -1;
  items[
    (items.indexOf(document.activeElement) + direction + items.length) %
      items.length
  ].focus();
});
let feedbackTimeout;
function say(text) {
  clearTimeout(feedbackTimeout);
  get("#feedback").textContent = text;
  feedbackTimeout = setTimeout(() => (get("#feedback").textContent = ""), 2200);
}
const tokens =
  /(\/\/[^\n]*|'[^'\n]*'|"[^"\n]*"|\b(?:await|return|if|import|from|function|const|new|export|default|type|async|true|false|null)\b|\b[A-Za-z]+(?=\())/g;
for (const pre of all("pre")) {
  const code = pre.querySelector("code"),
    value = code.textContent;
  let strip;
  if (pre.dataset.label) {
    const wrap = document.createElement("div");
    wrap.className = "example";
    strip = document.createElement("div");
    strip.className = "strip";
    const label = document.createElement("span");
    label.textContent = pre.dataset.label;
    strip.append(label);
    pre.replaceWith(wrap);
    wrap.append(strip, pre);
  } else strip = pre.parentElement.querySelector(".strip");
  if (
    !pre.dataset.label?.includes("Terminal") &&
    pre.dataset.label !== "Your Next.js app"
  ) {
    code.replaceChildren();
    value.split(tokens).forEach((chunk, i) => {
      if (i % 2 === 0) {
        code.append(chunk);
        return;
      }
      const tag = document.createElement("span");
      tag.className = chunk.startsWith("//")
        ? "comment"
        : /^['"]/.test(chunk)
          ? "str"
          : /^(?:redirect|success|error|info|warning|[A-Z]|use[A-Z]|create[A-Z])/.test(
                chunk,
              )
            ? "fn"
            : "kw";
      tag.textContent = chunk;
      code.append(tag);
    });
  }
  const button = document.createElement("button");
  button.className = "icon";
  button.setAttribute("aria-label", "Copy " + (pre.dataset.label || "example"));
  button.append(icon("copy"));
  strip.append(button);
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      button.replaceChildren(icon("check"));
      say("Copied to clipboard");
      setTimeout(() => button.replaceChildren(icon("copy")), 1500);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      say("Code selected. Use your copy shortcut.");
    }
  };
}
const run = get("#run");
function phase(name, route, label) {
  get(".stage").dataset.phase = name;
  get(".route span").textContent = route;
  get("#phase").textContent = label;
}
run.onclick = () => {
  run.disabled = true;
  phase("writing", "/new", "Saving the signed cookie…");
  setTimeout(
    () => phase("moving", "303 → /users", "Redirecting to the user list…"),
    650,
  );
  setTimeout(() => {
    phase("done", "/users", "Toast shown after redirect");
    run.disabled = false;
  }, 1450);
};
track();
