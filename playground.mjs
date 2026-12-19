import { createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { createInbox } from "sonner-ssr/client";
import { FlashViewport, sonnerAdapter } from "sonner-ssr/sonner";
import { createTransport } from "sonner-ssr/transport";

const find = (selector) => document.querySelector(selector);
const form = find("#lab");
const stateKey = "sonner-ssr-playground-v2";
const result = find("#result");
const status = find("#phase");
const root = createRoot(find("#viewport"));
const show = sonnerAdapter();
let inbox = createInbox();
let active = false;
let epoch = 0;
// React runs the child toaster subscription before this parent effect.
function DemoViewport(props) {
  useEffect(() => {
    busy(false);
    find("#live").textContent = "Live · 2.0.0";
    void restore();
  }, []);
  return createElement(FlashViewport, props);
}
function updateViewport() {
  root.render(
    createElement(DemoViewport, {
      position: form.elements.placement.value,
      closeButtonPosition: "right",
      closeButton: true,
      richColors: true,
      expand: true,
      theme: document.documentElement.dataset.theme || "system",
    }),
  );
}
const fields = () => ({
  type: form.elements.kind.value,
  title: form.elements.message.value.trim(),
  duration: +form.elements.duration.value,
  grouping: form.elements.group.checked,
  position: form.elements.placement.value,
});
function refresh() {
  const opts = fields();
  find("#seconds").textContent = opts.duration / 1000 + "s";
  find("#output-code").textContent =
    "await toast." +
    opts.type +
    "(" +
    JSON.stringify(opts.title) +
    ", { duration: " +
    opts.duration +
    " });";
  form.elements.message.setCustomValidity(opts.title ? "" : "Enter a message.");
  updateViewport();
}
form.addEventListener("input", refresh);
new MutationObserver(updateViewport).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
refresh();
function report(message) {
  result.textContent = message;
  status.textContent = message;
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
  let delivered = 0,
    grouped = 0;
  for (const item of deliveries) {
    inbox(
      item.event,
      show,
      {
        dedupeMs: data.opts.grouping ? 800 : 0,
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
async function send(mode) {
  if (active || (mode !== "quick" && !form.reportValidity())) return;
  busy(true);
  const run = ++epoch;
  try {
    const opts =
      mode === "quick"
        ? {
            ...fields(),
            title: "User created",
            type: "success",
            grouping: false,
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
    const count = mode === "batch" ? 3 : 1;
    for (let i = 0; i < count; i++)
      await transport.write(store, opts.type, opts.title, {
        duration: opts.duration,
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
find("#run").onclick = () => send("quick");
form.onsubmit = (e) => {
  e.preventDefault();
  send(e.submitter?.value || "one");
};
find("#clear").onclick = () => {
  epoch++;
  busy(false);
  toast.dismiss();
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
    form.elements.kind.value = data.opts.type;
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
