import { asset } from "./asset.js";
import { Component, Fragment } from "react";
import { Fire } from "./Fire.jsx";
import { Icon } from "./Icon.jsx";
import { Live } from "./Live.jsx";

const step = (id, name, type, pic, title, text, o) => ({
  id,
  name,
  type,
  pic,
  title,
  text,
  layout: "simple",
  photo: "river",
  badge: "",
  bar: null,
  count: "",
  buttons: [],
  details: "",
  cols: [
    ["", ""],
    ["", ""],
    ["", ""],
  ],
  stay: 4000,
  ring: false,
  shut: false,
  end: false,
  ...o,
});
const live = { stay: 0 },
  last = { end: true, stay: 8000 },
  tell = (label, does = "stay", value = "") => ({ label, does, value });
const EVENTS = [
  [
    "upload",
    "Photo upload",
    "file",
    [
      step("a", "Uploading", "info", "file", "Uploading 8 photos", "", { ...live, bar: 38, count: "3 of 8" }),
      step("b", "Stopped", "error", "file", "Upload stopped", "", {
        ...live,
        bar: 62,
        count: "5 of 8",
        buttons: [tell("Retry", "go:c"), tell("Cancel", "gone")],
      }),
      step("c", "Trying again", "info", "file", "Uploading 8 photos", "", { ...live, bar: 84, count: "7 of 8" }),
      step("d", "Ready", "success", "sign", "8 photos uploaded", "Saved to Weekend in Lisbon", last),
    ],
  ],
  [
    "shipped",
    "Order shipped",
    "ok",
    [step("a", "Message", "success", "sign", "Order shipped", "It arrives on Thursday")],
    { position: "bottom-right" },
  ],
  [
    "declined",
    "Card declined",
    "stop",
    [step("a", "Message", "error", "sign", "Payment declined", "The bank refused the card ending 4242")],
    { position: "bottom-right" },
  ],
  [
    "storage",
    "Storage full",
    "warn",
    [
      step("a", "Message", "warning", "sign", "Storage is almost full", "", {
        bar: 94,
        count: "47 of 50 GB",
        stay: 8000,
      }),
    ],
    { accent: "#e08600" },
  ],
  [
    "maintenance",
    "Maintenance",
    "info",
    [step("a", "Message", "info", "sign", "Maintenance tonight", "23:00 to 23:15, Lisbon time")],
    { position: "bottom-right" },
  ],
  [
    "release",
    "Approval",
    "deploy",
    [
      step("a", "Asking", "info", "deploy", "Release agent", "May I deploy version 2.4?", {
        ...live,
        buttons: [tell("Approve", "go:b"), tell("Reject", "go:d")],
      }),
      step("b", "Deploying", "info", "deploy", "Deploying version 2.4", "", { ...live, bar: 40, count: "40%" }),
      step("c", "Live", "success", "sign", "Version 2.4 is live", "Approved by you", last),
      step("d", "Rejected", "info", "sign", "Deploy stopped", "Nothing changed", last),
    ],
    { skin: "Dark" },
  ],
  [
    "photo",
    "Shared photo",
    "leo",
    [
      step("a", "Message", "info", "leo", "Leo shared a photo", "The river this evening", {
        layout: "photo",
        stay: 8000,
      }),
    ],
  ],
  [
    "courier",
    "Courier",
    "info",
    [
      step("a", "On the way", "info", "none", "Your courier is 4 minutes away", "Tomás, on a blue bicycle", {
        ...live,
        layout: "photo",
        photo: "map",
      }),
      step("b", "At the door", "info", "sign", "Tomás is at your door", "Ring twice if it stays shut", live),
      step("c", "Delivered", "success", "sign", "Parcel delivered", "Left with Ana on the ground floor", last),
    ],
  ],
  [
    "dinner",
    "Message",
    "maya",
    [
      step("a", "Asking", "info", "maya", "Maya Chen", "Dinner at eight? I booked the terrace.", {
        ...live,
        buttons: [tell("I’ll be there"), tell("Not tonight")],
      }),
    ],
  ],
  [
    "invoice",
    "Invoice",
    "info",
    [
      step("a", "Preparing", "info", "spinner", "Preparing your invoice", "It takes a few seconds", live),
      step("b", "Ready", "success", "sign", "Your invoice is ready", "Order 1042, $49.00", {
        ...last,
        buttons: [tell("Open it", "link", "/invoices/1042")],
      }),
    ],
  ],
  [
    "signIn",
    "New sign-in",
    "warn",
    [
      step("a", "Asking", "warning", "sign", "New sign-in from Porto", "Chrome on a Mac, a minute ago", {
        ...live,
        buttons: [tell("It was me", "gone"), tell("Block it", "go:b")],
      }),
      step("b", "Blocked", "success", "sign", "That device is blocked", "Change your password too", last),
    ],
  ],
  [
    "sales",
    "Sales today",
    "pay",
    [
      step("a", "Message", "success", "none", "$12,480", "Sales today", {
        layout: "number",
        badge: "18% up",
        stay: 8000,
      }),
    ],
  ],
  [
    "boarding",
    "Flight",
    "calendar",
    [
      step("a", "Boarding", "info", "none", "Boarding starts at 9:10", "", {
        ...live,
        layout: "columns",
        cols: [
          ["Lisbon", "9:40"],
          ["Porto", "10:35"],
          ["Seat", "14A"],
        ],
      }),
      step("b", "New gate", "warning", "sign", "Your gate changed", "Go to gate 22, six minutes on foot", {
        ...last,
        stay: 0,
      }),
    ],
  ],
  [
    "receipt",
    "Payment",
    "pay",
    [
      step("a", "Message", "success", "vase", "Payment received", "$49.00 from Maya Chen", {
        details: "Tall terracotta vase\nDelivery to Rua das Flores 12\nOrder 1042",
        stay: 8000,
      }),
    ],
  ],
  [
    "table",
    "Table",
    "ok",
    [
      step("a", "Message", "success", "none", "Your table is held until 19:30", "A quiet corner by the window", {
        stay: 8000,
      }),
    ],
    { skin: "Paper", font: "serif", radius: 6 },
  ],
  [
    "kiln",
    "Winter sale",
    "group",
    [
      step("a", "Message", "info", "vase", "The winter kiln is open", "New glazes, only until Sunday", {
        stay: 8000,
        ring: true,
      }),
    ],
    { skin: "Winter", radius: 28, position: "top-right" },
  ],
  [
    "invite",
    "Invite link",
    "message",
    [
      step("a", "Message", "info", "message", "Your invite link is ready", "It works for seven days", {
        stay: 15000,
        buttons: [tell("Copy link", "copy", "https://pottersrow.example/i/7Q2"), tell("Close", "close")],
      }),
    ],
  ],
  ["message", "Blank", "", [step("a", "Message", "info", "none", "", "")], { position: "bottom-right" }],
];
const SKINS = {
  Light: { preset: "glass", theme: "light" },
  Dark: { preset: "glass", theme: "dark" },
  Paper: { theme: "light", background: "#fbf6ec", foreground: "#3a2418", accent: "#9a3f22" },
  Clay: { theme: "dark", background: "#8f3820", foreground: "#fff3e6", accent: "#ffd9a8" },
  Winter: { theme: "dark", background: "#12382f", foreground: "#f8efdc", accent: "#f4b860" },
  Sky: { theme: "light", background: "#e3efff", foreground: "#12305a", accent: "#0a5fdc" },
};
const SIGNS = { success: "Success", error: "Error", warning: "Warning", info: "Information" },
  PLACES = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"];
const PICS = [
  ["none", "No picture"],
  ["sign", "Its own sign"],
  ["message", "Message"],
  ["group", "Group chat"],
  ["file", "File"],
  ["deploy", "Release"],
  ["calendar", "Calendar"],
  ["pay", "Payment"],
  ["maya", "Maya"],
  ["leo", "Leo"],
  ["daniel", "Daniel"],
  ["vase", "Product"],
  ["spinner", "Loading"],
];
export class Playground extends Component {
  state = { ...this.fresh(0), width: 1300, tab: "Words", file: 0, copied: false, shot: null };
  shots = 0;
  fresh(pick) {
    const [key, , , steps, look] = EVENTS[pick];
    return {
      pick,
      key,
      steps: structuredClone(steps),
      look: { skin: "Light", radius: 22, font: "system", position: "top-right", brand: "#5b3df5", ...look },
      sel: steps[0].id,
      seen: steps[0].id,
      shown: true,
      quick: false,
      said: "",
    };
  }
  root = (el) => {
    this.watch?.disconnect();
    if (!el) return;
    const read = () => {
      const width = el.clientWidth;
      if (width && width !== this.state.width) this.setState({ width });
    };
    this.watch = new ResizeObserver(read);
    this.watch.observe(el);
    read();
  };
  stages = {};
  moor = (el) => {
    this.pier = el;
  };
  dock = () => this.pier;
  one = (el) => {
    this.stages.a = el;
  };
  two = (el) => {
    this.stages.b = el;
  };
  three = (el) => {
    this.stages.c = el;
  };
  componentWillUnmount() {
    this.halt();
    clearTimeout(this.timer);
    this.watch?.disconnect();
  }
  halt() {
    this.turn = (this.turn ?? 0) + 1;
    clearTimeout(this.t1);
    clearTimeout(this.t2);
  }
  paint(source) {
    const out = [];
    const re =
      /(\/\/[^\n]*)|('[^'\n]*'|"[^"\n]*")|\b(import|from|export|async|await|function|const|let|default|return)\b|([^'"a-zA-Z]+|[a-zA-Z]+|['"])/g;
    let m;
    while ((m = re.exec(source)))
      out.push({ text: m[0], color: m[1] ? "#98a1b0" : m[2] ? "#9ddcb4" : m[3] ? "#8fbcff" : "#dfe3ea" });
    return out;
  }
  slugs(steps) {
    const used = {},
      out = {};
    steps.forEach((s) => {
      let n = s.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40);
      if (!/^[a-z]/.test(n)) n = "step" + (n && "-" + n);
      if (n === "constructor") n = "step";
      used[n] = (used[n] ?? 0) + 1;
      out[s.id] = used[n] > 1 ? n + "-" + used[n] : n;
    });
    return out;
  }
  buttons(s, slugs) {
    const used = new Set();
    return s.buttons
      .filter((b) => b.label.trim())
      .map((b) => {
        const label = b.label.trim();
        if (b.does === "copy") return { type: "copy", label, value: b.value.trim() || "https://example.com" };
        if (b.does === "link") {
          const url = b.value.trim();
          return { type: "link", label, url: /^(https?:\/\/[^\s\\@]+|\/(?!\/)[^\s\\]*)$/.test(url) ? url : "/orders" };
        }
        if (b.does === "close") return { type: "dismiss", label };
        const id = b.does.startsWith("go:") ? b.does.slice(3) : null,
          to = id && slugs[id] ? slugs[id] : b.does === "gone" ? "$dismiss" : slugs[s.id];
        let value = label
          .normalize("NFD")
          .replace(/[\u0300-\u036f’']/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40);
        if (!/^[a-z]/.test(value) || value === "constructor") value = "button" + (value && "-" + value);
        while (used.has(value) || Object.values(slugs).includes(value)) value += "-pressed";
        used.add(value);
        return { type: "custom", label, value, close: false, to, id };
      });
  }
  asks(s) {
    return s.buttons.some((b) => b.label.trim() && /^(stay|gone|go:)/.test(b.does));
  }
  over(s) {
    return s.end && s !== this.state.steps[0] && !this.asks(s);
  }
  heavy(doc) {
    const bytes = (x) => new TextEncoder().encode(x).length,
      raw = JSON.stringify(doc);
    return raw.length > 1700 || bytes(JSON.stringify(raw)) + bytes(this.state.steps[0].title) + 420 > 2300;
  }
  paper() {
    const l = this.state.look;
    if (l.skin !== "Yours") return SKINS[l.skin];
    const n = parseInt(l.brand.slice(1), 16),
      lin = (v) => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      },
      bright = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) > 0.179;
    return {
      theme: bright ? "light" : "dark",
      background: l.brand,
      foreground: bright ? "#14171c" : "#ffffff",
      accent: bright ? "#14171c" : "#ffffff",
    };
  }
  doc(s, slugs) {
    const l = this.state.look,
      T = (text, o) => ({ kind: "title", text, ...o }),
      D = (text) => ({ kind: "description", text }),
      lines = (t) =>
        t
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean),
      title = s.title.trim() || "Write a title",
      tint = { success: "#12813f", error: "#c9281f", warning: "#9a5b00", info: "#0a5fdc" }[s.type],
      badge = s.badge.trim() ? { kind: "badge", text: s.badge.trim(), color: tint } : null;
    const media =
      s.pic === "none"
        ? null
        : s.pic === "sign"
          ? { kind: "icon", name: s.type, size: 32 }
          : ["maya", "leo", "daniel"].includes(s.pic)
            ? { kind: "avatar", url: "/people/" + s.pic + ".webp", size: 40 }
            : s.pic === "vase"
              ? { kind: "image", url: "/photos/vase.webp", size: 48 }
              : s.pic === "spinner"
                ? { kind: "icon", url: "/icons/spinner.svg", size: 32 }
                : { kind: "icon", url: "/icons/" + s.pic + ".webp", size: 40 };
    const bar =
        s.bar === null ? [] : [{ kind: "progress", value: s.bar, ...(s.count.trim() && { label: s.count.trim() }) }],
      head = badge ? { kind: "row", gap: 8, children: [T(title), badge] } : T(title),
      words = [head, ...lines(s.text).map(D), ...bar],
      body = media ? [{ kind: "row", gap: 12, children: [media, { kind: "column", gap: 2, children: words }] }] : words;
    const pairs = s.cols
      .filter(([a, b]) => a.trim() && b.trim())
      .map(([a, b]) => ({ kind: "column", children: [D(a.trim()), T(b.trim(), { size: 22 })] }));
    const content =
      s.layout === "photo"
        ? [
            {
              kind: "image",
              url: "/photos/" + s.photo + ".webp",
              alt: s.photo === "map" ? "The route to your door" : "A bridge at sunset",
              size: 320,
            },
            ...body,
          ]
        : s.layout === "number"
          ? [
              ...lines(s.text).map(D),
              { kind: "row", gap: 10, children: [T(title, { size: 32 }), ...(badge ? [badge] : [])] },
              ...bar,
            ]
          : s.layout === "columns"
            ? [
                T(title),
                ...(pairs.length
                  ? [
                      { kind: "spacer", size: 8 },
                      { kind: "row", gap: 12, children: pairs.flatMap((p, i) => (i ? [{ kind: "divider" }, p] : [p])) },
                    ]
                  : []),
                ...bar,
              ]
            : body;
    const items = this.buttons(s, slugs).map(({ to, id, ...a }) => a),
      more = lines(s.details),
      a = {
        ...this.paper(),
        ...(l.accent && l.skin === "Light" && { accent: l.accent }),
        ...(l.radius !== 22 && { radius: l.radius }),
        ...(l.font !== "system" && { font: l.font }),
        ...(l.position !== "bottom-right" && { position: l.position }),
      };
    const b = {
      ...(s.stay ? s.stay !== 4000 && { duration: s.stay } : { sticky: true }),
      ...(s.ring && s.stay && { progress: true }),
      ...(s.shut && { closeButton: true }),
    };
    return {
      version: 1,
      type: s.type,
      appearance: a,
      content: [...content, ...(items.length ? [{ kind: "actions", layout: "bottom", items }] : [])],
      ...(more.length && { expanded: [{ kind: "divider" }, ...more.map(D)] }),
      ...(Object.keys(b).length && { behavior: b }),
    };
  }
  flow(steps, slugs) {
    return {
      version: 1,
      initial: slugs[steps[0].id],
      states: Object.fromEntries(
        steps.map((s) => [
          slugs[s.id],
          {
            notification: this.doc(s, slugs),
            on: this.over(s)
              ? {}
              : {
                  ...Object.fromEntries(
                    steps.filter((x) => x !== s && x !== steps[0]).map((x) => [slugs[x.id], slugs[x.id]]),
                  ),
                  ...Object.fromEntries(
                    this.buttons(s, slugs)
                      .filter((a) => a.type === "custom")
                      .map((a) => [a.value, a.to]),
                  ),
                },
          },
        ]),
      ),
    };
  }
  js(t) {
    return "'" + t.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n") + "'";
  }
  pretty(v, pad = "", room = 74) {
    const flat = (x) =>
        Array.isArray(x)
          ? "[" + x.map(flat).join(", ") + "]"
          : x && typeof x === "object"
            ? Object.keys(x).length
              ? "{ " +
                Object.entries(x)
                  .map(([k, y]) => JSON.stringify(k) + ": " + flat(y))
                  .join(", ") +
                " }"
              : "{}"
            : JSON.stringify(x),
      short = flat(v);
    if (!v || typeof v !== "object" || short.length + pad.length <= room) return short;
    const deep = pad + "  ",
      many = Array.isArray(v);
    return (
      (many ? "[" : "{") +
      "\n" +
      (many
        ? v.map((x) => deep + this.pretty(x, deep, room))
        : Object.entries(v).map(([k, x]) => deep + JSON.stringify(k) + ": " + this.pretty(x, deep, room))
      ).join(",\n") +
      "\n" +
      pad +
      (many ? "]" : "}")
    );
  }
  plain(s) {
    const l = this.state.look;
    return (
      s.layout === "simple" &&
      s.pic === "sign" &&
      !s.badge.trim() &&
      s.bar === null &&
      !s.details.trim() &&
      !s.buttons.some((b) => b.label.trim()) &&
      l.skin === "Light" &&
      !l.accent &&
      l.radius === 22 &&
      l.font === "system" &&
      l.position === "bottom-right" &&
      !s.ring &&
      !s.shut &&
      s.stay > 0
    );
  }
  job() {
    return this.state.steps.length > 1 || this.asks(this.state.steps[0]);
  }
  line(s, slugs) {
    if (this.job())
      return s === this.state.steps[0]
        ? "const job = createJob(" + this.state.key + ")"
        : "job.send('" + slugs[s.id] + "')";
    if (!this.plain(s))
      return this.heavy(this.doc(s, slugs))
        ? "await toast.template('" + this.state.key + "')"
        : "await toast.send(" + this.state.key + ")";
    const o = [
      ...(s.text.trim() ? ["description: " + this.js(s.text.trim())] : []),
      ...(s.stay !== 4000 ? ["duration: " + s.stay] : []),
    ];
    return (
      "await toast." +
      s.type +
      "(" +
      this.js(s.title.trim() || "Write a title") +
      (o.length ? ", { " + o.join(", ") + " }" : "") +
      ")"
    );
  }
  sources(slugs) {
    const { steps, key } = this.state,
      s = steps[0],
      ask = (json) => [
        "Prompt",
        "ai",
        "Add this notification to my project with sonner-ssr.\nRead node_modules/sonner-ssr/README.md first.\n\n" +
          (this.job()
            ? "1. Save the JSON below as " +
              key +
              ".json, on the server.\n2. Start it with createJob from sonner-ssr/live/server when the work starts.\n3. Call job.send with the name of each state when it happens.\n4. Serve it with liveRoutes. Check who is asking in resolve and handle.\n5. Mount LiveNotifications once, next to the Toaster."
            : "1. Send it from the Server Action where the work succeeds or fails, with\n   toast.send from sonner-ssr/json/server. Always await it.\n2. Mount one Toaster from sonner-ssr/json/next in the shared layout and\n   import sonner-ssr/presets.css once.") +
          "\n\nKeep the JSON exactly as it is:\n\n" +
          json,
      ];
    if (this.job()) {
      const json = this.pretty(this.flow(steps, slugs)),
        pressed = new Set(steps.flatMap((x) => this.buttons(x, slugs).map((b) => b.id))),
        sends = steps.slice(1).filter((x) => !pressed.has(x.id)),
        heard = [
          ...new Set(
            steps.flatMap((x) =>
              this.buttons(x, slugs)
                .filter((b) => b.type === "custom")
                .map((b) => b.value),
            ),
          ),
        ];
      return [
        [
          key + ".ts",
          "server",
          "import { createJob } from 'sonner-ssr/live/server';\nimport " +
            key +
            " from './" +
            key +
            ".json';\n\nexport const job = createJob(" +
            key +
            ");" +
            (sends.length
              ? "\n\n// Later, when each thing happens\n" +
                sends.map((x) => "job.send('" + slugs[x.id] + "');").join("\n")
              : ""),
        ],
        [key + ".json", "server", json],
        [
          "events/route.ts",
          "server",
          "import { liveRoutes } from 'sonner-ssr/live/server';\n\nexport const { GET, POST } = liveRoutes({\n  origin: process.env.APP_ORIGIN!,\n  resolve: (request) => findOwnedJob(request),\n  async handle(request, event, frame) {\n    await mayDo(request, event, frame.id);\n" +
            (heard.length
              ? heard.map((v) => "    if (event === '" + v + "') await onAnswer(frame.id, event);\n").join("")
              : "") +
            "  },\n});",
        ],
        [
          "In your page",
          "page",
          "'use client';\nimport { LiveNotifications } from 'sonner-ssr/live/client';\n\n// Next to the Toaster from sonner-ssr/json/next\nexport function Live() {\n  return <LiveNotifications url=\"/events\" />;\n}",
        ],
        ask(json),
      ];
    }
    const doc = this.doc(s, slugs),
      json = this.pretty(doc),
      big = this.heavy(doc),
      line = this.line(s, slugs) + ";";
    const send = this.plain(s)
      ? "'use server';\nimport { toast } from 'sonner-ssr/json/server';\n\n" +
        (line.length > 76
          ? line
              .replace(", { ", ", {\n  ")
              .replace(/, duration: /, ",\n  duration: ")
              .replace(/ }\);$/, ",\n});")
          : line)
      : big
        ? "import { createJsonServer } from 'sonner-ssr/json/server';\nimport " +
          key +
          " from './" +
          key +
          ".json';\n\nexport const templates = { " +
          key +
          " };\nexport const { toast } = createJsonServer({ templates });\n\n// Later, in a Server Action\n" +
          line
        : "'use server';\nimport { toast } from 'sonner-ssr/json/server';\nimport " +
          key +
          " from './" +
          key +
          ".json';\n\n" +
          line;
    return [
      [big ? "notifications.ts" : "actions.ts", "server", send],
      [key + ".json", "server", json],
      [
        "Python",
        "server",
        'def do_GET(self):\n    with open("' +
          key +
          '.json", "rb") as file:\n        body = file.read()\n    self.send_response(200)\n    self.send_header("Content-Type", "application/json")\n    self.end_headers()\n    self.wfile.write(body)',
      ],
      [
        "In your page",
        "page",
        "import 'sonner-ssr/presets.css';\nimport { Toaster } from 'sonner-ssr/json/next';\n" +
          (big ? "import { templates } from './notifications';\n" : "") +
          '\nexport default function Layout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>\n        {children}\n        <Toaster' +
          (big ? " templates={templates}" : "") +
          " />\n      </body>\n    </html>\n  );\n}",
      ],
      ask(json),
    ];
  }
  fire(shot) {
    this.setState({ shot: { id: ++this.shots, ...shot } });
  }
  rects() {
    return Object.values(this.stages)
      .map((el) => el?.isConnected && el.querySelector("[data-card]")?.getBoundingClientRect())
      .filter((r) => r && r.width)
      .map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height }));
  }
  send(id, silent) {
    const { steps } = this.state,
      s = steps.find((x) => x.id === id),
      slugs = this.slugs(steps);
    if (!s) return;
    const turn = this.turn;
    let done = false;
    const show = () => {
      if (done || this.turn !== turn) return;
      done = true;
      this.setState({ seen: id, shown: true, quick: false });
      this.t2 = setTimeout(() => this.turn === turn && this.after(id), 1900);
    };
    this.setState({ sel: id, said: "" });
    if (silent) {
      this.setState({ seen: id, shown: true, quick: false });
      return;
    }
    this.fire({ to: this.rects(), say: this.line(s, slugs), type: s.type, reveal: show });
  }
  after(id) {
    if (!this.playing) return;
    const { steps } = this.state,
      i = steps.findIndex((x) => x.id === id),
      s = steps[i];
    if (!s || this.asks(s) || this.over(s) || !steps[i + 1]) {
      this.playing = false;
      this.setState({});
      return;
    }
    this.send(steps[i + 1].id);
  }
  start = () => {
    this.halt();
    this.playing = true;
    this.send(this.state.steps[0].id);
  };
  choose(id) {
    const { steps, seen, shown } = this.state,
      now = steps.find((x) => x.id === seen);
    this.halt();
    this.playing = false;
    const first = id === steps[0].id;
    this.send(id, id === seen && shown ? true : !first && (!shown || !now || this.over(now)));
  }
  event(i) {
    this.halt();
    this.playing = false;
    this.setState({ ...this.fresh(i), shown: this.state.shown, seen: null, file: 0 }, () => {
      this.playing = true;
      this.send(this.state.steps[0].id);
    });
  }
  gone = (say = "job.dismiss()") => {
    this.halt();
    this.playing = false;
    if (say) this.fire({ say });
    this.setState({ shown: false, said: "" });
  };
  act = (a, r) => {
    if (a.type !== "custom") return this.setState({ said: "The page did that by itself. Your server wasn’t asked." });
    const { steps, seen } = this.state,
      slugs = this.slugs(steps),
      s = steps.find((x) => x.id === seen),
      b = s && this.buttons(s, slugs).find((x) => x.value === a.value);
    this.halt();
    const turn = this.turn;
    this.fire({
      back: { x: r.left, y: r.top, w: r.width, h: r.height },
      code: 'POST /events  { event: "' + a.value + '" }',
    });
    this.setState({ said: "Your server heard “" + a.label + "”." });
    if (!b || (b.to !== "$dismiss" && !b.id)) return;
    this.t1 = setTimeout(() => {
      if (this.turn !== turn) return;
      if (b.to === "$dismiss") return this.gone(null);
      this.playing = true;
      this.send(b.id);
    }, 1500);
  };
  edit(change, quick = true) {
    this.halt();
    this.playing = false;
    this.setState((x) => ({
      steps: x.steps.map((s) => (s.id === x.sel ? { ...s, ...change(s) } : s)),
      seen: x.sel,
      shown: true,
      quick,
      said: "",
    }));
  }
  dress(change, quick) {
    this.halt();
    this.playing = false;
    this.setState((x) => ({
      look: { ...x.look, ...change },
      seen: x.seen ?? x.sel,
      shown: true,
      quick: !!quick,
      said: "",
    }));
  }
  add = () => {
    this.halt();
    this.playing = false;
    this.setState((x) => {
      const i = x.steps.findIndex((s) => s.id === x.sel),
        id = "s" + ++this.shots,
        n = x.steps.length + 1,
        steps = x.steps.map((s) => ({ ...s, end: false, stay: 0 }));
      steps.splice(i + 1, 0, step(id, "Step " + n, "info", "sign", "What happens next", "Write it here", live));
      return { steps, sel: id, seen: id, shown: true, tab: "Words", quick: false, said: "", file: 0 };
    });
  };
  drop = () => {
    this.halt();
    this.playing = false;
    this.setState((x) => {
      const steps = x.steps
        .filter((s) => s.id !== x.sel)
        .map((s) => ({ ...s, buttons: s.buttons.map((b) => (b.does === "go:" + x.sel ? { ...b, does: "stay" } : b)) }));
      return { steps, sel: steps[0].id, seen: steps[0].id, shown: true, quick: false, said: "", file: 0 };
    });
  };
  renderVals() {
    const st = this.state,
      { steps, look: l } = st,
      s = steps.find((x) => x.id === st.sel) ?? steps[0],
      slugs = this.slugs(steps),
      job = this.job(),
      seen = steps.find((x) => x.id === st.seen),
      many = steps.length > 1;
    if (seen) this.kept = this.doc(seen, slugs);
    const doc = this.kept ?? this.doc(s, slugs);
    const wide = st.width >= 1080,
      both = st.width >= 660,
      files = this.sources(slugs),
      at = Math.min(st.file, files.length - 1),
      [name, home, source] = files[at];
    const type = (key) => (e) => this.edit(() => ({ [key]: e.target.value })),
      seg = (on, label, pick, more) => ({
        on,
        label,
        pick,
        bg: on ? "#ffffff" : "transparent",
        lift: on ? "0 1px 3px rgba(16,24,40,0.2)" : "none",
        ...more,
      });
    const waits =
      seen && st.shown && this.asks(seen)
        ? this.buttons(seen, slugs)
            .filter((b) => b.type === "custom")
            .map((b) => b.label)
        : [];
    const hint =
      st.said ||
      (!st.shown
        ? "Your server took it back. Play it again."
        : waits.length
          ? "Your server is waiting for an answer. Press " + waits.join(" or ") + " on the card."
          : this.playing
            ? "Your server is sending."
            : seen && job && this.over(seen)
              ? "The work is over. Play it again."
              : job
                ? "Your server can still change this card. Pick a step."
                : "One message, sent once. Add a step to change it later.");
    const num = (n) => n.toLocaleString("en-US");
    const out = {
      root: this.root,
      one: this.one,
      two: this.two,
      three: this.three,
      both,
      single: !both,
      wide,
      flow: wide ? "grid" : "flex",
      stick: both ? "static" : "sticky",
      stageBleed: both ? "0" : "0 -24px",
      stagePad: both ? "0" : "10px 24px",
      playFlex: both ? "0 0 auto" : "1 0 100%",
      events: EVENTS.map(([key, label, icon], i) => ({
        label,
        icon,
        art: !!icon,
        on: i === st.pick,
        bg: i === st.pick ? "#14171c" : "#ffffff",
        fg: i === st.pick ? "#ffffff" : "#14171c",
        pick: () => this.event(i),
      })),
      eventWrap: both ? "wrap" : "nowrap",
      bleed: both ? "0" : "-24px",
      bleedIn: both ? "4px 0" : "4px 24px",
      steps: steps.map((x, i) => {
        const on = x.id === s.id,
          live = x.id === st.seen && st.shown;
        return {
          n: i + 1,
          label: x.name.trim() || "Step " + (i + 1),
          on,
          joined: i > 0,
          bg: on ? "#2b3a50" : "transparent",
          fg: on ? "#ffffff" : "#c3c9d3",
          lamp: live ? "#34d17a" : "#4c5462",
          pick: () => this.choose(x.id),
        };
      }),
      canAdd: steps.length < 6,
      add: this.add,
      play: this.start,
      playLabel: many ? "Play it" : "Send it",
      take: () => this.gone(),
      canTake: job && st.shown && !(seen && this.over(seen)),
      here: () => {
        this.halt();
        this.playing = false;
        const show = steps.map((x) => [this.doc(x, slugs), this.line(x, slugs)]);
        this.fire({ items: [{ doc: show[0][0], code: show[0][1], chain: show.slice(1) }] });
      },
      hint,
      doc: { ...doc, appearance: { ...doc.appearance, position: l.position } },
      pocket: { ...doc, appearance: { ...doc.appearance, position: "top-center" } },
      middle: { ...doc, appearance: { ...doc.appearance, position: "middle-center" } },
      quick: st.quick,
      act: this.act,
      seen: st.shown ? 1 : 0,
      vis: st.shown ? "visible" : "hidden",
      lift: st.shown ? "none" : "translateY(-14px) scale(0.97)",
      clock: "9:41",
      many,
      stepName: s.name,
      setName: type("name"),
      drop: this.drop,
      heading: many ? "Step " + (steps.indexOf(s) + 1) : "Your message",
      reset: () => this.event(st.pick),
      tabs: ["Words", "Buttons", "Look", "Timing"].map((label) => ({
        label,
        on: st.tab === label,
        fg: st.tab === label ? "#14171c" : "#5a606b",
        line: st.tab === label ? "inset 0 -2px #14171c" : "none",
        pick: () => this.setState({ tab: label }),
      })),
      isWords: st.tab === "Words",
      isButtons: st.tab === "Buttons",
      isLook: st.tab === "Look",
      isTiming: st.tab === "Timing",
      kinds: Object.entries(SIGNS).map(([id, label]) => ({ id, label, on: s.type === id })),
      setKind: (e) => {
        const type = e.target.value;
        this.edit(() => ({ type }), false);
      },
      shapes: [
        ["simple", "Simple"],
        ["photo", "Big photo"],
        ["number", "Big number"],
        ["columns", "Columns"],
      ].map(([id, label]) => ({ id, label, on: s.layout === id })),
      setShape: (e) => {
        const layout = e.target.value;
        this.edit(
          (x) => ({
            layout,
            ...(layout === "columns" &&
              !x.cols.some(([a]) => a) && {
                cols: [
                  ["From", "9:40"],
                  ["To", "10:35"],
                  ["Seat", "14A"],
                ],
              }),
          }),
          false,
        );
      },
      hasPics: ["simple", "photo"].includes(s.layout),
      pics: PICS.map(([id, label]) => ({
        label,
        on: s.pic === id,
        ring: s.pic === id ? "0 0 0 2px #14171c" : "none",
        none: id === "none",
        icon: { sign: { success: "ok", error: "stop", warning: "warn", info: "info" }[s.type] }[id] ?? id,
        own: !["none", "vase", "spinner"].includes(id),
        vase: id === "vase",
        spin: id === "spinner",
        pick: () => this.edit(() => ({ pic: id }), false),
      })),
      isPhoto: s.layout === "photo",
      photos: [
        ["river", "The river"],
        ["map", "A map"],
        ["vase", "A vase"],
      ].map(([id, label]) => seg(s.photo === id, label, () => this.edit(() => ({ photo: id }), false))),
      hasText: s.layout !== "columns",
      isColumns: s.layout === "columns",
      cells: s.cols.flatMap((p, i) =>
        [0, 1].map((j) => ({
          value: p[j],
          label: (j ? "Value " : "Name ") + (i + 1),
          order: j * 3 + i,
          weight: j ? 600 : 400,
          set: (e) => {
            const v = e.target.value;
            this.edit((x) => ({ cols: x.cols.map((q, k) => (k === i ? q.map((t, m) => (m === j ? v : t)) : q)) }));
          },
        })),
      ),
      title: s.title,
      setTitle: type("title"),
      text: s.text,
      setText: type("text"),
      titleLabel: s.layout === "number" ? "Number" : "Title",
      hasBadge: s.layout !== "columns",
      badge: s.badge,
      setBadge: type("badge"),
      bar: s.bar !== null,
      noBar: s.bar === null,
      barValue: s.bar ?? 0,
      setBar: (e) => {
        const bar = +e.target.value;
        this.edit(() => ({ bar }));
      },
      barOn: () => this.edit((x) => ({ bar: x.bar === null ? 40 : null }), false),
      barBg: s.bar === null ? "#b4bac5" : "#1fa855",
      barX: s.bar === null ? "none" : "translateX(18px)",
      barMark: s.bar === null ? "false" : "true",
      count: s.count,
      setCount: type("count"),
      details: s.details,
      setDetails: type("details"),
      buttons: s.buttons.map((b, i) => {
        const put = (c) => (x) => ({ buttons: x.buttons.map((y, k) => (k === i ? { ...y, ...c } : y)) });
        return {
          label: b.label,
          set: (e) => this.edit(put({ label: e.target.value })),
          choices: [
            ["stay", "Tell my server"],
            ...steps
              .filter((x) => x !== s)
              .map((x) => ["go:" + x.id, "Tell my server, go to " + (x.name.trim() || "the other step")]),
            ["gone", "Tell my server, take it back"],
            ["copy", "Copy a text"],
            ["link", "Open a page"],
            ["close", "Just close it"],
          ].map(([id, label]) => ({ id, label, on: b.does === id })),
          pick: (e) => {
            const does = e.target.value;
            this.edit(
              put({ does, value: does === "link" ? "/orders" : does === "copy" ? "https://pottersrow.example" : "" }),
              false,
            );
          },
          needs: ["copy", "link"].includes(b.does),
          value: b.value,
          setValue: (e) => this.edit(put({ value: e.target.value })),
          valueLabel: b.does === "copy" ? "Text to copy" : "Page to open",
          name: "Button " + (i + 1),
          out: () => this.edit((x) => ({ buttons: x.buttons.filter((_, k) => k !== i) }), false),
        };
      }),
      canButton: s.buttons.length < 3,
      addButton: () =>
        this.edit((x) => ({ buttons: [...x.buttons, tell(["Yes", "No", "Later"][x.buttons.length])] }), false),
      noButtons: !s.buttons.length,
      skins: [
        ...Object.entries(SKINS).map(([id, k]) => ({
          id,
          bg: k.background ?? (k.theme === "dark" ? "#20242c" : "#ffffff"),
          fg: k.foreground ?? (k.theme === "dark" ? "#ffffff" : "#14171c"),
        })),
      ].map((k) => ({
        ...k,
        on: l.skin === k.id,
        ring: l.skin === k.id ? "0 0 0 2px #f5f5f7, 0 0 0 4px #14171c" : "inset 0 0 0 1px rgba(16,24,40,0.16)",
        pick: () => this.dress({ skin: k.id }),
      })),
      brand: l.brand,
      setBrand: (e) => this.dress({ skin: "Yours", brand: e.target.value }, true),
      brandRing: l.skin === "Yours" ? "0 0 0 2px #f5f5f7, 0 0 0 4px #14171c" : "inset 0 0 0 1px rgba(16,24,40,0.16)",
      radius: l.radius,
      setRadius: (e) => this.dress({ radius: +e.target.value }, true),
      fonts: [
        ["system", "Modern"],
        ["serif", "Serif"],
        ["mono", "Mono"],
        ["rounded", "Round"],
      ].map(([id, label]) => seg(l.font === id, label, () => this.dress({ font: id }))),
      places: PLACES.map((id) => ({
        label: id[0].toUpperCase() + id.slice(1).replace("-", " "),
        on: l.position === id,
        bg: l.position === id ? "#14171c" : "#c3c9d3",
        v: id.startsWith("top") ? "flex-start" : "flex-end",
        h: { left: "flex-start", center: "center", right: "flex-end" }[id.split("-")[1]],
        pick: () => this.dress({ position: id }),
      })),
      stays: [
        [4000, "4 s"],
        [8000, "8 s"],
        [15000, "15 s"],
        [0, "Until closed"],
      ].map(([v, label]) => seg(s.stay === v, label, () => this.edit(() => ({ stay: v }), false))),
      switches: [
        ...(s.stay
          ? [["Show the time left around the edge", s.ring, () => this.edit((x) => ({ ring: !x.ring }), false)]]
          : []),
        ["Add a close button", s.shut, () => this.edit((x) => ({ shut: !x.shut }), false)],
        ...(many && s !== steps[0]
          ? [["The work ends here", this.over(s), () => this.edit((x) => ({ end: !x.end }), false), this.asks(s)]]
          : []),
      ].map(([label, on, flip, off]) => ({
        label,
        on: on ? "true" : "false",
        off: !!off,
        flip,
        bg: on ? "#1fa855" : "#b4bac5",
        x: on ? "translateX(18px)" : "none",
      })),
      endNote: many && s.end && this.asks(s) ? "This step asks something, so the work can’t end here." : "",
      where: { server: "On your server", page: "In your page", ai: "For your coding assistant" }[home],
      lamp: { server: "#1fa855", page: "#1f7cf0", ai: "#8a919d" }[home],
      lights: both ? "flex" : "none",
      files: files.map(([label], i) => ({
        label,
        on: i === at,
        fg: i === at ? "#ffffff" : "#aeb5c1",
        line: i === at ? "inset 0 -2px #7ab8ff" : "none",
        pick: () => this.setState({ file: i }),
      })),
      code: home === "ai" ? [{ text: source, color: "#dfe3ea" }] : this.paint(source),
      copyLabel: st.copied ? "Copied" : "Copy",
      copy: () => {
        navigator.clipboard?.writeText(source).catch(() => {});
        clearTimeout(this.timer);
        this.setState({ copied: true });
        this.timer = setTimeout(() => this.setState({ copied: false }), 1500);
      },
      room: job
        ? num(steps.length) +
          (many ? " steps in one file. " : " step in one file. ") +
          "It travels over an open connection, so it can keep changing."
        : !job && this.heavy(this.doc(s, slugs))
          ? "It’s too big for a cookie, so it stays on your server as a template."
          : this.plain(s)
            ? "One line is enough. It travels in a signed cookie to the next page."
            : "It fits in a signed cookie and shows on the next page.",
      shot: st.shot,
      dockHere: this.moor,
      dock: this.dock,
    };
    return out;
  }
  render() {
    const v = this.renderVals();
    return (
      <div
        style={{
          width: "100%",
          background: "#f5f5f7",
          color: "#14171c",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
          fontSize: "17px",
          lineHeight: "1.55",
          letterSpacing: "-0.008em",
          overflowX: "clip",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            maxWidth: "1312px",
            margin: "0 auto",
            padding: "14px 24px",
            boxSizing: "border-box",
            fontSize: "16px",
            fontWeight: "500",
          }}
        >
          <a
            href={asset("/index.html")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              minHeight: "44px",
              color: "#14171c",
              fontWeight: "600",
              whiteSpace: "nowrap",
              textDecoration: "none",
            }}
          >
            <svg aria-hidden="true" width="27" height="27" viewBox="0 0 27 27">
              <rect x="6.500" y="2.500" width="14" height="8" rx="3" fill="#14171c" opacity="0.25" />
              <rect x="4" y="6.500" width="19" height="10" rx="3.500" fill="#14171c" opacity="0.5" />
              <rect x="1" y="11.500" width="25" height="13" rx="4.500" fill="#14171c" />
              <path d="M6 18h6.500" stroke="#ffffff" strokeWidth="1.800" strokeLinecap="round" />
              <path d="M16 16v4" stroke="#ffffff" strokeWidth="1.200" opacity="0.6" />
              <path d="M19 18h2.500" stroke="#ffffff" strokeWidth="1.800" strokeLinecap="round" />
            </svg>
            Sonner SSR
          </a>
          <nav aria-label="Main" style={{ display: "flex", gap: "clamp(13px, 2.4vw, 32px)" }}>
            <a
              href={asset("/docs/index.html")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                color: "#5a606b",
                textDecoration: "none",
              }}
            >
              Docs
            </a>
            <a
              href={asset("/playground.html")}
              aria-current="page"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                color: "#14171c",
                textDecoration: "none",
              }}
            >
              Playground
            </a>
            <a
              href="https://github.com/tonysantana1492/sonner-ssr"
              className="wide-only"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                color: "#5a606b",
                textDecoration: "none",
              }}
            >
              GitHub
            </a>
          </nav>
        </header>
        <main
          id="main"
          ref={v.root}
          style={{
            maxWidth: "1312px",
            margin: "0 auto",
            paddingLeft: "24px",
            paddingRight: "24px",
            boxSizing: "border-box",
            paddingTop: "6px",
            paddingBottom: "90px",
          }}
        >
          <div
            style={{
              display: `${v.flow}`,
              flexDirection: "column",
              gridTemplate:
                "'events events' auto 'panel track' auto 'panel stage' auto 'panel hint' 1fr / 392px minmax(0, 1fr)",
              gap: "14px 40px",
            }}
          >
            <div style={{ gridArea: "events", order: "1", minWidth: "0" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  gap: "12px 40px",
                  marginBottom: "16px",
                }}
              >
                <h1
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(38px, 4.2vw, 56px)",
                    lineHeight: "1.02",
                    fontWeight: "500",
                    letterSpacing: "-0.045em",
                  }}
                >
                  You are the server
                </h1>
                <p style={{ maxWidth: "560px", margin: "0", fontSize: "18px", lineHeight: "1.45", color: "#4b515c" }}>
                  Pick something that happens. Send it, change it while it’s on the screen, and copy the code.
                </p>
              </div>
              <div
                role="group"
                aria-label="What happens on your server"
                style={{
                  display: "flex",
                  flexWrap: `${v.eventWrap}`,
                  gap: "6px",
                  margin: `0 ${v.bleed}`,
                  padding: `${v.bleedIn}`,
                  overflowX: "auto",
                }}
              >
                {v.events.map((e, eKey) => (
                  <Fragment key={eKey}>
                    <button
                      type="button"
                      onClick={e.pick}
                      aria-pressed={e.on}
                      style={{
                        flex: "none",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        minHeight: "44px",
                        padding: "0 13px 0 10px",
                        border: "0",
                        borderRadius: "22px",
                        background: `${e.bg}`,
                        boxShadow: "0 0 0 0.5px rgba(16,24,40,0.2), 0 2px 6px -2px rgba(16,24,40,0.12)",
                        color: `${e.fg}`,
                        font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        whiteSpace: "nowrap",
                        cursor: "pointer",
                        transition: "background-color 220ms, color 220ms",
                      }}
                    >
                      {e.art ? (
                        <>
                          <span style={{ flex: "none", width: "24px", height: "24px" }}>
                            <Icon kind={e.icon} flat={true} />
                          </span>
                        </>
                      ) : null}
                      {e.label}
                    </button>
                  </Fragment>
                ))}
              </div>
            </div>
            <div style={{ gridArea: "panel", order: "5", minWidth: "0" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  minHeight: "56px",
                }}
              >
                <h2 style={{ margin: "0", fontSize: "20px", fontWeight: "600", letterSpacing: "-0.015em" }}>
                  {v.heading}
                </h2>
                <div style={{ display: "flex", gap: "18px" }}>
                  {v.many ? (
                    <>
                      <button
                        type="button"
                        onClick={v.drop}
                        style={{
                          minHeight: "44px",
                          padding: "0",
                          border: "0",
                          background: "transparent",
                          color: "#0a5fdc",
                          font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          cursor: "pointer",
                          fontSize: "15px",
                        }}
                      >
                        Remove
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={v.reset}
                    style={{
                      minHeight: "44px",
                      padding: "0",
                      border: "0",
                      background: "transparent",
                      color: "#0a5fdc",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                      fontSize: "15px",
                    }}
                  >
                    Start over
                  </button>
                </div>
              </div>
              {v.many ? (
                <>
                  <div style={{ marginBottom: "8px" }}>
                    <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                      Name, only for your code
                      <input
                        type="text"
                        value={v.stepName}
                        onChange={v.setName}
                        placeholder=""
                        maxLength="30"
                        style={{
                          boxSizing: "border-box",
                          width: "100%",
                          height: "44px",
                          marginTop: "5px",
                          padding: "0 13px",
                          border: "1px solid #cfd4dc",
                          borderRadius: "11px",
                          background: "#ffffff",
                          color: "#14171c",
                          font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        }}
                      />
                    </label>
                  </div>
                </>
              ) : null}
              <div
                role="group"
                aria-label="What to change"
                style={{ display: "flex", gap: "20px", marginBottom: "16px", borderBottom: "1px solid #cfd4dc" }}
              >
                {v.tabs.map((t, tKey) => (
                  <Fragment key={tKey}>
                    <button
                      type="button"
                      onClick={t.pick}
                      aria-pressed={t.on}
                      style={{
                        minHeight: "46px",
                        padding: "0",
                        border: "0",
                        background: "transparent",
                        color: `${t.fg}`,
                        boxShadow: `${t.line}`,
                        font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        cursor: "pointer",
                      }}
                    >
                      {t.label}
                    </button>
                  </Fragment>
                ))}
              </div>
              {v.isWords ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "13px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                      <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                        Kind of news
                        <select
                          value={v.kinds.find((o) => o.on)?.id}
                          onChange={v.setKind}
                          style={{
                            boxSizing: "border-box",
                            width: "100%",
                            height: "44px",
                            marginTop: "5px",
                            padding: "0 13px",
                            border: "1px solid #cfd4dc",
                            borderRadius: "11px",
                            color: "#14171c",
                            font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            background:
                              "#ffffff url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22none%22 stroke=%22%235a606b%22 stroke-width=%221.7%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M5.5 8l4.5 4.5L14.5 8%22/%3E%3C/svg%3E') no-repeat right 11px center / 17px",
                            appearance: "none",
                            WebkitAppearance: "none",
                            paddingRight: "34px",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {v.kinds.map((o, oKey) => (
                            <Fragment key={oKey}>
                              <option value={o.id}>{o.label}</option>
                            </Fragment>
                          ))}
                        </select>
                      </label>
                      <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                        Layout
                        <select
                          value={v.shapes.find((o) => o.on)?.id}
                          onChange={v.setShape}
                          style={{
                            boxSizing: "border-box",
                            width: "100%",
                            height: "44px",
                            marginTop: "5px",
                            padding: "0 13px",
                            border: "1px solid #cfd4dc",
                            borderRadius: "11px",
                            color: "#14171c",
                            font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            background:
                              "#ffffff url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22none%22 stroke=%22%235a606b%22 stroke-width=%221.7%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M5.5 8l4.5 4.5L14.5 8%22/%3E%3C/svg%3E') no-repeat right 11px center / 17px",
                            appearance: "none",
                            WebkitAppearance: "none",
                            paddingRight: "34px",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {v.shapes.map((o, oKey) => (
                            <Fragment key={oKey}>
                              <option value={o.id}>{o.label}</option>
                            </Fragment>
                          ))}
                        </select>
                      </label>
                    </div>
                    {v.hasPics ? (
                      <>
                        <div role="group" aria-label="Picture">
                          <div style={{ fontSize: "15px", fontWeight: "500" }}>Picture</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 5px", margin: "4px -4px 0" }}>
                            {v.pics.map((p, pKey) => (
                              <Fragment key={pKey}>
                                <button
                                  type="button"
                                  onClick={p.pick}
                                  aria-label={p.label}
                                  title={p.label}
                                  aria-pressed={p.on}
                                  style={{
                                    width: "44px",
                                    height: "44px",
                                    display: "grid",
                                    placeItems: "center",
                                    padding: "0",
                                    border: "0",
                                    borderRadius: "14px",
                                    background: "transparent",
                                    cursor: "pointer",
                                    boxShadow: `${p.ring}`,
                                  }}
                                >
                                  {p.own ? (
                                    <>
                                      <span style={{ width: "34px", height: "34px" }}>
                                        <Icon kind={p.icon} flat={true} />
                                      </span>
                                    </>
                                  ) : null}
                                  {p.none ? (
                                    <>
                                      <span style={{ display: "flex", color: "#5a606b" }}>
                                        <svg
                                          aria-hidden="true"
                                          width="26"
                                          height="26"
                                          viewBox="0 0 20 20"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="1.2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        >
                                          <path d="M10 3.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM5.500 14.500l9-9" />
                                        </svg>
                                      </span>
                                    </>
                                  ) : null}
                                  {p.vase ? (
                                    <>
                                      <img
                                        src={asset("/img/vase.webp")}
                                        alt=""
                                        style={{
                                          width: "34px",
                                          height: "34px",
                                          borderRadius: "8px",
                                          objectFit: "cover",
                                        }}
                                      />
                                    </>
                                  ) : null}
                                  {p.spin ? (
                                    <>
                                      <svg
                                        aria-hidden="true"
                                        width="28"
                                        height="28"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        strokeWidth="2.400"
                                      >
                                        <circle cx="12" cy="12" r="9" stroke="#c3c9d3" />
                                        <path d="M12 3a9 9 0 0 1 9 9" stroke="#1f7cf0" strokeLinecap="round" />
                                      </svg>
                                    </>
                                  ) : null}
                                </button>
                              </Fragment>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : null}
                    {v.isPhoto ? (
                      <>
                        <div role="group" aria-label="Photo">
                          <div style={{ fontSize: "15px", fontWeight: "500" }}>Photo</div>
                          <div
                            style={{
                              display: "flex",
                              marginTop: "5px",
                              padding: "3px",
                              borderRadius: "12px",
                              background: "#e3e5ea",
                            }}
                          >
                            {v.photos.map((m, mKey) => (
                              <Fragment key={mKey}>
                                <button
                                  type="button"
                                  onClick={m.pick}
                                  aria-pressed={m.on}
                                  style={{
                                    flex: "1 1 auto",
                                    minHeight: "44px",
                                    padding: "0 7px",
                                    border: "0",
                                    borderRadius: "10px",
                                    background: `${m.bg}`,
                                    boxShadow: `${m.lift}`,
                                    color: "#14171c",
                                    font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                    cursor: "pointer",
                                  }}
                                >
                                  {m.label}
                                </button>
                              </Fragment>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : null}
                    <div>
                      <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                        {v.titleLabel}
                        <input
                          type="text"
                          value={v.title}
                          onChange={v.setTitle}
                          placeholder="What happened"
                          maxLength="80"
                          style={{
                            boxSizing: "border-box",
                            width: "100%",
                            height: "44px",
                            marginTop: "5px",
                            padding: "0 13px",
                            border: "1px solid #cfd4dc",
                            borderRadius: "11px",
                            background: "#ffffff",
                            color: "#14171c",
                            font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          }}
                        />
                      </label>
                    </div>
                    {v.hasText ? (
                      <>
                        <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                          Message
                          <input
                            type="text"
                            value={v.text}
                            onChange={v.setText}
                            placeholder="Add a line, or leave it empty"
                            maxLength="160"
                            style={{
                              boxSizing: "border-box",
                              width: "100%",
                              height: "44px",
                              marginTop: "5px",
                              padding: "0 13px",
                              border: "1px solid #cfd4dc",
                              borderRadius: "11px",
                              background: "#ffffff",
                              color: "#14171c",
                              font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            }}
                          />
                        </label>
                      </>
                    ) : null}
                    {v.isColumns ? (
                      <>
                        <div
                          role="group"
                          aria-label="Columns"
                          style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "2px 8px" }}
                        >
                          {v.cells.map((c, cKey) => (
                            <Fragment key={cKey}>
                              <input
                                type="text"
                                aria-label={c.label}
                                value={c.value}
                                onChange={c.set}
                                maxLength="14"
                                style={{
                                  boxSizing: "border-box",
                                  width: "100%",
                                  height: "44px",
                                  marginTop: "5px",
                                  padding: "0 13px",
                                  border: "1px solid #cfd4dc",
                                  borderRadius: "11px",
                                  background: "#ffffff",
                                  color: "#14171c",
                                  font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                  order: `${c.order}`,
                                  fontWeight: `${c.weight}`,
                                }}
                              />
                            </Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                    <div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={v.barMark}
                        onClick={v.barOn}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "14px",
                          width: "100%",
                          minHeight: "44px",
                          padding: "0",
                          border: "0",
                          background: "transparent",
                          color: "#14171c",
                          font: "500 15px/1.35 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <span>Progress bar</span>
                        <span
                          aria-hidden="true"
                          style={{
                            flex: "none",
                            width: "44px",
                            height: "26px",
                            padding: "2px",
                            boxSizing: "border-box",
                            borderRadius: "13px",
                            background: `${v.barBg}`,
                            transition: "background-color 220ms",
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              width: "22px",
                              height: "22px",
                              borderRadius: "50%",
                              background: "#ffffff",
                              boxShadow: "0 1px 3px rgba(16,24,40,0.3)",
                              transform: `${v.barX}`,
                              transition: "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
                            }}
                          />
                        </span>
                      </button>
                      {v.bar ? (
                        <>
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={v.barValue}
                              onChange={v.setBar}
                              aria-label="Progress"
                              style={{ flex: "1", minWidth: "0", height: "44px", accentColor: "#14171c" }}
                            />
                            <input
                              type="text"
                              aria-label="Text beside the bar"
                              value={v.count}
                              onChange={v.setCount}
                              placeholder="3 of 8"
                              maxLength="20"
                              style={{
                                boxSizing: "border-box",
                                height: "44px",
                                marginTop: "5px",
                                padding: "0 13px",
                                border: "1px solid #cfd4dc",
                                borderRadius: "11px",
                                background: "#ffffff",
                                color: "#14171c",
                                font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                width: "118px",
                                margin: "0",
                              }}
                            />
                          </div>
                        </>
                      ) : null}
                    </div>
                    {v.hasBadge ? (
                      <>
                        <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                          Label
                          <input
                            type="text"
                            value={v.badge}
                            onChange={v.setBadge}
                            placeholder="New, Express, 18% up"
                            maxLength="18"
                            style={{
                              boxSizing: "border-box",
                              width: "100%",
                              height: "44px",
                              marginTop: "5px",
                              padding: "0 13px",
                              border: "1px solid #cfd4dc",
                              borderRadius: "11px",
                              background: "#ffffff",
                              color: "#14171c",
                              font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            }}
                          />
                        </label>
                      </>
                    ) : null}
                    <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                      More details
                      <textarea
                        rows="2"
                        onChange={v.setDetails}
                        value={v.details}
                        maxLength="240"
                        placeholder="Hidden until people ask. One per line."
                        style={{
                          boxSizing: "border-box",
                          width: "100%",
                          marginTop: "5px",
                          border: "1px solid #cfd4dc",
                          borderRadius: "11px",
                          background: "#ffffff",
                          color: "#14171c",
                          font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          height: "70px",
                          padding: "9px 13px",
                          lineHeight: "1.4",
                          resize: "vertical",
                        }}
                      />
                    </label>
                  </div>
                </>
              ) : null}
              {v.isButtons ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {v.noButtons ? (
                      <>
                        <p style={{ margin: "0", color: "#4b515c", fontSize: "16px" }}>
                          Most messages need none. Add one when your server wants an answer.
                        </p>
                      </>
                    ) : null}
                    {v.buttons.map((b, bKey) => (
                      <Fragment key={bKey}>
                        <div
                          role="group"
                          aria-label={b.name}
                          style={{ paddingBottom: "16px", borderBottom: "1px solid #dadde3" }}
                        >
                          <div style={{ display: "flex", alignItems: "flex-end", gap: "8px" }}>
                            <label
                              style={{
                                display: "block",
                                minWidth: "0",
                                fontSize: "15px",
                                fontWeight: "500",
                                flex: "1",
                              }}
                            >
                              {b.name}
                              <input
                                type="text"
                                value={b.label}
                                onChange={b.set}
                                maxLength="22"
                                style={{
                                  boxSizing: "border-box",
                                  width: "100%",
                                  height: "44px",
                                  marginTop: "5px",
                                  padding: "0 13px",
                                  border: "1px solid #cfd4dc",
                                  borderRadius: "11px",
                                  background: "#ffffff",
                                  color: "#14171c",
                                  font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={b.out}
                              aria-label="Remove"
                              title="Remove"
                              style={{
                                flex: "none",
                                display: "grid",
                                placeItems: "center",
                                width: "44px",
                                height: "44px",
                                padding: "0",
                                border: "0",
                                background: "transparent",
                                color: "#5a606b",
                                cursor: "pointer",
                              }}
                            >
                              <svg
                                aria-hidden="true"
                                width="18"
                                height="18"
                                viewBox="0 0 20 20"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M6 6l8 8M14 6l-8 8" />
                              </svg>
                            </button>
                          </div>
                          <label
                            style={{
                              display: "block",
                              minWidth: "0",
                              fontSize: "15px",
                              fontWeight: "500",
                              marginTop: "10px",
                            }}
                          >
                            When pressed
                            <select
                              value={b.choices.find((o) => o.on)?.id}
                              onChange={b.pick}
                              style={{
                                boxSizing: "border-box",
                                width: "100%",
                                height: "44px",
                                marginTop: "5px",
                                padding: "0 13px",
                                border: "1px solid #cfd4dc",
                                borderRadius: "11px",
                                color: "#14171c",
                                font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                background:
                                  "#ffffff url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22none%22 stroke=%22%235a606b%22 stroke-width=%221.7%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M5.5 8l4.5 4.5L14.5 8%22/%3E%3C/svg%3E') no-repeat right 11px center / 17px",
                                appearance: "none",
                                WebkitAppearance: "none",
                                paddingRight: "34px",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {b.choices.map((o, oKey) => (
                                <Fragment key={oKey}>
                                  <option value={o.id}>{o.label}</option>
                                </Fragment>
                              ))}
                            </select>
                          </label>
                          {b.needs ? (
                            <>
                              <label
                                style={{
                                  display: "block",
                                  minWidth: "0",
                                  fontSize: "15px",
                                  fontWeight: "500",
                                  marginTop: "10px",
                                }}
                              >
                                {b.valueLabel}
                                <input
                                  type="text"
                                  value={b.value}
                                  onChange={b.setValue}
                                  maxLength="120"
                                  style={{
                                    boxSizing: "border-box",
                                    width: "100%",
                                    height: "44px",
                                    marginTop: "5px",
                                    padding: "0 13px",
                                    border: "1px solid #cfd4dc",
                                    borderRadius: "11px",
                                    background: "#ffffff",
                                    color: "#14171c",
                                    font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                  }}
                                />
                              </label>
                            </>
                          ) : null}
                        </div>
                      </Fragment>
                    ))}
                    {v.canButton ? (
                      <>
                        <button
                          type="button"
                          onClick={v.addButton}
                          style={{
                            minHeight: "44px",
                            padding: "0",
                            border: "0",
                            background: "transparent",
                            color: "#0a5fdc",
                            font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "7px",
                          }}
                        >
                          <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 20 20"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M10 4.500v11M4.500 10h11" />
                          </svg>
                          Add a button
                        </button>
                      </>
                    ) : null}
                  </div>
                </>
              ) : null}
              {v.isLook ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                    <div role="group" aria-label="Colours">
                      <div style={{ fontSize: "15px", fontWeight: "500" }}>Colours</div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                          gap: "10px",
                          marginTop: "8px",
                        }}
                      >
                        {v.skins.map((k, kKey) => (
                          <Fragment key={kKey}>
                            <button
                              type="button"
                              onClick={k.pick}
                              aria-pressed={k.on}
                              style={{
                                minHeight: "54px",
                                padding: "0",
                                border: "0",
                                borderRadius: "13px",
                                background: `${k.bg}`,
                                color: `${k.fg}`,
                                boxShadow: `${k.ring}`,
                                font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                cursor: "pointer",
                              }}
                            >
                              {k.id}
                            </button>
                          </Fragment>
                        ))}
                        <label
                          style={{
                            position: "relative",
                            gridColumn: "span 2",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            minHeight: "54px",
                            padding: "0 12px",
                            borderRadius: "13px",
                            background: "#ffffff",
                            boxShadow: `${v.brandRing}`,
                            fontSize: "15px",
                            fontWeight: "500",
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="color"
                            value={v.brand}
                            onChange={v.setBrand}
                            style={{
                              width: "32px",
                              height: "32px",
                              padding: "0",
                              border: "0",
                              background: "transparent",
                              cursor: "pointer",
                            }}
                          />
                          Your colour
                        </label>
                      </div>
                    </div>
                    <label style={{ display: "block", minWidth: "0", fontSize: "15px", fontWeight: "500" }}>
                      Corners
                      <input
                        type="range"
                        min="0"
                        max="36"
                        value={v.radius}
                        onChange={v.setRadius}
                        style={{ display: "block", width: "100%", height: "44px", margin: "0", accentColor: "#14171c" }}
                      />
                    </label>
                    <div role="group" aria-label="Letters">
                      <div style={{ fontSize: "15px", fontWeight: "500" }}>Letters</div>
                      <div
                        style={{
                          display: "flex",
                          marginTop: "5px",
                          padding: "3px",
                          borderRadius: "12px",
                          background: "#e3e5ea",
                        }}
                      >
                        {v.fonts.map((m, mKey) => (
                          <Fragment key={mKey}>
                            <button
                              type="button"
                              onClick={m.pick}
                              aria-pressed={m.on}
                              style={{
                                flex: "1 1 auto",
                                minHeight: "44px",
                                padding: "0 7px",
                                border: "0",
                                borderRadius: "10px",
                                background: `${m.bg}`,
                                boxShadow: `${m.lift}`,
                                color: "#14171c",
                                font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                cursor: "pointer",
                              }}
                            >
                              {m.label}
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    </div>
                    <div role="group" aria-label="Place on the page">
                      <div style={{ fontSize: "15px", fontWeight: "500" }}>Place on the page</div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3, 1fr)",
                          width: "100%",
                          marginTop: "8px",
                          padding: "5px",
                          boxSizing: "border-box",
                          borderRadius: "13px",
                          background: "#ffffff",
                          boxShadow: "inset 0 0 0 1px #cfd4dc",
                        }}
                      >
                        {v.places.map((p, pKey) => (
                          <Fragment key={pKey}>
                            <button
                              type="button"
                              onClick={p.pick}
                              aria-label={p.label}
                              title={p.label}
                              aria-pressed={p.on}
                              style={{
                                display: "flex",
                                alignItems: `${p.v}`,
                                justifyContent: `${p.h}`,
                                height: "48px",
                                padding: "7px",
                                border: "0",
                                background: "transparent",
                                cursor: "pointer",
                              }}
                            >
                              <span
                                style={{
                                  width: "58%",
                                  height: "13px",
                                  borderRadius: "5px",
                                  background: `${p.bg}`,
                                  transition: "background-color 220ms",
                                }}
                              />
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
              {v.isTiming ? (
                <>
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div role="group" aria-label="How long it stays">
                      <div style={{ fontSize: "15px", fontWeight: "500" }}>How long it stays</div>
                      <div
                        style={{
                          display: "flex",
                          marginTop: "5px",
                          padding: "3px",
                          borderRadius: "12px",
                          background: "#e3e5ea",
                        }}
                      >
                        {v.stays.map((m, mKey) => (
                          <Fragment key={mKey}>
                            <button
                              type="button"
                              onClick={m.pick}
                              aria-pressed={m.on}
                              style={{
                                flex: "1 1 auto",
                                minHeight: "44px",
                                padding: "0 7px",
                                border: "0",
                                borderRadius: "10px",
                                background: `${m.bg}`,
                                boxShadow: `${m.lift}`,
                                color: "#14171c",
                                font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                cursor: "pointer",
                              }}
                            >
                              {m.label}
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    </div>
                    <div>
                      {v.switches.map((w, wKey) => (
                        <Fragment key={wKey}>
                          <div style={{ borderBottom: "1px solid #dadde3", padding: "5px 0" }}>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={w.on}
                              onClick={w.flip}
                              disabled={w.off}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "14px",
                                width: "100%",
                                minHeight: "44px",
                                padding: "0",
                                border: "0",
                                background: "transparent",
                                color: "#14171c",
                                font: "500 15px/1.35 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                textAlign: "left",
                                cursor: "pointer",
                              }}
                            >
                              <span>{w.label}</span>
                              <span
                                aria-hidden="true"
                                style={{
                                  flex: "none",
                                  width: "44px",
                                  height: "26px",
                                  padding: "2px",
                                  boxSizing: "border-box",
                                  borderRadius: "13px",
                                  background: `${w.bg}`,
                                  transition: "background-color 220ms",
                                }}
                              >
                                <span
                                  style={{
                                    display: "block",
                                    width: "22px",
                                    height: "22px",
                                    borderRadius: "50%",
                                    background: "#ffffff",
                                    boxShadow: "0 1px 3px rgba(16,24,40,0.3)",
                                    transform: `${w.x}`,
                                    transition: "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
                                  }}
                                />
                              </span>
                            </button>
                          </div>
                        </Fragment>
                      ))}
                    </div>
                    <p style={{ margin: "0", color: "#4b515c", fontSize: "15px" }}>{v.endNote}</p>
                  </div>
                </>
              ) : null}
            </div>
            <div style={{ gridArea: "track", order: "2", minWidth: "0" }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "4px 10px",
                  padding: "6px 8px",
                  borderRadius: "17px",
                  background: "#171a20",
                  color: "#c3c9d3",
                  boxShadow: "inset 0 0 0 0.5px rgba(255,255,255,0.16), 0 18px 40px -22px rgba(16,24,40,0.6)",
                }}
              >
                <div ref={v.dockHere} style={{ flex: "1 0 100%", minWidth: "0", minHeight: "40px" }} />
                <div
                  role="group"
                  aria-label="Steps your server sends"
                  style={{ flex: "1 1 320px", minWidth: "0", display: "flex", alignItems: "center", overflowX: "auto" }}
                >
                  {v.steps.map((x, xKey) => (
                    <Fragment key={xKey}>
                      {x.joined ? (
                        <>
                          <span aria-hidden="true" style={{ flex: "0 0 14px", height: "1px", background: "#4c5462" }} />
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={x.pick}
                        aria-pressed={x.on}
                        style={{
                          flex: "none",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          minHeight: "44px",
                          padding: "0 12px",
                          border: "0",
                          borderRadius: "10px",
                          background: `${x.bg}`,
                          color: `${x.fg}`,
                          font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                          transition: "background-color 260ms, color 260ms",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            background: `${x.lamp}`,
                            transition: "background-color 260ms",
                          }}
                        />
                        {x.label}
                      </button>
                    </Fragment>
                  ))}
                  {v.canAdd ? (
                    <>
                      <button
                        type="button"
                        onClick={v.add}
                        style={{
                          flex: "none",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          minHeight: "44px",
                          marginLeft: "6px",
                          padding: "0 12px",
                          border: "0",
                          background: "transparent",
                          color: "#8fbcff",
                          font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                        }}
                      >
                        <svg
                          aria-hidden="true"
                          width="15"
                          height="15"
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M10 4.500v11M4.500 10h11" />
                        </svg>
                        Add a step
                      </button>
                    </>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={v.play}
                  style={{
                    flex: `${v.playFlex}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    minHeight: "44px",
                    padding: "0 20px",
                    border: "0",
                    borderRadius: "10px",
                    background: "#ffffff",
                    color: "#14171c",
                    font: "600 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M6 4.200v11.600c0 .8.900 1.300 1.600.8l8.300-5.800c.6-.4.6-1.200 0-1.600L7.600 3.400C6.900 2.900 6 3.400 6 4.200Z" />
                  </svg>
                  {v.playLabel}
                </button>
              </div>
            </div>
            <div
              style={{
                gridArea: "stage",
                order: "3",
                minWidth: "0",
                position: `${v.stick}`,
                top: "0",
                zIndex: "4",
                margin: `${v.stageBleed}`,
                padding: `${v.stagePad}`,
                boxSizing: "border-box",
                background: "#f5f5f7",
              }}
            >
              {v.both ? (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
                    <div
                      style={{
                        flex: "1 1 0",
                        minWidth: "0",
                        height: "470px",
                        display: "flex",
                        flexDirection: "column",
                        borderRadius: "12px",
                        background: "#ffffff",
                        overflow: "hidden",
                        boxShadow:
                          "0 0 0 0.5px rgba(16,24,40,0.22), 0 36px 80px -26px rgba(16,24,40,0.36), 0 10px 24px -10px rgba(16,24,40,0.16)",
                        fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        fontSize: "14px",
                        lineHeight: "1.4",
                        color: "#14171c",
                      }}
                    >
                      <div
                        style={{
                          flex: "none",
                          display: "flex",
                          alignItems: "flex-end",
                          height: "42px",
                          paddingLeft: "15px",
                          background: "#dfe3e9",
                        }}
                      >
                        <div style={{ alignSelf: "center" }}>
                          <span aria-hidden="true" style={{ display: "flex", gap: "8px" }}>
                            <span
                              style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }}
                            />
                            <span
                              style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }}
                            />
                            <span
                              style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }}
                            />
                          </span>
                        </div>
                        <div
                          style={{
                            position: "relative",
                            display: "flex",
                            alignItems: "center",
                            gap: "9px",
                            width: "216px",
                            height: "34px",
                            marginLeft: "22px",
                            padding: "0 11px",
                            boxSizing: "border-box",
                            borderRadius: "10px 10px 0 0",
                            background: "#ffffff",
                            fontSize: "12.5px",
                          }}
                        >
                          <svg
                            aria-hidden="true"
                            width="10"
                            height="10"
                            viewBox="0 0 10 10"
                            style={{ position: "absolute", left: "-10px", bottom: "0" }}
                          >
                            <path d="M10 0v10H0C5.500 10 10 5.500 10 0Z" fill="#ffffff" />
                          </svg>
                          <svg
                            aria-hidden="true"
                            width="10"
                            height="10"
                            viewBox="0 0 10 10"
                            style={{ position: "absolute", right: "-10px", bottom: "0" }}
                          >
                            <path d="M0 0v10h10C4.500 10 0 5.500 0 0Z" fill="#ffffff" />
                          </svg>
                          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
                            <rect width="16" height="16" rx="4" fill="#b7492b" />
                            <path
                              d="M5.500 3.500h5l-.700 1.800c1.500 1 2.200 2.300 2.200 3.900 0 1.700-.9 3-2 3.800H6c-1.100-.8-2-2.100-2-3.800 0-1.600.7-2.900 2.200-3.900Z"
                              fill="#ffe9d2"
                            />
                          </svg>
                          <span
                            style={{
                              flex: "1",
                              minWidth: "0",
                              overflow: "hidden",
                              whiteSpace: "nowrap",
                              textOverflow: "ellipsis",
                            }}
                          >
                            Orders
                          </span>
                          <span aria-hidden="true" style={{ display: "flex", color: "#5b626d" }}>
                            <svg
                              aria-hidden="true"
                              width="13"
                              height="13"
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M6 6l8 8M14 6l-8 8" />
                            </svg>
                          </span>
                        </div>
                        <span aria-hidden="true" style={{ display: "flex", margin: "0 0 9px 19px", color: "#5b626d" }}>
                          <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 20 20"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M10 4.500v11M4.500 10h11" />
                          </svg>
                        </span>
                      </div>
                      <div
                        style={{
                          flex: "none",
                          display: "flex",
                          alignItems: "center",
                          gap: "13px",
                          height: "44px",
                          padding: "0 13px",
                          borderBottom: "1px solid #e4e7ec",
                          color: "#5b626d",
                        }}
                      >
                        <svg
                          aria-hidden="true"
                          width="18"
                          height="18"
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M16 10H4.500M9 5l-5 5 5 5" />
                        </svg>
                        <span style={{ display: "flex", opacity: "0.45" }}>
                          <svg
                            aria-hidden="true"
                            width="18"
                            height="18"
                            viewBox="0 0 20 20"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M4 10h11.500M11 5l5 5-5 5" />
                          </svg>
                        </span>
                        <svg
                          aria-hidden="true"
                          width="18"
                          height="18"
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M15.800 9.200A6 6 0 1 0 14.300 14M16 4.800v4.500h-4.500" />
                        </svg>
                        <div
                          style={{
                            flex: "1",
                            minWidth: "0",
                            display: "flex",
                            alignItems: "center",
                            gap: "9px",
                            height: "31px",
                            padding: "0 12px",
                            borderRadius: "16px",
                            background: "#eef1f5",
                            fontSize: "13.500px",
                            color: "#14171c",
                          }}
                        >
                          <span style={{ display: "flex", color: "#5b626d" }}>
                            <svg
                              aria-hidden="true"
                              width="15"
                              height="15"
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M3.500 6.500h5M13 6.500h3.500M3.500 13.500H7M11.500 13.500h5M12.800 6.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM11.300 13.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z" />
                            </svg>
                          </span>
                          <span
                            style={{
                              flex: "1",
                              minWidth: "0",
                              overflow: "hidden",
                              whiteSpace: "nowrap",
                              textOverflow: "ellipsis",
                            }}
                          >
                            pottersrow.example/orders
                          </span>
                          <span style={{ display: "flex", color: "#5b626d" }}>
                            <svg
                              aria-hidden="true"
                              width="16"
                              height="16"
                              viewBox="0 0 20 20"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M10 3.200l2.100 4.300 4.700.700-3.400 3.300.800 4.700L10 14l-4.200 2.200.800-4.700L3.200 8.200l4.700-.700Z" />
                            </svg>
                          </span>
                        </div>
                        <div style={{ width: "25px", height: "25px" }}>
                          <Icon kind="daniel" flat={true} />
                        </div>
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                          <circle cx="8" cy="3" r="1.500" />
                          <circle cx="8" cy="8" r="1.500" />
                          <circle cx="8" cy="13" r="1.500" />
                        </svg>
                      </div>
                      <div style={{ position: "relative", flex: "1", minHeight: "0", overflow: "hidden" }}>
                        <div style={{ padding: "20px 24px" }}>
                          <div style={{ display: "flex", gap: "22px", color: "#5b626d" }}>
                            <span style={{ fontWeight: "600", color: "#b7492b" }}>Potter’s Row</span>
                            <span style={{ color: "#14171c" }}>Orders</span>
                            <span>Products</span>
                          </div>
                          <div
                            style={{
                              margin: "20px 0 14px",
                              fontSize: "24px",
                              fontWeight: "600",
                              letterSpacing: "-0.02em",
                            }}
                          >
                            Orders
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "13px",
                              padding: "9px 0",
                              borderTop: "1px solid #eceef2",
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="40"
                              height="40"
                              viewBox="0 0 44 44"
                              style={{ flex: "none", borderRadius: "9px", background: "#f3efe9" }}
                            >
                              <path
                                d="M17 7h10l-1.500 5c5 3 7.500 7.500 7.500 13 0 6-3 10-6.500 12.500h-9C14 35 11 31 11 25c0-5.500 2.500-10 7.500-13Z"
                                fill="#b7492b"
                              />
                              <path
                                d="M11.400 21.500h21.200c.4 1.700.5 3.400.300 5.200H11.100c-.2-1.800-.1-3.500.3-5.200Z"
                                fill="#f0c9a4"
                              />
                            </svg>
                            <span style={{ flex: "1", minWidth: "0" }}>
                              <span style={{ display: "block", fontWeight: "600" }}>Maya Chen</span>
                              <span style={{ display: "block", color: "#5b626d" }}>Tall terracotta vase</span>
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>$49.00</span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "13px",
                              padding: "9px 0",
                              borderTop: "1px solid #eceef2",
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="40"
                              height="40"
                              viewBox="0 0 44 44"
                              style={{ flex: "none", borderRadius: "9px", background: "#f3efe9" }}
                            >
                              <path
                                d="M31 16h3.500a5.500 5.500 0 0 1 0 14H31"
                                fill="none"
                                stroke="#3c6e71"
                                strokeWidth="3"
                              />
                              <path d="M10 12h22v18c0 4-3 7-7 7h-8c-4 0-7-3-7-7Z" fill="#3c6e71" />
                              <path d="M10 12h22v5.500H10Z" fill="#dfeae6" />
                            </svg>
                            <span style={{ flex: "1", minWidth: "0" }}>
                              <span style={{ display: "block", fontWeight: "600" }}>Leo Martin</span>
                              <span style={{ display: "block", color: "#5b626d" }}>Two sea-green mugs</span>
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>$38.00</span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "13px",
                              padding: "9px 0",
                              borderTop: "1px solid #eceef2",
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="40"
                              height="40"
                              viewBox="0 0 44 44"
                              style={{ flex: "none", borderRadius: "9px", background: "#f3efe9" }}
                            >
                              <path d="M6 18h32c0 9-5 15-11 17.500h-10C11 33 6 27 6 18Z" fill="#d79a3a" />
                              <path d="M6 18h32c0 1.500-.1 2.800-.4 4H6.400c-.3-1.200-.4-2.500-.4-4Z" fill="#8a5518" />
                            </svg>
                            <span style={{ flex: "1", minWidth: "0" }}>
                              <span style={{ display: "block", fontWeight: "600" }}>Ana Ferreira</span>
                              <span style={{ display: "block", color: "#5b626d" }}>Honey serving bowl</span>
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>$64.00</span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "13px",
                              padding: "9px 0",
                              borderTop: "1px solid #eceef2",
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="40"
                              height="40"
                              viewBox="0 0 44 44"
                              style={{ flex: "none", borderRadius: "9px", background: "#f3efe9" }}
                            >
                              <circle cx="22" cy="22" r="16" fill="#51658c" />
                              <circle cx="22" cy="22" r="10.500" fill="#8ea1c4" />
                              <circle cx="22" cy="22" r="9" fill="#51658c" />
                            </svg>
                            <span style={{ flex: "1", minWidth: "0" }}>
                              <span style={{ display: "block", fontWeight: "600" }}>Tom Okafor</span>
                              <span style={{ display: "block", color: "#5b626d" }}>Dinner plates, set of four</span>
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>$92.00</span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "13px",
                              padding: "9px 0",
                              borderTop: "1px solid #eceef2",
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="40"
                              height="40"
                              viewBox="0 0 44 44"
                              style={{ flex: "none", borderRadius: "9px", background: "#f3efe9" }}
                            >
                              <path
                                d="M17 7h10l-1.500 5c5 3 7.500 7.500 7.500 13 0 6-3 10-6.500 12.500h-9C14 35 11 31 11 25c0-5.500 2.500-10 7.500-13Z"
                                fill="#b7492b"
                              />
                              <path
                                d="M11.400 21.500h21.200c.4 1.700.5 3.400.300 5.200H11.100c-.2-1.800-.1-3.500.3-5.200Z"
                                fill="#f0c9a4"
                              />
                            </svg>
                            <span style={{ flex: "1", minWidth: "0" }}>
                              <span style={{ display: "block", fontWeight: "600" }}>Ines Moreau</span>
                              <span style={{ display: "block", color: "#5b626d" }}>Bud vase</span>
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>$24.00</span>
                          </div>
                        </div>
                        <div ref={v.one} style={{ position: "absolute", inset: "-6px", overflow: "hidden" }}>
                          <div
                            style={{
                              height: "100%",
                              opacity: `${v.seen}`,
                              transform: `${v.lift}`,
                              visibility: `${v.vis}`,
                              transition:
                                "opacity 340ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1), visibility 340ms",
                            }}
                          >
                            <Live
                              doc={v.doc}
                              quick={v.quick}
                              onAct={v.act}
                              style="display: block; width: 100%; height: 100%"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div
                      className="device"
                      style={{ position: "relative", width: "225px", height: "471.0px", flex: "none" }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          left: "-2.5px",
                          top: "84.0px",
                          width: "4px",
                          height: "18.0px",
                          borderRadius: "2px",
                          background: "#7d7a75",
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          left: "-2.5px",
                          top: "118.5px",
                          width: "4px",
                          height: "34.5px",
                          borderRadius: "2px",
                          background: "#7d7a75",
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          left: "-2.5px",
                          top: "160.5px",
                          width: "4px",
                          height: "34.5px",
                          borderRadius: "2px",
                          background: "#7d7a75",
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          right: "-2.5px",
                          top: "133.5px",
                          width: "4px",
                          height: "55.5px",
                          borderRadius: "2px",
                          background: "#7d7a75",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          inset: "0",
                          borderRadius: "39.0px",
                          background:
                            "linear-gradient(100deg, #8c8983 0%, #d8d5ce 4%, #a19e97 9%, #b4b1aa 50%, #a19e97 91%, #dcd9d2 96%, #85827c 100%)",
                          boxShadow:
                            "0 0 0 0.5px rgba(0,0,0,0.35), 0 40px 80px -24px rgba(16,24,40,0.42), 0 12px 26px -8px rgba(16,24,40,0.22)",
                        }}
                      />
                      <div
                        style={{ position: "absolute", inset: "2.5px", borderRadius: "36.8px", background: "#050608" }}
                      />
                      <div
                        className="wall-w3"
                        style={{
                          position: "absolute",
                          inset: "7.5px",
                          borderRadius: "31.9px",
                          overflow: "hidden",
                          color: "#ffffff",
                          fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        }}
                      >
                        <div
                          style={{
                            position: "absolute",
                            left: "18.0px",
                            right: "16.5px",
                            top: "9.8px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            fontSize: "10.1px",
                            fontWeight: "600",
                          }}
                        >
                          <span>{v.clock}</span>
                          <svg aria-hidden="true" width="43.5" height="9.0" viewBox="0 0 58 12" fill="#ffffff">
                            <rect x="0" y="7.500" width="2.800" height="4" rx="0.800" />
                            <rect x="4.300" y="5.500" width="2.800" height="6" rx="0.800" />
                            <rect x="8.600" y="3" width="2.800" height="8.500" rx="0.800" />
                            <rect x="12.900" y="0.500" width="2.800" height="11" rx="0.800" />
                            <path d="M26 2.200c2.200 0 4.200.800 5.700 2.300l1.200-1.300A9.900 9.900 0 0 0 26 .400a9.900 9.900 0 0 0-6.900 2.800l1.200 1.300A8.100 8.100 0 0 1 26 2.200Zm0 3.700c1.200 0 2.300.500 3.100 1.200l1.200-1.300A6.300 6.300 0 0 0 26 4.100c-1.700 0-3.200.6-4.300 1.700l1.200 1.300A4.500 4.500 0 0 1 26 5.900Zm0 3.500L28 7.900a2.900 2.900 0 0 0-4 0l2 3.400Z" />
                            <rect
                              x="36.500"
                              y="0.800"
                              width="18"
                              height="10"
                              rx="3"
                              fill="none"
                              stroke="#ffffff"
                              strokeOpacity="0.5"
                            />
                            <rect x="38" y="2.300" width="13" height="7" rx="1.700" />
                            <path d="M56 4v3.600c.9-.300 1.500-1 1.500-1.800S56.900 4.300 56 4Z" opacity="0.5" />
                          </svg>
                        </div>
                        <div
                          aria-hidden="true"
                          style={{
                            position: "absolute",
                            left: "50%",
                            top: "6.8px",
                            width: "63.0px",
                            height: "18.8px",
                            marginLeft: "-31.5px",
                            borderRadius: "10.5px",
                            background: "#000000",
                          }}
                        />
                        <div
                          style={{ position: "absolute", left: "0", right: "0", top: "42.0px", textAlign: "center" }}
                        >
                          <div style={{ fontSize: "12.0px", fontWeight: "600" }}>Tuesday, December 22</div>
                          <div
                            style={{
                              marginTop: "-3.0px",
                              fontSize: "60.0px",
                              lineHeight: "1.1",
                              fontWeight: "600",
                              letterSpacing: "-0.03em",
                            }}
                          >
                            {v.clock}
                          </div>
                        </div>
                        <div style={{ position: "absolute", left: "6.0px", right: "6.0px", top: "147.0px" }}>
                          <div
                            style={{
                              position: "relative",
                              left: "-17.3px",
                              top: "-17.3px",
                              width: "323px",
                              transform: "scale(0.72)",
                              transformOrigin: "0 0",
                            }}
                          >
                            <div ref={v.two} style={{}}>
                              <div
                                style={{
                                  height: "100%",
                                  opacity: `${v.seen}`,
                                  transform: `${v.lift}`,
                                  visibility: `${v.vis}`,
                                  transition:
                                    "opacity 340ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1), visibility 340ms",
                                }}
                              >
                                <Live
                                  doc={v.pocket}
                                  quick={v.quick}
                                  onAct={v.act}
                                  style="display: block; width: 100%; height: 100%"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                        <div
                          aria-hidden="true"
                          style={{
                            position: "absolute",
                            left: "25.5px",
                            right: "25.5px",
                            bottom: "25.5px",
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
                          <span
                            style={{
                              width: "31.5px",
                              height: "31.5px",
                              borderRadius: "50%",
                              display: "grid",
                              placeItems: "center",
                              background: "rgba(20,16,14,0.42)",
                            }}
                          >
                            <svg width="15.0" height="15.0" viewBox="0 0 20 20" fill="#ffffff">
                              <path d="M6.300 2h7.400v2.200l-1.900 3.200v9.300c0 .7-.6 1.300-1.300 1.300h-1c-.7 0-1.300-.6-1.300-1.300V7.400L6.300 4.200Z" />
                            </svg>
                          </span>
                          <span
                            style={{
                              width: "31.5px",
                              height: "31.5px",
                              borderRadius: "50%",
                              display: "grid",
                              placeItems: "center",
                              background: "rgba(20,16,14,0.42)",
                            }}
                          >
                            <svg width="15.8" height="15.8" viewBox="0 0 20 20" fill="#ffffff" fillRule="evenodd">
                              <path d="M7.200 3.500 6.100 5H3.800C2.800 5 2 5.800 2 6.800v7.400c0 1 .8 1.800 1.800 1.800h12.400c1 0 1.800-.8 1.800-1.800V6.800c0-1-.8-1.800-1.800-1.800h-2.300l-1.100-1.500ZM10 14a3.800 3.800 0 1 1 0-7.600 3.800 3.800 0 0 1 0 7.600Zm0-1.600a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z" />
                            </svg>
                          </span>
                        </div>
                        <div
                          aria-hidden="true"
                          style={{
                            position: "absolute",
                            left: "50%",
                            bottom: "5.2px",
                            width: "81.0px",
                            height: "3.4px",
                            marginLeft: "-40.5px",
                            borderRadius: "4px",
                            background: "#ffffff",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
              {v.single ? (
                <>
                  <div
                    className="wall-w3"
                    style={{
                      position: "relative",
                      minHeight: "196px",
                      borderRadius: "20px",
                      overflow: "hidden",
                      display: "grid",
                    }}
                  >
                    <div ref={v.three} style={{ minWidth: "0" }}>
                      <div
                        style={{
                          height: "100%",
                          opacity: `${v.seen}`,
                          transform: `${v.lift}`,
                          visibility: `${v.vis}`,
                          transition: "opacity 340ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1), visibility 340ms",
                        }}
                      >
                        <Live
                          doc={v.middle}
                          quick={v.quick}
                          onAct={v.act}
                          style="display: block; width: 100%; height: 100%"
                        />
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
            <div
              style={{
                gridArea: "hint",
                order: "4",
                minWidth: "0",
                alignSelf: "start",
                width: "100%",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0 22px",
              }}
            >
              <p role="status" style={{ flex: "1 1 300px", margin: "0", color: "#4b515c", fontSize: "16px" }}>
                {v.hint}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0 20px" }}>
                {v.canTake ? (
                  <>
                    <button
                      type="button"
                      onClick={v.take}
                      style={{
                        minHeight: "44px",
                        padding: "0",
                        border: "0",
                        background: "transparent",
                        color: "#0a5fdc",
                        font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        cursor: "pointer",
                      }}
                    >
                      Take it back
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={v.here}
                  style={{
                    minHeight: "44px",
                    padding: "0",
                    border: "0",
                    background: "transparent",
                    color: "#0a5fdc",
                    font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  Show it on this page
                </button>
              </div>
            </div>
          </div>
          <div style={{ marginTop: "44px" }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: "2px 24px",
                marginBottom: "12px",
              }}
            >
              <h2
                style={{
                  margin: "0",
                  fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                  fontSize: "clamp(28px, 3vw, 38px)",
                  fontWeight: "500",
                  letterSpacing: "-0.035em",
                }}
              >
                Your code
              </h2>
              <p style={{ margin: "0", color: "#4b515c", fontSize: "16px" }}>{v.room}</p>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "9px",
                minHeight: "38px",
                fontSize: "15px",
                fontWeight: "500",
              }}
            >
              <span
                aria-hidden="true"
                style={{ width: "9px", height: "9px", borderRadius: "50%", background: `${v.lamp}` }}
              />
              {v.where}
            </div>
            <div
              style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                borderRadius: "12px",
                background: "#171a20",
                color: "#dfe3ea",
                overflow: "hidden",
                boxShadow:
                  "0 0 0 0.5px rgba(0,0,0,0.6), inset 0 0 0 0.5px rgba(255,255,255,0.18), 0 36px 80px -26px rgba(16,24,40,0.5), 0 10px 24px -10px rgba(16,24,40,0.24)",
                fontFamily: "'JetBrains Mono', ui-monospace, monospace",
              }}
            >
              <div
                style={{
                  flex: "none",
                  display: "flex",
                  alignItems: "center",
                  minHeight: "42px",
                  padding: "0 15px",
                  gap: "18px",
                  borderBottom: "1px solid #262a32",
                  font: "500 13px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                  color: "#aeb5c1",
                }}
              >
                <span aria-hidden="true" style={{ display: `${v.lights}`, gap: "8px" }}>
                  <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }} />
                  <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }} />
                  <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }} />
                </span>
                <div
                  role="group"
                  aria-label="File"
                  style={{ display: "flex", flex: "1", minWidth: "0", overflowX: "auto" }}
                >
                  {v.files.map((s, sKey) => (
                    <Fragment key={sKey}>
                      <button
                        type="button"
                        onClick={s.pick}
                        aria-pressed={s.on}
                        style={{
                          flex: "none",
                          minHeight: "44px",
                          padding: "0 13px",
                          border: "0",
                          background: "transparent",
                          color: `${s.fg}`,
                          boxShadow: `${s.line}`,
                          font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                          cursor: "pointer",
                        }}
                      >
                        {s.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={v.copy}
                  style={{
                    flex: "none",
                    minHeight: "44px",
                    padding: "0 4px",
                    border: "0",
                    background: "transparent",
                    color: "#8fbcff",
                    font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  {v.copyLabel}
                </button>
              </div>
              <pre
                tabIndex="0"
                style={{
                  margin: "0",
                  maxHeight: "620px",
                  overflow: "auto",
                  padding: "20px 24px 24px",
                  font: "400 14px/1.75 'JetBrains Mono', ui-monospace, monospace",
                }}
              >
                {v.code.map((c, cKey) => (
                  <Fragment key={cKey}>
                    <span style={{ color: `${c.color}` }}>{c.text}</span>
                  </Fragment>
                ))}
              </pre>
            </div>
          </div>
          <p style={{ margin: "26px 0 0", color: "#4b515c" }}>
            Need flows, agents or templates?{" "}
            <a href={asset("/studio.html")} style={{ textUnderlineOffset: "4px" }}>
              Open the Studio
            </a>
            . It runs the published package.
          </p>
        </main>
        <Fire shot={v.shot} dock={v.dock} hello="Waiting for something to happen" />
      </div>
    );
  }
}
