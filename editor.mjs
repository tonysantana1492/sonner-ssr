import { createElement as h, useState, useRef } from "react";
import { symbols, actionIcon } from "./quick.mjs";
const types = Object.keys(symbols);
const layouts = ["expandable", "bottom", "inline", "icons"];
const styles = ["soft", "solid", "outline", "plain"];
const templates = [
  [
    "Project published",
    "Your project is live.",
    "link copy share",
    "expandable",
  ],
  ["File downloaded", "The report is ready.", "link share", "icons"],
  ["Item deleted", "You can undo this change.", "undo", "inline"],
  [
    "New message",
    "Can we finish the project today?",
    "reply save",
    "expandable",
  ],
  ["Invitation received", "Join the workspace.", "accept decline", "bottom"],
  ["Payment complete", "Your receipt is ready.", "link download", "bottom"],
  [
    "Connection lost",
    "Check your connection.",
    "retry more",
    "bottom",
    "error",
  ],
  [
    "Update available",
    "A new version is ready.",
    "accept dismiss",
    "expandable",
  ],
  ["Added to cart", "View your shopping cart.", "link dismiss", "bottom"],
  [
    "Session expiring",
    "Stay signed in?",
    "accept dismiss",
    "inline",
    "warning",
  ],
];
const choices = [
  "Open",
  "Share",
  "Copy",
  "Download",
  "Undo",
  "Retry",
  "Accept",
  "Decline",
  "Save",
  "Reply",
  "More",
  "Dismiss",
  "Custom",
];
const action = (type) => ({
  type,
  label: choices[types.indexOf(type)],
  icon: type,
  value: ["link", "share", "copy", "download"].includes(type)
    ? "/project"
    : type,
  variant: "plain",
  color: "",
  confirm: false,
  close: true,
});
const defaults = {
  id: "project",
  layout: "expandable",
  actions: ["link", "copy", "share"].map(action),
  labels: true,
  pause: true,
  startExpanded: false,
  gestures: true,
  sticky: false,
  progress: false,
  vibrate: false,
  image: "",
  avatar: true,
};
const str = (v, n = 64) => (typeof v === "string" ? v.slice(0, n) : "");
export function clean(q) {
  if (!Array.isArray(q?.actions)) return;
  const result = { ...defaults };
  for (const key of Object.keys(defaults))
    if (typeof defaults[key] === "boolean" && typeof q[key] === "boolean")
      result[key] = q[key];
  result.id = str(q.id).replace(/[^a-z0-9_-]/gi, "") || "project";
  result.layout = layouts.includes(q.layout) ? q.layout : "expandable";
  result.image = str(q.image, 512);
  result.actions = q.actions
    .filter((a) => a && types.includes(a.type))
    .slice(0, 6)
    .map((a) => ({
      type: a.type,
      label: str(a.label, 36),
      value: str(a.value, 512),
      icon: types.includes(a.icon) ? a.icon : a.type,
      variant: styles.includes(a.variant) ? a.variant : "plain",
      color: /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : "",
      confirm: !!a.confirm,
      close: a.close !== false,
    }));
  return result;
}
export function Editor({ initial, onChange, onTemplate }) {
  const [q, set] = useState(initial || defaults),
    [enabled, enable] = useState(!!initial),
    [selected, select] = useState(0);
  const drag = useRef(null);
  function change(patch, active = enabled) {
    const next = { ...q, ...patch };
    set(next);
    enable(active);
    onChange(active ? next : undefined);
  }
  function move(i, j) {
    if (i == null || j < 0 || j >= q.actions.length) return;
    const actions = [...q.actions];
    actions.splice(j, 0, ...actions.splice(i, 1));
    select(j);
    change({ actions });
  }
  const a = q.actions[selected];
  const update = (patch) =>
    change({
      actions: q.actions.map((item, i) =>
        i === selected ? { ...item, ...patch } : item,
      ),
    });
  const input = (label, value, fn, props = {}) =>
    h(
      "label",
      null,
      label,
      h("input", { ...props, value, onChange: (e) => fn(e.target.value) }),
    );
  const check = (label, value, fn) =>
    h(
      "label",
      null,
      label,
      h("input", {
        type: "checkbox",
        checked: value,
        onChange: (e) => fn(e.target.checked),
      }),
    );
  const menu = (label, value, list, fn, labels = list) =>
    h(
      "label",
      null,
      label,
      h(
        "select",
        { "aria-label": label, value, onChange: (e) => fn(e.target.value) },
        list.map((v, i) => h("option", { key: v, value: v }, labels[i])),
      ),
    );
  const btn = (label, text, click, disabled = false) =>
    h(
      "button",
      {
        type: "button",
        "aria-label": label,
        title: label,
        onClick: click,
        disabled,
      },
      text,
    );
  return h(
    "div",
    { className: "qa-editor", onInput: (e) => e.stopPropagation() },
    menu(
      "Templates",
      "",
      ["", ...templates.map((t) => t[0])],
      (name) => {
        const t = templates.find((t) => t[0] === name);
        if (!t) return;
        const actions = t[2].split(" ").map(action);
        const index = templates.indexOf(t);
        const labels = [
          [],
          [],
          [],
          ["Reply", "Mark read"],
          [],
          ["View receipt", "Download"],
          ["Retry", "Details"],
          ["Update", "Later"],
          ["View cart", "Keep shopping"],
          ["Renew", "Later"],
        ][index];
        actions.forEach((item, i) => {
          if (labels[i]) item.label = labels[i];
          if (index === 1 || index === 5) item.value = "/receipt.pdf";
          if (index === 8 && i === 0) item.value = "/cart";
        });
        onTemplate(t);
        select(0);
        change(
          {
            ...defaults,
            id: name.toLowerCase().replaceAll(" ", "-"),
            actions,
            layout: t[3],
            progress: index === 2,
          },
          true,
        );
      },
      ["Choose a use case", ...templates.map((t) => t[0])],
    ),
    check("Quick actions", enabled, (active) => change({}, active)),
    enabled &&
      h(
        "div",
        null,
        menu("Layout", q.layout, layouts, (layout) => change({ layout })),
        q.layout === "expandable" &&
          check("Start expanded", q.startExpanded, (startExpanded) => change({ startExpanded })),
        input(
          "Design ID",
          q.id,
          (id) => change({ id: id.replace(/[^a-z0-9_-]/gi, "") }),
          { required: true, maxLength: 64 },
        ),
        q.actions.map((item, i) =>
          h(
            "div",
            {
              key: i,
              className: "qa-row",
              draggable: true,
              onDragStart: () => (drag.current = i),
              onDragEnd: () => (drag.current = null),
              onDragOver: (e) => e.preventDefault(),
              onDrop: (e) => {
                e.preventDefault();
                move(drag.current, i);
              },
            },
            h(
              "button",
              {
                type: "button",
                "aria-pressed": selected === i,
                onClick: () => select(i),
              },
              item.icon !== "none" && actionIcon(item.icon || item.type),
              item.label,
            ),
            btn("Move up " + item.label, "↑", () => move(i, i - 1), i === 0),
            btn(
              "Move down " + item.label,
              "↓",
              () => move(i, i + 1),
              i === q.actions.length - 1,
            ),
            btn("Remove " + item.label, "×", () => {
              select(0);
              change(
                { actions: q.actions.filter((_, j) => j !== i) },
                q.actions.length > 1,
              );
            }),
          ),
        ),
        btn(
          "Add action",
          "＋ Add action",
          () => {
            select(q.actions.length);
            change({ actions: [...q.actions, action("custom")] });
          },
          q.actions.length >= 6,
        ),
        a &&
          h(
            "div",
            { className: "qa-edit" },
            menu(
              "Action",
              a.type,
              types,
              (type) => update(action(type)),
              choices,
            ),
            input("Label", a.label, (label) => update({ label }), {
              required: true,
              maxLength: 36,
            }),
            a.type !== "dismiss" &&
              input(
                a.type === "copy"
                  ? "Copy text"
                  : ["link", "share", "download"].includes(a.type)
                    ? "URL"
                    : "Handler ID",
                a.value,
                (value) => update({ value }),
                { required: true, maxLength: 512 },
              ),
            menu(
              "Icon",
              a.icon,
              types,
              (icon) => update({ icon }),
              types.map((k) => symbols[k] + " " + k),
            ),
            menu("Style", a.variant, styles, (variant) => update({ variant })),
            input("Color", a.color || "#138759", (color) => update({ color }), {
              type: "color",
            }),
            check("Confirm first", a.confirm, (confirm) => update({ confirm })),
            a.type !== "dismiss" &&
              check("Close after action", a.close, (close) =>
                update({ close }),
              ),
          ),
        h(
          "details",
          null,
          h("summary", null, "Behavior & media"),
          input("Image URL", q.image, (image) => change({ image }), {
            maxLength: 512,
            placeholder: "/avatar.webp",
          }),
          ...Object.entries({
            avatar: "Round avatar",
            labels: "Show labels",
            pause: "Pause while expanded",
            sticky: "Keep until dismissed",
            progress: "Countdown glow",
            gestures: "Swipe & long press",
            vibrate: "Vibrate on arrival",
          }).map(([key, label]) =>
            h(
              "div",
              { key },
              check(label, q[key], (v) => change({ [key]: v })),
            ),
          ),
        ),
        h(
          "small",
          null,
          "Preview actions are simulated. Use public content only.",
        ),
      ),
  );
}
