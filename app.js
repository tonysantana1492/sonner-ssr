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
document.addEventListener("studio-theme",event=>theme(event.detail));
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
const homeSections = new Set(["overview","playground","agent","home-next"]);
const allSections = all("main > section");
function route(scroll = true) {
  const id = location.hash.slice(1).split("?")[0] || "overview";
  const target = allSections.find(section=>section.id===id);
  const home = !target || homeSections.has(id);
  root.dataset.view = home ? "home" : "docs";
  for (const section of allSections) section.hidden = home ? !homeSections.has(section.id) : homeSections.has(section.id);
  toggle(false);
  if(scroll) requestAnimationFrame(()=>{
    if(target) target.scrollIntoView({block:"start",behavior:"instant"});
    else window.scrollTo(0,0);
    track();
  });
}
addEventListener("hashchange", () => route());
route(false);
if(location.hash) requestAnimationFrame(()=>route());
let current;
function track() {
  if(root.dataset.view!=="docs") return;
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
track();

// Two short entry points, one versioned, self-contained integration contract.
const agentCommon = `Integrate Sonner SSR into this repository. Work in the current project; inspect its package manager, lockfile, Next.js version, router, layouts, existing notification components and server actions before editing. Preserve the app's visual design and unrelated code.

Official docs: https://tonysantana1492.github.io/sonner-ssr/
Agent reference: https://tonysantana1492.github.io/sonner-ssr/llms.txt
Install only sonner-ssr (independent built-in renderer) using the existing package manager. Verify peer dependencies; do not upgrade unrelated dependencies.

- Use Next.js App Router. Verify compatibility rather than inventing APIs. Use sonner-ssr/sonner for new client imports. Migrate external Sonner publishers and viewport together to sonner-ssr/sonner. Check custom wrappers for unsupported props.
- If missing, set SONNER_SSR_SECRET to a securely generated private server-side value via the project's environment mechanism; add only an empty placeholder to the example env file. Never expose or commit secrets.
- Mount one Notifications component from sonner-ssr/next in the nearest shared dynamic layout, OR use the client Toaster from sonner-ssr/sonner plus FlashToaster inside Suspense. Do not mount both approaches.
- In redirecting Server Actions or Route Handlers, import toast from sonner-ssr/server, await toast.success/info/warning/error before redirect or a 303 response. Never write during a Server Component render or swallow Next.js redirect exceptions.
- For same-page forms use returned action state and sonner-ssr/client useFlash; use sonner-ssr/sonner for client-only actions. Derive account/tenant scope from verified session data if required. No sensitive data in messages or metadata.
- Keep existing auth, validation, routing and accessibility. Use custom adapters only if necessary. Optional style recipes: https://tonysantana1492.github.io/sonner-ssr/#customization
- Add or update focused tests: a redirect shows exactly one toast, refresh does not replay it, a duplicate is grouped only if configured, invalid/expired messages are not rendered. Test error paths and relevant session transitions. Run the project's lint, typecheck, tests and production build. Do not claim tests passed unless they did.

Make the edits now; return a concise summary of files changed, setup steps and test results. Flag any blocker rather than guessing. Do not publish, deploy, or commit secrets without separate permission.`;
const agentPrompts = {
  new: `Create or integrate a new Next.js App Router notification flow from scratch. If the repository is empty, scaffold a minimal compatible Next.js app using its chosen package manager, then demonstrate one form Server Action that creates a signed success flash and redirects to a destination page. Include a same-page validation example if appropriate.\n\n` + agentCommon,
  migrate: `Migrate this existing app to Sonner SSR. First inventory existing toast libraries, 1.x Sonner SSR imports, server action redirects and duplicate renderers. Keep UI styling and client-only behavior unchanged; migrate server-side redirect feedback selectively. If using Sonner SSR 1.x, replace old server registers, bundled CSS and self.__toasts bootstrap with the current API. Reuse the existing toaster where possible and remove legacy code only when no longer referenced.\n\n` + agentCommon,
};
const promptArea = get("#agent-prompt");
const agentFeedback = get("#agent-feedback");
all("[data-agent-mode]").forEach(button => {
  button.onclick = async () => {
    const prompt = agentPrompts[button.dataset.agentMode];
    promptArea.hidden = true;
    agentFeedback.textContent = "";
    try {
      await navigator.clipboard.writeText(prompt);
      agentFeedback.textContent = "Copied. Paste into your coding agent.";
    } catch {
      promptArea.value = prompt;
      promptArea.hidden = false;
      promptArea.focus();
      promptArea.select();
      agentFeedback.textContent = "Selected. Use your copy shortcut.";
    }
  };
});
all(".recipe").forEach(recipe=>{
  recipe.querySelector("button.secondary").onclick=async()=>{
    const task=recipe.querySelector("summary").textContent+" integration. "+recipe.querySelector("p").textContent;
    const text=task+"\nAdapt this example to the installed version and project conventions.\n"+recipe.querySelector("code").textContent+"\n"+agentCommon;
    try{
      await navigator.clipboard.writeText(text);
      say("Copied. Paste into your coding agent.");
    }catch{
      const fallback=recipe.querySelector("textarea")||document.createElement("textarea");
      fallback.value=text;
      recipe.append(fallback);
      fallback.select();
    }
  };
});

const expandKit = get("#expand-kit");
expandKit.onclick = () => {
  const links = get("#kit");
  links.inert = !links.inert;
  expandKit.setAttribute("aria-expanded", String(!links.inert));
};
get("#kit-open").onclick = () => {
  get("#notice-mode").click();
  const examples = get("#backend-examples");
  examples.open = true;
  examples.scrollIntoView({block:"center"});
  examples.querySelector("summary").focus({preventScroll:true});
};
function copyButton(button, text) {
  let timer;
  const label = button.innerHTML;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied!";
      clearTimeout(timer);
      timer = setTimeout(() => { button.innerHTML = label }, 1600);
    } catch {
      window.prompt("Copy this text", text);
    }
  };
}
copyButton(get("#install-now"), "npm i sonner-ssr");
copyButton(get("#kit-copy"), new URL("backends.zip", document.baseURI).href);
