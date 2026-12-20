import { demoDesign, demoRenderer } from "./showcase.jsx";
import { ThemeImport } from "./additions.jsx";
import { themeNotification } from "sonner-ssr/theme";
import { copyShare, readShare } from "./share.mjs";
import { Editor, clean } from "./editor.mjs";
import { Quick } from "./quick.mjs";
import { parseNotification, formatNotification } from "sonner-ssr/json";
import { NotificationPreview, showNotification } from "sonner-ssr/json/client";
import { exportDesign, locate, controlsFrom, fromControls } from "./design.mjs";
import { createElement, Fragment, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner-ssr/sonner";
import { createInbox } from "sonner-ssr/client";
import { FlashViewport } from "sonner-ssr/sonner";
import { createTransport } from "sonner-ssr/transport";
import {
  presets,
  disclosure,
  statusIcon,
  viewport,
  designStyle,
  createPresetAdapter,
} from "./presets.mjs";

const find = (selector) => document.querySelector(selector);
const form = find("#lab");
const stateKey = "sonner-ssr-playground-v2";
const result = find("#result");
const root = createRoot(find("#viewport"));
const variants = new Set(presets);
const renderer = (design) =>
  design.document
    ? (event) =>
        showNotification(design.document, {
          event,
          simulate,
          localViewport: true,
        })
    : createPresetAdapter(design.variant, {
        design,
        simulate,
        onAction: (action) =>
          report(
            action === "open"
              ? "Quick action · Open details selected"
              : "Quick action · Dismissed",
          ),
      });
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("demo-hidden", document.hidden);
});
let inbox = createInbox();
let active = false;
let epoch = 0;
// React runs the child toaster subscription before this parent effect.
function DemoViewport(props) {
  useEffect(() => {
    busy(false);
    find("#live").textContent = "Live · 2.2.5";
    void restore();
  }, []);
  return createElement(FlashViewport, props);
}
// Keep Try demo independent of the user's draft, placement and stack settings.
const showcaseId = "try-demo";
const showcaseLimit = 5;
let showcase = false;
function Showcase({ theme }) {
  const rect = find("#run").getBoundingClientRect();
  const narrow = rect.left < 390;
  const bottom = narrow && rect.bottom < innerHeight / 2;
  useEffect(() => {
    const stack = find('[data-toaster-id="try-demo"]');
    const fit = () => {
      const button = find("#run").getBoundingClientRect();
      const space = button.left >= 390 ? innerHeight :
        bottom ? innerHeight - button.bottom : button.top;
      let height = 36;
      const visible = [...stack.children].filter((card) => !card.inert);
      for (const card of visible) {
        height += card.offsetHeight + 6;
        if (height > space && card !== visible[0]) toast.dismiss(card.dataset.toastId);
      }
    };
    const sizes = new ResizeObserver(fit);
    const watchCards = () => {
      sizes.disconnect();
      for (const card of stack.children) sizes.observe(card);
    };
    const changes = new MutationObserver(watchCards);
    changes.observe(stack, { childList: true });
    watchCards();
    window.addEventListener("resize", fit);
    return () => {
      changes.disconnect();
      sizes.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [bottom]);
  return createElement(FlashViewport, {
    ...viewport({ position: bottom ? "bottom-left" : "top-left", theme }),
    id: showcaseId, expand: true, visibleToasts: showcaseLimit,
  });
}
let batchPreview = false;
function updateViewport() {
  const config = viewport(fields());
  if (batchPreview) {
    config.visibleToasts = Math.max(3, config.visibleToasts);
  }
  root.render(createElement(Fragment, null,
    createElement(DemoViewport, config),
    showcase && createElement(Showcase, { theme: config.theme }),
  ));
}
const controls = form.elements;
if (matchMedia("(max-width:600px)").matches) controls.placement.value = "bottom-right";
const editor = createRoot(find("#quick-editor")),
  sample = createRoot(find("#quick-preview"));
let quick,
  revision = 0;
function simulate(a) {
  const msg = "Preview · " + a.label;
  report(msg);
  return msg;
}
function mountEditor(initial) {
  quick = initial;
  editor.render(
    createElement(Editor, {
      key: ++revision,
      initial,
      onChange(value) {
        quick = value;
        refresh();
      },
      onTemplate([title, description, , , type]) {
        controls.message.value = title;
        controls.description.value = description;
        controls.kind.value = type || "success";
      },
    }),
  );
}
mountEditor();
const visualFields = () => ({
  ...(quick && { quick: clean(quick) }),
  type: controls.kind.value,
  title: controls.message.value.trim(),
  description: controls.description.value.trim(),
  variant: controls.variant.value,
  duration: +controls.duration.value,
  grouping: controls.group.checked,
  position: controls.placement.value,
  theme: document.documentElement.dataset.theme || "light",
  limit: +controls.limit.value,
  ...(controls.mobile.value && { mobile: controls.mobile.value }),
  ...(controls.tint.checked && { accent: controls.accent.value }),
  ...(controls.radius.value && { radius: +controls.radius.value }),
  flat: !controls.shadow.checked,
  still: !controls.motion.checked,
  noIcon: controls.icon.value === "none",
  border: controls.border.checked,
});
let activeDoc, original;
function fields() {
  const opts = visualFields();
  if (!activeDoc) return opts;
  const doc = structuredClone(activeDoc);
  const changed = (k) => opts[k] !== original[k];
  if (changed("type")) doc.type = opts.type;
  for (const [key, kind] of [
    ["title", "title"],
    ["description", "description"],
  ]) {
    if (!changed(key)) continue;
    const node = locate(doc.content, kind);
    if (node && opts[key]) node.text = opts[key];
    else if (opts[key]) doc.content.push({ kind, text: opts[key] });
    else if (node) {
      function remove(nodes) {
        return nodes
          .filter((b) => b !== node)
          .map((b) => (b.children ? { ...b, children: remove(b.children) } : b))
          .filter((b) => !b.children || b.children.length);
      }
      doc.content = remove(doc.content);
    }
  }
  for (const key of [
    "variant",
    "position",
    "mobile",
    "theme",
    "accent",
    "flat",
    "border",
    "radius",
    "limit",
    "still",
    "noIcon",
  ]) {
    if (changed(key)) {
      doc.appearance ??= {};
      doc.appearance[key === "variant" ? "preset" : key] = opts[key];
    }
  }
  for (const key of ["duration", "grouping"])
    if (changed(key)) {
      doc.behavior ??= {};
      doc.behavior[key] = opts[key];
    }
  return controlsFrom(doc);
}
function renderActionFields(doc) {
  const root = find("#json-actions");
  root.replaceChildren();
  function add(nodes) {
    for (const block of nodes) {
      if (block.children) add(block.children);
      if (block.kind !== "actions") continue;
      for (const action of block.items) {
        const row = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = action.label + " · " + action.type;
        row.append(summary);
        function field(name, value, update, multi = false) {
          const label = document.createElement("label");
          label.textContent = name;
          const el = document.createElement(multi ? "textarea" : "input");
          el.value = value ?? "";
          el.oninput = () => {
            update(el.value);
            try {
              parseNotification(fields().document);
              error.textContent = "";
              refresh();
            } catch (e) {
              problem(e);
            }
          };
          label.append(el);
          row.append(label);
        }
        field("Action label", action.label, (v) => {
          action.label = v;
          summary.textContent = v + " · " + action.type;
        });
        if (action.type !== "dismiss") {
          const url = ["link", "download", "share"].includes(action.type);
          field(
            url
              ? "Action URL"
              : action.type === "copy"
                ? "Copy text"
                : "Handler ID",
            url ? action.url : action.value,
            (v) => (action[url ? "url" : "value"] = v),
          );
        }
        const icon = action.icon;
        field(
          "Action icon · name, URL or SVG",
          typeof icon === "string" ? icon : icon?.svg || icon?.url,
          (v) => {
            const value = v.trim();
            if (!value) delete action.icon;
            else
              action.icon = value.startsWith("<")
                ? { svg: value }
                : /^(https?:|\/)/.test(value)
                  ? { url: value }
                  : value;
          },
          true,
        );
        root.append(row);
      }
    }
  }
  if (doc) {
    if (doc.expanded) {
      const option = document.createElement("label");
      option.className = "check";
      option.innerHTML = '<input type="checkbox"><span class="switch" aria-hidden="true"></span><strong>Start expanded</strong>';
      const box = option.firstElementChild;
      box.checked = !!doc.behavior?.startExpanded;
      box.oninput = () => {
        doc.behavior ??= {};
        doc.behavior.startExpanded = box.checked;
        refresh();
      };
      root.append(option);
    }
    add(doc.content);
    add(doc.expanded || []);
  }
}
function setDocument(doc) {
  renderActionFields(doc);
  activeDoc = doc;
  original = visualFields();
  find("#json-mode").hidden = !doc;
  find("#quick-editor").hidden = !!doc;
}
const themeBox = find("#notice-theme");
const themeRoot = createRoot(find("#notice-theme-editor"));
const panel = find("#json-panel"),
  input = find("#json-input"),
  error = find("#json-error");
input.oninput = () => {
  input.dataset.dirty = "true";
};
function problem(e) {
  error.textContent = e.message;
  panel.hidden = false;
  find("#design-status").textContent =
    "Check your JSON. The current notification is unchanged.";
}
function loadDocument(data) {
  const doc = parseNotification(data);
  input.dataset.dirty = "false";
  applyDesign(controlsFrom(doc));
  refresh();
  input.value = formatNotification(doc);
  error.textContent = "";
  find("#open-json").textContent = panel.hidden ? "Edit JSON" : "Close JSON";
  find("#design-status").textContent =
    "JSON applied. Try the preview or copy for AI.";
}
find("#open-json").onclick = () => {
  panel.hidden = !panel.hidden;
  find("#open-json").textContent = panel.hidden
    ? activeDoc
      ? "Edit JSON"
      : "Import JSON"
    : "Close JSON";
  input.dataset.dirty = "false";
  if (!panel.hidden) {
    try {
      input.value = exportDesign(fields()).json;
      error.textContent = "";
    } catch (e) {
      problem(e);
    }
    input.focus();
    input.select();
  }
};
find("#apply-json").onclick = () => {
  try {
    loadDocument(input.value);
  } catch (e) {
    problem(e);
  }
};
find("#json-example").onclick = async () => {
  try {
    loadDocument(await (await fetch("example.json")).text());
  } catch (e) {
    problem(e);
  }
};
find("#json-file-open").onclick = () => find("#json-file").click();
find("#json-file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 65536) throw Error("Maximum file size is 64 KiB");
    input.value = await file.text();
    loadDocument(input.value);
  } catch (err) {
    problem(err);
  } finally {
    e.target.value = "";
  }
};
find("#exit-json").onclick = () => {
  input.dataset.dirty = "false";
  setDocument(null);
  panel.hidden = true;
  refresh();
};
find("#download-json").onclick = () => {
  try {
    if (!panel.hidden && input.dataset.dirty === "true")
      loadDocument(input.value);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([exportDesign(fields()).json], { type: "application/json" }),
    );
    link.download = "notification.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (e) {
    problem(e);
  }
};
find("#apply-icon").onclick = () => {
  const value = find("#custom-icon").value.trim();
  try {
    const opts = fields(),
      doc = opts.document ?? fromControls(opts);
    const icon = {
      kind: "icon",
      ...(value.startsWith("<") ? { svg: value } : { url: value }),
      size: 28,
    };
    const old = locate(doc.content, "icon");
    if (old) {
      for (const k of Object.keys(old)) delete old[k];
      Object.assign(old, icon);
    } else doc.content.unshift(icon);
    loadDocument(doc);
  } catch (e) {
    problem(e);
  }
};
function applyDesign(d) {
  if (d.document) d = controlsFrom(parseNotification(d.document));
  input.dataset.dirty = "false";
  mountEditor(clean(d.quick));
  const set = (key, value) => {
    const field = controls[key];
    if (typeof value !== "string") return;
    if (field.type === "text") field.value = value.slice(0, field.maxLength);
    else if (field.type === "range" || field.type === "color")
      field.value = value;
    else if (Array.from(field).some((item) => item.value === value))
      field.value = value;
    else if (field.tagName === "SELECT" && d.document && value) {
      field.add(new Option(value, value));
      field.value = value;
    }
  };
  set("kind", d.type);
  set("message", d.title);
  set("description", d.description);
  set("variant", d.variant);
  set("placement", d.position);
  set("duration", String(d.duration));
  set("limit", String(d.limit));
  set("radius", String(d.radius ?? ""));
  set("mobile", d.mobile ?? "");
  controls.tint.checked = !!d.accent;
  set("accent", d.accent);
  controls.group.checked = !!d.grouping;
  controls.shadow.checked = !d.flat;
  controls.motion.checked = !d.still;
  controls.icon.value = d.noIcon ? "none" : "status";
  controls.border.checked = !!d.border;
  if (["light", "dark"].includes(d.theme))
    document.dispatchEvent(
      new CustomEvent("studio-theme", { detail: d.theme }),
    );
  setDocument(d.document);
}
function shared() {
  const raw = new URLSearchParams(location.hash.split("?")[1]).get("design");
  if (!raw) {
    if (location.hash === "#playground?json=1") {
      panel.hidden = false;
      void find("#json-example").onclick();
    }
    if (location.hash === "#playground?actions=1") {
      controls.message.value = "Proyecto publicado";
      controls.description.value = "Tu página ya está disponible.";
      mountEditor(
        clean({
          id: "proyecto",
          layout: "expandable",
          actions: ["link", "copy", "share"].map((type, i) => ({
            type,
            label: ["Abrir", "Copiar", "Compartir"][i],
            value: "https://example.com/",
            close: type !== "copy",
          })),
        }),
      );
    }
    return;
  }
  try {
    applyDesign(JSON.parse(raw));
  } catch {
    report("Invalid design link");
  }
}
shared();
window.addEventListener("hashchange", () => {
  showcase = false;
  shared();
  refresh();
});
controls.accent.oninput = () => (controls.tint.checked = true);
for (const [id, key] of [
  ["copy-json", "json"],
  ["copy-design", "prompt"],
  ["copy-code", "code"],
  ["share-design", "link"],
]) {
  find("#" + id).onclick = async () => {
    if (!form.reportValidity()) return;
    if (!panel.hidden && input.dataset.dirty === "true") {
      try {
        loadDocument(input.value);
      } catch (e) {
        problem(e);
        return;
      }
    }
    const opts = fields();
    let text;
    try {
      const design = exportDesign(opts);
      text =
        key === "link"
          ? await copyShare(
              "notice",
              opts.document ? { document: JSON.parse(design.json) } : opts,
            )
          : design[key];
    } catch (e) {
      if (key === "link") find("#design-status").textContent = e.message;
      else problem(e);
      return;
    }
    const fallback = find("#manual-copy");
    fallback.hidden = true;
    try {
      if (key !== "link") await navigator.clipboard.writeText(text);
      else if (text) throw Error("Copy manually");
      find("#design-status").textContent =
        key === "json"
          ? "JSON copied."
          : key === "prompt"
            ? "Copied. Paste into your coding agent."
            : key === "link"
              ? "Design link copied. Share only with trusted recipients."
              : "Layout and action copied.";
    } catch {
      fallback.hidden = false;
      fallback.value = text;
      fallback.select();
      find("#design-status").textContent = "Selected. Use your copy shortcut.";
    }
  };
}

function showTheme() {
  if (!themeBox.open) return;
  try {
    const current = () => {
      const opts = fields();
      return parseNotification(opts.document ?? fromControls(opts));
    };
    themeRoot.render(
      createElement(ThemeImport, {
        doc: current(),
        apply: (tokens) => {
          try {
            const doc =
              !panel.hidden && input.dataset.dirty === "true"
                ? parseNotification(input.value)
                : current();
            loadDocument(themeNotification(doc, tokens));
            return true;
          } catch (e) {
            problem(e);
            return false;
          }
        },
      }),
    );
  } catch {
    themeRoot.render("Complete the notification to preview its theme.");
  }
}
themeBox.ontoggle = showTheme;
function refresh() {
  showTheme();
  const opts = fields();
  find("#design-status").textContent = "";
  find("#manual-copy").hidden = true;
  find("#seconds").textContent = opts.duration / 1000 + "s";
  form.elements.duration.style.setProperty(
    "--range",
    ((opts.duration - 1000) / 9000) * 100 + "%",
  );
  if (opts.document && opts.title) {
    try {
      const doc = parseNotification(opts.document);
      sample.render(
        createElement(NotificationPreview, { notification: doc, simulate }),
      );
      if (
        !panel.hidden &&
        input.dataset.dirty !== "true" &&
        document.activeElement !== input
      )
        input.value = formatNotification(doc);
    } catch (e) {
      problem(e);
      return;
    }
  } else
    sample.render(
      quick || disclosure(opts.variant,opts)
        ? createElement(
            "div",
            {
              className:
                "style-preview demo-toast demo-toast--" +
                opts.variant +
                (opts.still ? " studio-still" : ""),
              style: designStyle(opts),
              "data-type": opts.type,
              "data-position": opts.position,
            },
            !opts.noIcon &&
              createElement(
                "span",
                { className: "preview-icon" },
                statusIcon(opts.type),
              ),
            createElement(Quick, {
              key: quick?.layout + ":" + !!quick?.startExpanded,
              event: opts,
              quick: quick || disclosure(opts.variant,opts),
              preview: true,
              simulate,
              close: () => report("Preview · Dismissed"),
            }),
          )
        : null,
    );
  const preview = find("#style-preview");
  preview.className = "style-preview demo-toast demo-toast--" + opts.variant;
  preview.dataset.type = opts.type;
  preview.dataset.position = opts.position;
  find("#preview-style").textContent =
    opts.variant === "pressjet"
      ? "PressJet"
      : opts.variant[0].toUpperCase() + opts.variant.slice(1);
  find("#duration-note").hidden = quick
    ? !quick.sticky
    : opts.variant !== "interactive";
  find("#preview-message").textContent = opts.title || "Your message";
  find("#preview-description").textContent = opts.description;
  find("#preview-description").hidden = !opts.description;
  preview
    .querySelector(".preview-icon use")
    .setAttribute("href", "#status-" + opts.type);
  preview.removeAttribute("style");
  for (const [key, value] of Object.entries(designStyle(opts)))
    preview.style.setProperty(key, value);
  preview.querySelector(".preview-icon").style.display = opts.noIcon
    ? "none"
    : "";
  preview.classList.toggle("studio-still", opts.still);
  find("#output-code").textContent = opts.document
    ? exportDesign(opts).action
    : "await toast." +
      opts.type +
      "(" +
      JSON.stringify(opts.title) +
      ", " +
      JSON.stringify({
        ...(opts.description && { description: opts.description }),
        duration: opts.duration,
      }) +
      ");";
  form.elements.message.setCustomValidity(opts.title ? "" : "Enter a message.");
  updateViewport();
}
form.addEventListener("input", (e) => {
  if (!e.target.closest("#json-panel,#icon-editor,#json-actions,#notice-theme"))
    refresh();
});
new MutationObserver(updateViewport).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
refresh();
function report(message) {
  result.textContent = message;
}
function busy(value) {
  active = value;
  form.querySelector("fieldset").disabled = value;
  find("#run").disabled = value;
}
function jar(entries) {
  return {
    getAll: () => entries,
    set: (name, value) => entries.push({ name, value }),
  };
}
async function deliver(data, mode, run) {
  const transport = createTransport({
    secret: data.demoKey,
    scope: "browser-demo",
  });
  const deliveries = await transport.read(jar(data.entries));
  if (run !== epoch) return;
  if (mode === "demo") {
    if (!showcase) return;
    for (const old of toast.getToasts().filter((t) => t.toasterId === showcaseId).slice(showcaseLimit - 1))
      toast.dismiss(old.id);
  }
  let delivered = 0,
    grouped = 0;
  const animateBatch = mode === "batch" && !data.opts.still && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const item of deliveries) {
    if (animateBatch && delivered) {
      await new Promise(resolve=>setTimeout(resolve,150));
      if (run !== epoch) return;
    }
    inbox(
      item.event,
      mode === "demo" ? demoRenderer(data.opts, simulate) : renderer(data.opts),
      {
        dedupeMs: mode === "duplicates" || (mode !== "batch" && data.opts.grouping) ? 800 : 0,
        onEvent: (_, event) =>
          event === "duplicate" ? grouped++ : delivered++,
      },
      item.cookie,
      item.verifiedAt,
    );
  }
  if (!deliveries.length) report("Expired · 0 shown");
  else if (mode === "restore")
    report("Reloaded · " + delivered + " shown · queue cleared");
  else report(delivered + " shown · " + grouped + " grouped");
}
async function send(mode, override) {
  const fromEditor = mode !== "quick" && mode !== "demo";
  if (fromEditor && !panel.hidden && input.dataset.dirty === "true") {
    try {
      loadDocument(input.value);
    } catch (e) {
      problem(e);
      return;
    }
  }
  if (active || (fromEditor && !form.reportValidity())) return;
  busy(true);
  const run = ++epoch;
  try {
    const opts = mode === "demo" ? demoDesign() :
      mode === "quick"
        ? {
            ...fields(),
            document: undefined,
            grouping: false,
            ...override,
          }
        : fields();
    // Disposable browser fixture. No real server key or account data is involved.
    const data = { demoKey: crypto.randomUUID(), entries: [], opts };
    const transport = createTransport({
      secret: data.demoKey,
      scope: "browser-demo",
      ttl: mode === "expire" ? 1 : 30,
    });
    const store = jar(data.entries);
    showcase = mode === "demo";
    batchPreview = mode === "batch";
    updateViewport();
    const count = batchPreview || mode === "duplicates" ? 3 : 1;
    for (let i = 0; i < count; i++)
      await transport.write(store, opts.type, opts.title.slice(0, 240), {
        duration: opts.duration,
        ...(mode === "demo" && { toasterId: showcaseId }),
        ...(opts.quick && { metadata: { studio: opts.quick.id } }),
        ...(opts.description && { description: opts.description }),
      });
    if (run !== epoch) return;
    if (mode === "reload") {
      sessionStorage.setItem(stateKey, JSON.stringify(data));
      history.replaceState(null, "", "#playground");
      location.reload();
      return;
    }
    if (mode === "expire") {
      report("Waiting for the 1s expiry…");
      await new Promise((resolve) => setTimeout(resolve, 1150));
    }
    await deliver(data, mode, run);
  } catch (error) {
    console.error("Playground action failed", error);
    report("Could not run. Check session storage and HTTPS.");
  } finally {
    if (run === epoch) busy(false);
  }
}
find("#run").onclick = () => {
  const steps = find(".journey");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    steps.querySelectorAll("div").forEach((step, index) => {
      step.getAnimations().forEach((animation) => animation.cancel());
      step.animate(
        [
          { opacity: 0.5 },
          { opacity: 1, transform: "translateY(-5px)" },
          { opacity: 1 },
        ],
        { duration: 420, delay: index * 145 },
      );
    });
  }
  send("demo");
};
document.querySelectorAll("[data-demo-preset]").forEach(
  (button) =>
    (button.onclick = () => {
      if (active) return;
      form.elements.variant.value = button.dataset.demoPreset;
      refresh();
      void send("quick", {
        type: button.dataset.type,
        title: button.querySelector("strong").textContent,
        description: button.querySelector("small").textContent,
      });
    }),
);
form.onsubmit = (e) => {
  e.preventDefault();
  send(e.submitter?.value || "one");
};
find("#clear").onclick = () => {
  epoch++;
  busy(false);
  toast.dismiss();
  showcase = false;
  batchPreview = false;
  updateViewport();
  inbox = createInbox();
  report("Cleared · ready to send");
};
find("#copy-example").onclick = async () => {
  try {
    await navigator.clipboard.writeText(find("#output-code").textContent);
    report("Example copied");
  } catch {
    report("Select the code and copy it manually.");
  }
};
async function restore() {
  let stored;
  try {
    stored = sessionStorage.getItem(stateKey);
  } catch {
    return;
  }
  if (!stored) return;
  try {
    sessionStorage.removeItem(stateKey);
    const data = JSON.parse(stored);
    if (!Array.isArray(data.entries) || data.entries.length !== 1)
      throw new Error("Bad demo state");
    form.elements.message.value = data.opts.title;
    applyDesign(data.opts);
    form.elements.description.value = data.opts.description || "";
    form.elements.variant.value = variants.has(data.opts.variant)
      ? data.opts.variant
      : "glass";

    form.elements.duration.value = data.opts.duration;
    form.elements.placement.value = data.opts.position;
    form.elements.group.checked = data.opts.grouping;
    refresh();
    busy(true);
    await deliver(data, "restore", ++epoch);
  } catch (error) {
    console.error("Restore failed", error);
    report("The stored example could not be restored.");
  } finally {
    busy(false);
  }
}

import { FlowStudio } from "./flow.jsx";
import { AgentStudio } from "./agent-studio.jsx";
const agents=createRoot(find("#agent-studio"));
let agentInput;
function agentMode(incoming){
  mode(false);
  find("#notice-studio").hidden=true;
  find("#notice-mode").setAttribute("aria-pressed","false");
  find("#agent-mode").setAttribute("aria-pressed","true");
  find("#agent-studio").hidden=false;
  if(incoming)agentInput=incoming;
  agents.render(createElement(AgentStudio,{incoming:agentInput}));
}
find("#agent-mode").onclick=()=>agentMode();
const flows = createRoot(find("#flow-studio"));
let routeVersion = 0;
function mode(show, referenceFile, incoming) {
  routeVersion++;
  find("#agent-studio").hidden=true;
  find("#agent-mode").setAttribute("aria-pressed","false");
  find("#notice-studio").hidden = show;
  find("#flow-studio").hidden = !show;
  find("#notice-mode").setAttribute("aria-pressed", String(!show));
  flows.render(
    createElement(FlowStudio, {
      active: show,
      incoming,
      referenceFile,
      getDesign: () => JSON.parse(exportDesign(fields()).json),
      editDesign: (doc) => {
        loadDocument(doc);
        mode(false);
      },
    }),
  );
}
find("#flow-mode").onclick = () => mode(true, null, { nodes: true });
find("#notice-mode").onclick = () => mode(false);
const picker = find("#pick-image");
find("#from-image").onclick = () => picker.click();
picker.onchange = () => {
  const file = picker.files[0];
  if (file) mode(true, file);
  picker.value = "";
};
find("#template-mode").onclick = () => mode(true, null, { gallery: true });
async function flowRoute() {
  const revision = ++routeVersion;
  find("#link-error").hidden = true;
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const flow = params.get("flow");
  try {
    if (params.has("agent")) {
      const value=params.get("agent");
      const data=value==="1"?null:await readShare(value);
      if(revision===routeVersion)agentMode(data);
    } else if (params.has("notice")) {
      const opts = await readShare(params.get("notice"));
      if (revision !== routeVersion) return;
      if (opts.document) loadDocument(opts.document);
      else {
        parseNotification(fromControls(opts));
        applyDesign(opts);
        refresh();
      }
      mode(false);
    } else if (flow && flow !== "1") {
      const incoming = flow.trimStart().startsWith("{")
        ? { flow }
        : await readShare(flow);
      if (revision === routeVersion)
        mode(true, null, {
          flow: incoming.flow,
          selected: incoming.selected,
          frontend: incoming.frontend,
          mobile: incoming.mobile,
        });
    } else
      mode(
        params.has("flow") || params.has("templates"),
        null,
        params.has("templates") ? { gallery: true, demoOnly: params.get("templates")==="demo" } : null,
      );
  } catch {
    if (revision === routeVersion) find("#link-error").hidden = false;
  }
}
flowRoute();
window.addEventListener("hashchange", flowRoute);

window.addEventListener("paste", (event) => {
  if (
    !find("#flow-studio").hidden ||
    (!form.matches(":focus-within") &&
      location.hash.split("?")[0] !== "#playground")
  )
    return;
  const file = Array.from(event.clipboardData?.files ?? []).find((f) =>
    f.type.startsWith("image/"),
  );
  if (file) {
    event.preventDefault();
    mode(true, file);
  }
});
