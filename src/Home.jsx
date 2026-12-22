import { asset } from "./asset.js";
import { Component, Fragment } from "react";
import { Ink } from "./ink.js";
import { Fire } from "./Fire.jsx";
import { Gallery } from "./Gallery.jsx";
import { Icon } from "./Icon.jsx";
import { Live } from "./Live.jsx";
import { Scene } from "./Scene.jsx";
import { Toast } from "./Toast.jsx";

export class Home extends Component {
  state = {
    v: 7,
    from: 6,
    shown: 7,
    auto: false,
    near: false,
    hold: false,
    edited: null,
    custom: null,
    fault: "",
    copiedJson: false,
    shot: null,
    set: {
      type: "Message",
      theme: "Light",
      extra: "None",
      time: "6 s",
      fuse: "On",
      closer: "On",
      pile: "Stacked",
      spot: "top-right",
    },
    kind: "msg",
    card: "msg",
    beat: 0,
    result: null,
    log: [
      ["09:41:02", "GET /orders", "200"],
      ["09:41:07", "POST /messages", "303"],
      ["09:41:07", "sent to browser", "ok"],
      ["09:41:07", "sent to phone", "ok"],
    ],
    secs: 7,
    playing: false,
    width: 1440,
    copied: false,
    mode: "ssr",
    view: "done",
    savedAt: 1,
    step: "fail",
    at: 62,
    said: {},
    stack: "Next.js",
    back: "Next.js",
    past: false,
    kind2: "All",
    all: false,
    online: true,
    seen: null,
    care: "typing",
    stars: 0,
  };
  timers = new Set();
  order = ["msg", "stop", "ok", "file", "warn", "info", "deploy"];
  later(ms, fn) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
    return t;
  }
  componentDidMount() {
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!this.motion.matches) {
      this.setState({ playing: true, auto: true });
      this.loop = this.later(1500, () => this.next());
    }
    this.onMotion = () => {
      if (this.motion.matches) {
        this.pause();
        this.setState({ auto: false });
      }
    };
    this.motion.addEventListener("change", this.onMotion);
  }
  componentWillUnmount() {
    this.timers.forEach(clearTimeout);
    clearInterval(this.tick);
    clearInterval(this.run);
    this.watch?.disconnect();
    this.gone?.disconnect();
    this.sky?.stop();
    this.seen?.disconnect();
    this.motion?.removeEventListener("change", this.onMotion);
  }
  scene = (el) => {
    this.watch?.disconnect();
    if (!el) return;
    const read = () => {
      const width = el.clientWidth;
      if (width && Math.abs(width - this.state.width) > 1) this.setState({ width });
    };
    this.watch = new ResizeObserver(read);
    this.watch.observe(el);
    read();
    this.gone?.disconnect();
    this.gone = new IntersectionObserver(
      ([e]) => {
        const past = !e.isIntersecting && e.boundingClientRect.top < 0;
        if (past !== this.state.past) this.setState({ past });
      },
      { rootMargin: "-140px 0px 0px 0px" },
    );
    this.gone.observe(el);
  };
  pause() {
    clearTimeout(this.loop);
    this.setState({ playing: false });
  }
  next() {
    this.send(this.order[(this.order.indexOf(this.state.kind) + 1) % this.order.length]);
    if (this.state.playing) this.loop = this.later(6400, () => this.next());
  }
  note(step, ...lines) {
    this.setState((s) => ({
      secs: s.secs + step,
      log: [...s.log, ...lines.map(([t, c]) => ["09:41:" + String((s.secs + step) % 60).padStart(2, "0"), t, c])].slice(
        -6,
      ),
    }));
  }
  send(kind) {
    clearInterval(this.tick);
    const calm = this.motion?.matches;
    if (!calm) this.hush();
    this.setState((s) => ({ kind, up: 0, beat: s.beat + 1, ...(calm && { card: kind, result: null }) }));
    const route = {
      msg: "POST /messages",
      stop: "POST /checkout",
      ok: "POST /orders/1042",
      file: "POST /uploads",
      warn: "POST /reports",
      info: "POST /announce",
      deploy: "POST /agent/deploys",
    }[kind];
    if (calm) this.note(4, [route, "303"], ["sent to browser", "ok"], ["sent to phone", "ok"]);
    else {
      this.codeEl?.animate(
        [
          { opacity: 0, filter: "blur(5px)", transform: "translateY(6px)" },
          { opacity: 1, filter: "blur(0)", transform: "none" },
        ],
        { duration: 420, easing: "ease-out" },
      );
      this.q1 = this.later(270, () => {
        this.setState({ card: kind, result: null });
        this.note(4, [route, "303"]);
      });
      this.q2 = this.later(440, () => this.beam(this.hues[kind]));
    }
    if (kind === "file")
      this.q4 = this.later(calm ? 300 : 2300, () => {
        clearInterval(this.tick);
        this.tick = setInterval(
          () =>
            this.setState((s) => {
              if (s.card !== "file" || s.result) {
                clearInterval(this.tick);
                return null;
              }
              if (s.up >= 100) {
                clearInterval(this.tick);
                return { result: { face: "file", title: "product-film.mp4", text: "Upload complete", actions: [] } };
              }
              return { up: s.up + 5 };
            }),
          110,
        );
      });
  }
  hear(event, rect, extra = "") {
    const r = rect ?? this.touched;
    this.setState({
      shot: {
        id: ++this.shots,
        back: r && { x: r.left, y: r.top, w: r.width, h: r.height },
        say: 1,
        code: 'POST /events  { event: "' + event + '"' + extra + " }",
      },
    });
  }
  finish(result) {
    this.pause();
    this.setState({ result });
    this.answer(result.log ?? "action received");
  }
  go(step, at) {
    clearInterval(this.run);
    this.setState({ step, at });
    const to = step === "start" ? 62 : step === "retry" ? 100 : 0;
    if (!to) return;
    this.run = setInterval(
      () =>
        this.setState((s) => {
          if (s.at >= to) {
            clearInterval(this.run);
            return { at: to, step: to === 100 ? "done" : "fail" };
          }
          return { at: Math.min(to, s.at + 2) };
        }),
      70,
    );
  }
  save() {
    const ssr = this.state.mode === "ssr";
    this.setState((s) => ({ view: "saving", savedAt: ssr ? 0 : s.savedAt + 1 || 1 }));
    clearTimeout(this.s1);
    clearTimeout(this.s2);
    this.s1 = this.later(900, () => this.setState({ view: "blank", savedAt: 0 }));
    this.s2 = this.later(1350, () => this.setState({ view: "done", savedAt: ssr ? Date.now() : 0 }));
  }
  paint(source) {
    const out = [];
    const re =
      /('[^'\n]*'|"[^"\n]*")|\b(import|from|export|async|await|function|const|let|default|return)\b|([^'"a-zA-Z]+|[a-zA-Z]+|['"])/g;
    let m;
    while ((m = re.exec(source))) out.push({ text: m[0], color: m[1] ? "#9ddcb4" : m[2] ? "#8fbcff" : "#dfe3ea" });
    return out;
  }
  hues = {
    msg: [
      [10, 102, 238],
      [70, 176, 255],
      [132, 92, 255],
    ],
    ok: [
      [22, 150, 74],
      [78, 206, 128],
      [22, 178, 176],
    ],
    stop: [
      [214, 52, 44],
      [255, 122, 104],
      [236, 72, 132],
    ],
    warn: [
      [228, 132, 8],
      [255, 190, 84],
      [240, 96, 60],
    ],
    info: [
      [24, 116, 224],
      [96, 190, 255],
      [110, 116, 255],
    ],
    file: [
      [24, 116, 224],
      [96, 190, 255],
      [110, 116, 255],
    ],
    deploy: [
      [240, 78, 40],
      [255, 170, 70],
      [255, 84, 134],
    ],
  };
  world = (el) => {
    this.worldEl = el;
  };
  ink = (el) => {
    this.sky?.stop();
    this.sky = el && new Ink(el, () => this.worldEl);
  };
  codeBox = (el) => {
    this.codeEl = el;
  };
  slotA = (el) => {
    this.slots = { ...this.slots, A: el };
  };
  slotB = (el) => {
    this.slots = { ...this.slots, B: el };
  };
  handset = (el) => {
    this.phoneEl = el;
  };
  box(el) {
    const w = this.worldEl.getBoundingClientRect(),
      k = w.width / this.worldEl.offsetWidth,
      r = el.getBoundingClientRect();
    return { x: (r.left - w.left) / k, y: (r.top - w.top) / k, w: r.width / k, h: r.height / k };
  }
  hush() {
    [this.q1, this.q2, this.q3, this.q4].forEach(clearTimeout);
    this.sky?.stop();
    Object.values(this.slots ?? {}).forEach((e) => {
      if (!e || e.dataset.out) return;
      e.dataset.out = "1";
      e.style.pointerEvents = "none";
      e.animate(
        [
          { opacity: 1, transform: "none", filter: "blur(0)" },
          { opacity: 0, transform: "translateY(-9px) scale(0.975)", filter: "blur(6px)", offset: 0.99 },
          { opacity: 0, transform: "none", filter: "blur(6px)" },
        ],
        { duration: 260, easing: "ease-in", fill: "forwards" },
      ).id = "out";
    });
  }
  wake(e) {
    if (!e) return;
    delete e.dataset.out;
    e.style.pointerEvents = "";
    e.getAnimations()
      .filter((x) => x.id === "out")
      .forEach((x) => x.cancel());
    e.animate(
      [
        { opacity: 0, transform: "scale(0.965)", filter: "blur(9px)" },
        { opacity: 1, transform: "none", filter: "blur(0)" },
      ],
      { duration: 640, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }
  source() {
    const line = [...this.codeEl.children].find((x) => x.dataset.hot === "yes") ?? this.codeEl.children[0],
      spans = [...line.querySelectorAll("span")],
      a = this.box(spans[0]),
      z = this.box(spans[spans.length - 1]),
      text = line.textContent,
      pad = text.length - text.trimStart().length,
      x0 = a.x + ((z.x + z.w - a.x) * pad) / text.length,
      x1 = z.x + z.w;
    return { line, y: a.y + a.h / 2, x0, x1, text: text.trim() };
  }
  beam(hue) {
    if (!this.codeEl || !this.worldEl) return;
    const s = this.source(),
      wide = !!this.slots?.A,
      dark = wide ? (p) => p[0] < 380 || p[0] > 1108 : (p) => p[1] < 248 || p[1] > 322,
      n = 46,
      starts = Array.from({ length: n }, (_, i) => [s.x0 + ((s.x1 - s.x0) * ((i * 17) % n)) / n, s.y]),
      letters = [...s.text.replace(/^await /, "").replace(/[,{\s]+$/, "")].slice(0, 26);
    const glow = "rgba(" + hue[1] + ",0.5)";
    s.line.animate(
      [
        { backgroundColor: "rgba(122,184,255,0.16)", filter: "brightness(1)" },
        { backgroundColor: glow, filter: "brightness(1.5)", offset: 0.35 },
        { backgroundColor: "rgba(122,184,255,0.16)", filter: "brightness(1)" },
      ],
      { duration: 1100, easing: "ease-out" },
    );
    const land = (id, words) => {
      this.wake(this.slots?.[id]);
      this.note(0, [words, "ok"]);
      if (id === "B" && this.phoneEl)
        this.phoneEl.animate(
          [
            { transform: "none" },
            { transform: "translate(-1.500px,0.500px) rotate(-0.25deg)" },
            { transform: "translate(1.500px,0) rotate(0.25deg)" },
            { transform: "none" },
          ],
          { duration: 260, delay: 60, easing: "ease-in-out" },
        );
    };
    const view = this.worldEl.getBoundingClientRect();
    if (view.bottom < 0 || view.top > innerHeight) {
      if (wide) land("A", "sent to browser");
      return land("B", "sent to phone");
    }
    if (wide) {
      const a = this.box(this.slots.A),
        am = a.y + a.h / 2;
      this.sky?.launch({
        starts,
        route: [
          [388, s.y - 4],
          [470, (s.y + am) / 2 + 26],
          [a.x - 96, am + 4],
          [a.x, am],
        ],
        card: a,
        hue,
        count: n,
        time: 1500,
        wide: 40,
        letters,
        dark,
        done: () => land("A", "sent to browser"),
      });
      this.q3 = this.later(210, () => {
        if (!this.slots?.B) return;
        const b = this.box(this.slots.B),
          bm = b.y + b.h / 2;
        this.sky?.launch({
          starts,
          route: [
            [388, s.y + 10],
            [452, 330],
            [560, 512],
            [780, 536],
            [960, 510],
            [1062, 400],
            [b.x, bm],
          ],
          card: b,
          hue,
          count: n,
          time: 1950,
          wide: 34,
          letters,
          dark,
          done: () => land("B", "sent to phone"),
        });
      });
    } else {
      const b = this.box(this.slots.B),
        mid = b.x + b.w / 2;
      this.sky?.launch({
        starts,
        route: [
          [mid + 34, s.y + 74],
          [mid - 18, 330],
          [mid + 10, 430],
          [mid, b.y],
        ],
        card: b,
        top: true,
        hue,
        count: n,
        time: 1650,
        wide: 46,
        letters,
        dark,
        done: () => land("B", "sent to phone"),
      });
    }
  }
  answer(log) {
    const calm = this.motion?.matches,
      el = this.slots?.[this.from] ?? this.slots?.B;
    if (calm || !el || !this.worldEl) return this.note(3, [log, "ok"]);
    const c = this.box(el),
      wide = !!this.slots?.A,
      dark = wide ? (p) => p[0] < 380 || p[0] > 1108 : (p) => p[1] < 248 || p[1] > 322,
      y = c.y + c.h - 8,
      starts = Array.from({ length: 18 }, (_, i) => [c.x + 16 + ((c.w - 32) * i) / 17, y]);
    this.sky?.launch({
      starts,
      route: !wide
        ? [
            [c.x + c.w / 2, c.y - 60],
            [170, 320],
            [195, 246],
          ]
        : this.from === "A"
          ? [
              [c.x - 40, y + 70],
              [520, 440],
              [430, 560],
              [372, 588],
            ]
          : [
              [1070, y + 90],
              [930, 512],
              [700, 536],
              [480, 540],
              [372, 588],
            ],
      hue: this.hues[this.state.kind] ?? this.hues.info,
      count: 18,
      time: 1050,
      wide: 26,
      letters: [...log].slice(0, 24),
      dark,
      reveal: 0.72,
      done: () => this.note(3, [log, "ok"]),
    });
  }
  turn = 0;
  shots = 0;
  make(type, i, spot) {
    const o = this.state.set,
      row = (media, title, text) => ({
        kind: "row",
        gap: 12,
        children: [
          media,
          {
            kind: "column",
            gap: 2,
            children: [
              { kind: "title", text: title },
              { kind: "description", text },
            ],
          },
        ],
      }),
      face = (n) => ({ kind: "avatar", url: "/people/" + n + ".webp", size: 40 }),
      sign = (name) => ({ kind: "icon", name, size: 32 });
    const pool = {
      Message: [
        "info",
        [
          [face("maya"), "Maya Chen", "Dinner at eight? I booked the terrace."],
          [face("leo"), "Leo Martin", "I found a flat by the river"],
          [face("daniel"), "Daniel Ruiz", "Build 2.4 is ready for review"],
        ],
        [
          ["reply", "Reply"],
          ["custom", "Like"],
          ["accept", "Mark as read"],
        ],
      ],
      Success: [
        "success",
        [
          [sign("success"), "Payment received", "$49.00 from Maya Chen"],
          [sign("success"), "Profile saved", "Your studio page is up to date"],
          [sign("success"), "8 photos uploaded", "Saved to Weekend in Lisbon"],
        ],
        [
          ["custom", "View"],
          ["undo", "Undo"],
        ],
      ],
      Info: [
        "info",
        [
          [sign("info"), "Maintenance tonight", "23:00 to 23:15, Lisbon time"],
          [sign("info"), "Version 2.4 is out", "Faster search and dark mode"],
        ],
        [
          ["custom", "Read more"],
          ["dismiss", "Dismiss"],
        ],
      ],
      Warning: [
        "warning",
        [
          [sign("warning"), "You’ll be signed out in 2 minutes", "Your draft is saved"],
          [sign("warning"), "Storage is almost full", "1.2 GB left of 50 GB"],
        ],
        [
          ["accept", "Fix it"],
          ["dismiss", "Later"],
        ],
      ],
      Error: [
        "error",
        [
          [sign("error"), "Payment declined", "Try another card"],
          [sign("error"), "You’re offline", "We’ll send this when you’re back"],
        ],
        [
          ["retry", "Retry"],
          ["dismiss", "Cancel"],
        ],
      ],
      Loading: [
        "info",
        [
          [{ kind: "icon", url: "/icons/spinner.svg", size: 32 }, "Publishing your shop", "This takes a few seconds"],
          [{ kind: "icon", url: "/icons/spinner.svg", size: 32 }, "Uploading 8 photos", "From your phone"],
        ],
        [["dismiss", "Cancel"]],
      ],
      HTML: ["info", [[face("leo"), "Evening on the river", "Leo Martin"]], []],
    }[type];
    const [media, title, text] = pool[1][i % pool[1].length],
      sticky = o.time === "Never",
      seconds = parseInt(o.time) || 6;
    const behavior = {
      ...(sticky ? { sticky: true } : { duration: seconds * 1000 }),
      progress: o.fuse === "On" && !sticky,
      closeButton: o.closer === "On",
    };
    const appearance = { preset: "glass", theme: o.theme.toLowerCase(), position: spot ?? o.spot };
    const items =
        o.extra === "Icons"
          ? [
              ["copy", "Copy"],
              ["share", "Share"],
              ["save", "Save"],
              ["more", "More"],
            ]
          : pool[2],
      build = (a, b, c, t) => ({
        version: 1,
        type: t,
        appearance,
        content: [
          row(a, b, c),
          ...(o.extra === "None" || !items.length
            ? []
            : [
                {
                  kind: "actions",
                  layout: o.extra === "Icons" ? "icons" : "bottom",
                  items: items.map(([kind, label]) => ({ type: kind, label })),
                },
              ]),
        ],
        behavior,
      });
    const doc = build(media, title, text, pool[0]),
      it = { doc, code: "await toast." + pool[0] + "('" + title + "', { description })" };
    if (type === "Loading") {
      doc.behavior = { sticky: true, closeButton: behavior.closeButton };
      const items2 = [
        ["custom", "Open"],
        ["share", "Share"],
      ];
      it.code = "const job = toast.live('" + title + "')";
      it.nextCode = "job.success('" + (i % 2 ? "8 photos uploaded" : "Your shop is live") + "')";
      it.next = {
        ...build(
          sign("success"),
          i % 2 ? "8 photos uploaded" : "Your shop is live",
          i % 2 ? "Saved to Weekend in Lisbon" : "pottersrow.example",
          "success",
        ),
      };
      if (o.extra === "Quick actions")
        it.next.content[1].items = items2.map(([kind, label]) => ({ type: kind, label }));
    }
    if (type === "HTML") {
      it.custom = this.player;
      it.code = "toast.custom(() => <Player song={song} />)";
    }
    return it;
  }
  player = (note) => {
    const light = this.state.set.theme === "Light",
      ink = light ? "#201713" : "#fff4ea",
      box = note.el(
        "div",
        "position:relative;box-sizing:border-box;padding:12px;display:flex;align-items:center;gap:13px;color:" + ink,
      ),
      art = note.el("img", "flex:none;width:64px;height:64px;border-radius:12px;object-fit:cover"),
      mid = note.el("div", "flex:1;min-width:0"),
      wave = note.el("div", "display:flex;align-items:center;gap:2.500px;height:22px;margin-top:5px");
    box.dataset.ground = light ? "#ffe9d8" : "#2a1c1a";
    art.src = asset(note.files["/photos/river.webp"][0]);
    art.alt = "";
    mid.append(
      note.el("div", "font-size:15.500px;line-height:1.3;font-weight:600", "Evening on the river"),
      note.el("div", "font-size:14px;line-height:1.3;opacity:0.8", "Leo Martin"),
      wave,
    );
    const bars = Array.from({ length: 30 }, (_, i) => {
      const h = 5 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 17,
        e = note.el(
          "span",
          "flex:1;max-width:3.500px;height:" +
            h.toFixed(1) +
            "px;border-radius:2px;background:" +
            (light ? "#d8542f" : "#ff9d6b"),
        );
      wave.append(e);
      return e;
    });
    const calm = note.calm(),
      moves = calm
        ? []
        : bars.map((e, i) =>
            e.animate([{ transform: "scaleY(0.35)" }, { transform: "scaleY(1)" }], {
              duration: 420 + ((i * 97) % 380),
              direction: "alternate",
              iterations: Infinity,
              easing: "ease-in-out",
              delay: -(i * 131) % 700,
            }),
          );
    const key = note.el(
        "button",
        "flex:none;display:grid;place-items:center;width:46px;height:46px;padding:0;border:0;border-radius:50%;cursor:pointer;background:" +
          (light ? "#201713" : "#fff4ea"),
      ),
      face = (on) => {
        const i = note.line(
          on ? "M7 5v10M13 5v10" : "M7.500 5.200v9.600L15 10Z",
          20,
          light ? "#ffe9d8" : "#2a1c1a",
          2.4,
        );
        key.replaceChildren(i);
        key.setAttribute("aria-label", on ? "Pause" : "Play");
      };
    let on = true;
    face(on);
    key.type = "button";
    key.onclick = () => {
      on = !on;
      note.say(key.firstChild, () => face(on));
      moves.forEach((m) => (on ? m.play() : m.pause()));
    };
    box.append(art, mid, key);
    if (this.state.set.closer === "On") {
      const x = note.el(
        "button",
        "flex:none;display:grid;place-items:center;width:44px;height:44px;margin:-30px -10px 0 -12px;align-self:flex-start;padding:26px 0 0;border:0;background:transparent;cursor:pointer;opacity:0.7;box-sizing:content-box;height:18px",
      );
      x.type = "button";
      x.setAttribute("aria-label", "Close");
      x.append(note.line("M6 6l8 8M14 6l-8 8", 17, ink));
      x.onclick = () => note.owner.leave(note);
      box.append(x);
    }
    return box;
  };
  fire(items, extra) {
    this.setState((s) => ({ shot: { id: ++this.shots, items, list: s.set.pile === "Open list", ...extra } }));
  }
  shelf = [
    [
      "Text",
      [
        ["Title", { version: 1, type: "success", content: [{ kind: "title", text: "Order shipped" }] }],
        [
          "Status icon",
          {
            version: 1,
            type: "success",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", name: "success", size: 32 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Order shipped" },
                      { kind: "description", text: "Arrives Thursday, 24 December" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        [
          "Countdown",
          {
            version: 1,
            type: "success",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", name: "success", size: 32 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Order shipped" },
                      { kind: "description", text: "Arrives Thursday, 24 December" },
                    ],
                  },
                ],
              },
            ],
            behavior: { duration: 6000, progress: true, closeButton: true },
          },
        ],
        [
          "Badge",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", name: "info", size: 32 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      {
                        kind: "row",
                        gap: 8,
                        children: [
                          { kind: "title", text: "Order shipped" },
                          { kind: "badge", text: "Express", color: "#0a5fdc" },
                        ],
                      },
                      { kind: "description", text: "Arrives tomorrow before noon" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      ],
    ],
    [
      "Pictures",
      [
        [
          "Your own icon",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  {
                    kind: "icon",
                    svg: '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="7" fill="#ffe1e6"/><path d="M12 18 6.6 12.7a3.4 3.4 0 0 1 4.8-4.8l.6.6.6-.6a3.4 3.4 0 0 1 4.8 4.8Z" fill="#e8364f"/></svg>',
                    size: 40,
                  },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Added to favourites" },
                      { kind: "description", text: "We’ll tell you if the price drops" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        [
          "Portrait",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "avatar", url: "/people/maya.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Maya Chen" },
                      { kind: "description", text: "Dinner at eight? I booked the terrace." },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        [
          "Product",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "image", url: "/photos/vase.webp", size: 72 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Back in stock" },
                      { kind: "description", text: "Tall terracotta vase" },
                      { kind: "title", text: "$49.00", size: 14 },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        [
          "Photo",
          {
            version: 1,
            type: "info",
            content: [
              { kind: "image", url: "/photos/river.webp", alt: "A bridge at sunset", size: 320 },
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "avatar", url: "/people/leo.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Leo shared a photo" },
                      { kind: "description", text: "The river this evening" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      ],
    ],
    [
      "Loading",
      [
        [
          "Spinner",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", url: "/icons/spinner.svg", size: 32 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Preparing upload" },
                      { kind: "description", text: "8 photos from your phone" },
                    ],
                  },
                ],
              },
            ],
            behavior: { sticky: true },
          },
        ],
        [
          "Progress",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", url: "/icons/file.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Uploading 8 photos" },
                      { kind: "progress", value: 38, label: "3 of 8" },
                    ],
                  },
                ],
              },
            ],
            behavior: { sticky: true },
          },
        ],
        [
          "Failed",
          {
            version: 1,
            type: "error",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", url: "/icons/file.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Upload stopped" },
                      { kind: "progress", value: 62, label: "5 of 8" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "retry", label: "Retry" },
                  { type: "dismiss", label: "Cancel" },
                ],
              },
            ],
            behavior: { sticky: true },
          },
        ],
        [
          "Finished",
          {
            version: 1,
            type: "success",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", name: "success", size: 32 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "8 photos uploaded" },
                      { kind: "description", text: "Saved to Weekend in Lisbon" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "link", label: "Open album", url: "/albums/lisbon" },
                  { type: "share", label: "Share", url: "/albums/lisbon" },
                ],
              },
            ],
          },
        ],
      ],
    ],
    [
      "Actions",
      [
        [
          "Quick actions",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", url: "/icons/calendar.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Design review" },
                      { kind: "description", text: "Today, 10:00 to 10:30" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "accept", label: "Accept" },
                  { type: "custom", label: "Maybe" },
                  { type: "decline", label: "Decline" },
                ],
              },
            ],
          },
        ],
        [
          "Reply",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "avatar", url: "/people/leo.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Leo Martin" },
                      { kind: "description", text: "I found a flat by the river" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "reply", label: "Reply", close: false },
                  { type: "custom", label: "Like" },
                ],
              },
            ],
          },
        ],
        [
          "Icon actions",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", url: "/icons/message.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Your invite link is ready" },
                      { kind: "description", text: "It works for seven days" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "icons",
                items: [
                  { type: "copy", label: "Copy", value: "https://pottersrow.example/i/7Q2" },
                  { type: "share", label: "Share", url: "/i/7Q2" },
                  { type: "download", label: "Download", url: "/i/7Q2.png" },
                  { type: "more", label: "More" },
                ],
              },
            ],
          },
        ],
        [
          "Confirm",
          {
            version: 1,
            type: "warning",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", name: "warning", size: 32 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Delete 3 photos?" },
                      { kind: "description", text: "You can’t get them back" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "custom", label: "Delete", color: "#c9281f", confirm: true },
                  { type: "dismiss", label: "Keep them" },
                ],
              },
            ],
          },
        ],
      ],
    ],
    [
      "Layout",
      [
        [
          "Collapsed",
          {
            version: 1,
            type: "success",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "image", url: "/photos/vase.webp", size: 48 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Order shipped" },
                      { kind: "description", text: "Arrives Thursday, 24 December" },
                    ],
                  },
                ],
              },
            ],
            expanded: [
              { kind: "divider" },
              { kind: "description", text: "Tall terracotta vase, $49.00" },
              { kind: "description", text: "Delivery to Rua das Flores 12" },
              { kind: "description", text: "Order 1042" },
            ],
            behavior: { startExpanded: false },
          },
        ],
        [
          "Expanded",
          {
            version: 1,
            type: "success",
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "image", url: "/photos/vase.webp", size: 48 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Order shipped" },
                      { kind: "description", text: "Arrives Thursday, 24 December" },
                    ],
                  },
                ],
              },
            ],
            expanded: [
              { kind: "divider" },
              { kind: "description", text: "Tall terracotta vase, $49.00" },
              { kind: "description", text: "Delivery to Rua das Flores 12" },
              { kind: "description", text: "Order 1042" },
            ],
            behavior: { startExpanded: true },
          },
        ],
        [
          "Columns",
          {
            version: 1,
            type: "info",
            content: [
              {
                kind: "row",
                gap: 20,
                children: [
                  {
                    kind: "column",
                    children: [
                      { kind: "description", text: "Lisbon" },
                      { kind: "title", text: "9:40", size: 28 },
                    ],
                  },
                  { kind: "divider" },
                  {
                    kind: "column",
                    children: [
                      { kind: "description", text: "Porto" },
                      { kind: "title", text: "12:52", size: 28 },
                    ],
                  },
                  { kind: "divider" },
                  {
                    kind: "column",
                    children: [
                      { kind: "description", text: "Seat" },
                      { kind: "title", text: "14A", size: 28 },
                    ],
                  },
                ],
              },
            ],
          },
        ],
        [
          "Map",
          {
            version: 1,
            type: "info",
            content: [
              { kind: "image", url: "/photos/map.webp", alt: "The route to your door", size: 320 },
              { kind: "title", text: "Your courier is 4 minutes away" },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "link", label: "Follow", url: "/orders/1042" },
                  { type: "custom", label: "Leave at the door" },
                ],
              },
            ],
          },
        ],
      ],
    ],
    [
      "Style",
      [
        [
          "Dark",
          {
            version: 1,
            type: "info",
            appearance: { preset: "glass", theme: "dark" },
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "icon", url: "/icons/deploy.webp", size: 40 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "Release agent" },
                      { kind: "description", text: "May I deploy version 2.4?" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "accept", label: "Approve" },
                  { type: "decline", label: "Reject" },
                ],
              },
            ],
          },
        ],
        [
          "Your colours",
          {
            version: 1,
            type: "info",
            appearance: { background: "#12382f", foreground: "#f8efdc", accent: "#f4b860", radius: 28 },
            content: [
              {
                kind: "row",
                gap: 12,
                children: [
                  { kind: "image", url: "/photos/vase.webp", size: 48 },
                  {
                    kind: "column",
                    gap: 2,
                    children: [
                      { kind: "title", text: "The winter kiln is open" },
                      { kind: "description", text: "New glazes, only until Sunday" },
                    ],
                  },
                ],
              },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "link", label: "See the pieces", url: "/winter" },
                  { type: "dismiss", label: "Later" },
                ],
              },
            ],
          },
        ],
        [
          "Typeface",
          {
            version: 1,
            type: "info",
            appearance: {
              font: "serif",
              background: "#fbf6ec",
              foreground: "#3a2418",
              accent: "#9a3f22",
              radius: 6,
              padding: 20,
            },
            content: [
              { kind: "title", text: "A quiet room for reading", size: 22, weight: 400 },
              { kind: "description", text: "Your table is held until 19:30" },
              {
                kind: "actions",
                layout: "bottom",
                items: [
                  { type: "accept", label: "I’m on my way" },
                  { type: "undo", label: "Release it" },
                ],
              },
            ],
          },
        ],
        [
          "Position",
          {
            version: 1,
            type: "success",
            appearance: { theme: "dark", position: "bottom-center", radius: 64, padding: 12 },
            content: [{ kind: "title", text: "Link copied" }],
          },
        ],
      ],
    ],
  ];
  fmt(value, max) {
    const q = JSON.stringify;
    const flat = (v) =>
      Array.isArray(v)
        ? "[" + v.map(flat).join(", ") + "]"
        : v && typeof v === "object"
          ? "{ " +
            Object.entries(v)
              .map(([k, x]) => q(k) + ": " + flat(x))
              .join(", ") +
            " }"
          : q(v);
    const block = (v, pad, lead) => {
      const line = flat(v);
      if (!v || typeof v !== "object" || (pad && pad.length + lead + line.length <= max)) return line;
      const inner = pad + "  ";
      if (Array.isArray(v)) return "[\n" + v.map((x) => inner + block(x, inner, 1)).join(",\n") + "\n" + pad + "]";
      const all = Object.entries(v),
        [key, last] = all[all.length - 1];
      const head =
        "{ " +
        all
          .slice(0, -1)
          .map(([k, x]) => q(k) + ": " + flat(x) + ", ")
          .join("") +
        q(key) +
        ": ";
      if (pad && last && typeof last === "object" && pad.length + head.length < max)
        return head + block(last, pad, head.length) + " }";
      return (
        "{\n" + all.map(([k, x]) => inner + q(k) + ": " + block(x, inner, k.length + 5)).join(",\n") + "\n" + pad + "}"
      );
    };
    return block(value, "", 0);
  }

  docs = this.shelf.flatMap(([, list]) => list);
  sheet = (el) => {
    this.sheetEl = el;
  };
  page = (el) => {
    this.pageEl = el;
  };
  index = (el) => {
    this.indexEl = el;
  };
  lab = (el) => {
    this.seen?.disconnect();
    if (!el) return;
    this.seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting !== this.state.near) this.setState({ near: e.isIntersecting });
      },
      { threshold: 0.25 },
    );
    this.seen.observe(el);
  };
  componentDidUpdate() {
    const s = this.state,
      was = this.was ?? s;
    this.was = s;
    if (s.step !== was.step) this.slide();
    if (["step", "auto", "near", "hold"].some((k) => s[k] !== was[k])) {
      clearTimeout(this.j2);
      if (s.auto && s.near && !s.hold) this.j2 = this.later(3800, () => this.show(this.state.v + 1));
    }
  }
  show(i, stop) {
    const n = this.docs.length;
    i = (i + n) % n;
    clearTimeout(this.j1);
    this.setState((s) => ({
      from: s.v,
      v: i,
      edited: null,
      fault: "",
      step: s.step + 1,
      ...(stop && { auto: false }),
    }));
    this.j1 = this.later(this.motion?.matches ? 0 : 360, () => this.setState({ shown: i, custom: null }));
  }
  slide() {
    const page = this.pageEl,
      box = this.sheetEl,
      tab = this.indexEl?.querySelector('[aria-pressed="true"]');
    if (!page) return;
    const calm = this.motion?.matches,
      how = calm ? "auto" : "smooth",
      first = this.origin.indexOf(-1);
    box.scrollTo({ top: first < 0 ? 0 : Math.max(0, first * 22 - box.clientHeight / 3), left: 0, behavior: how });
    if (tab) this.indexEl.scrollTo({ left: tab.parentElement.offsetLeft - this.indexEl.offsetLeft, behavior: how });
    if (calm) return;
    let order = 0;
    [...page.children].forEach((line, i) => {
      const o = this.origin[i];
      line.getAnimations().forEach((x) => x.cancel());
      if (o >= 0) {
        if (o !== i)
          line.animate([{ transform: "translateY(" + (o - i) * 22 + "px)" }, { transform: "none" }], {
            duration: 340,
            easing: "cubic-bezier(0.3, 0.9, 0.3, 1)",
          });
      } else
        line.animate(
          [
            { clipPath: "inset(0 100% 0 0)", backgroundColor: "rgba(122,184,255,0.4)" },
            { clipPath: "inset(0 0 0 0)", backgroundColor: "rgba(122,184,255,0.4)", offset: 0.45 },
            { clipPath: "inset(0 0 0 0)" },
          ],
          { duration: 800, delay: 60 + 28 * Math.min(order++, 14), easing: "ease-out", fill: "backwards" },
        );
    });
  }
  trace(old, now) {
    const bare = (x) => x.trim().replace(/,$/, ""),
      a = old.map(bare),
      b = now.map(bare),
      t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--)
      for (let j = b.length - 1; j >= 0; j--)
        t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const out = [];
    let i = 0,
      j = 0;
    while (j < b.length) {
      if (i < a.length && a[i] === b[j]) {
        out.push(i++);
        j++;
      } else if (i < a.length && t[i + 1][j] >= t[i][j + 1]) i++;
      else {
        out.push(-1);
        j++;
      }
    }
    return out;
  }
  wrong(doc) {
    const url = (u) => typeof u === "string" && /^(https?:\/\/[^/]|\/(?!\/))/.test(u),
      str = (x) => typeof x === "string" && x.length > 0;
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) return "Start with { and end with }";
    if (doc.version !== 1) return '"version" has to be 1';
    if (!["success", "info", "warning", "error"].includes(doc.type)) return '"type" is success, info, warning or error';
    const list = (blocks, where) => {
      if (!Array.isArray(blocks) || !blocks.length) return '"' + where + '" needs at least one block';
      for (const b of blocks) {
        const e = one(b);
        if (e) return e;
      }
      return "";
    };
    const one = (b) => {
      const k = b?.kind;
      if (["title", "description", "text", "badge"].includes(k)) return str(b.text) ? "" : "The " + k + ' needs "text"';
      if (["icon", "avatar", "image"].includes(k))
        return url(b.url) ||
          (k === "icon" &&
            (["success", "error", "warning", "info"].includes(b.name) || /^\s*<svg[\s>]/.test(b.svg ?? "")))
          ? ""
          : "The " + k + ' needs a "url" that starts with / or https://';
      if (k === "progress")
        return Number.isInteger(b.value) && b.value >= 0 && b.value <= 100 ? "" : "Progress goes from 0 to 100";
      if (k === "divider" || k === "spacer") return "";
      if (["row", "column", "expandable"].includes(k)) return list(b.children, "children");
      if (k === "actions")
        return !Array.isArray(b.items) || !b.items.length || b.items.length > 6
          ? "Use between 1 and 6 actions"
          : b.items.every((x) => str(x?.label) && str(x?.type))
            ? ""
            : 'Each action needs "type" and "label"';
      return k ? '"' + k + '" is not a kind of block' : 'Each block needs a "kind"';
    };
    return list(doc.content, "content") || (doc.expanded === undefined ? "" : list(doc.expanded, "expanded"));
  }
  typeJson = (e) => {
    const text = e.target.value;
    if (text === (this.state.edited ?? this.jsonNow)) return;
    clearTimeout(this.j1);
    let doc,
      fault = "";
    try {
      doc = JSON.parse(text);
      fault = this.wrong(doc);
    } catch (x) {
      const at = /position (\d+)/.exec(x.message),
        ln = /line (\d+)/.exec(x.message);
      fault = at
        ? "Check line " + text.slice(0, +at[1]).split("\n").length
        : ln
          ? "Check line " + ln[1]
          : "Something is missing at the end";
    }
    this.setState((s) => ({ edited: text, fault, auto: false, shown: s.v, ...(fault ? {} : { custom: doc }) }));
  };
  paintJson(line) {
    const out = [],
      re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d[\d.]*|true|false|null)|([^"\d]+|.)/g;
    let m;
    while ((m = re.exec(line))) {
      out.push({ text: m[1] ?? m[0], color: m[1] ? (m[2] ? "#8fbcff" : "#9ddcb4") : m[3] ? "#ffd08a" : "#aeb5c1" });
      if (m[2]) out.push({ text: m[2], color: "#aeb5c1" });
    }
    return out.length ? out : [{ text: " ", color: "#aeb5c1" }];
  }
  renderVals() {
    const s = this.state;
    const isWide = s.width >= 820;
    const base = isWide ? 1440 : 390;
    const scale = Math.min(s.width / base, isWide ? 1.16 : 1.12);
    const done = (face, title, text, log) => () => this.finish({ face, title, text, log });
    const replied = (face, badge, title, extra) => (text) =>
      this.finish({ face, badge, title, text: "You: " + text, log: "reply received", ...extra });
    const cards = {
      msg: {
        face: "maya",
        badge: "message",
        title: "Maya Chen",
        text: "Can we ship the new icons today?",
        actions: [
          { label: "Reply", reply: replied("maya", "message", "Maya Chen") },
          { label: "Like", run: done("maya", "Maya Chen", "You liked the message", "like received") },
          { label: "Mark as read", run: done("maya", "Maya Chen", "Marked as read", "read received") },
        ],
      },
      stop: { face: "stop", title: "Payment declined", text: "The bank refused the card ending 4242", actions: [] },
      ok: { face: "ok", title: "Order shipped", text: "It arrives on Thursday", actions: [] },
      file: {
        face: "file",
        title: "product-film.mp4",
        text: "Uploading, " + (s.up ?? 0) + "%",
        progress: s.up ?? 0,
        actions: [],
      },
      warn: {
        face: "warn",
        title: "Storage is almost full",
        text: "3 GB left of 50 GB",
        actions: [{ label: "Make room", run: done("ok", "12 GB freed", "Old exports are gone", "clean-up received") }],
      },
      info: { face: "info", title: "Maintenance tonight", text: "23:00 to 23:15, Lisbon time", actions: [] },
      deploy: {
        face: "deploy",
        title: "Release agent",
        text: "May I deploy version 2.4?",
        actions: [
          { label: "Approve", run: done("ok", "Version 2.4 is live", "Approved by you", "approval received") },
          {
            label: "Reject",
            danger: true,
            run: done("info", "Deploy stopped", "Nothing changed", "rejection received"),
          },
        ],
      },
    };
    const names = {
      msg: ["message", "Message"],
      stop: ["stop", "Error"],
      ok: ["ok", "Success"],
      file: ["file", "Upload"],
      warn: ["warn", "Warning"],
      info: ["info", "Information", "Info"],
      deploy: ["deploy", "Approval"],
    };
    const act = "'use server';\nimport { toast }\n  from 'sonner-ssr/json/server';\n\nexport async function ";
    const sources = {
      msg: [
        "messages.ts",
        act +
          "write(form) {\n  const m = await saveMessage(form);\n  await toast.send(card(m), {\n    redirect: '/orders',\n  });\n}",
        6,
      ],
      stop: [
        "checkout.ts",
        act +
          "pay(form) {\n  const { refused } = await charge(form);\n  if (refused)\n    await toast.error('Payment declined');\n}",
        7,
      ],
      ok: [
        "orders.ts",
        act +
          "ship(order) {\n  await courier.book(order);\n  await toast.success('Order shipped', {\n    redirect: '/orders',\n  });\n}",
        6,
      ],
      file: [
        "upload.ts",
        "import { createJob }\n  from 'sonner-ssr/live/server';\n\nconst job = createJob(flow);\n\nstorage.on('progress', (n) => {\n  job.progress(n);\n});\nstorage.on('end', () => job.send('done'));",
        6,
      ],
      warn: [
        "storage.ts",
        act +
          "save(report) {\n  const { left } = await store(report);\n  if (left < 5)\n    await toast.send(almostFull(left));\n}",
        7,
      ],
      info: [
        "announce.ts",
        act + "announce() {\n  await toast.info('Maintenance tonight', {\n    description: '23:00 to 23:15',\n  });\n}",
        5,
      ],
      deploy: [
        "agent.ts",
        "import { createAgentJob }\n  from 'sonner-ssr/agent/server';\n\nconst job = createAgentJob(\n  approval, deploy.id, store\n);\n\njob.progress(10);",
        3,
      ],
    };
    const [file, source, hot] = sources[s.kind];
    const lines = source
      .split("\n")
      .map((line, i) => ({
        parts: this.paint(line),
        ground: i === hot ? "rgba(122,184,255,0.16)" : "transparent",
        hot: i === hot ? "yes" : "no",
      }));
    const PLAY =
        "M6 3.900c0-.9 1-1.500 1.800-1l10.700 6.900c.7.500.7 1.500 0 2L7.800 18.700c-.8.500-1.800-.100-1.800-1Z",
      PAUSE = "M6 3.500h3.200v15H6ZM12.800 3.500H16v15h-3.200Z";
    const saying = (id, v, event) => {
      this.setState((x) => ({ said: { ...x.said, [id]: v } }));
      if (event) this.hear(event);
    };
    const card = (id, base, actions) =>
      s.said[id]
        ? {
            ...base,
            key: id + "x",
            from: "",
            progress: null,
            text: s.said[id],
            actions: [{ label: "Undo", run: () => saying(id, null, "undo") }],
          }
        : {
            ...base,
            key: id,
            actions: actions.map(([label, text]) =>
              text === true
                ? { label, reply: (t) => saying(id, "You: " + t, "reply") }
                : { label, run: () => saying(id, text, label.toLowerCase().replace(/ /g, "-")) },
            ),
          };
    const wall = {
      msg: card(
        "msg",
        {
          face: "maya",
          badge: "message",
          title: "Maya Chen",
          text: "Dinner at eight? I booked the terrace.",
          time: "now",
        },
        [
          ["Reply", true],
          ["Like", "You liked the message"],
          ["Mark as read", "Marked as read"],
        ],
      ),
      deploy: card(
        "deploy",
        { face: "deploy", title: "Release agent", text: "May I deploy version 2.4?", time: "2m" },
        [
          ["Approve", "Approved. Going live now"],
          ["Reject", "Stopped. Nothing changed"],
        ],
      ),
      group: card(
        "group",
        {
          face: "leo",
          second: "maya",
          badge: "group",
          title: "Weekend in Lisbon",
          from: "Leo",
          text: "I found a flat by the river",
          time: "now",
        },
        [
          ["Reply", true],
          ["Mute", "Muted for one hour"],
          ["Mark as read", "Marked as read"],
        ],
      ),
      cal: card("cal", { face: "calendar", title: "Design review", text: "Today, 10:00 to 10:30", time: "5m" }, [
        ["Accept", "You’re going"],
        ["Maybe", "You might go"],
        ["Decline", "You declined"],
      ]),
      call: card("call", { face: "call", title: "Leo Martin", text: "Missed call", time: "8m" }, [
        ["Call back", "Calling Leo"],
        ["Message", true],
        ["Remind me", "Reminder set for 10:41"],
      ]),
    };
    const ssr = s.mode === "ssr";
    const editing = s.view === "edit" || s.view === "saving";
    const at = s.at;
    const steps = [
      ["start", "job.progress(38)", "Uploading", 0],
      ["fail", "job.send('fail')", "Interrupted", 62],
      ["retry", "job.send('retry')", "Retrying", 62],
      ["done", "job.send('complete')", "Complete", 100],
      ["off", "job.dismiss()", "Taken back", 0],
    ];
    const phoneStep = s.online ? s.step : s.seen.step,
      phoneAt = s.online ? s.at : s.seen.at;
    const base2 = { face: "file", title: "product-film.mp4", key: phoneStep };
    const job = {
      start: {
        ...base2,
        text: "Uploading, " + phoneAt + "%",
        progress: phoneAt,
        actions: [{ label: "Pause", run: () => this.go("fail", at) }],
      },
      retry: {
        ...base2,
        text: "Uploading again, " + phoneAt + "%",
        progress: phoneAt,
        actions: [{ label: "Pause", run: () => this.go("fail", at) }],
      },
      fail: {
        ...base2,
        text: "Stopped at " + phoneAt + "%, nothing lost",
        progress: phoneAt,
        stalled: true,
        actions: [
          { label: "Retry", run: () => this.go("retry", at) },
          { label: "Start over", run: () => this.go("start", 0) },
        ],
      },
      done: {
        ...base2,
        text: "Ready to watch",
        actions: [
          { label: "Open", run: () => {} },
          { label: "Upload another", run: () => this.go("start", 0) },
        ],
      },
    }[phoneStep === "off" ? "done" : phoneStep];
    const open = phoneStep !== "done" && phoneStep !== "off";
    const servers = {
      "Next.js":
        "'use server';\nimport { toast } from 'sonner-ssr/server';\n\nexport async function save(form: FormData) {\n  await updateProfile(form);\n  await toast.success('Profile saved', {\n    redirect: '/profile',\n  });\n}",
      Python:
        'def do_GET(self):\n    doc = {\n        "version": 1,\n        "type": "success",\n        "content": [{"kind": "title", "text": "Profile saved"}],\n    }\n    self.send_response(200)\n    self.send_header("Content-Type", "application/json")\n    self.end_headers()\n    self.wfile.write(json.dumps(doc).encode())',
      PHP: "<?php\nheader('Content-Type: application/json');\n\necho json_encode([\n  'version' => 1,\n  'type' => 'success',\n  'content' => [\n    ['kind' => 'title', 'text' => 'Profile saved'],\n  ],\n]);",
      Go: 'func notify(w http.ResponseWriter, r *http.Request) {\n  w.Header().Set("Content-Type", "application/json")\n  json.NewEncoder(w).Encode(map[string]any{\n    "version": 1,\n    "type":    "success",\n    "content": []any{\n      map[string]string{"kind": "title", "text": "Profile saved"},\n    },\n  })\n}',
      Laravel:
        "Route::get('/notification', fn () => response()->json([\n  'version' => 1,\n  'type' => 'success',\n  'content' => [\n    ['kind' => 'title', 'text' => 'Profile saved'],\n  ],\n]));",
    };
    const samples = {
      "Next.js":
        "import 'sonner-ssr/presets.css';\nimport { Toaster } from 'sonner-ssr/json/next';\n\nexport default function Layout({ children }) {\n  return (\n    <html lang=\"en\">\n      <body>\n        {children}\n        <Toaster />\n      </body>\n    </html>\n  );\n}",
      React:
        "import 'sonner-ssr/presets.css';\nimport { JsonHost } from 'sonner-ssr/json/client';\nimport { LiveNotifications } from 'sonner-ssr/live/client';\n\nexport function Notifications() {\n  return (\n    <>\n      <JsonHost />\n      <LiveNotifications url=\"/events\" />\n    </>\n  );\n}",
      Vue:
        "<script setup>\nimport 'sonner-ssr/web';\n</" +
        'script>\n\n<template>\n  <sonner-notifications src="/events" />\n</template>',
      Svelte:
        "<script>\n  import 'sonner-ssr/web';\n</" +
        'script>\n\n<sonner-notifications src="/events"></sonner-notifications>',
      Angular: "import 'sonner-ssr/web';\n\n<sonner-notifications src=\"/events\"></sonner-notifications>",
      HTML:
        "<sonner-notifications></sonner-notifications>\n\n<script type=\"module\">\n  import '/web.js';\n  const host = document.querySelector('sonner-notifications');\n  const answer = await fetch('/notification');\n  host.show(await answer.json());\n</" +
        "script>",
    };
    const cares = [
      [
        "typing",
        "Waits while you type",
        "The message holds until you leave the field.",
        "<Toaster smart scope={session} />",
      ],
      [
        "repeats",
        "Turns five into one",
        "Repeats join a single card with a count.",
        "notify(doc, { scope: session, group: 'lisbon' })",
      ],
      [
        "offline",
        "Holds on with no connection",
        "Messages line up and arrive when you’re back.",
        "<Toaster smart persist scope={session} />",
      ],
      [
        "tabs",
        "Shows once across tabs",
        "Only one tab speaks, however many are open.",
        "<Toaster smart scope={session} />",
      ],
      [
        "inbox",
        "Keeps an inbox",
        "Whatever you missed is there to open again.",
        "mountInbox(element, settings, { scope: session })",
      ],
      [
        "channels",
        "Goes further than the page",
        "The same message as push, email, Slack or Discord.",
        "await notify(doc, ['toast', 'push', 'email', 'slack'])",
      ],
      [
        "theme",
        "Dresses like your site",
        "It reads your colours, corners and typeface.",
        "host.show(themeNotification(doc, host))",
      ],
      [
        "language",
        "Speaks their language",
        "Your server sends a key. The page finds the words.",
        "await toast.success('settings.saved')",
      ],
    ];
    const max = isWide ? 70 : 44,
      text = (i) => this.fmt(this.docs[i][1], max),
      current = text(s.v);
    this.jsonNow = current;
    const typed = s.edited ?? current,
      shownLines = typed.split("\n");
    this.origin = s.edited === null ? this.trace(text(s.from).split("\n"), shownLines) : shownLines.map((_, i) => i);
    const jsonLines = shownLines.map((line, i) => ({
      parts: this.paintJson(line),
      tint: this.origin[i] < 0 ? "rgba(122,184,255,0.13)" : "transparent",
      edge: this.origin[i] < 0 ? "inset 2px 0 #7ab8ff" : "none",
    }));
    let place = -1;
    const rolling = s.auto && s.near && !s.hold;
    const shelves = this.shelf.map(([label, list]) => ({
      label,
      items: list.map(([name]) => {
        const i = ++place,
          on = i === s.v;
        return {
          label: name,
          on,
          color: on ? "#14171c" : "#4b515c",
          weight: on ? 600 : 400,
          bar: on ? "none" : "scaleX(0)",
          run: on && rolling ? (s.step % 2 ? "fillA" : "fillB") : "none",
          pick: () => this.show(i, true),
        };
      }),
    }));
    return {
      ...Object.fromEntries(
        [
          ["types", "type", ["Message", "Success", "Info", "Warning", "Error", "Loading", "HTML"]],
          ["themes", "theme", ["Light", "Dark"]],
          ["extras", "extra", ["None", "Quick actions", "Icons"]],
          ["times", "time", ["4 s", "6 s", "10 s", "Never"]],
          ["fuses", "fuse", ["On", "Off"]],
          ["closers", "closer", ["On", "Off"]],
          ["piles", "pile", ["Stacked", "Open list"]],
        ].map(([out, key, all]) => [
          out,
          all.map((label, i) => {
            const on = s.set[key] === label;
            return {
              label,
              on,
              line: i > 0,
              color: on ? "#14171c" : "#5a606b",
              weight: on ? 600 : 400,
              pick: () =>
                this.setState(
                  (x) => ({ set: { ...x.set, [key]: label } }),
                  () =>
                    key === "pile"
                      ? this.state.shot && this.fire([])
                      : this.fire([this.make(this.state.set.type, this.turn++)]),
                ),
            };
          }),
        ]),
      ),
      sendFlex: isWide ? "none" : "1 1 100%",
      sendGap: isWide ? "10px" : "0",
      sendAlign: isWide ? "flex-start" : "center",
      keyPad: isWide ? "14px" : "9px",
      shot: s.shot,
      spotName: s.set.spot[0].toUpperCase() + s.set.spot.slice(1).replace("-", " "),
      spots: ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"].map((id, i) => {
        const on = s.set.spot === id;
        return {
          on,
          label: "Send to " + id.replace("-", " "),
          x: ["3%", "36.5%", "70%"][i % 3],
          y: i < 3 ? "4.500%" : "78.500%",
          bg: on ? "#14171c" : "#ffffff",
          ink: on ? "#ffffff" : "#c4cad3",
          lift: on ? "0 10px 24px -10px rgba(16,24,40,0.55)" : "0 0 0 1px #dadde3",
          pick: () =>
            this.setState(
              (x) => ({ set: { ...x.set, spot: id } }),
              () => this.fire([this.make(this.state.set.type, this.turn++)]),
            ),
        };
      }),
      fireOne: () => this.fire([this.make(s.set.type, this.turn++)]),
      fireNone: () => this.fire([], { clear: true }),
      fireFive: () =>
        this.fire(["Message", "Success", "Error", "Info", "Warning"].map((t) => this.make(t, this.turn++))),
      fireRound: () =>
        this.fire(
          ["top-left", "top-center", "top-right", "bottom-right", "bottom-center", "bottom-left"].map((p, i) =>
            this.make(["Message", "Success", "Error", "Info", "Loading", "Warning"][i], this.turn++, p),
          ),
        ),
      fireDoc: () => {
        const d = s.custom ?? this.docs[s.v][1];
        this.fire([
          {
            code: "await toast.send(notification)",
            doc: {
              ...d,
              behavior: {
                ...d.behavior,
                ...(d.behavior?.sticky ? { closeButton: true } : { duration: d.behavior?.duration ?? 7000 }),
              },
            },
          },
        ]);
        this.setState({ auto: false });
      },
      lab: this.lab,
      sheet: this.sheet,
      page: this.page,
      index: this.index,
      codeH: isWide ? "660px" : "372px",
      stageH: isWide ? "660px" : "430px",
      codeSize: isWide ? "13px" : "12px",
      jsonLines,
      json: typed,
      typeJson: this.typeJson,
      shelves,
      liveDoc: s.custom ?? this.docs[s.shown][1],
      note: s.fault || (s.edited !== null ? "Your version" : s.v + 1 + " of " + this.docs.length),
      noteColor: s.fault ? "#ff9d95" : "#aeb5c1",
      edited: s.edited !== null,
      resetJson: () => this.show(s.v),
      prevDoc: () => this.show(s.v - 1, true),
      nextDoc: () => this.show(s.v + 1, true),
      playDocs: () => (s.auto ? this.setState({ auto: false }) : (this.show(s.v + 1), this.setState({ auto: true }))),
      docsLabel: s.auto ? "Pause the tour" : "Play the tour",
      docsIcon: s.auto ? PAUSE : PLAY,
      holdDocs: () => this.setState({ hold: true }),
      freeDocs: () => this.setState({ hold: false }),
      copyJsonLabel: s.copiedJson ? "Copied" : "Copy",
      copyJson: () => {
        navigator.clipboard?.writeText(typed).catch(() => {});
        this.setState({ copiedJson: true });
        clearTimeout(this.c2);
        this.c2 = this.later(1500, () => this.setState({ copiedJson: false }));
      },
      scene: this.scene,
      wide: isWide,
      narrow: !isWide,
      fit: "scale(" + scale.toFixed(4) + ")",
      sceneH: Math.round((isWide ? 726 : 890) * scale) + "px",
      clock: "9:41",
      file,
      lines,
      log: s.log.map(([at, text, status]) => ({ at, text, status, tone: status === "ok" ? "#9ddcb4" : "#ffd08a" })),
      hero: { ...(s.result ?? cards[s.card]), key: s.card + (s.result ? "r" : "") },
      world: this.world,
      ink: this.ink,
      codeBox: this.codeBox,
      slotA: this.slotA,
      slotB: this.slotB,
      handset: this.handset,
      fromslotA: () => {
        this.from = "A";
      },
      fromslotB: () => {
        this.from = "B";
      },
      apps: this.order.map((id) => ({
        name: names[id][1],
        short: names[id][2] ?? names[id][1],
        icon: names[id][0],
        on: s.kind === id,
        ink: s.kind === id ? "#14171c" : "#5a606b",
        send: () => {
          this.pause();
          this.send(id);
        },
      })),
      toggle: () => {
        if (s.playing) return this.pause();
        this.setState({ playing: true }, () => this.next());
      },
      playLabel: s.playing ? "Pause" : "Play all",
      playIcon: s.playing ? PAUSE : PLAY,
      install: s.copied ? "Copied to your clipboard" : "npm install sonner-ssr",
      copy: () => {
        navigator.clipboard?.writeText("npm install sonner-ssr").catch(() => {});
        this.setState({ copied: true });
        clearTimeout(this.c1);
        this.c1 = this.later(1500, () => this.setState({ copied: false }));
      },
      modes: [
        ["ssr", "From your server"],
        ["plain", "From the browser"],
      ].map(([id, label]) => ({
        label,
        on: s.mode === id,
        bg: s.mode === id ? "#ffffff" : "transparent",
        lift: s.mode === id ? "0 1px 3px rgba(16,24,40,0.2)" : "none",
        pick: () => {
          this.setState({ mode: id, view: "edit", savedAt: 0 }, () => {
            this.s0 && clearTimeout(this.s0);
            this.s0 = this.later(700, () => this.save());
          });
        },
      })),
      verdict:
        s.view === "done"
          ? ssr
            ? "The new page loaded and the message is there."
            : "The new page loaded and the message is gone."
          : s.view === "edit"
            ? "Press Save in the page."
            : "Saving, then moving to the profile page.",
      editing,
      viewing: s.view === "done",
      busy: s.view === "saving" || s.view === "blank",
      calm: s.view === "done" || s.view === "edit",
      fade: s.view === "blank" ? 0 : 1,
      saveLabel: s.view === "saving" ? "Saving" : "Save",
      save: () => s.view === "edit" && this.save(),
      edit: () => this.setState({ view: "edit", savedAt: 0 }),
      saved: !!s.savedAt,
      savedLand: s.savedAt === 1 && s.view === "done" ? "none" : "landA",
      savedCard: { face: "maya", title: "Profile saved", text: "Sent before the page changed", actions: [] },
      pageTitle: editing ? "Edit profile" : "Maya Chen",
      pageUrl: editing ? "pottersrow.example/profile/edit" : "pottersrow.example/profile",
      job,
      frames: steps.map(([id, code, note, from]) => ({
        code,
        note,
        on: s.step === id,
        bg: s.step === id ? "rgba(122,184,255,0.18)" : "transparent",
        fg: s.step === id ? "#ffffff" : "#aeb5c1",
        go: () => this.go(id, from),
      })),
      islandOpen: open,
      islandW: open ? "286px" : "96px",
      islandH: open ? "58px" : "29px",
      islandX: open ? "-143px" : "-48px",
      jobNote: phoneStep === "fail" ? "Waiting for you" : phoneAt + "% uploaded",
      ring: phoneAt,
      jobOn: phoneStep !== "off",
      jobDay: s.online ? "Tuesday, December 22" : "No signal",
      online: s.online,
      lineBg: s.online ? "#1fa855" : "#aab1bd",
      lineX: s.online ? "translateX(18px)" : "none",
      lineNote: s.online
        ? s.seen
          ? "Back again, and already up to date."
          : "Switch it off, then press a line."
        : "The card is frozen. Your server keeps going.",
      cut: () =>
        this.setState((x) => (x.online ? { online: false, seen: { step: x.step, at: x.at } } : { online: true })),
      ringColor: phoneStep === "fail" ? "#ff8d85" : "#6db0ff",
      wall,
      press: (e) => {
        this.touched = e.currentTarget.getBoundingClientRect();
      },
      past: s.past,
      kind2: s.kind2,
      most: isWide || s.all || s.kind2 !== "All" ? 99 : 8,
      folded: !isWide && !s.all && s.kind2 === "All",
      unfold: () => this.setState({ all: true }),
      sendCard: (it) => this.fire([it]),
      heard: (x, rect) => this.hear(x.value ?? x.label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), rect),
      kinds: ["All", "Success", "Information", "Warnings", "Errors", "Loading", "Messages", "Rich designs"].map(
        (label, i) => ({
          label,
          line: i > 0,
          on: s.kind2 === label,
          color: s.kind2 === label ? "#14171c" : "#5a606b",
          weight: s.kind2 === label ? 600 : 400,
          pick: () => this.setState({ kind2: label }),
        }),
      ),
      careRef: (el) => {
        this.careEl = el;
      },
      care: s.care,
      careBox: isWide ? "block" : "contents",
      careGap: isWide ? "22px" : "0",
      nextCare: (id) => {
        if (this.motion?.matches || s.careHeld || id !== s.care) return;
        const i = cares.findIndex((c) => c[0] === id);
        this.setState({ care: cares[(i + 1) % cares.length][0] });
      },
      careH: isWide ? "540px" : "470px",
      careCode: cares.find((c) => c[0] === s.care)[3],
      cares: cares.map(([id, label, text]) => ({
        label,
        text,
        on: s.care === id,
        rows: s.care === id ? "1fr" : "0fr",
        color: s.care === id ? "#14171c" : "#4b515c",
        weight: s.care === id ? 600 : 400,
        pick: () => {
          this.setState({ care: id, careHeld: true });
          const top = this.careEl?.getBoundingClientRect().top;
          if (!isWide && top < 60)
            this.careEl.scrollIntoView({ behavior: this.motion?.matches ? "auto" : "smooth", block: "start" });
        },
      })),
      rateTitle: s.stars ? "Thank you" : "How was your order?",
      rateText: s.stars
        ? "Your server saved " + s.stars + (s.stars === 1 ? " star" : " stars")
        : "Tall terracotta vase",
      stars: [1, 2, 3, 4, 5].map((n) => ({
        name: n + (n === 1 ? " star" : " stars"),
        on: s.stars === n,
        fill: n <= s.stars ? "#f6a821" : "rgba(246,168,33,0)",
        line: n <= s.stars ? "#f6a821" : "#8a919d",
        late: n * 35 + "ms",
        pick: () => {
          this.setState({ stars: n });
          this.hear("submit", null, ", answers: { stars: " + n + " }");
        },
      })),
      backs: Object.keys(servers).map((label) => ({
        label,
        on: s.back === label,
        fg: s.back === label ? "#ffffff" : "#aeb5c1",
        line: s.back === label ? "inset 0 -2px #7ab8ff" : "none",
        pick: () => this.setState({ back: label }),
      })),
      back: this.paint(servers[s.back]),
      stacks: Object.keys(samples).map((label) => ({
        label,
        on: s.stack === label,
        fg: s.stack === label ? "#ffffff" : "#aeb5c1",
        line: s.stack === label ? "inset 0 -2px #7ab8ff" : "none",
        pick: () => this.setState({ stack: label }),
      })),
      sample: this.paint(samples[s.stack]),
    };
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
                color: "#14171c",
                textDecoration: "none",
              }}
            >
              Docs
            </a>
            <a
              href={asset("/playground.html")}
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
                color: "#14171c",
                textDecoration: "none",
              }}
            >
              GitHub
            </a>
          </nav>
        </header>
        <main id="main">
          <section style={{ overflow: "hidden" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: "18px 48px",
                paddingTop: "clamp(18px, 2.6vw, 38px)",
              }}
            >
              <h1
                style={{
                  flex: "1 1 540px",
                  minWidth: "0",
                  margin: "0",
                  fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                  fontSize: "clamp(44px, 5.8vw, 84px)",
                  lineHeight: "0.98",
                  fontWeight: "500",
                  letterSpacing: "-0.045em",
                }}
              >
                Notifications your server controls
              </h1>
              <div style={{ flex: "0 1 400px", minWidth: "0" }}>
                <p style={{ margin: "0", color: "#4b515c", fontSize: "18px", lineHeight: "1.5" }}>
                  One line on your server puts a message on the screen. Your server can change it, take it back, and
                  hear the answer.
                </p>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "6px 20px",
                    marginTop: "16px",
                  }}
                >
                  <a
                    href={asset("/docs/index.html")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      minHeight: "48px",
                      padding: "0 20px",
                      border: "0",
                      borderRadius: "12px",
                      background: "#14171c",
                      color: "#ffffff",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      textDecoration: "none",
                      cursor: "pointer",
                    }}
                  >
                    Read the docs
                  </a>
                  <button
                    type="button"
                    onClick={v.copy}
                    style={{
                      minHeight: "48px",
                      padding: "0 4px",
                      border: "0",
                      background: "transparent",
                      color: "#14171c",
                      font: "400 15px 'JetBrains Mono', ui-monospace, monospace",
                      cursor: "pointer",
                    }}
                  >
                    {v.install}
                  </button>
                </div>
              </div>
            </div>
            <div ref={v.scene} style={{ marginTop: "clamp(30px, 3.6vw, 52px)" }}>
              {v.wide ? (
                <>
                  <div style={{ position: "relative", height: `${v.sceneH}` }}>
                    <div
                      ref={v.world}
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "0",
                        width: "1440px",
                        height: "690px",
                        marginLeft: "-720px",
                        transform: `${v.fit}`,
                        transformOrigin: "50% 0",
                      }}
                    >
                      <svg
                        aria-hidden="true"
                        width="1440"
                        height="690"
                        viewBox="0 0 1440 690"
                        style={{ position: "absolute", left: "0", top: "0" }}
                        fill="none"
                      >
                        <defs>
                          <linearGradient id="thread" gradientUnits="userSpaceOnUse" x1="376" y1="0" x2="1120" y2="0">
                            <stop offset="0" stopColor="#5aa9ff" />
                            <stop offset="0.5" stopColor="#8f8bff" />
                            <stop offset="1" stopColor="#4fb8f5" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M376 166.0C430 159.0 466 115.0 552 115.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.15"
                        />
                        <path
                          d="M376 167.2C430 162.0 466 122.0 552 118.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.22"
                        />
                        <path
                          d="M376 168.4C430 165.0 466 129.0 552 121.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.29"
                        />
                        <path
                          d="M376 169.6C430 168.0 466 136.0 552 124.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.36"
                        />
                        <path
                          d="M376 170.8C430 171.0 466 143.0 552 127.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.43"
                        />
                        <path
                          d="M376 172.0C430 174.0 466 150.0 552 130.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.5"
                        />
                        <path
                          d="M376 173.2C430 177.0 466 157.0 552 133.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.43"
                        />
                        <path
                          d="M376 174.4C430 180.0 466 164.0 552 136.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.36"
                        />
                        <path
                          d="M376 175.6C430 183.0 466 171.0 552 139.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.29"
                        />
                        <path
                          d="M376 176.8C430 186.0 466 178.0 552 142.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.22"
                        />
                        <path
                          d="M376 178.0C430 189.0 466 185.0 552 145.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.15"
                        />
                        <path
                          d="M376 170.0C476 167.0 420 445.0 566 498.0S830 533.0 950 492.0S1070 310.0 1120 280.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.15"
                        />
                        <path
                          d="M376 171.2C476 170.0 420 452.0 566 502.0S830 536.0 950 496.0S1070 314.0 1120 282.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.22"
                        />
                        <path
                          d="M376 172.4C476 173.0 420 459.0 566 506.0S830 539.0 950 500.0S1070 318.0 1120 284.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.29"
                        />
                        <path
                          d="M376 173.6C476 176.0 420 466.0 566 510.0S830 542.0 950 504.0S1070 322.0 1120 286.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.36"
                        />
                        <path
                          d="M376 174.8C476 179.0 420 473.0 566 514.0S830 545.0 950 508.0S1070 326.0 1120 288.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.43"
                        />
                        <path
                          d="M376 176.0C476 182.0 420 480.0 566 518.0S830 548.0 950 512.0S1070 330.0 1120 290.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.5"
                        />
                        <path
                          d="M376 177.2C476 185.0 420 487.0 566 522.0S830 551.0 950 516.0S1070 334.0 1120 292.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.43"
                        />
                        <path
                          d="M376 178.4C476 188.0 420 494.0 566 526.0S830 554.0 950 520.0S1070 338.0 1120 294.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.36"
                        />
                        <path
                          d="M376 179.6C476 191.0 420 501.0 566 530.0S830 557.0 950 524.0S1070 342.0 1120 296.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.29"
                        />
                        <path
                          d="M376 180.8C476 194.0 420 508.0 566 534.0S830 560.0 950 528.0S1070 346.0 1120 298.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.22"
                        />
                        <path
                          d="M376 182.0C476 197.0 420 515.0 566 538.0S830 563.0 950 532.0S1070 350.0 1120 300.0"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.15"
                        />
                      </svg>
                      <div
                        style={{
                          position: "absolute",
                          left: "36px",
                          top: "24px",
                          width: "344px",
                          height: "328px",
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
                          <span style={{ color: "#ffffff" }}>{v.file}</span>
                        </div>
                        <pre
                          ref={v.codeBox}
                          style={{
                            flex: "1",
                            margin: "0",
                            padding: "14px 18px",
                            font: "400 12px/1.75 'JetBrains Mono', ui-monospace, monospace",
                            overflow: "hidden",
                          }}
                        >
                          {v.lines.map((l, lKey) => (
                            <Fragment key={lKey}>
                              <div
                                style={{
                                  minHeight: "1.75em",
                                  margin: "0 -18px",
                                  padding: "0 18px",
                                  backgroundColor: `${l.ground}`,
                                }}
                                data-hot={l.hot}
                              >
                                {l.parts.map((c, cKey) => (
                                  <Fragment key={cKey}>
                                    <span style={{ color: `${c.color}` }}>{c.text}</span>
                                  </Fragment>
                                ))}
                              </div>
                            </Fragment>
                          ))}
                        </pre>
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          left: "36px",
                          top: "376px",
                          width: "344px",
                          height: "236px",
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
                          <span>What your server did</span>
                        </div>
                        <div
                          style={{
                            flex: "1",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "flex-end",
                            gap: "3px",
                            padding: "12px 18px 15px",
                            fontSize: "12.500px",
                            lineHeight: "1.6",
                          }}
                        >
                          {v.log.map((g, gKey) => (
                            <Fragment key={gKey}>
                              <div style={{ display: "flex", gap: "12px", whiteSpace: "nowrap" }}>
                                <span style={{ color: "#8f97a5" }}>{g.at}</span>
                                <span
                                  style={{ flex: "1", overflow: "hidden", textOverflow: "ellipsis", color: "#dfe3ea" }}
                                >
                                  {g.text}
                                </span>
                                <span style={{ color: `${g.tone}` }}>{g.status}</span>
                              </div>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          left: "540px",
                          top: "0",
                          width: "578px",
                          height: "478px",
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
                          <span
                            aria-hidden="true"
                            style={{ display: "flex", margin: "0 0 9px 19px", color: "#5b626d" }}
                          >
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
                          <div style={{ padding: "20px 26px" }}>
                            <div style={{ display: "flex", gap: "22px", color: "#5b626d" }}>
                              <span style={{ fontWeight: "600", color: "#b7492b" }}>Potter’s Row</span>
                              <span style={{ color: "#14171c" }}>Orders</span>
                              <span>Products</span>
                              <span>Customers</span>
                            </div>
                            <div
                              style={{
                                margin: "22px 0 14px",
                                fontSize: "25px",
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
                                <path
                                  d="M6 18h32c0 1.500-.1 2.800-.4 4H6.400c-.3-1.200-.4-2.500-.4-4Z"
                                  fill="#8a5518"
                                />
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
                          <div style={{ position: "absolute", right: "26px", top: "14px", width: "352px" }}>
                            <div ref={v.slotA} onPointerDown={v.fromslotA} onFocus={v.fromslotA} aria-live="polite">
                              <Toast item={v.hero} look="light" />
                            </div>
                          </div>
                        </div>
                      </div>
                      <div ref={v.handset} style={{ position: "absolute", left: "1104px", top: "26px" }}>
                        <div style={{ position: "relative", width: "300px", height: "628.0px" }}>
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: "-2.5px",
                              top: "112.0px",
                              width: "4px",
                              height: "24.0px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: "-2.5px",
                              top: "158.0px",
                              width: "4px",
                              height: "46.0px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: "-2.5px",
                              top: "214.0px",
                              width: "4px",
                              height: "46.0px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              right: "-2.5px",
                              top: "178.0px",
                              width: "4px",
                              height: "74.0px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: "0",
                              borderRadius: "52.0px",
                              background:
                                "linear-gradient(100deg, #8c8983 0%, #d8d5ce 4%, #a19e97 9%, #b4b1aa 50%, #a19e97 91%, #dcd9d2 96%, #85827c 100%)",
                              boxShadow:
                                "0 0 0 0.5px rgba(0,0,0,0.35), 0 40px 80px -24px rgba(16,24,40,0.42), 0 12px 26px -8px rgba(16,24,40,0.22)",
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: "3.4px",
                              borderRadius: "49.0px",
                              background: "#050608",
                            }}
                          />
                          <div
                            className="wall-w3"
                            style={{
                              position: "absolute",
                              inset: "10.0px",
                              borderRadius: "42.5px",
                              overflow: "hidden",
                              color: "#ffffff",
                              fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            }}
                          >
                            <div
                              style={{
                                position: "absolute",
                                left: "24px",
                                right: "22px",
                                top: "13px",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                fontSize: "13.5px",
                                fontWeight: "600",
                              }}
                            >
                              <span>{v.clock}</span>
                              <svg aria-hidden="true" width="58" height="12" viewBox="0 0 58 12" fill="#ffffff">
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
                                top: "9px",
                                width: "84px",
                                height: "25px",
                                marginLeft: "-42px",
                                borderRadius: "14px",
                                background: "#000000",
                              }}
                            />
                            <div
                              style={{ position: "absolute", left: "0", right: "0", top: "56px", textAlign: "center" }}
                            >
                              <div style={{ fontSize: "16px", fontWeight: "600" }}>Tuesday, December 22</div>
                              <div
                                style={{
                                  marginTop: "-4px",
                                  fontSize: "80px",
                                  lineHeight: "1.1",
                                  fontWeight: "600",
                                  letterSpacing: "-0.03em",
                                }}
                              >
                                {v.clock}
                              </div>
                            </div>
                            <div style={{ position: "absolute", left: "8px", right: "8px", top: "196px" }}>
                              <div ref={v.slotB} onPointerDown={v.fromslotB} onFocus={v.fromslotB} aria-live="polite">
                                <Toast item={v.hero} look="dark" />
                              </div>
                            </div>
                            <div
                              aria-hidden="true"
                              style={{
                                position: "absolute",
                                left: "34px",
                                right: "34px",
                                bottom: "34px",
                                display: "flex",
                                justifyContent: "space-between",
                              }}
                            >
                              <span
                                style={{
                                  width: "42px",
                                  height: "42px",
                                  borderRadius: "50%",
                                  display: "grid",
                                  placeItems: "center",
                                  background: "rgba(20,16,14,0.42)",
                                }}
                              >
                                <svg width="20" height="20" viewBox="0 0 20 20" fill="#ffffff">
                                  <path d="M6.300 2h7.400v2.200l-1.900 3.200v9.300c0 .7-.6 1.300-1.300 1.300h-1c-.7 0-1.300-.6-1.300-1.300V7.400L6.300 4.200Z" />
                                </svg>
                              </span>
                              <span
                                style={{
                                  width: "42px",
                                  height: "42px",
                                  borderRadius: "50%",
                                  display: "grid",
                                  placeItems: "center",
                                  background: "rgba(20,16,14,0.42)",
                                }}
                              >
                                <svg width="21" height="21" viewBox="0 0 20 20" fill="#ffffff" fillRule="evenodd">
                                  <path d="M7.200 3.500 6.100 5H3.800C2.800 5 2 5.800 2 6.800v7.400c0 1 .8 1.800 1.800 1.800h12.400c1 0 1.800-.8 1.800-1.800V6.800c0-1-.8-1.800-1.800-1.800h-2.300l-1.100-1.500ZM10 14a3.800 3.800 0 1 1 0-7.600 3.800 3.800 0 0 1 0 7.600Zm0-1.600a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z" />
                                </svg>
                              </span>
                            </div>
                            <div
                              aria-hidden="true"
                              style={{
                                position: "absolute",
                                left: "50%",
                                bottom: "7px",
                                width: "108px",
                                height: "4.5px",
                                marginLeft: "-54px",
                                borderRadius: "4px",
                                background: "#ffffff",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          left: "540px",
                          width: "560px",
                          top: "576px",
                          display: "flex",
                          justifyContent: "center",
                        }}
                      >
                        <div
                          className="dock"
                          role="group"
                          aria-label="Send a notification"
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "2px",
                            padding: "9px 8px 10px",
                            borderRadius: "22px",
                            background: "rgba(255,255,255,0.86)",
                            boxShadow: "0 0 0 0.5px rgba(16,24,40,0.2), 0 16px 36px -14px rgba(16,24,40,0.3)",
                          }}
                        >
                          {v.apps.map((p, pKey) => (
                            <Fragment key={pKey}>
                              <button
                                type="button"
                                onClick={p.send}
                                aria-label={p.name}
                                title={p.name}
                                aria-pressed={p.on}
                                style={{
                                  position: "relative",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "8px",
                                  width: "68px",
                                  minHeight: "44px",
                                  padding: "0",
                                  border: "0",
                                  background: "transparent",
                                  cursor: "pointer",
                                }}
                              >
                                <span className="lift" style={{ display: "block", width: "46px", height: "46px" }}>
                                  <Icon kind={p.icon} />
                                </span>
                                <span
                                  aria-hidden="true"
                                  style={{
                                    font: "500 12.500px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                    lineHeight: "1",
                                    color: `${p.ink}`,
                                  }}
                                >
                                  {p.short}
                                </span>
                              </button>
                            </Fragment>
                          ))}
                          <button
                            type="button"
                            onClick={v.toggle}
                            aria-label={v.playLabel}
                            title={v.playLabel}
                            style={{
                              display: "grid",
                              placeItems: "center",
                              width: "44px",
                              height: "44px",
                              padding: "0",
                              border: "0",
                              background: "transparent",
                              color: "#3b414b",
                              cursor: "pointer",
                            }}
                          >
                            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="currentColor">
                              <path d={v.playIcon} />
                            </svg>
                          </button>
                        </div>
                      </div>
                      <canvas
                        ref={v.ink}
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          left: "0",
                          top: "0",
                          width: "100%",
                          height: "100%",
                          pointerEvents: "none",
                        }}
                      />
                    </div>
                  </div>
                </>
              ) : null}
              {v.narrow ? (
                <>
                  <div style={{ position: "relative", height: `${v.sceneH}`, overflow: "hidden" }}>
                    <div
                      ref={v.world}
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "0",
                        width: "390px",
                        height: "890px",
                        marginLeft: "-195px",
                        transform: `${v.fit}`,
                        transformOrigin: "50% 0",
                      }}
                    >
                      <svg
                        aria-hidden="true"
                        width="390"
                        height="890"
                        viewBox="0 0 390 890"
                        style={{ position: "absolute", left: "0", top: "0" }}
                        fill="none"
                      >
                        <defs>
                          <linearGradient id="thread" gradientUnits="userSpaceOnUse" x1="150" y1="0" x2="240" y2="0">
                            <stop offset="0" stopColor="#5aa9ff" />
                            <stop offset="0.5" stopColor="#8f8bff" />
                            <stop offset="1" stopColor="#4fb8f5" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M185.0 250C170.0 280 165.0 300 180.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.15"
                        />
                        <path
                          d="M187.0 250C175.0 280 171.0 300 183.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.22"
                        />
                        <path
                          d="M189.0 250C180.0 280 177.0 300 186.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.29"
                        />
                        <path
                          d="M191.0 250C185.0 280 183.0 300 189.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.36"
                        />
                        <path
                          d="M193.0 250C190.0 280 189.0 300 192.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.43"
                        />
                        <path
                          d="M195.0 250C195.0 280 195.0 300 195.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.5"
                        />
                        <path
                          d="M197.0 250C200.0 280 201.0 300 198.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.43"
                        />
                        <path
                          d="M199.0 250C205.0 280 207.0 300 201.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.36"
                        />
                        <path
                          d="M201.0 250C210.0 280 213.0 300 204.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.29"
                        />
                        <path
                          d="M203.0 250C215.0 280 219.0 300 207.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.22"
                        />
                        <path
                          d="M205.0 250C220.0 280 225.0 300 210.0 330"
                          stroke="url(#thread)"
                          strokeWidth="1"
                          opacity="0.15"
                        />
                      </svg>
                      <div
                        style={{
                          position: "absolute",
                          left: "16px",
                          top: "0",
                          width: "358px",
                          height: "252px",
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
                          <span style={{ color: "#ffffff" }}>{v.file}</span>
                        </div>
                        <pre
                          ref={v.codeBox}
                          style={{
                            flex: "1",
                            margin: "0",
                            padding: "10px 18px",
                            font: "400 11.5px/1.62 'JetBrains Mono', ui-monospace, monospace",
                            overflow: "hidden",
                          }}
                        >
                          {v.lines.map((l, lKey) => (
                            <Fragment key={lKey}>
                              <div
                                style={{
                                  minHeight: "1.62em",
                                  margin: "0 -18px",
                                  padding: "0 18px",
                                  backgroundColor: `${l.ground}`,
                                }}
                                data-hot={l.hot}
                              >
                                {l.parts.map((c, cKey) => (
                                  <Fragment key={cKey}>
                                    <span style={{ color: `${c.color}` }}>{c.text}</span>
                                  </Fragment>
                                ))}
                              </div>
                            </Fragment>
                          ))}
                        </pre>
                      </div>
                      <div ref={v.handset} style={{ position: "absolute", left: "41px", top: "320px" }}>
                        <div style={{ position: "relative", width: "308px", height: "644.7px" }}>
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: "-2.5px",
                              top: "115.0px",
                              width: "4px",
                              height: "24.6px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: "-2.5px",
                              top: "162.2px",
                              width: "4px",
                              height: "47.2px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              left: "-2.5px",
                              top: "219.7px",
                              width: "4px",
                              height: "47.2px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <span
                            aria-hidden="true"
                            style={{
                              position: "absolute",
                              right: "-2.5px",
                              top: "182.7px",
                              width: "4px",
                              height: "76.0px",
                              borderRadius: "2px",
                              background: "#7d7a75",
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: "0",
                              borderRadius: "53.4px",
                              background:
                                "linear-gradient(100deg, #8c8983 0%, #d8d5ce 4%, #a19e97 9%, #b4b1aa 50%, #a19e97 91%, #dcd9d2 96%, #85827c 100%)",
                              boxShadow:
                                "0 0 0 0.5px rgba(0,0,0,0.35), 0 40px 80px -24px rgba(16,24,40,0.42), 0 12px 26px -8px rgba(16,24,40,0.22)",
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: "3.5px",
                              borderRadius: "50.3px",
                              background: "#050608",
                            }}
                          />
                          <div
                            className="wall-w3"
                            style={{
                              position: "absolute",
                              inset: "10.3px",
                              borderRadius: "43.6px",
                              overflow: "hidden",
                              color: "#ffffff",
                              fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            }}
                          >
                            <div
                              style={{
                                position: "absolute",
                                left: "24.6px",
                                right: "22.6px",
                                top: "13.3px",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                fontSize: "13.9px",
                                fontWeight: "600",
                              }}
                            >
                              <span>{v.clock}</span>
                              <svg aria-hidden="true" width="59.5" height="12.3" viewBox="0 0 58 12" fill="#ffffff">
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
                                top: "9.2px",
                                width: "86.2px",
                                height: "25.7px",
                                marginLeft: "-43.1px",
                                borderRadius: "14.4px",
                                background: "#000000",
                              }}
                            />
                            <div
                              style={{
                                position: "absolute",
                                left: "0",
                                right: "0",
                                top: "57.5px",
                                textAlign: "center",
                              }}
                            >
                              <div style={{ fontSize: "16.4px", fontWeight: "600" }}>Tuesday, December 22</div>
                              <div
                                style={{
                                  marginTop: "-4.1px",
                                  fontSize: "82.1px",
                                  lineHeight: "1.1",
                                  fontWeight: "600",
                                  letterSpacing: "-0.03em",
                                }}
                              >
                                {v.clock}
                              </div>
                            </div>
                            <div style={{ position: "absolute", left: "8.2px", right: "8.2px", top: "201.2px" }}>
                              <div ref={v.slotB} onPointerDown={v.fromslotB} onFocus={v.fromslotB} aria-live="polite">
                                <Toast item={v.hero} look="dark" />
                              </div>
                            </div>
                            <div
                              aria-hidden="true"
                              style={{
                                position: "absolute",
                                left: "34.9px",
                                right: "34.9px",
                                bottom: "34.9px",
                                display: "flex",
                                justifyContent: "space-between",
                              }}
                            >
                              <span
                                style={{
                                  width: "43.1px",
                                  height: "43.1px",
                                  borderRadius: "50%",
                                  display: "grid",
                                  placeItems: "center",
                                  background: "rgba(20,16,14,0.42)",
                                }}
                              >
                                <svg width="20.5" height="20.5" viewBox="0 0 20 20" fill="#ffffff">
                                  <path d="M6.300 2h7.400v2.200l-1.900 3.200v9.300c0 .7-.6 1.300-1.300 1.300h-1c-.7 0-1.300-.6-1.300-1.300V7.400L6.300 4.200Z" />
                                </svg>
                              </span>
                              <span
                                style={{
                                  width: "43.1px",
                                  height: "43.1px",
                                  borderRadius: "50%",
                                  display: "grid",
                                  placeItems: "center",
                                  background: "rgba(20,16,14,0.42)",
                                }}
                              >
                                <svg width="21.6" height="21.6" viewBox="0 0 20 20" fill="#ffffff" fillRule="evenodd">
                                  <path d="M7.200 3.500 6.100 5H3.800C2.800 5 2 5.800 2 6.800v7.400c0 1 .8 1.800 1.800 1.800h12.400c1 0 1.800-.8 1.800-1.800V6.800c0-1-.8-1.800-1.800-1.800h-2.300l-1.100-1.500ZM10 14a3.800 3.800 0 1 1 0-7.600 3.800 3.800 0 0 1 0 7.600Zm0-1.600a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z" />
                                </svg>
                              </span>
                            </div>
                            <div
                              aria-hidden="true"
                              style={{
                                position: "absolute",
                                left: "50%",
                                bottom: "7.2px",
                                width: "110.9px",
                                height: "4.6px",
                                marginLeft: "-55.4px",
                                borderRadius: "4px",
                                background: "#ffffff",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          left: "0",
                          right: "0",
                          top: "798px",
                          display: "flex",
                          justifyContent: "center",
                        }}
                      >
                        <div
                          className="dock"
                          role="group"
                          aria-label="Send a notification"
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "1px",
                            padding: "6px 5px",
                            borderRadius: "22px",
                            background: "rgba(255,255,255,0.86)",
                            boxShadow: "0 0 0 0.5px rgba(16,24,40,0.2), 0 16px 36px -14px rgba(16,24,40,0.3)",
                          }}
                        >
                          {v.apps.map((p, pKey) => (
                            <Fragment key={pKey}>
                              <button
                                type="button"
                                onClick={p.send}
                                aria-label={p.name}
                                title={p.name}
                                aria-pressed={p.on}
                                style={{
                                  position: "relative",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  gap: "8px",
                                  width: "44px",
                                  minHeight: "44px",
                                  padding: "0",
                                  border: "0",
                                  background: "transparent",
                                  cursor: "pointer",
                                }}
                              >
                                <span className="lift" style={{ display: "block", width: "37px", height: "37px" }}>
                                  <Icon kind={p.icon} />
                                </span>
                              </button>
                            </Fragment>
                          ))}
                          <button
                            type="button"
                            onClick={v.toggle}
                            aria-label={v.playLabel}
                            title={v.playLabel}
                            style={{
                              display: "grid",
                              placeItems: "center",
                              width: "44px",
                              height: "44px",
                              padding: "0",
                              border: "0",
                              background: "transparent",
                              color: "#3b414b",
                              cursor: "pointer",
                            }}
                          >
                            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="currentColor">
                              <path d={v.playIcon} />
                            </svg>
                          </button>
                        </div>
                      </div>
                      <canvas
                        ref={v.ink}
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          left: "0",
                          top: "0",
                          width: "100%",
                          height: "100%",
                          pointerEvents: "none",
                        }}
                      />
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </section>
          <section style={{ padding: "clamp(56px, 6.500vw, 100px) 0 clamp(64px, 7vw, 108px)" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  gap: "16px 48px",
                }}
              >
                <h2
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(34px, 4vw, 54px)",
                    lineHeight: "1.04",
                    fontWeight: "500",
                    letterSpacing: "-0.035em",
                    maxWidth: "680px",
                  }}
                >
                  Whatever your server needs to say
                </h2>
                <p style={{ maxWidth: "390px", margin: "0", color: "#4b515c" }}>
                  Press any card. Your server, at the bottom of the page, sends it to you.
                </p>
              </div>
              <div style={{ margin: "22px 0 20px" }}>
                <div
                  role="group"
                  aria-label="Show"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    margin: "0 -24px 0 -11px",
                    paddingRight: "24px",
                    overflowX: "auto",
                    whiteSpace: "nowrap",
                  }}
                >
                  {v.kinds.map((o, oKey) => (
                    <Fragment key={oKey}>
                      {o.line ? (
                        <>
                          <span
                            aria-hidden="true"
                            style={{ flex: "none", width: "1px", height: "17px", background: "#cdd1d8" }}
                          />
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={o.pick}
                        aria-pressed={o.on}
                        style={{
                          flex: "none",
                          minHeight: "46px",
                          padding: "0 11px",
                          border: "0",
                          background: "transparent",
                          color: `${o.color}`,
                          font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                          cursor: "pointer",
                        }}
                      >
                        {o.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
              </div>
              <Gallery filter={v.kind2} max={v.most} onSend={v.sendCard} onAct={v.heard} />
              {v.folded ? (
                <>
                  <button
                    type="button"
                    onClick={v.unfold}
                    style={{
                      display: "block",
                      width: "100%",
                      minHeight: "50px",
                      marginTop: "4px",
                      border: "1px solid #cfd4dc",
                      borderRadius: "13px",
                      background: "transparent",
                      color: "#14171c",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    Show all 30
                  </button>
                </>
              ) : null}
            </div>
          </section>
          <section style={{ background: "#ffffff", padding: "clamp(72px, 8.500vw, 128px) 0" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "36px clamp(36px, 5vw, 80px)",
              }}
            >
              <div style={{ flex: "1 1 320px", minWidth: "0" }}>
                <h2
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(34px, 4vw, 54px)",
                    lineHeight: "1.04",
                    fontWeight: "500",
                    letterSpacing: "-0.035em",
                  }}
                >
                  The page changes. The message stays.
                </h2>
                <p style={{ maxWidth: "400px", margin: "18px 0 24px", color: "#4b515c" }}>
                  Save something and the site moves to another page. A toast made in the browser is lost on the way. One
                  from your server is waiting when the page opens.
                </p>
                <div
                  role="group"
                  aria-label="Compare"
                  style={{ display: "inline-flex", padding: "3px", borderRadius: "12px", background: "#e3e5ea" }}
                >
                  {v.modes.map((m, mKey) => (
                    <Fragment key={mKey}>
                      <button
                        type="button"
                        onClick={m.pick}
                        aria-pressed={m.on}
                        style={{
                          minHeight: "44px",
                          padding: "0 17px",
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
                <p style={{ minHeight: "52px", maxWidth: "360px", margin: "16px 0 0", color: "#4b515c" }}>
                  {v.verdict}
                </p>
              </div>
              <div style={{ flex: "2 1 560px", minWidth: "0" }}>
                <div
                  style={{
                    width: "100%",
                    height: "500px",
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
                        <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }} />
                        <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }} />
                        <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }} />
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
                      {v.busy ? (
                        <>
                          <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 16 16"
                            fill="none"
                            strokeWidth="2"
                            style={{ animation: "turn 800ms linear infinite" }}
                          >
                            <circle cx="8" cy="8" r="6" stroke="#cfd6df" />
                            <path d="M8 2a6 6 0 0 1 6 6" stroke="#1a6fe8" strokeLinecap="round" />
                          </svg>
                        </>
                      ) : null}
                      {v.calm ? (
                        <>
                          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
                            <rect width="16" height="16" rx="4" fill="#b7492b" />
                            <path
                              d="M5.500 3.500h5l-.700 1.800c1.500 1 2.200 2.300 2.200 3.900 0 1.700-.9 3-2 3.800H6c-1.100-.8-2-2.100-2-3.800 0-1.600.7-2.900 2.200-3.900Z"
                              fill="#ffe9d2"
                            />
                          </svg>
                        </>
                      ) : null}
                      <span
                        style={{
                          flex: "1",
                          minWidth: "0",
                          overflow: "hidden",
                          whiteSpace: "nowrap",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {v.pageTitle}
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
                        {v.pageUrl}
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
                    <div
                      style={{
                        boxSizing: "border-box",
                        height: "100%",
                        padding: "24px clamp(18px, 3vw, 40px)",
                        opacity: `${v.fade}`,
                        transition: "opacity 200ms",
                      }}
                    >
                      {v.editing ? (
                        <>
                          <div style={{ maxWidth: "360px" }}>
                            <div style={{ fontSize: "25px", fontWeight: "600", letterSpacing: "-0.02em" }}>
                              Edit profile
                            </div>
                            <div style={{ marginTop: "14px" }}>
                              <div style={{ color: "#5b626d", fontSize: "13px" }}>Name</div>
                              <div
                                style={{
                                  marginTop: "4px",
                                  padding: "9px 12px",
                                  border: "1px solid #d5dae1",
                                  borderRadius: "9px",
                                  fontSize: "15px",
                                }}
                              >
                                Maya Chen
                              </div>
                            </div>
                            <div style={{ marginTop: "14px" }}>
                              <div style={{ color: "#5b626d", fontSize: "13px" }}>Studio</div>
                              <div
                                style={{
                                  marginTop: "4px",
                                  padding: "9px 12px",
                                  border: "1px solid #d5dae1",
                                  borderRadius: "9px",
                                  fontSize: "15px",
                                }}
                              >
                                Potter’s Row, Lisbon
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={v.save}
                              style={{
                                minHeight: "44px",
                                marginTop: "18px",
                                padding: "0 20px",
                                border: "0",
                                borderRadius: "9px",
                                background: "#b7492b",
                                color: "#ffffff",
                                font: "600 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                cursor: "pointer",
                              }}
                            >
                              {v.saveLabel}
                            </button>
                          </div>
                        </>
                      ) : null}
                      {v.viewing ? (
                        <>
                          <div style={{ display: "flex", alignItems: "center", gap: "18px", paddingTop: "84px" }}>
                            <div style={{ flex: "none", width: "76px", height: "76px" }}>
                              <Icon kind="maya" />
                            </div>
                            <div>
                              <div style={{ fontSize: "25px", fontWeight: "600", letterSpacing: "-0.02em" }}>
                                Maya Chen
                              </div>
                              <div style={{ color: "#5b626d", fontSize: "15px" }}>Potter’s Row, Lisbon</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={v.edit}
                            style={{
                              minHeight: "44px",
                              marginTop: "16px",
                              padding: "0 18px",
                              border: "1px solid #d5dae1",
                              borderRadius: "9px",
                              background: "#ffffff",
                              color: "#14171c",
                              font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                              cursor: "pointer",
                            }}
                          >
                            Edit profile
                          </button>
                          <div
                            style={{
                              display: "flex",
                              gap: "12px",
                              marginTop: "24px",
                              paddingTop: "20px",
                              borderTop: "1px solid #eceef2",
                            }}
                          >
                            <div
                              style={{
                                flex: "1 1 0",
                                minWidth: "0",
                                maxWidth: "150px",
                                aspectRatio: "1.25",
                                display: "grid",
                                placeItems: "center",
                                borderRadius: "12px",
                                background: "#f3efe9",
                              }}
                            >
                              <svg aria-hidden="true" viewBox="0 0 44 44" style={{ width: "62%" }}>
                                <path
                                  d="M17 7h10l-1.500 5c5 3 7.500 7.500 7.500 13 0 6-3 10-6.500 12.500h-9C14 35 11 31 11 25c0-5.500 2.500-10 7.500-13Z"
                                  fill="#b7492b"
                                />
                                <path
                                  d="M11.400 21.500h21.200c.4 1.700.5 3.400.300 5.200H11.100c-.2-1.800-.1-3.500.3-5.200Z"
                                  fill="#f0c9a4"
                                />
                              </svg>
                            </div>
                            <div
                              style={{
                                flex: "1 1 0",
                                minWidth: "0",
                                maxWidth: "150px",
                                aspectRatio: "1.25",
                                display: "grid",
                                placeItems: "center",
                                borderRadius: "12px",
                                background: "#f3efe9",
                              }}
                            >
                              <svg aria-hidden="true" viewBox="0 0 44 44" style={{ width: "62%" }}>
                                <path
                                  d="M31 16h3.500a5.500 5.500 0 0 1 0 14H31"
                                  fill="none"
                                  stroke="#3c6e71"
                                  strokeWidth="3"
                                />
                                <path d="M10 12h22v18c0 4-3 7-7 7h-8c-4 0-7-3-7-7Z" fill="#3c6e71" />
                                <path d="M10 12h22v5.500H10Z" fill="#dfeae6" />
                              </svg>
                            </div>
                            <div
                              style={{
                                flex: "1 1 0",
                                minWidth: "0",
                                maxWidth: "150px",
                                aspectRatio: "1.25",
                                display: "grid",
                                placeItems: "center",
                                borderRadius: "12px",
                                background: "#f3efe9",
                              }}
                            >
                              <svg aria-hidden="true" viewBox="0 0 44 44" style={{ width: "62%" }}>
                                <path d="M6 18h32c0 9-5 15-11 17.500h-10C11 33 6 27 6 18Z" fill="#d79a3a" />
                                <path
                                  d="M6 18h32c0 1.500-.1 2.800-.4 4H6.400c-.3-1.200-.4-2.500-.4-4Z"
                                  fill="#8a5518"
                                />
                              </svg>
                            </div>
                            <div
                              style={{
                                flex: "1 1 0",
                                minWidth: "0",
                                maxWidth: "150px",
                                aspectRatio: "1.25",
                                display: "grid",
                                placeItems: "center",
                                borderRadius: "12px",
                                background: "#f3efe9",
                              }}
                            >
                              <svg aria-hidden="true" viewBox="0 0 44 44" style={{ width: "62%" }}>
                                <circle cx="22" cy="22" r="16" fill="#51658c" />
                                <circle cx="22" cy="22" r="10.500" fill="#8ea1c4" />
                                <circle cx="22" cy="22" r="9" fill="#51658c" />
                              </svg>
                            </div>
                          </div>
                        </>
                      ) : null}
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        right: "14px",
                        top: "14px",
                        width: "min(356px, calc(100% - 28px))",
                      }}
                    >
                      {v.saved ? (
                        <>
                          <div
                            aria-live="polite"
                            style={{ animation: `${v.savedLand} 520ms cubic-bezier(0.25, 0.9, 0.3, 1)` }}
                          >
                            <Toast item={v.savedCard} look="light" />
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
          <section style={{ padding: "clamp(72px, 8.500vw, 128px) 0 0", overflow: "hidden" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: "48px clamp(36px, 5vw, 80px)",
              }}
            >
              <div style={{ flex: "1 1 520px", minWidth: "0", paddingBottom: "clamp(0px, 7vw, 110px)" }}>
                <h2
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(34px, 4vw, 54px)",
                    lineHeight: "1.04",
                    fontWeight: "500",
                    letterSpacing: "-0.035em",
                  }}
                >
                  Your server stays in charge
                </h2>
                <p style={{ maxWidth: "460px", margin: "18px 0 30px", color: "#4b515c" }}>
                  The card is already on the phone, and every line on your server still changes it. Press them in any
                  order.
                </p>
                <div
                  style={{
                    width: "100%",
                    maxWidth: "640px",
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
                    <span aria-hidden="true" style={{ display: "flex", gap: "8px" }}>
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }} />
                    </span>
                    <span>upload.ts, on your server</span>
                  </div>
                  <div style={{ padding: "16px 20px 20px", fontSize: "clamp(12.500px, 1vw, 14px)", lineHeight: "1.9" }}>
                    {v.frames.map((f, fKey) => (
                      <Fragment key={fKey}>
                        <button
                          type="button"
                          onClick={f.go}
                          aria-pressed={f.on}
                          style={{
                            display: "flex",
                            gap: "16px",
                            width: "100%",
                            minHeight: "44px",
                            alignItems: "center",
                            padding: "0 12px",
                            border: "0",
                            borderRadius: "9px",
                            background: `${f.bg}`,
                            color: `${f.fg}`,
                            font: "inherit",
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          <span style={{ flex: "1" }}>{f.code}</span>
                          <span
                            style={{
                              fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                              fontSize: "14px",
                            }}
                          >
                            {f.note}
                          </span>
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "6px 18px",
                    maxWidth: "640px",
                    marginTop: "14px",
                  }}
                >
                  <button
                    type="button"
                    role="switch"
                    onClick={v.cut}
                    aria-checked={v.online}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "11px",
                      minHeight: "44px",
                      padding: "0",
                      border: "0",
                      background: "transparent",
                      color: "#14171c",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        position: "relative",
                        width: "46px",
                        height: "28px",
                        borderRadius: "14px",
                        background: `${v.lineBg}`,
                        transition: "background-color 260ms",
                      }}
                    >
                      <span
                        style={{
                          position: "absolute",
                          left: "3px",
                          top: "3px",
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          background: "#ffffff",
                          boxShadow: "0 1px 3px rgba(16,24,40,0.35)",
                          transform: `${v.lineX}`,
                          transition: "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                      />
                    </span>
                    Phone has signal
                  </button>
                  <span style={{ flex: "1 1 260px", color: "#4b515c", fontSize: "16px" }}>{v.lineNote}</span>
                </div>
              </div>
              <div style={{ flex: "0 0 auto", height: "600px", margin: "0 auto", overflow: "visible" }}>
                <div className="device" style={{ position: "relative", width: "344px", height: "720.1px" }}>
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: "-2.5px",
                      top: "128.4px",
                      width: "4px",
                      height: "27.5px",
                      borderRadius: "2px",
                      background: "#7d7a75",
                    }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: "-2.5px",
                      top: "181.2px",
                      width: "4px",
                      height: "52.7px",
                      borderRadius: "2px",
                      background: "#7d7a75",
                    }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: "-2.5px",
                      top: "245.4px",
                      width: "4px",
                      height: "52.7px",
                      borderRadius: "2px",
                      background: "#7d7a75",
                    }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      right: "-2.5px",
                      top: "204.1px",
                      width: "4px",
                      height: "84.9px",
                      borderRadius: "2px",
                      background: "#7d7a75",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      inset: "0",
                      borderRadius: "59.6px",
                      background:
                        "linear-gradient(100deg, #8c8983 0%, #d8d5ce 4%, #a19e97 9%, #b4b1aa 50%, #a19e97 91%, #dcd9d2 96%, #85827c 100%)",
                      boxShadow:
                        "0 0 0 0.5px rgba(0,0,0,0.35), 0 40px 80px -24px rgba(16,24,40,0.42), 0 12px 26px -8px rgba(16,24,40,0.22)",
                    }}
                  />
                  <div
                    style={{ position: "absolute", inset: "3.9px", borderRadius: "56.2px", background: "#050608" }}
                  />
                  <div
                    className="wall-w4"
                    style={{
                      position: "absolute",
                      inset: "11.5px",
                      borderRadius: "48.7px",
                      overflow: "hidden",
                      color: "#ffffff",
                      fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        left: "27.5px",
                        right: "25.2px",
                        top: "14.9px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "15.5px",
                        fontWeight: "600",
                      }}
                    >
                      <span>{v.clock}</span>
                      <svg aria-hidden="true" width="66.5" height="13.8" viewBox="0 0 58 12" fill="#ffffff">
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
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "11px",
                        width: `${v.islandW}`,
                        height: `${v.islandH}`,
                        marginLeft: `${v.islandX}`,
                        boxSizing: "border-box",
                        display: "flex",
                        alignItems: "center",
                        gap: "11px",
                        padding: "0 14px",
                        borderRadius: "30px",
                        background: "#000000",
                        overflow: "hidden",
                        transition:
                          "width 420ms cubic-bezier(0.3, 1.25, 0.5, 1), height 420ms cubic-bezier(0.3, 1.25, 0.5, 1), margin 420ms cubic-bezier(0.3, 1.25, 0.5, 1)",
                        zIndex: "2",
                      }}
                    >
                      {v.islandOpen ? (
                        <>
                          <div style={{ flex: "none", width: "34px", height: "34px" }}>
                            <Icon kind="file" />
                          </div>
                          <span
                            style={{
                              flex: "1",
                              minWidth: "0",
                              fontSize: "14px",
                              lineHeight: "1.3",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            <span style={{ display: "block", fontWeight: "600" }}>product-film.mp4</span>
                            <span style={{ color: "#b9bec8" }}>{v.jobNote}</span>
                          </span>
                          <svg
                            aria-hidden="true"
                            width="32"
                            height="32"
                            viewBox="0 0 32 32"
                            fill="none"
                            strokeWidth="3.500"
                          >
                            <circle cx="16" cy="16" r="12.500" stroke="#2f343d" />
                            <circle
                              cx="16"
                              cy="16"
                              r="12.500"
                              stroke={v.ringColor}
                              strokeLinecap="round"
                              strokeDasharray={`${v.ring} 100`}
                              pathLength="100"
                              transform="rotate(-90 16 16)"
                            />
                          </svg>
                        </>
                      ) : null}
                    </div>
                    <div style={{ position: "absolute", left: "0", right: "0", top: "84.9px", textAlign: "center" }}>
                      <div style={{ fontSize: "18.3px", fontWeight: "600" }}>{v.jobDay}</div>
                      <div
                        style={{
                          marginTop: "-4.6px",
                          fontSize: "91.7px",
                          lineHeight: "1.1",
                          fontWeight: "600",
                          letterSpacing: "-0.03em",
                        }}
                      >
                        {v.clock}
                      </div>
                    </div>
                    <div style={{ position: "absolute", left: "9.2px", right: "9.2px", top: "254.6px" }}>
                      {v.jobOn ? (
                        <>
                          <div style={{ animation: "landA 520ms cubic-bezier(0.25, 0.9, 0.3, 1)" }}>
                            <Toast item={v.job} look="dark" />
                          </div>
                        </>
                      ) : null}
                    </div>
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: "39.0px",
                        right: "39.0px",
                        bottom: "39.0px",
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span
                        style={{
                          width: "48.2px",
                          height: "48.2px",
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          background: "rgba(20,16,14,0.42)",
                        }}
                      >
                        <svg width="22.9" height="22.9" viewBox="0 0 20 20" fill="#ffffff">
                          <path d="M6.300 2h7.400v2.200l-1.900 3.200v9.300c0 .7-.6 1.300-1.300 1.300h-1c-.7 0-1.300-.6-1.300-1.300V7.400L6.300 4.200Z" />
                        </svg>
                      </span>
                      <span
                        style={{
                          width: "48.2px",
                          height: "48.2px",
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          background: "rgba(20,16,14,0.42)",
                        }}
                      >
                        <svg width="24.1" height="24.1" viewBox="0 0 20 20" fill="#ffffff" fillRule="evenodd">
                          <path d="M7.200 3.500 6.100 5H3.800C2.800 5 2 5.800 2 6.800v7.400c0 1 .8 1.800 1.800 1.800h12.400c1 0 1.800-.8 1.800-1.800V6.800c0-1-.8-1.800-1.800-1.800h-2.300l-1.100-1.500ZM10 14a3.800 3.800 0 1 1 0-7.600 3.800 3.800 0 0 1 0 7.600Zm0-1.600a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z" />
                        </svg>
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: "50%",
                        bottom: "8.0px",
                        width: "123.8px",
                        height: "5.2px",
                        marginLeft: "-61.9px",
                        borderRadius: "4px",
                        background: "#ffffff",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
          <section
            className="wall-w5"
            style={{
              position: "relative",
              color: "#ffffff",
              padding: "clamp(80px, 9vw, 136px) 0 clamp(88px, 10vw, 150px)",
            }}
          >
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
              }}
            >
              <h2
                style={{
                  margin: "0",
                  fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                  fontSize: "clamp(34px, 4vw, 54px)",
                  lineHeight: "1.04",
                  fontWeight: "500",
                  letterSpacing: "-0.035em",
                  maxWidth: "720px",
                }}
              >
                The answer goes back to your server
              </h2>
              <p style={{ maxWidth: "440px", margin: "18px 0 0", fontSize: "18px" }}>
                Reply, approve or rate. Watch it land on your server, at the bottom of the page.
              </p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 330px), 1fr))",
                  gap: "16px",
                  marginTop: "clamp(36px, 4.500vw, 64px)",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px", paddingTop: "0" }}>
                  <div onPointerDown={v.press} onFocus={v.press}>
                    <Toast item={v.wall.msg} look="light" />
                  </div>
                  <div onPointerDown={v.press} onFocus={v.press}>
                    <Toast item={v.wall.deploy} look="dark" />
                  </div>
                </div>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: "16px", paddingTop: "clamp(0px, 3vw, 46px)" }}
                >
                  <div onPointerDown={v.press} onFocus={v.press}>
                    <Toast item={v.wall.group} look="dark" />
                  </div>
                  <div onPointerDown={v.press} onFocus={v.press}>
                    <Toast item={v.wall.cal} look="light" />
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                    paddingTop: "clamp(0px, 1.2vw, 18px)",
                  }}
                >
                  <div
                    onPointerDown={v.press}
                    onFocus={v.press}
                    style={{
                      boxSizing: "border-box",
                      padding: "14px",
                      borderRadius: "22px",
                      background: "rgba(252,252,253,0.92)",
                      color: "#14171c",
                      boxShadow: "0 0 0 0.5px rgba(16,24,40,0.13), 0 20px 48px -14px rgba(10,14,28,0.42)",
                    }}
                  >
                    <div
                      style={{ fontSize: "15.500px", lineHeight: "1.35", fontWeight: "600", letterSpacing: "-0.01em" }}
                    >
                      {v.rateTitle}
                    </div>
                    <div style={{ fontSize: "14.500px", lineHeight: "1.4", color: "#3f444d" }}>{v.rateText}</div>
                    <div role="group" aria-label="Rating" style={{ display: "flex", margin: "6px 0 -6px -10px" }}>
                      {v.stars.map((x, xKey) => (
                        <Fragment key={xKey}>
                          <button
                            type="button"
                            onClick={x.pick}
                            aria-label={x.name}
                            aria-pressed={x.on}
                            style={{
                              display: "grid",
                              placeItems: "center",
                              width: "46px",
                              height: "46px",
                              padding: "0",
                              border: "0",
                              background: "transparent",
                              cursor: "pointer",
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              width="30"
                              height="30"
                              viewBox="0 0 22 22"
                              strokeLinejoin="round"
                              strokeWidth="1.300"
                              stroke={x.line}
                              fill={x.fill}
                              style={{ transition: "fill 240ms, stroke 240ms", transitionDelay: `${x.late}` }}
                            >
                              <path d="M11 2.200l2.700 5.500 6.100.9-4.400 4.300 1 6L11 16.100l-5.400 2.800 1-6L2.200 8.600l6.100-.9Z" />
                            </svg>
                          </button>
                        </Fragment>
                      ))}
                    </div>
                  </div>
                  <div onPointerDown={v.press} onFocus={v.press}>
                    <Toast item={v.wall.call} look="dark" />
                  </div>
                </div>
              </div>
            </div>
          </section>
          <section style={{ padding: "clamp(72px, 8.500vw, 128px) 0" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "36px clamp(36px, 5vw, 80px)",
              }}
            >
              <div style={{ display: `${v.careBox}`, flex: "1 1 340px", minWidth: "0" }}>
                <div style={{ flex: "1 1 100%" }}>
                  <h2
                    style={{
                      margin: "0",
                      fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                      fontSize: "clamp(34px, 4vw, 54px)",
                      lineHeight: "1.04",
                      fontWeight: "500",
                      letterSpacing: "-0.035em",
                    }}
                  >
                    It picks the right moment
                  </h2>
                  <p style={{ maxWidth: "420px", margin: `18px 0 ${v.careGap}`, color: "#4b515c" }}>
                    Your server sends. A small queue in the page decides when to show it.
                  </p>
                </div>
                <div role="group" aria-label="What it takes care of" style={{ flex: "1 1 100%", order: "2" }}>
                  {v.cares.map((c, cKey) => (
                    <Fragment key={cKey}>
                      <button
                        type="button"
                        onClick={c.pick}
                        aria-pressed={c.on}
                        style={{
                          position: "relative",
                          display: "block",
                          width: "100%",
                          minHeight: "48px",
                          padding: "12px 0",
                          border: "0",
                          borderTop: "1px solid #dadde3",
                          background: "transparent",
                          color: `${c.color}`,
                          textAlign: "left",
                          font: `${c.weight} 17px/1.4 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                          cursor: "pointer",
                        }}
                      >
                        {c.label}
                        <span
                          style={{
                            display: "grid",
                            gridTemplateRows: `${c.rows}`,
                            transition: "grid-template-rows 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                          }}
                        >
                          <span
                            style={{
                              overflow: "hidden",
                              minHeight: "0",
                              color: "#4b515c",
                              fontWeight: "400",
                              fontSize: "16px",
                            }}
                          >
                            {c.text}
                          </span>
                        </span>
                      </button>
                    </Fragment>
                  ))}
                </div>
              </div>
              <div style={{ flex: "2 1 600px", minWidth: "0", order: "1", scrollMarginTop: "90px" }} ref={v.careRef}>
                <div
                  style={{
                    height: `${v.careH}`,
                    padding: "clamp(14px, 2.200vw, 30px)",
                    boxSizing: "border-box",
                    borderRadius: "18px",
                    background: "#dde6f0",
                  }}
                >
                  <Scene scene={v.care} onDone={v.nextCare} style="display: block; width: 100%; height: 100%" />
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "4px 18px",
                    alignItems: "baseline",
                    padding: "14px 4px 0",
                    font: "400 14px/1.6 'JetBrains Mono', ui-monospace, monospace",
                    color: "#14171c",
                  }}
                >
                  <span style={{ overflowWrap: "anywhere" }}>{v.careCode}</span>
                </div>
              </div>
            </div>
          </section>
          <section style={{ background: "#ffffff", padding: "clamp(72px, 8.500vw, 128px) 0" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "44px clamp(36px, 6vw, 96px)",
              }}
            >
              <div style={{ flex: "1 1 480px", minWidth: "0" }}>
                <h2
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(34px, 4vw, 54px)",
                    lineHeight: "1.04",
                    fontWeight: "500",
                    letterSpacing: "-0.035em",
                  }}
                >
                  Put it where you want
                </h2>
                <p style={{ maxWidth: "460px", margin: "18px 0 30px", color: "#4b515c" }}>
                  Choose the type, the look and the corner. Point at a stack to open it, or drag a card away.
                </p>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Type</div>
                  <div
                    role="group"
                    aria-label="Type"
                    style={{
                      flex: "1 1 300px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.types.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Theme</div>
                  <div
                    role="group"
                    aria-label="Theme"
                    style={{
                      flex: "1 1 200px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.themes.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Actions</div>
                  <div
                    role="group"
                    aria-label="Actions"
                    style={{
                      flex: "1 1 300px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.extras.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Closes after</div>
                  <div
                    role="group"
                    aria-label="Closes after"
                    style={{
                      flex: "1 1 300px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.times.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Countdown</div>
                  <div
                    role="group"
                    aria-label="Countdown"
                    style={{
                      flex: "1 1 200px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.fuses.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Close button</div>
                  <div
                    role="group"
                    aria-label="Close button"
                    style={{
                      flex: "1 1 200px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.closers.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0 16px",
                    borderTop: "1px solid #e4e6eb",
                  }}
                >
                  <div style={{ flex: "none", width: "104px", color: "#5a606b" }}>Stacking</div>
                  <div
                    role="group"
                    aria-label="Stacking"
                    style={{
                      flex: "1 1 200px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      marginLeft: "-7px",
                    }}
                  >
                    {v.piles.map((o, oKey) => (
                      <Fragment key={oKey}>
                        {o.line ? (
                          <>
                            <span aria-hidden="true" style={{ width: "1px", height: "17px", background: "#cdd1d8" }} />
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={o.pick}
                          aria-pressed={o.on}
                          style={{
                            minHeight: "50px",
                            padding: "0 7px",
                            border: "0",
                            background: "transparent",
                            color: `${o.color}`,
                            font: `${o.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                            cursor: "pointer",
                          }}
                        >
                          {o.label}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ flex: "1 1 440px", minWidth: "0" }}>
                <div
                  role="group"
                  aria-label="Position"
                  style={{
                    position: "relative",
                    aspectRatio: "1.5",
                    borderRadius: "16px",
                    background: "#f5f5f7",
                    boxShadow: "inset 0 0 0 1px #dadde3",
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: "0",
                      right: "0",
                      top: "50%",
                      marginTop: "-30px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                        fontSize: "30px",
                        lineHeight: "36px",
                        letterSpacing: "-0.03em",
                        fontWeight: "500",
                      }}
                    >
                      {v.spotName}
                    </div>
                    <div style={{ color: "#5a606b", fontSize: "15px" }}>Press a corner to send one there</div>
                  </div>
                  {v.spots.map((o, oKey) => (
                    <Fragment key={oKey}>
                      <button
                        type="button"
                        onClick={o.pick}
                        aria-label={o.label}
                        aria-pressed={o.on}
                        className="spot"
                        style={{
                          position: "absolute",
                          left: `${o.x}`,
                          top: `${o.y}`,
                          width: "27%",
                          height: "17%",
                          minHeight: "44px",
                          padding: "0 12px",
                          border: "0",
                          borderRadius: "12px",
                          background: `${o.bg}`,
                          boxShadow: `${o.lift}`,
                          cursor: "pointer",
                        }}
                      >
                        <span aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: "9px" }}>
                          <span
                            style={{
                              flex: "none",
                              width: "20px",
                              height: "20px",
                              borderRadius: "50%",
                              background: `${o.ink}`,
                            }}
                          />
                          <span style={{ flex: "1" }}>
                            <span
                              style={{
                                display: "block",
                                width: "62%",
                                height: "5px",
                                borderRadius: "3px",
                                background: `${o.ink}`,
                              }}
                            />
                            <span
                              style={{
                                display: "block",
                                width: "92%",
                                height: "5px",
                                marginTop: "5px",
                                borderRadius: "3px",
                                opacity: "0.55",
                                background: `${o.ink}`,
                              }}
                            />
                          </span>
                        </span>
                      </button>
                    </Fragment>
                  ))}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: `${v.sendAlign}`,
                    marginTop: "20px",
                  }}
                >
                  <button
                    type="button"
                    onClick={v.fireOne}
                    style={{
                      flex: `${v.sendFlex}`,
                      minHeight: "52px",
                      marginRight: `${v.sendGap}`,
                      padding: "0 26px",
                      border: "0",
                      borderRadius: "13px",
                      background: "#14171c",
                      color: "#ffffff",
                      font: "500 17px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    Send it
                  </button>
                  <button
                    type="button"
                    onClick={v.fireFive}
                    style={{
                      flex: "0 1 auto",
                      minHeight: "48px",
                      padding: `0 ${v.keyPad}`,
                      border: "0",
                      background: "transparent",
                      color: "#14171c",
                      whiteSpace: "nowrap",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    Send five
                  </button>
                  <span
                    aria-hidden="true"
                    style={{ flex: "none", width: "1px", height: "17px", background: "#cdd1d8" }}
                  />
                  <button
                    type="button"
                    onClick={v.fireRound}
                    style={{
                      flex: "0 1 auto",
                      minHeight: "48px",
                      padding: `0 ${v.keyPad}`,
                      border: "0",
                      background: "transparent",
                      color: "#14171c",
                      whiteSpace: "nowrap",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    One in each corner
                  </button>
                  <span
                    aria-hidden="true"
                    style={{ flex: "none", width: "1px", height: "17px", background: "#cdd1d8" }}
                  />
                  <button
                    type="button"
                    onClick={v.fireNone}
                    style={{
                      flex: "0 1 auto",
                      minHeight: "48px",
                      padding: `0 ${v.keyPad}`,
                      border: "0",
                      background: "transparent",
                      color: "#14171c",
                      whiteSpace: "nowrap",
                      font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      cursor: "pointer",
                    }}
                  >
                    Clear all
                  </button>
                </div>
              </div>
            </div>
          </section>
          <section ref={v.lab} style={{ padding: "clamp(72px, 8.500vw, 128px) 0" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  gap: "16px 48px",
                }}
              >
                <h2
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(34px, 4vw, 54px)",
                    lineHeight: "1.04",
                    fontWeight: "500",
                    letterSpacing: "-0.035em",
                    maxWidth: "640px",
                  }}
                >
                  Your server designs it too
                </h2>
                <p style={{ maxWidth: "400px", margin: "0", color: "#4b515c" }}>
                  The whole card is JSON. Pick one of 24 designs, or type in the code, and it follows every line.
                </p>
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  marginTop: "clamp(30px, 3.6vw, 48px)",
                  borderRadius: "16px",
                  overflow: "hidden",
                  background: "#171a20",
                  boxShadow:
                    "0 0 0 0.5px rgba(16,24,40,0.5), 0 44px 90px -34px rgba(16,24,40,0.5), 0 12px 28px -12px rgba(16,24,40,0.2)",
                }}
              >
                <div
                  style={{
                    flex: "1 1 520px",
                    minWidth: "0",
                    height: `${v.codeH}`,
                    display: "flex",
                    flexDirection: "column",
                    color: "#dfe3ea",
                  }}
                >
                  <div
                    style={{
                      flex: "none",
                      display: "flex",
                      alignItems: "center",
                      gap: "18px",
                      height: "46px",
                      padding: "0 16px",
                      borderBottom: "1px solid #262a32",
                      fontSize: "13px",
                      fontWeight: "500",
                      color: "#aeb5c1",
                    }}
                  >
                    <span aria-hidden="true" style={{ display: "flex", gap: "8px" }}>
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }} />
                    </span>
                    <span style={{ flex: "1" }}>
                      <span className="roomy">notification.json</span>
                    </span>
                    <button
                      type="button"
                      onClick={v.fireDoc}
                      style={{
                        minHeight: "44px",
                        padding: "0 2px",
                        border: "0",
                        background: "transparent",
                        color: "#8fbcff",
                        font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        whiteSpace: "nowrap",
                        cursor: "pointer",
                      }}
                    >
                      Show on this page
                    </button>
                    <span
                      aria-hidden="true"
                      style={{ width: "1px", height: "17px", margin: "0 -6px", background: "#3a404b" }}
                    />
                    <button
                      type="button"
                      onClick={v.copyJson}
                      style={{
                        minHeight: "44px",
                        padding: "0 2px",
                        border: "0",
                        background: "transparent",
                        color: "#8fbcff",
                        font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        cursor: "pointer",
                      }}
                    >
                      {v.copyJsonLabel}
                    </button>
                  </div>
                  <div ref={v.sheet} className="sheet" style={{ flex: "1", minHeight: "0", overflow: "auto" }}>
                    <div style={{ position: "relative", width: "max-content", minWidth: "100%", minHeight: "100%" }}>
                      <pre
                        ref={v.page}
                        aria-hidden="true"
                        style={{
                          margin: "0",
                          padding: "14px 0 18px",
                          font: `400 ${v.codeSize}/22px 'JetBrains Mono', ui-monospace, monospace`,
                        }}
                      >
                        {v.jsonLines.map((l, lKey) => (
                          <Fragment key={lKey}>
                            <div
                              style={{
                                height: "22px",
                                padding: "0 20px",
                                background: `${l.tint}`,
                                boxShadow: `${l.edge}`,
                              }}
                            >
                              {l.parts.map((c, cKey) => (
                                <Fragment key={cKey}>
                                  <span style={{ color: `${c.color}` }}>{c.text}</span>
                                </Fragment>
                              ))}
                            </div>
                          </Fragment>
                        ))}
                      </pre>
                      <textarea
                        aria-label="Notification JSON"
                        value={v.json}
                        onChange={v.typeJson}
                        spellCheck="false"
                        autoCapitalize="off"
                        autoComplete="off"
                        wrap="off"
                        style={{
                          boxSizing: "border-box",
                          position: "absolute",
                          inset: "0",
                          width: "100%",
                          height: "100%",
                          margin: "0",
                          padding: "14px 20px 18px",
                          border: "0",
                          background: "transparent",
                          color: "transparent",
                          caretColor: "#ffffff",
                          font: `400 ${v.codeSize}/22px 'JetBrains Mono', ui-monospace, monospace`,
                          whiteSpace: "pre",
                          overflow: "hidden",
                          resize: "none",
                          outlineOffset: "-2px",
                        }}
                      />
                    </div>
                  </div>
                  <div
                    style={{
                      flex: "none",
                      display: "flex",
                      alignItems: "center",
                      minHeight: "48px",
                      padding: "0 8px 0 20px",
                      borderTop: "1px solid #262a32",
                      fontSize: "14px",
                    }}
                  >
                    <span
                      role="status"
                      style={{ flex: "1", minWidth: "0", color: `${v.noteColor}`, fontVariantNumeric: "tabular-nums" }}
                    >
                      {v.note}
                    </span>
                    {v.edited ? (
                      <>
                        <button
                          type="button"
                          onClick={v.resetJson}
                          style={{
                            minHeight: "44px",
                            padding: "0 12px",
                            border: "0",
                            background: "transparent",
                            color: "#8fbcff",
                            font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                            cursor: "pointer",
                          }}
                        >
                          Reset
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={v.prevDoc}
                      aria-label="Previous"
                      title="Previous"
                      style={{
                        display: "grid",
                        placeItems: "center",
                        width: "44px",
                        height: "44px",
                        padding: "0",
                        border: "0",
                        background: "transparent",
                        color: "#dfe3ea",
                        cursor: "pointer",
                      }}
                    >
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 22 22" fill="currentColor">
                        <path d="M13.700 4.300a1 1 0 0 1 0 1.400L8.400 11l5.300 5.300a1 1 0 1 1-1.400 1.400l-6-6a1 1 0 0 1 0-1.400l6-6a1 1 0 0 1 1.400 0Z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={v.playDocs}
                      aria-label={v.docsLabel}
                      title={v.docsLabel}
                      style={{
                        display: "grid",
                        placeItems: "center",
                        width: "44px",
                        height: "44px",
                        padding: "0",
                        border: "0",
                        background: "transparent",
                        color: "#dfe3ea",
                        cursor: "pointer",
                      }}
                    >
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 22 22" fill="currentColor">
                        <path d={v.docsIcon} />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={v.nextDoc}
                      aria-label="Next"
                      title="Next"
                      style={{
                        display: "grid",
                        placeItems: "center",
                        width: "44px",
                        height: "44px",
                        padding: "0",
                        border: "0",
                        background: "transparent",
                        color: "#dfe3ea",
                        cursor: "pointer",
                      }}
                    >
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 22 22" fill="currentColor">
                        <path d="M8.300 4.300a1 1 0 0 0 0 1.400l5.300 5.300-5.300 5.300a1 1 0 1 0 1.400 1.400l6-6a1 1 0 0 0 0-1.400l-6-6a1 1 0 0 0-1.400 0Z" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div
                  className="wall-w6"
                  onMouseEnter={v.holdDocs}
                  onMouseLeave={v.freeDocs}
                  style={{ flex: "1 1 520px", minWidth: "0", height: `${v.stageH}` }}
                >
                  <Live doc={v.liveDoc} onAct={v.heard} style="display: block; width: 100%; height: 100%" />
                </div>
              </div>
              <div
                ref={v.index}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(6, minmax(136px, 1fr))",
                  gap: "0 16px",
                  marginTop: "26px",
                  overflowX: "auto",
                  scrollbarWidth: "none",
                }}
              >
                {v.shelves.map((g, gKey) => (
                  <Fragment key={gKey}>
                    <div role="group" aria-label={g.label}>
                      <div style={{ paddingBottom: "4px", fontSize: "15px", color: "#5a606b" }}>{g.label}</div>
                      {g.items.map((d, dKey) => (
                        <Fragment key={dKey}>
                          <button
                            type="button"
                            onClick={d.pick}
                            aria-pressed={d.on}
                            style={{
                              position: "relative",
                              display: "block",
                              width: "100%",
                              minHeight: "44px",
                              padding: "0",
                              border: "0",
                              borderTop: "1px solid #dadde3",
                              background: "transparent",
                              color: `${d.color}`,
                              font: `${d.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                              textAlign: "left",
                              cursor: "pointer",
                            }}
                          >
                            {d.label}
                            <span
                              aria-hidden="true"
                              style={{
                                position: "absolute",
                                left: "0",
                                right: "0",
                                top: "-1px",
                                height: "2px",
                                background: "#14171c",
                                transformOrigin: "0 0",
                                transform: `${d.bar}`,
                                animation: `${d.run} 3800ms linear`,
                              }}
                            />
                          </button>
                        </Fragment>
                      ))}
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </section>
          <section style={{ background: "#ffffff", padding: "clamp(72px, 8.500vw, 128px) 0" }}>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-start",
                gap: "40px clamp(36px, 5vw, 80px)",
              }}
            >
              <div style={{ flex: "1 1 340px", minWidth: "0" }}>
                <h2
                  style={{
                    margin: "0",
                    fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                    fontSize: "clamp(34px, 4vw, 54px)",
                    lineHeight: "1.04",
                    fontWeight: "500",
                    letterSpacing: "-0.035em",
                  }}
                >
                  Any server, any page
                </h2>
                <p style={{ maxWidth: "400px", margin: "18px 0 34px", color: "#4b515c" }}>
                  Your server answers with JSON, in whatever language it speaks. The page needs one small element.
                </p>
              </div>
              <div style={{ flex: "1 1 420px", minWidth: "0", maxWidth: "620px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 9em) minmax(0, 1fr) 4em",
                    alignItems: "center",
                    gap: "16px",
                    padding: "11px 0",
                    fontWeight: "600",
                  }}
                >
                  <span>Sonner SSR</span>
                  <span style={{ height: "8px", borderRadius: "4px", width: "60.5%", background: "#14171c" }} />
                  <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>5.9 KB</span>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 9em) minmax(0, 1fr) 4em",
                    alignItems: "center",
                    gap: "16px",
                    padding: "11px 0",
                    fontWeight: "400",
                  }}
                >
                  <span>React Toastify</span>
                  <span style={{ height: "8px", borderRadius: "4px", width: "97.9%", background: "#c4cad3" }} />
                  <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>9.5 KB</span>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 9em) minmax(0, 1fr) 4em",
                    alignItems: "center",
                    gap: "16px",
                    padding: "11px 0",
                    fontWeight: "400",
                  }}
                >
                  <span>Sonner</span>
                  <span style={{ height: "8px", borderRadius: "4px", width: "100%", background: "#c4cad3" }} />
                  <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>9.8 KB</span>
                </div>
                <p style={{ margin: "10px 0 0", color: "#5a606b", fontSize: "15px" }}>
                  A toast and its viewport, gzipped, without React.
                </p>
              </div>
            </div>
            <div
              style={{
                maxWidth: "1312px",
                margin: "0 auto",
                paddingLeft: "24px",
                paddingRight: "24px",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                gap: "32px 28px",
                marginTop: "clamp(34px, 4vw, 56px)",
              }}
            >
              <div style={{ flex: "1 1 480px", minWidth: "0" }}>
                <div style={{ marginBottom: "12px", fontSize: "19px", fontWeight: "600", letterSpacing: "-0.01em" }}>
                  On your server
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
                    <span aria-hidden="true" style={{ display: "flex", gap: "8px" }}>
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }} />
                    </span>
                    <div
                      role="group"
                      aria-label="Server"
                      style={{ display: "flex", flex: "1", minWidth: "0", overflowX: "auto" }}
                    >
                      {v.backs.map((s, sKey) => (
                        <Fragment key={sKey}>
                          <button
                            type="button"
                            onClick={s.pick}
                            aria-pressed={s.on}
                            style={{
                              flex: "none",
                              minHeight: "44px",
                              padding: "0 12px",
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
                  </div>
                  <pre
                    style={{
                      margin: "0",
                      minHeight: "368px",
                      boxSizing: "border-box",
                      padding: "20px 22px 24px",
                      overflowX: "auto",
                      font: "400 14px/1.75 'JetBrains Mono', ui-monospace, monospace",
                    }}
                  >
                    {v.back.map((c, cKey) => (
                      <Fragment key={cKey}>
                        <span style={{ color: `${c.color}` }}>{c.text}</span>
                      </Fragment>
                    ))}
                  </pre>
                </div>
              </div>
              <div style={{ flex: "1 1 480px", minWidth: "0" }}>
                <div style={{ marginBottom: "12px", fontSize: "19px", fontWeight: "600", letterSpacing: "-0.01em" }}>
                  In your page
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
                    <span aria-hidden="true" style={{ display: "flex", gap: "8px" }}>
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#ff5f57" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#febc2e" }} />
                      <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#28c840" }} />
                    </span>
                    <div
                      role="group"
                      aria-label="Framework"
                      style={{ display: "flex", flex: "1", minWidth: "0", overflowX: "auto" }}
                    >
                      {v.stacks.map((s, sKey) => (
                        <Fragment key={sKey}>
                          <button
                            type="button"
                            onClick={s.pick}
                            aria-pressed={s.on}
                            style={{
                              flex: "none",
                              minHeight: "44px",
                              padding: "0 12px",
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
                  </div>
                  <pre
                    style={{
                      margin: "0",
                      minHeight: "368px",
                      boxSizing: "border-box",
                      padding: "20px 22px 24px",
                      overflowX: "auto",
                      font: "400 14px/1.75 'JetBrains Mono', ui-monospace, monospace",
                    }}
                  >
                    {v.sample.map((c, cKey) => (
                      <Fragment key={cKey}>
                        <span style={{ color: `${c.color}` }}>{c.text}</span>
                      </Fragment>
                    ))}
                  </pre>
                </div>
              </div>
            </div>
          </section>
        </main>
        <footer
          style={{
            maxWidth: "1312px",
            margin: "0 auto",
            paddingLeft: "24px",
            paddingRight: "24px",
            boxSizing: "border-box",
            paddingTop: "clamp(72px, 8vw, 120px)",
            paddingBottom: "112px",
          }}
        >
          <button
            type="button"
            onClick={v.copy}
            style={{
              display: "block",
              maxWidth: "100%",
              padding: "0",
              border: "0",
              background: "transparent",
              color: "#14171c",
              font: "500 clamp(25px, 6vw, 86px)/1.1 'Host Grotesk', 'Inter', system-ui, sans-serif",
              letterSpacing: "-0.045em",
              textAlign: "left",
              cursor: "pointer",
            }}
          >
            {v.install}
          </button>
          <p style={{ margin: "16px 0 0", color: "#4b515c" }}>
            {"Press the line to copy it, then "}
            <a href={asset("/docs/index.html")} style={{ textUnderlineOffset: "4px" }}>
              follow the four steps
            </a>
            .
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "8px 28px",
              marginTop: "clamp(64px, 8vw, 110px)",
              paddingTop: "20px",
              borderTop: "1px solid #dadde3",
              fontSize: "15px",
              color: "#5a606b",
            }}
          >
            <span>
              Sonner SSR is{" "}
              <a href={asset("/licenses.txt")} style={{ color: "#14171c", textUnderlineOffset: "4px" }}>
                MIT licensed
              </a>
            </span>
            <a
              href="https://github.com/tonysantana1492/sonner-ssr"
              style={{ color: "#14171c", textUnderlineOffset: "4px" }}
            >
              Source code
            </a>
          </div>
        </footer>
        <Fire shot={v.shot} bar={v.past} hello="await toast.success('Welcome')" />
      </div>
    );
  }
}
