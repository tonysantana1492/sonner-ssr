import { Component } from "react";
import { asset } from "./asset.js";
import { EASE, Note } from "./note.js";

export class Scene extends Component {
  still = true;
  run = 0;
  sized() {}
  leave() {}
  mount = (el) => {
    if (!el || this.stage === el) return;
    this.stage = el;
    this.n = new Note(this);
    const calm = this.n.calm.bind(this.n);
    this.n.calm = () => !this.live || calm();
    this.watch = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w && w !== this.w) {
        this.w = w;
        this.begin();
      }
    });
    this.watch.observe(el);
    this.seen = new IntersectionObserver(
      ([e]) => {
        const on = e.isIntersecting;
        if (on !== this.live) {
          this.live = on;
          if (this.w) this.begin();
        }
      },
      { threshold: 0.2 },
    );
    this.seen.observe(el);
  };
  componentDidUpdate(prev) {
    if (prev.scene !== this.props.scene) this.begin();
  }
  componentWillUnmount() {
    this.run++;
    this.watch?.disconnect();
    this.seen?.disconnect();
    this.stage?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  }
  begin() {
    if (!this.w) return;
    const id = ++this.run,
      el = this.stage,
      calm = this.n.calm(),
      old = [...el.children];
    old.forEach((o) => {
      o.inert = true;
      if (calm) return o.remove();
      o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" }).onfinish = () => o.remove();
    });
    const root = this.n.el("div", "position:absolute;inset:0");
    el.append(root);
    if (!calm) root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 120, fill: "backwards" });
    const g = {
      root,
      W: this.w,
      H: el.clientHeight,
      thin: this.w < 560,
      calm,
      wait: (ms) => new Promise((ok, no) => setTimeout(() => (this.run === id ? ok() : no(0)), calm ? 0 : ms)),
    };
    const scene = this.scenes[this.props.scene ?? "typing"];
    const play = async () => {
      try {
        await scene.call(this, g);
        if (g.calm) return;
        await g.wait(2600);
        this.props.onDone?.(this.props.scene);
      } catch (e) {
        if (e) throw e;
      }
    };
    play();
  }
  at(e, x, y, w, h) {
    Object.assign(e.style, {
      position: "absolute",
      left: x + "px",
      top: y + "px",
      ...(w && { width: w + "px" }),
      ...(h && { height: h + "px" }),
    });
    return e;
  }
  move(e, frames, duration = 560, more = {}) {
    if (this.n.calm()) {
      const last = frames[frames.length - 1];
      Object.assign(e.style, last);
      return Promise.resolve();
    }
    const a = e.animate(frames, { duration, easing: EASE, fill: "both", ...more });
    return a.finished.catch(() => {});
  }
  card(parent, doc, x, y, w) {
    const n = new Note(this);
    n.draw({ version: 1, ...doc }, false);
    this.at(n.card, x, y, w);
    parent.append(n.card);
    return n;
  }
  land(n) {
    return this.move(
      n.card,
      [
        { opacity: 0, transform: "translateY(-26px) scale(0.95)", filter: "blur(7px)" },
        { opacity: 1, transform: "none", filter: "blur(0)" },
      ],
      620,
    );
  }
  text(css, words) {
    return this.n.el("div", css, words);
  }
  win(parent, x, y, w, h, url, tint = "#ffffff") {
    const e = this.at(
        this.text(
          "box-sizing:border-box;border-radius:14px;overflow:hidden;background:" +
            tint +
            ";box-shadow:0 0 0 0.5px rgba(16,24,40,0.24),0 34px 70px -28px rgba(10,20,40,0.5)",
        ),
        x,
        y,
        w,
        h,
      ),
      bar = this.text("display:flex;align-items:center;gap:14px;height:42px;padding:0 14px;background:#e9ebf0"),
      dots = this.text("display:flex;gap:7px");
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c) =>
      dots.append(this.text("width:11px;height:11px;border-radius:50%;background:" + c)),
    );
    const box = this.text(
      "flex:1;min-width:0;height:27px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:14px;background:#ffffff;color:#4b515c;font-size:13px;white-space:nowrap;overflow:hidden",
      url,
    );
    bar.append(dots, box);
    const body = this.text("position:relative;height:calc(100% - 42px)");
    e.append(bar, body);
    parent.append(e);
    return { e, body, box };
  }
  lines(parent, x, y, w, n, color = "#e9ebf0") {
    for (let i = 0; i < n; i++)
      parent.append(
        this.at(this.text("border-radius:5px;background:" + color), x, y + i * 26, w * [1, 0.84, 0.93, 0.6][i % 4], 10),
      );
  }
  msg(name, title, text, more = {}) {
    const media = /^(success|error|warning|info)$/.test(name)
      ? { kind: "icon", name, size: 32 }
      : name === "maya" || name === "leo" || name === "daniel"
        ? { kind: "avatar", url: "/people/" + name + ".webp", size: 40 }
        : { kind: "icon", url: "/icons/" + name + ".webp", size: 40 };
    const { lead, ...rest } = more;
    return {
      type: ["success", "error", "warning"].includes(name) ? name : "info",
      content: [
        ...(lead ?? []),
        {
          kind: "row",
          gap: 12,
          children: [
            media,
            {
              kind: "column",
              gap: 2,
              children: [{ kind: "title", text: title }, ...(text ? [{ kind: "description", text }] : [])],
            },
          ],
        },
      ],
      ...rest,
    };
  }
  chip(parent, x, y, words, color = "#14171c", bg = "#ffffff") {
    const e = this.at(
      this.text(
        "padding:7px 13px;border-radius:12px;font-size:14px;font-weight:500;line-height:1.3;white-space:nowrap;color:" +
          color +
          ";background:" +
          bg +
          ";box-shadow:0 0 0 0.5px rgba(16,24,40,0.2),0 8px 20px -8px rgba(16,24,40,0.35)",
        words,
      ),
      x,
      y,
    );
    parent.append(e);
    return e;
  }
  relabel(e, words, color, bg) {
    this.n.say(e, () => {
      e.textContent = words;
      if (color) e.style.color = color;
      if (bg) e.style.background = bg;
    });
  }
  scenes = {
    async typing(g) {
      const w = this.win(g.root, 0, 0, g.W, g.H, "pottersrow.example/messages"),
        cw = Math.min(340, g.W - 32),
        pad = g.thin ? 16 : 34;
      w.body.append(
        this.at(
          this.text("font-size:21px;font-weight:600;letter-spacing:-0.02em", "Reply to Ana"),
          pad,
          g.thin ? 140 : 40,
        ),
      );
      const field = this.at(
          this.text(
            "box-sizing:border-box;padding:14px 16px;border-radius:12px;background:#ffffff;box-shadow:0 0 0 2px #1f7cf0,0 0 0 6px rgba(31,124,240,0.15);font-size:16px;line-height:1.5;transition:box-shadow 260ms",
          ),
          pad,
          g.thin ? 184 : 86,
          g.thin ? g.W - 32 : g.W * 0.52,
          132,
        ),
        words = this.n.el("span", ""),
        caret = this.n.el(
          "span",
          "display:inline-block;width:2px;height:19px;margin-left:1px;vertical-align:-3px;background:#1f7cf0",
        );
      field.append(words, caret);
      w.body.append(field);
      if (!g.calm)
        caret.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.51 }, { opacity: 0 }], {
          duration: 900,
          iterations: Infinity,
        });
      const n = this.card(w.body, this.msg("leo", "Leo Martin", "I found a flat by the river"), g.W - cw - 16, 16, cw),
        off = cw - 12;
      n.card.style.transform = "translateX(" + off + "px)";
      n.card.style.opacity = 0;
      const tag = this.chip(w.body, pad, g.thin ? 334 : 236, "Typing", "#0a5fdc"),
        all = "Hi Ana, both bowls are packed and leave with the courier tomorrow.";
      for (let i = 1; i <= all.length; i++) {
        words.textContent = all.slice(0, i);
        if (i === 20) {
          this.move(n.card, [
            { transform: "translateX(" + (off + 40) + "px)", opacity: 0 },
            { transform: "translateX(" + off + "px)", opacity: 1 },
          ]);
          this.relabel(tag, "One message is waiting", "#9a5b00");
        }
        await g.wait(44);
      }
      await g.wait(700);
      caret.remove();
      field.style.boxShadow = "0 0 0 1px #cfd4dc";
      this.relabel(tag, "You finished, so here it is", "#12813f");
      await g.wait(260);
      this.move(n.card, [{ transform: "translateX(" + off + "px)" }, { transform: "none" }], 760);
    },
    async repeats(g) {
      const w = this.win(g.root, 0, 0, g.W, g.H, "pottersrow.example/orders"),
        cw = Math.min(340, g.W - 32),
        x = g.W - cw - 16;
      this.lines(w.body, 26, 34, g.thin ? 0 : g.W * 0.3, 8);
      const doc = this.msg("group", "Weekend in Lisbon", "Leo: four seats left on the 9:40 train"),
        y = 60,
        tag = this.chip(w.body, g.thin ? 16 : 26, g.H - 104, "Your server sends five");
      const five = [];
      for (let i = 0; i < 5; i++) {
        const n = this.card(w.body, doc, x, y + (4 - i) * (g.thin ? 34 : 40), cw);
        n.card.style.opacity = 0;
        n.card.style.zIndex = 5 - i;
        five.push(n.card);
      }
      for (const [i, c] of five.entries()) {
        this.move(
          c,
          [
            { opacity: 0, transform: "translateX(-90px) scale(0.9)", filter: "blur(6px)" },
            { opacity: 1 - i * 0.13, transform: "scale(" + (1 - i * 0.012) + ")", filter: "blur(0)" },
          ],
          520,
        );
        await g.wait(200);
      }
      await g.wait(650);
      this.relabel(tag, "People see one", "#12813f");
      five.forEach((c, i) =>
        this.move(
          c,
          [
            { transform: "none", opacity: 1 - i * 0.13 },
            { transform: "translateY(" + -(4 - i) * (g.thin ? 34 : 40) + "px)", opacity: 0 },
          ],
          520,
        ),
      );
      await g.wait(260);
      const one = this.card(
        w.body,
        {
          ...doc,
          content: [
            { kind: "row", children: [{ kind: "badge", text: "× 5" }] },
            { kind: "spacer", size: 6 },
            ...doc.content,
          ],
        },
        x,
        y,
        cw,
      );
      this.move(
        one.card,
        [
          { opacity: 0, transform: "scale(1.05)", filter: "blur(8px)" },
          { opacity: 1, transform: "none", filter: "blur(0)" },
        ],
        620,
      );
    },
    async offline(g) {
      const w = this.win(g.root, 0, 0, g.W, g.H, "pottersrow.example/orders"),
        cw = Math.min(340, g.W - 32),
        x = g.W - cw - 16;
      this.lines(w.body, 26, g.thin ? 200 : 34, g.thin ? g.W - 60 : g.W * 0.3, g.thin ? 5 : 8);
      const tag = this.chip(w.body, g.thin ? 16 : 26, g.H - 104, "Connection lost", "#c9281f");
      const shade = this.at(this.text("background:rgba(245,245,247,0.72);transition:opacity 500ms"), 0, 0, g.W, g.H);
      w.body.insertBefore(shade, tag);
      await g.wait(1300);
      this.relabel(tag, "1 message waiting", "#9a5b00");
      await g.wait(900);
      this.relabel(tag, "2 messages waiting", "#9a5b00");
      await g.wait(1300);
      this.relabel(tag, "Back online", "#12813f");
      shade.style.opacity = 0;
      await g.wait(420);
      const a = this.card(w.body, this.msg("success", "Payment received", "$49.00 from Maya Chen"), x, 16, cw);
      this.land(a);
      await g.wait(420);
      const b = this.card(
        w.body,
        this.msg("info", "Pickup moved to 16:30", "Same address, same courier"),
        x,
        28 + a.card.offsetHeight,
        cw,
      );
      this.land(b);
    },
    async tabs(g) {
      const o = g.thin ? 26 : 74,
        ww = g.W - o,
        hh = g.H - (g.thin ? 90 : 84),
        back = this.win(g.root, o, 0, ww, hh, "pottersrow.example/customers", "#f7f8fa"),
        front = this.win(g.root, 0, g.thin ? 90 : 84, ww, hh, "pottersrow.example/orders");
      this.lines(front.body, 26, g.thin ? 130 : 34, g.thin ? ww - 60 : ww * 0.28, g.thin ? 4 : 7);
      back.e.style.filter = "brightness(0.97)";
      const cw = Math.min(330, ww - 32),
        tagA = this.chip(front.body, g.thin ? 16 : 26, hh - 104, "The tab you’re using");
      await g.wait(900);
      const n = this.card(
        front.body,
        this.msg("success", "Payment received", "$49.00 from Maya Chen"),
        ww - cw - 16,
        16,
        cw,
      );
      this.land(n);
      await g.wait(900);
      const t = this.chip(back.body, ww - (g.thin ? 176 : 190), 2, "Already shown", "#4b515c");
      this.move(
        t,
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        400,
      );
    },
    async inbox(g) {
      const w = this.win(g.root, 0, 0, g.W, g.H, "pottersrow.example/orders"),
        cw = Math.min(340, g.W - 32),
        x = g.W - cw - 16;
      this.lines(w.body, 26, 78, g.thin ? 0 : g.W * 0.3, 7);
      const head = this.at(
          this.text(
            "box-sizing:border-box;display:flex;align-items:center;justify-content:flex-end;padding:0 18px;border-bottom:1px solid #e9ebf0",
          ),
          0,
          0,
          g.W,
          50,
        ),
        bell = this.text("position:relative;width:28px;height:28px"),
        count = this.text(
          "position:absolute;right:-7px;top:-5px;min-width:19px;height:19px;box-sizing:border-box;padding:0 5px;border-radius:10px;background:#d5362d;color:#ffffff;font-size:12px;font-weight:600;line-height:19px;text-align:center",
          "2",
        );
      bell.append(
        this.n.line(
          "M10 3a4.500 4.500 0 0 0-4.500 4.500c0 4-1.500 5.500-1.500 5.500h12s-1.500-1.500-1.500-5.500A4.500 4.500 0 0 0 10 3ZM8.500 16a1.700 1.700 0 0 0 3 0",
          28,
          "#33373f",
          1.5,
        ),
        count,
      );
      head.append(bell);
      w.body.append(head);
      const n = this.card(w.body, this.msg("calendar", "Design review in 10 minutes", "Room Atlântico"), x, 64, cw);
      this.land(n);
      await g.wait(1800);
      this.move(
        n.card,
        [
          { transform: "none", opacity: 1, transformOrigin: "94% 0" },
          { transform: "translateY(-46px) scale(0.08)", opacity: 0, transformOrigin: "94% 0" },
        ],
        520,
        { easing: "cubic-bezier(0.5,0,0.8,0.4)" },
      );
      await g.wait(500);
      count.textContent = "3";
      this.move(
        bell,
        [
          { transform: "rotate(0)" },
          { transform: "rotate(14deg)" },
          { transform: "rotate(-10deg)" },
          { transform: "rotate(0)" },
        ],
        480,
      );
      await g.wait(620);
      const pane = this.at(
          this.text(
            "box-sizing:border-box;padding:14px 16px 6px;border-radius:18px;background:#ffffff;box-shadow:0 0 0 0.5px rgba(16,24,40,0.2),0 26px 60px -20px rgba(10,20,40,0.5);transform-origin:94% 0",
          ),
          x,
          60,
          cw,
        ),
        tabs = this.text("display:flex;gap:16px;margin:6px 0 4px;font-size:14px;color:#5a606b");
      pane.append(this.text("font-size:18px;font-weight:600;letter-spacing:-0.01em", "Inbox"));
      ["All", "Unread", "Active"].forEach((t, i) =>
        tabs.append(
          this.text("padding:5px 0;" + (i ? "" : "color:#14171c;font-weight:600;box-shadow:inset 0 -2px #14171c"), t),
        ),
      );
      pane.append(tabs);
      w.body.append(pane);
      const rows = [
        ["calendar", "Design review in 10 minutes", "now", 1],
        ["pay", "Payment received", "2m", 1],
        ["deploy", "Release agent needs you", "8m", 1],
        ["message", "Dinner at eight?", "1h", 0],
      ].map(([icon, title, time, fresh]) => {
        const r = this.text(
            "display:flex;align-items:center;gap:11px;padding:9px 0;border-top:1px solid #eceef2;font-size:15px",
          ),
          pic = this.n.el("img", "width:30px;height:30px");
        pic.src = asset(this.n.files["/icons/" + icon + ".webp"][0]);
        pic.alt = "";
        r.append(
          pic,
          this.text(
            "flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:" +
              (fresh ? 600 : 400),
            title,
          ),
          this.text("font-size:13px;color:#5a606b", time),
          this.text("width:8px;height:8px;border-radius:50%;background:" + (fresh ? "#1f7cf0" : "transparent")),
        );
        pane.append(r);
        return r;
      });
      this.move(
        pane,
        [
          { opacity: 0, transform: "scale(0.7) translateY(-20px)", filter: "blur(6px)" },
          { opacity: 1, transform: "none", filter: "blur(0)" },
        ],
        520,
      );
      if (!g.calm)
        rows.forEach((r, i) =>
          r.animate(
            [
              { opacity: 0, transform: "translateY(-10px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 420, delay: 120 + 60 * i, easing: EASE, fill: "backwards" },
          ),
        );
    },
    async channels(g) {
      const gap = 14,
        two = !g.thin,
        cw = two ? (g.W - gap) / 2 : g.W,
        ch = two ? (g.H - gap) / 2 : (g.H - 3 * gap) / 4,
        title = "Your order is ready",
        text = "Pick it up until 19:00",
        tiles = [];
      const tile = (i, name, bg, ink) => {
        const e = this.at(
          this.text(
            "box-sizing:border-box;overflow:hidden;border-radius:16px;padding:" +
              (two ? 18 : 12) +
              "px 18px;background:" +
              bg +
              ";color:" +
              ink +
              ";box-shadow:0 0 0 0.5px rgba(16,24,40,0.2),0 24px 50px -26px rgba(10,20,40,0.5)",
          ),
          two ? (i % 2) * (cw + gap) : 0,
          two ? (i > 1) * (ch + gap) : i * (ch + gap),
          cw,
          ch,
        );
        e.append(this.text("font-size:15px;font-weight:600;margin-bottom:" + (two ? 14 : 7) + "px", name));
        e.style.opacity = 0;
        g.root.append(e);
        tiles.push(e);
        return e;
      };
      const a = tile(0, "In the page", "#e6edf6", "#14171c"),
        n = new Note(this);
      n.draw(
        {
          version: 1,
          ...(two
            ? this.msg("success", title, text)
            : { type: "success", content: [{ kind: "title", text: title }], appearance: { padding: 9, radius: 14 } }),
        },
        false,
      );
      n.card.style.maxWidth = "340px";
      a.append(n.card);
      const b = tile(1, "Push", "#12303b", "#ffffff"),
        p = new Note(this);
      p.draw(
        {
          version: 1,
          appearance: { theme: "dark", ...(two ? {} : { padding: 9, radius: 14 }) },
          ...(two ? this.msg("message", title, text) : { type: "info", content: [{ kind: "title", text: title }] }),
        },
        false,
      );
      p.card.style.maxWidth = "340px";
      b.append(p.card);
      const c = tile(2, "Email", "#ffffff", "#14171c");
      if (two)
        c.append(
          this.text(
            "font-size:14px;color:#5a606b;padding-bottom:9px;border-bottom:1px solid #e4e6eb",
            "To maya@example.com",
          ),
        );
      c.append(
        this.text(
          "font-size:" +
            (two ? 19 : 16) +
            "px;font-weight:600;letter-spacing:-0.01em;margin-top:" +
            (two ? 12 : 0) +
            "px",
          title,
        ),
        this.text("font-size:15px;color:#3f444d;margin-top:2px", text),
      );
      const d = tile(3, "Slack or Discord", "#ffffff", "#14171c");
      if (two)
        d.append(
          this.text("font-size:14px;color:#5a606b;padding-bottom:9px;border-bottom:1px solid #e4e6eb", "#orders"),
        );
      d.append(
        this.text("font-size:15px;line-height:1.5;margin-top:" + (two ? 12 : 0) + "px", title),
        this.text("font-size:15px;line-height:1.5", text),
      );
      for (const [i, t] of tiles.entries()) {
        this.move(
          t,
          [
            {
              opacity: 0,
              transform:
                "translate(" +
                (two ? (i % 2 ? -1 : 1) * cw * 0.45 : 0) +
                "px," +
                (two ? (i > 1 ? -1 : 1) * ch * 0.45 : 30) +
                "px) scale(0.72)",
              filter: "blur(10px)",
            },
            { opacity: 1, transform: "none", filter: "blur(0)" },
          ],
          760,
        );
        await g.wait(130);
      }
    },
    async theme(g) {
      const w = this.win(g.root, 0, 0, g.W, g.H, "pottersrow.example"),
        cw = Math.min(330, g.W - 32),
        looks = [
          ["#fbf3ea", "#3a2418", "#b7492b", 8, "Terracotta"],
          ["#12382f", "#f8efdc", "#f4b860", 26, "Winter"],
          ["#eef1ff", "#1d2050", "#4a43d6", 14, "Indigo"],
        ];
      const body = w.body;
      body.style.transition = "background-color 700ms";
      const big = this.at(
          this.text(
            "font-size:" +
              (g.thin ? 30 : 42) +
              "px;line-height:1.05;font-weight:600;letter-spacing:-0.035em;transition:color 700ms;max-width:" +
              (g.thin ? 260 : 290) +
              "px",
            "Pots for slow mornings",
          ),
          g.thin ? 18 : 34,
          g.thin ? 170 : 128,
        ),
        key = this.at(
          this.text(
            "padding:12px 20px;font-size:15px;font-weight:600;transition:background-color 700ms,color 700ms,border-radius 700ms",
            "See the shop",
          ),
          g.thin ? 18 : 34,
          g.thin ? 256 : 240,
        );
      body.append(big, key);
      const tag = this.chip(body, g.thin ? 18 : 34, g.H - 98, "Terracotta");
      let n;
      for (let i = 0; i < 4; i++) {
        const [bg, ink, tone, r, name] = looks[i % 3],
          doc = {
            version: 1,
            ...this.msg("success", "Added to your basket", "Tall terracotta vase, $49.00"),
            appearance: {
              background: "color-mix(in srgb, " + bg + " 86%, " + (i % 3 === 1 ? "#ffffff" : "#ffffff") + ")",
              foreground: ink,
              accent: tone,
              radius: r,
            },
          };
        body.style.backgroundColor = bg;
        big.style.color = ink;
        key.style.background = tone;
        key.style.color = i % 3 === 1 ? "#12382f" : "#ffffff";
        key.style.borderRadius = r + "px";
        if (i) this.relabel(tag, name);
        if (n) {
          n.draw(doc, true);
          n.card.style.width = cw + "px";
        } else {
          n = this.card(body, doc, g.W - cw - 16, 16, cw);
          n.card.style.transition = "background-color 700ms,border-radius 700ms";
          this.land(n);
        }
        if (g.calm) return;
        await g.wait(2100);
      }
    },
    async language(g) {
      const w = this.win(g.root, 0, 0, g.W, g.H, "pottersrow.example/settings"),
        cw = Math.min(330, g.W - 32),
        all = [
          ["English", "Settings saved", "They apply from now on"],
          ["Español", "Ajustes guardados", "Se aplican desde ahora"],
          ["Português", "Definições guardadas", "Aplicam-se a partir de agora"],
          ["日本語", "設定を保存しました", "今から適用されます"],
          ["Français", "Réglages enregistrés", "Ils s’appliquent dès maintenant"],
        ];
      const x = g.thin ? 18 : 34,
        menu = this.at(this.text("font-size:17px"), x, g.thin ? 140 : 40),
        rows = all.map(([name]) => {
          const r = this.text(
              "display:flex;align-items:center;gap:12px;height:46px;color:#5a606b;transition:color 300ms",
            ),
            dot = this.text(
              "width:9px;height:9px;border-radius:50%;background:transparent;transition:background-color 300ms",
            );
          r.append(dot, this.text("", name));
          menu.append(r);
          return [r, dot];
        });
      w.body.append(menu);
      let n;
      for (let i = 0; i < 6; i++) {
        const k = i % 5;
        rows.forEach(([r, dot], j) => {
          r.style.color = j === k ? "#14171c" : "#5a606b";
          r.style.fontWeight = j === k ? 600 : 400;
          dot.style.background = j === k ? "#1f7cf0" : "transparent";
        });
        const doc = { version: 1, ...this.msg("success", all[k][1], all[k][2]) };
        if (n) {
          n.draw(doc, true);
          n.card.style.width = cw + "px";
        } else {
          n = this.card(w.body, doc, g.W - cw - 16, 16, cw);
          this.land(n);
        }
        if (g.calm) return;
        await g.wait(1500);
      }
    },
  };
  renderVals() {
    return { mount: this.mount };
  }
  render() {
    const v = this.renderVals();
    return (
      <div
        ref={v.mount}
        style={{
          fontFamily: "Inter, system-ui, sans-serif",
          position: "relative",
          width: "100%",
          height: "100%",
          minHeight: "330px",
        }}
      />
    );
  }
}
