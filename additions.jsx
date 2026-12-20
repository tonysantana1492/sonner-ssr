import { templateDraft } from "./template-editor.jsx";
import { demoTemplates } from "./showcase.jsx";
import { Preview } from "./demo-card.jsx";
import { template } from "sonner-ssr/designer";
import { parseNotification } from "sonner-ssr/json";
import { walk } from "sonner-ssr/flow";
import { readTheme } from "sonner-ssr/theme";
import { useState, useMemo, useEffect } from "react";
import { parseFlow, formatFlow } from "sonner-ssr/flow";
import { NotificationPreview } from "sonner-ssr/json/client";

const examples = [
  [
    "SaaS",
    "Trial ends tomorrow",
    "Keep your workspace and projects active.",
    "Review plan",
    "Plan reviewed",
    "#6952d6",
    "#f4f2ff",
  ],
  [
    "Shop",
    "Order shipped",
    "Order #832 · Expected Thursday",
    "Track order",
    "In transit",
    "#16785c",
    "#e5fbef",
  ],
  [
    "Payments",
    "Payment due",
    "Invoice #418 · $249.00",
    "Review",
    "Invoice opened",
    "#ffd058",
    "#282219",
  ],
  [
    "Security",
    "New sign-in",
    "Safari on Mac · Madrid",
    "That was me",
    "Device verified",
    "#2d60c4",
    "#eff5ff",
  ],
  [
    "Team",
    "Design review",
    "Nora invited you to the launch board.",
    "Join",
    "Invitation accepted",
    "#ff9cba",
    "#301d2d",
  ],
  [
    "AI",
    "Draft complete",
    "Your brief is ready for review.",
    "Review draft",
    "Review started",
    "#99ddff",
    "#162434",
  ],
  [
    "Files",
    "Photo backup",
    "12 photos are ready to sync.",
    "Sync",
    "Sync complete",
    "#ab5518",
    "#fff3e5",
  ],
  [
    "Chat",
    "Leo Martínez",
    "Are we still on for 4 PM?",
    "Mark as read",
    "Read",
    "#91ecd1",
    "#122821",
  ],
];
function example([
  tag,
  title,
  description,
  label,
  success,
  accent,
  background,
]) {
  const foreground =
    Number.parseInt(background.slice(1, 3), 16) > 128 ? "#161922" : "#ffffff";
  const appearance = {
    preset: "minimal",
    accent,
    foreground,
    background,
    radius: 16,
    motion: "slide",
  };
  return {
    version: 1,
    initial: "notice",
    states: {
      notice: {
        notification: {
          version: 1,
          type: "info",
          appearance,
          content: [
            { kind: "badge", text: tag },
            { kind: "title", text: title },
            { kind: "description", text: description },
            {
              kind: "actions",
              items: [
                {
                  type: "custom",
                  value: "confirm",
                  label,
                  variant: "plain",
                  close: false,
                },
                { type: "dismiss", label: "Later" },
              ],
            },
          ],
        },
        on: { confirm: "done" },
      },
      done: {
        notification: {
          version: 1,
          type: "success",
          appearance,
          content: [{ kind: "title", text: success }],
        },
        on: {},
      },
    },
  };
}
const legacyLibrary = "sonner-ssr:studio:library-v1";
const templatePrefix = "sonner-ssr:studio:template-v2:";
function legacyRows() {
  const rows = JSON.parse(localStorage.getItem(legacyLibrary) || "[]");
  if (!Array.isArray(rows)) throw Error("Invalid library");
  return rows;
}
function read() {
  const cards = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(templatePrefix)) continue;
    try {
      const { time, flow } = JSON.parse(localStorage.getItem(key));
      cards.push([key.slice(templatePrefix.length), parseFlow(flow), time]);
    } catch {
      /* A corrupt record should not hide the rest of the gallery. */
    }
  }
  cards.sort((a, b) => b[2] - a[2]);
  // Keep older installations readable without rewriting their entire library on startup.
  let legacy;
  try {
    legacy = legacyRows();
  } catch {
    return cards;
  }
  for (const row of legacy) {
    if (
      !Array.isArray(row) ||
      typeof row[0] !== "string" ||
      cards.some(([name]) => name === row[0])
    )
      continue;
    try {
      cards.push([row[0], parseFlow(row[1])]);
    } catch {
      continue;
    }
  }
  return cards;
}
function availableTemplates() {
  try {
    return read();
  } catch {
    return [];
  }
}
let cache;
function builtins() {
  return (cache ??= [
    ...["export", "approval", "rating"].map((id, i) => ({
      name: ["Report export", "Access approval", "Star rating"][i],
      flow: template(id),
      category: "Workflow",
    })),
    ...examples.map((row) => ({
      name: row[0],
      flow: parseFlow(example(row)),
      category: "Product",
    })),
  ]);
}
const batch = 6;
export function Gallery({
  valid,
  load,
  info,
  copy,
  frontend,
  customize,
  demoOnly,
}) {
  const [saved, save] = useState(availableTemplates),
    [name, set] = useState(""),
    [query, search] = useState(""),
    [category, filter] = useState(demoOnly ? "Try demo" : "All"),
    [limit, more] = useState(demoOnly ? 10 : batch);
  const cards = useMemo(
    () =>
      [
        ...saved.map(([name, flow]) => ({ name, flow, category: "Saved" })),
        ...demoTemplates().map((design) => ({
          name: design.name,
          original: design,
          design: templateDraft(design),
          category: "Try demo",
        })),
        ...builtins(),
      ].map((card) => {
        const words = [card.name];
        if (card.design) {
          const { sample } = card.design;
          words.push(
            sample.kind,
            sample.source,
            sample.text ?? "",
            sample.title,
            sample.flow
              ? "AI job " +
                  sample.steps
                    .map(
                      (k) => sample.flow.states[k].notification.content[1].text,
                    )
                    .join(" ")
              : sample.actions.map((a) => a.label).join(" "),
          );
        }
        for (const { notification } of Object.values(card.flow?.states ?? {})) {
          walk(notification, (block) => {
            if (block.text) words.push(block.text);
            if (block.kind === "actions")
              for (const action of block.items) words.push(action.label);
          });
        }
        return { ...card, keywords: words.join(" ").toLowerCase() };
      }),
    [saved],
  );
  const matches = cards.filter(
    (c) =>
      (category === "All" || c.category === category) &&
      c.keywords.includes(query.toLowerCase().trim()),
  );
  useEffect(() => {
    const sync = (e) => {
      if (
        e.key === legacyLibrary ||
        e.key === null ||
        e.key.startsWith(templatePrefix)
      )
        save(availableTemplates());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function write(key, design) {
    // Write synchronously before a reload. Independent records let tabs save different designs concurrently.
    try {
      const storageKey = templatePrefix + key;
      if (design) {
        const latest = read();
        if (latest.length >= 30 || latest.some(([name]) => name === key)) {
          save(latest);
          info("The gallery changed. Check the name and available space.");
          return;
        }
        localStorage.setItem(
          storageKey,
          JSON.stringify({ time: Date.now(), flow: design }),
        );
      } else if (localStorage.getItem(storageKey) !== null) {
        localStorage.removeItem(storageKey);
      } else {
        const rows = legacyRows();
        localStorage.setItem(
          legacyLibrary,
          JSON.stringify(rows.filter((row) => row?.[0] !== key)),
        );
      }
      save(read());
      set("");
      search("");
      filter("All");
      more(batch);
    } catch {
      info("Storage unavailable. Download JSON instead.");
    }
  }
  return (
    <div className="studio-panel">
      <div className="fs-line library-tools">
        <input
          type="search"
          value={query}
          placeholder="Find a template…"
          aria-label="Search templates"
          onChange={(e) => {
            search(e.target.value);
            more(category === "Try demo" ? 10 : batch);
          }}
        />
        <select
          aria-label="Template category"
          value={category}
          onChange={(e) => {
            filter(e.target.value);
            more(e.target.value === "Try demo" ? 10 : batch);
          }}
        >
          {["All", "Try demo", "Product", "Workflow", "Saved"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <small className="fs-grow">
          {matches.length} designs · {frontend}
        </small>
        <input
          placeholder="My template"
          aria-label="Template name"
          maxLength={64}
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button
          disabled={
            !valid ||
            !name.trim() ||
            saved.length >= 30 ||
            saved.some(([n]) => n === name.trim())
          }
          onClick={() => write(name.trim(), valid)}
        >
          Save on device
        </button>
      </div>
      {saved.length >= 30 && (
        <small>30 saved designs. Delete one to make room.</small>
      )}
      <div className="studio-library">
        {matches
          .slice(0, limit)
          .map(({ name: n, flow: f, category: c, design, original }) =>
            design ? (
              <article key={c + n}>
                <div className="fs-line">
                  <b className="fs-grow">{n}</b>
                  <small>{design.sample.flow ? "AI job" : "Try demo"}</small>
                </div>
                <div inert={true}>
                  <Preview
                    design={design}
                    stage={design.sample.flow?.initial}
                  />
                </div>
                <div className="fs-line library-actions">
                  <button
                    className="fs-primary"
                    aria-label={"Customize " + n}
                    onClick={() => customize(original)}
                  >
                    Customize
                  </button>
                  <button
                    aria-label={"Copy " + n + " for AI"}
                    onClick={() => copy("AI", design)}
                  >
                    Copy for AI
                  </button>
                </div>
              </article>
            ) : (
              <article key={c + n}>
                <div className="fs-line">
                  <b className="fs-grow">{n}</b>
                  <small>{Object.keys(f.states).length} states</small>
                  {c === "Saved" && (
                    <button onClick={() => write(n)}>Delete</button>
                  )}
                </div>
                <div inert={true}>
                  <NotificationPreview
                    notification={f.states[f.initial].notification}
                  />
                </div>
                <div className="fs-line library-actions">
                  <button
                    className="fs-primary"
                    aria-label={"Copy " + n + " for AI"}
                    onClick={() => copy("AI", f)}
                  >
                    Copy for AI
                  </button>
                  <button
                    aria-label={"Copy " + n + " JSON"}
                    onClick={() => copy("JSON", f)}
                  >
                    JSON
                  </button>
                  <button onClick={() => load(f)}>Use design</button>
                </div>
              </article>
            ),
          )}
        {!matches.length && (
          <p>No templates match. Try another search or category.</p>
        )}
      </div>
      {matches.length > limit && (
        <button onClick={() => more(limit + batch)}>Show more templates</button>
      )}
    </div>
  );
}

export function ThemeImport({ apply, doc }) {
  const [source, setSource] = useState(""),
    [message, status] = useState("");
  const tokens = useMemo(() => {
    try {
      return readTheme(source);
    } catch {
      return {};
    }
  }, [source]);
  const entries = Object.entries(tokens);
  let preview;
  try {
    preview = parseNotification({
      ...doc,
      appearance: { ...doc.appearance, ...tokens },
    });
  } catch {
    preview = null;
  }
  return (
    <div className="theme-import">
      <div>
        <b>Match your design system</b>
        <p>
          Paste CSS variables or flat JSON tokens from one theme. Only matched
          styles change.
        </p>
        <textarea
          aria-label="Design tokens"
          placeholder="--primary: #3959d4; --radius: 0.75rem;"
          maxLength={65536}
          rows={3}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            status("");
          }}
        />
        <div className="fs-line">
          <button
            type="button"
            onClick={() => {
              setSource(JSON.stringify(readTheme(), null, 2));
              status("Detected from this page");
            }}
          >
            Read page theme
          </button>
          <button
            type="button"
            className="fs-primary"
            disabled={!entries.length || !preview}
            onClick={() => {
              if (apply(tokens) !== false) status("Theme applied");
            }}
          >
            Apply theme
          </button>
        </div>
        <small role="status">
          {message ||
            (source && !entries.length
              ? "No supported tokens found. Check the CSS or JSON."
              : "")}
        </small>
      </div>
      <div className="theme-sample">
        {preview ? (
          <div inert={true}>
            <NotificationPreview notification={preview} />
          </div>
        ) : (
          <small>
            Fix the notification or reduce its size to preview this theme.
          </small>
        )}
        <div className="fs-line">
          {entries.map(([key, value]) => (
            <small key={key}>
              {String(value).startsWith("#") && (
                <i style={{ background: value }} />
              )}
              {key} {value}
            </small>
          ))}
        </div>
      </div>
    </div>
  );
}
export function Tokens({ doc, apply }) {
  const a = doc.appearance || {};
  return (
    <div className="studio-panel">
      <small>
        Change a value to apply it to every state. Individual overrides remain
        editable below.
      </small>
      <ThemeImport apply={apply} doc={doc} />
      <div className="studio-tokens">
        {Object.entries({
          accent: "#3457d5",
          foreground: "#171717",
          background: "#ffffff",
        }).map(([k, v]) => (
          <label key={k}>
            {k}
            <input
              aria-label={"Global " + k}
              type="color"
              value={a[k] ?? v}
              onChange={(e) => apply({ [k]: e.target.value })}
            />
          </label>
        ))}
        {Object.entries({
          font: ["system", "mono", "serif", "rounded"],
          motion: ["slide", "fade", "pop", "still"],
          easing: [
            "ease-out",
            "ease-in",
            "linear",
            "ease",
            "ease-in-out",
            "spring",
          ],
        }).map(([k, opts]) => (
          <label key={k}>
            {k}
            <select
              aria-label={"Global " + k}
              value={k === "motion" && a.still ? "still" : (a[k] ?? "")}
              onChange={(e) =>
                apply(
                  k === "motion"
                    ? {
                        motion:
                          e.target.value === "still"
                            ? undefined
                            : e.target.value,
                        still: e.target.value === "still",
                      }
                    : {
                        [k]: e.target.value,
                        ...(k === "easing" && !a.motion
                          ? { motion: "slide" }
                          : {}),
                      },
                )
              }
            >
              <option disabled value="">
                Default
              </option>
              {opts.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
        {[
          ["radius", "Radius", 0, 64, 16],
          ["motionMs", "Time (ms)", 0, 3000, 280],
          ["distance", "Slide (px)", -160, 160, 12],
        ].map(([k, label, min, max, d]) => (
          <label key={k}>
            {label}
            <input
              type="number"
              min={min}
              max={max}
              value={a[k] ?? d}
              onChange={(e) =>
                apply({
                  [k]: Math.min(
                    max,
                    Math.max(min, Math.round(+e.target.value)),
                  ),
                  ...(k === "distance"
                    ? { motion: "slide", still: false }
                    : k === "motionMs" && !a.motion
                      ? { motion: "slide" }
                      : {}),
                })
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}
export function download(flow, ext) {
  const code =
    ext === "json"
      ? formatFlow(flow)
      : (ext === "tsx"
          ? `"use client";
import { LiveNotifications } from "sonner-ssr/live/client";
import { JsonHost } from "sonner-ssr/json/client";
import "sonner-ssr/presets.css";

export default function NotificationFlow({ url }: { url: string }) {
  return <><JsonHost /><LiveNotifications url={url} /></>;
}
`
          : "") +
        `
import { parseFlow } from "sonner-ssr/flow";
export const flow = parseFlow(${formatFlow(flow)});
`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([code], {
      type: ext === "json" ? "application/json" : "text/plain",
    }),
  );
  a.download = "flow." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Export a self-contained example. JSON is inert even if a title contains a script end tag.
export async function downloadWeb(flow) {
  const response = await fetch(new URL("web.js", import.meta.url), {
    redirect: "error",
  });
  if (!response.ok) throw Error("Web Component unavailable. Try again.");
  const runtime = await response.text();
  const data = formatFlow(flow).replaceAll("<", "\\u003c");
  const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sonner SSR · Local preview</title>
<style>body{font:16px/1.5 system-ui;background:#f6f7f8;color:#171717;margin:6vw}button{font:inherit;border:1px solid #ccc;background:white;border-radius:10px;padding:8px 14px;cursor:pointer;margin:4px}small{display:block;margin-bottom:12px}</style>
<h1>Notification preview</h1>
<small>Local simulation · Use the events below to simulate server updates.</small>
<button id="restart">Restart</button>
<div id="events"></div>
<sonner-notifications></sonner-notifications>
<script type="application/json" id="design">${data}</script>
<script type="module">
${runtime}
</script>
<script type="module">
const host=document.querySelector('sonner-notifications');
const flow=JSON.parse(document.querySelector('#design').textContent);
const controls=document.querySelector('#events');
let state, id;
function draw(){
 controls.replaceChildren();
 if(state==='$dismiss')return;
 for(const event of Object.keys(flow.states[state].on)){
  const b=document.createElement('button');
  b.textContent=event;
  b.onclick=()=>{host.send(id,event);state=flow.states[state].on[event];draw()};
  controls.append(b);
 }
}
function start(){
 host.dismiss();state=flow.initial;id=host.play(flow);draw();
}
host.addEventListener('sonner-action',e=>{
 if(e.detail.action.type==='custom'){
   state=flow.states[state].on[e.detail.action.value];draw();
 }
});
new MutationObserver(()=>{if(!host.shadowRoot.querySelector('[data-sonner-toast]'))controls.replaceChildren()}).observe(host.shadowRoot,{subtree:true,childList:true});
document.querySelector('#restart').onclick=start;
start();
</script>
</html>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = "flow.html";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
