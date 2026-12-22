import { asset } from "./asset.js";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)",
  TIME = 520;
const local = (path) => (path.startsWith("/img/") ? asset(path) : path);
class Note {
  constructor(owner) {
    this.owner = owner;
  }
  stop() {
    clearTimeout(this.t1);
    clearTimeout(this.t2);
    this.timer?.cancel();
  }
  files = {
    "/photos/vase.webp": ["/img/vase.webp", "1"],
    "/photos/river.webp": ["/img/river.webp", "960 / 450"],
    "/photos/map.webp": ["/img/map.webp", "960 / 390"],
    "/icons/message.webp": ["/img/message-tile.webp"],
    "/icons/deploy.webp": ["/img/deploy-tile.webp"],
    "/icons/file.webp": ["/img/file-tile.webp"],
    "/icons/calendar.webp": ["/img/calendar-tile.webp"],
    "/people/maya.webp": ["/img/maya.webp"],
    "/people/leo.webp": ["/img/leo.webp"],
    "/people/daniel.webp": ["/img/daniel.webp"],
    "/icons/group.webp": ["/img/group-tile.webp"],
    "/icons/channel.webp": ["/img/channel-tile.webp"],
    "/icons/pay.webp": ["/img/pay-tile.webp"],
    "/icons/spinner.svg": [
      "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke-width%3D%222.600%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%229%22%20stroke%3D%22%238f97a5%22%20stroke-opacity%3D%220.35%22/%3E%3Cpath%20d%3D%22M12%203a9%209%200%200%201%209%209%22%20stroke%3D%22%231f7cf0%22%20stroke-linecap%3D%22round%22%3E%3CanimateTransform%20attributeName%3D%22transform%22%20type%3D%22rotate%22%20from%3D%220%2012%2012%22%20to%3D%22360%2012%2012%22%20dur%3D%220.9s%22%20repeatCount%3D%22indefinite%22/%3E%3C/path%3E%3C/svg%3E",
    ],
  };
  glyphs = {
    copy: "M8 8h8.500v8.500H8ZM5 12.500H3.500v-9h9V5",
    share: "M10 12.500V3M6.500 6.200 10 2.800l3.500 3.400M5.500 9H4v8h12V9h-1.500",
    download: "M10 3v9.500M6.500 9.300 10 12.800l3.500-3.500M4 16.500h12",
    more: "M4.500 10h.01M10 10h.01M15.500 10h.01",
    link: "M8 5H4.500v10.500H15V12M11 4h5v5M16 4l-7 7",
    undo: "M7 5 3.500 8.500 7 12M4 8.500h8a4 4 0 0 1 0 8H9",
    retry: "M15.800 9.200A6 6 0 1 0 14.300 14M16 4.800v4.500h-4.500",
    accept: "M4 10.500l4 4 8-9",
    save: "M5.500 3h9v14L10 13.500 5.500 17Z",
    decline: "M5.500 5.500l9 9M14.500 5.500l-9 9",
    dismiss: "M5.500 5.500l9 9M14.500 5.500l-9 9",
    reply: "M8 5 3.500 9.500 8 14M4 9.500h7c3.500 0 5.500 2 5.500 5.500",
    custom: "M10 3.500l2 4.500 4.500 2-4.500 2-2 4.500-2-4.500-4.500-2 4.500-2Z",
  };
  picture(svg) {
    return (
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(svg.includes("xmlns=") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))
    );
  }
  line(d, size, color, width = 1.7) {
    const i = document.createElement("img");
    i.alt = "";
    i.width = i.height = size;
    i.style.display = "block";
    i.src = this.picture(
      '<svg viewBox="0 0 20 20" fill="none" stroke="' +
        color +
        '" stroke-width="' +
        width +
        '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        d +
        '"/></svg>',
    );
    return i;
  }
  el(tag, css, text) {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  say(e, change) {
    if (this.calm()) return change();
    e.getAnimations().forEach((x) => x.cancel());
    e.animate(
      [
        { opacity: 1, filter: "blur(0)" },
        { opacity: 0, filter: "blur(3px)" },
      ],
      { duration: 130, easing: "ease-in", fill: "forwards" },
    ).onfinish = (x) => {
      change();
      x.target.cancel();
      e.animate(
        [
          { opacity: 0, filter: "blur(3px)" },
          { opacity: 1, filter: "blur(0)" },
        ],
        { duration: 260, easing: "ease-out" },
      );
    };
  }
  build(doc) {
    const a = doc.appearance ?? {},
      dark = a.theme === "dark",
      own = a.foreground;
    const mix = (n) => "color-mix(in srgb, " + own + " " + n + "%, transparent)";
    const look = {
      bg:
        a.background ??
        (dark ? (this.owner.sized ? "rgba(28,31,38,0.95)" : "rgba(32,35,42,0.86)") : "rgba(252,252,253,0.9)"),
      ink: own ?? (dark ? "#ffffff" : "#14171c"),
      quiet: own ? mix(82) : dark ? "#d6d9df" : "#3f444d",
      hair: own ? mix(20) : dark ? "rgba(255,255,255,0.15)" : "rgba(20,28,44,0.12)",
      accent: a.accent ?? (dark ? "#7ab8ff" : "#0a5fdc"),
      fill: a.accent ?? (doc.type === "error" ? "#e5534b" : "#1f7cf0"),
      glyph: own ?? (dark ? "#e6e8ec" : "#33373f"),
      field: own ? mix(8) : dark ? "rgba(255,255,255,0.1)" : "#ffffff",
    };
    const pad = a.padding ?? 14,
      count = {},
      notes = this;
    const mark = (e, kind, sign) => {
      count[kind] = (count[kind] ?? 0) + 1;
      e.dataset.part = kind + count[kind];
      e.dataset.sign = sign ?? "";
      return e;
    };
    const text = (b, css) =>
      mark(
        this.el(
          "div",
          css +
            (b.size ? ";font-size:" + b.size + "px;line-height:1.2" : "") +
            (b.weight ? ";font-weight:" + b.weight : "") +
            (b.color ? ";color:" + b.color : ""),
          b.text,
        ),
        b.kind,
        b.text,
      );
    const rowOf = (e, blocks) => {
      blocks.forEach((b) => e.append(draw(b, e.dataset.flow)));
      return e;
    };
    const draw = (b, flow) => {
      if (b.kind === "title")
        return text(
          b,
          "font-size:15.500px;line-height:1.35;font-weight:600;letter-spacing:-0.01em;overflow-wrap:anywhere",
        );
      if (b.kind === "description" || b.kind === "text")
        return text(b, "font-size:14.500px;line-height:1.4;overflow-wrap:anywhere;color:" + look.quiet);
      if (b.kind === "badge") {
        const e = text(
          { ...b, color: null },
          "flex:none;padding:2px 7px;border-radius:6px;font-size:12px;line-height:1.35;font-weight:600",
        );
        const c = b.color ?? look.accent;
        e.style.color = dark || own ? look.ink : c;
        e.style.background = "color-mix(in srgb, " + c + " " + (dark ? 45 : 13) + "%, transparent)";
        return e;
      }
      if (b.kind === "icon" || b.kind === "avatar" || b.kind === "image") {
        const signs = {
          success: ["#1fa855", "M9.500 16.500l4.500 4.500 9-10"],
          error: ["#e03e36", "M11 11l10 10M21 11 11 21"],
          warning: ["#f0940c", "M16 9v8.500M16 22.500h.01"],
          info: ["#1f7cf0", "M16 15v8M16 9.500h.01"],
        };
        const wide = b.kind === "image" && (b.size ?? 0) >= 200,
          file = this.files[b.url],
          size = b.size ?? (b.kind === "image" ? 120 : 32);
        const e = this.el(
          "img",
          wide
            ? "display:block;width:100%;border-radius:" +
                Math.max(4, (a.radius ?? 22) - pad + 3) +
                "px;object-fit:cover"
            : "display:block;flex:none;width:" +
                size +
                "px;height:" +
                size +
                "px;object-fit:cover;border-radius:" +
                (b.kind === "avatar" ? "50%" : b.kind === "image" ? Math.round(size / 5) + "px" : "0"),
        );
        if (file?.[1]) e.style.aspectRatio = file[1];
        e.alt = b.alt ?? "";
        e.draggable = false;
        e.src = b.name
          ? this.picture(
              '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="' +
                signs[b.name][0] +
                '"/><path d="' +
                signs[b.name][1] +
                '" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
            )
          : b.svg
            ? this.picture(b.svg)
            : file
              ? local(file[0])
              : b.url;
        e.onerror = () => {
          e.onerror = null;
          e.src = this.picture(
            '<svg viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#cfd4dc"/><path d="M9 29l8-9 6 6 4-4 5 7Z" fill="#8f97a5"/><circle cx="27" cy="14" r="3" fill="#8f97a5"/></svg>',
          );
        };
        return mark(e, wide ? "photo" : "media", b.url ?? b.name ?? b.svg);
      }
      if (b.kind === "progress") {
        const e = this.el("div", "display:flex;align-items:center;gap:10px;min-height:20px"),
          track = this.el("div", "flex:1;height:5px;border-radius:3px;overflow:hidden;background:" + look.hair),
          bar = this.el("div", "height:100%;border-radius:3px;background:" + look.fill + ";width:" + b.value + "%");
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-valuenow", b.value);
        track.setAttribute("aria-label", b.label ?? "Progress");
        bar.dataset.bar = b.value;
        track.append(bar);
        e.append(track);
        if (b.label)
          e.append(this.el("span", "font-size:13px;font-variant-numeric:tabular-nums;color:" + look.quiet, b.label));
        return mark(e, "progress", "progress");
      }
      if (b.kind === "divider")
        return mark(
          this.el(
            "div",
            flow === "row"
              ? "flex:none;align-self:stretch;width:1px;background:" + look.hair
              : "height:1px;margin:" + (b.size ?? 8) + "px 0;background:" + look.hair,
          ),
          "divider",
        );
      if (b.kind === "spacer")
        return this.el(
          "div",
          "flex:none;width:" +
            (flow === "row" ? (b.size ?? 8) : 0) +
            "px;height:" +
            (flow === "row" ? 0 : (b.size ?? 8)) +
            "px",
        );
      if (b.kind === "row" || b.kind === "column") {
        const e = this.el(
          "div",
          b.kind === "row"
            ? "display:flex;align-items:center;gap:" + (b.gap ?? 8) + "px;min-width:0"
            : "flex:1;min-width:0;display:flex;flex-direction:column;gap:" + (b.gap ?? 0) + "px",
        );
        e.dataset.flow = b.kind;
        return rowOf(e, b.children);
      }
      if (b.kind === "expandable") return fold(b.label ?? "Details", b.children, false);
      if (b.kind === "actions") return actions(b);
      return this.el("span", "");
    };
    const fold = (label, blocks, open) => {
      const still = this.calm(),
        e = this.el("div", "margin:10px -" + pad + "px -" + pad + "px;border-top:1px solid " + look.hair),
        head = this.el(
          "button",
          "display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:44px;padding:0;border:0;background:transparent;cursor:pointer;font:500 14.500px " +
            "-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif" +
            ";color:" +
            look.accent,
        ),
        word = this.el("span", "", open ? "Show less" : label),
        chevron = this.line("M5.500 8l4.500 4.500L14.500 8", 16, look.accent, 2);
      const shell = this.el(
          "div",
          "display:grid" +
            (still ? "" : ";transition:grid-template-rows " + TIME + "ms " + EASE + ",opacity 320ms ease"),
        ),
        clip = this.el("div", "min-height:0;overflow:hidden"),
        body = this.el("div", "padding:12px " + pad + "px 4px;display:flex;flex-direction:column;gap:3px");
      if (!still) {
        chevron.style.transition = "transform " + TIME + "ms " + EASE;
      }
      head.type = "button";
      rowOf(
        body,
        blocks.filter((b, i) => i || b.kind !== "divider"),
      );
      const set = () => {
        shell.style.gridTemplateRows = open ? "1fr" : "0fr";
        shell.style.opacity = open ? 1 : 0;
        clip.inert = !open;
        chevron.style.transform = open ? "rotate(180deg)" : "";
        head.setAttribute("aria-expanded", open);
      };
      head.onclick = () => {
        const full = this.card.firstChild.offsetHeight - clip.offsetHeight;
        open = !open;
        set();
        this.say(word, () => {
          word.textContent = open ? "Show less" : label;
        });
        if (!still)
          [...body.children].forEach((x, i) =>
            x.animate(
              open
                ? [
                    { opacity: 0, transform: "translateY(-8px)" },
                    { opacity: 1, transform: "none" },
                  ]
                : [{ opacity: 1 }, { opacity: 1 }],
              { duration: 420, delay: open ? 50 * i : 0, easing: EASE, fill: "backwards" },
            ),
          );
        this.owner.sized?.(this, full + (open ? body.offsetHeight : 0));
      };
      clip.append(body);
      shell.append(clip);
      head.append(word, chevron);
      e.append(shell, head);
      set();
      return mark(e, "fold", "fold");
    };
    const actions = (b) => {
      const icons = b.layout === "icons",
        e = this.el(
          "div",
          "display:flex;align-items:center;margin:12px -" +
            pad +
            "px -" +
            pad +
            "px;padding:0 4px;border-top:1px solid " +
            look.hair,
        );
      e.setAttribute("role", "group");
      e.setAttribute("aria-label", "Actions");
      b.items.forEach((x, i) => {
        if (i) e.append(this.el("span", "flex:none;width:1px;height:17px;background:" + look.hair));
        const color = x.color ?? (i ? look.glyph : look.accent),
          t = this.el(
            "button",
            "flex:1 1 auto;min-width:0;min-height:44px;padding:0 8px;border:0;background:transparent;cursor:pointer;font:" +
              (i ? 500 : 600) +
              " 14.500px " +
              "-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif" +
              ";color:" +
              color +
              (icons ? ";display:grid;place-items:center" : ""),
            icons ? null : x.label,
          );
        t.type = "button";
        if (icons) {
          t.append(this.line(this.glyphs[x.type] ?? this.glyphs.custom, 21, color, x.type === "more" ? 2.8 : 1.6));
          t.title = x.label;
          t.setAttribute("aria-label", x.label);
        }
        const said =
          {
            copy: "Copied",
            share: "Shared",
            download: "Downloaded",
            save: "Saved",
            link: "Opened",
            accept: "Accepted",
            decline: "Declined",
            retry: "Retrying",
            undo: "Undone",
            more: "More",
          }[x.type] ?? "Done";
        let sure = false;
        const hold = () => {
          if (!icons)
            [...e.querySelectorAll("button")].forEach((y) => {
              y.style.flex = "0 1 " + y.offsetWidth + "px";
            });
        };
        t.onclick = () => {
          if (x.confirm && !sure) {
            sure = true;
            hold();
            return this.say(t, () => {
              t.textContent = "Press again";
            });
          }
          if (x.type === "dismiss" || (x.confirm && sure)) {
            this.owner.acted?.(this, x);
            return this.owner.leave(this);
          }
          if (x.type === "reply")
            return this.morph(() => {
              const form = this.el("form", "display:flex;flex:1;align-items:center;gap:6px;padding:8px 4px 8px 8px"),
                box = this.el(
                  "input",
                  "flex:1;min-width:0;height:34px;padding:0 14px;border:1px solid " +
                    look.hair +
                    ";border-radius:17px;background:" +
                    look.field +
                    ";color:" +
                    look.ink +
                    ";font:400 15px " +
                    "-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif",
                ),
                go = this.el(
                  "button",
                  "flex:none;min-height:44px;margin:-5px 0;padding:0 10px;border:0;background:transparent;cursor:pointer;font:600 14.500px " +
                    "-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif" +
                    ";color:" +
                    look.accent,
                  "Send",
                );
              box.placeholder = "Message";
              box.maxLength = 120;
              box.setAttribute("aria-label", "Reply");
              go.type = "submit";
              form.append(box, go);
              form.onsubmit = (ev) => {
                ev.preventDefault();
                const v = box.value.trim();
                if (v)
                  this.morph(() => {
                    const d = this.card.querySelector("[data-part^=description]");
                    if (d) {
                      d.textContent = d.dataset.sign = "You: " + v;
                    }
                    e.remove();
                  });
                if (v) this.owner.acted?.(this, { ...x, text: v });
              };
              e.style.padding = "0";
              e.replaceChildren(form);
              box.focus({ preventScroll: true });
            });
          hold();
          clearTimeout(this.t2);
          const show = (done) =>
            this.say(t, () => {
              if (!icons) t.textContent = done ? said : x.label;
              else {
                t.replaceChildren(
                  this.line(
                    done ? "M4 10.500l4 4 8-9" : (this.glyphs[x.type] ?? this.glyphs.custom),
                    21,
                    done ? look.accent : color,
                    done ? 2 : x.type === "more" ? 2.8 : 1.6,
                  ),
                );
                t.setAttribute("aria-label", done ? said : x.label);
              }
            });
          show(true);
          this.t2 = setTimeout(() => show(false), 1700);
          this.owner.acted?.(this, x);
        };
        e.append(t);
      });
      return mark(e, "actions", b.items.map((x) => x.label).join());
    };
    const inner = this.el(
      "div",
      "box-sizing:border-box;padding:" + pad + "px;display:flex;flex-direction:column;color:" + look.ink,
    );
    inner.dataset.flow = "column";
    const photo = doc.content[0]?.kind === "image" && (doc.content[0].size ?? 0) >= 200;
    rowOf(inner, doc.content);
    if (photo && inner.children[1]) inner.children[1].style.marginTop = "12px";
    if (doc.expanded) inner.append(fold("Show details", doc.expanded, !!doc.behavior?.startExpanded));
    if (doc.behavior?.closeButton) {
      const x = this.el(
        "button",
        "position:absolute;right:0;top:0;width:44px;height:44px;display:grid;place-items:center;padding:0;border:0;background:transparent;cursor:pointer;opacity:0.7",
      );
      x.type = "button";
      x.setAttribute("aria-label", "Close");
      x.append(this.line("M6 6l8 8M14 6l-8 8", 17, own ?? (dark ? "#d6d9df" : "#5b626d"), 1.7));
      x.onclick = () => this.owner.leave(this);
      inner.style.position = "relative";
      if (!photo) inner.children[0].style.paddingRight = "28px";
      else
        ((x.style.top = "8px"),
          (x.style.right = "8px"),
          (x.style.background = "rgba(255,255,255,0.75)"),
          (x.style.borderRadius = "50%"),
          (x.style.transform = "scale(0.75)"));
      inner.append(x);
    }
    return { inner, look, a };
  }
  calm() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  parts() {
    const base = this.card.getBoundingClientRect(),
      out = {};
    this.card.firstChild?.querySelectorAll("[data-part]").forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.width)
        out[e.dataset.part] = {
          x: r.left - base.left,
          y: r.top - base.top,
          w: r.width,
          h: r.height,
          sign: e.dataset.sign,
          bar: e.querySelector?.("[data-bar]")?.dataset.bar,
        };
    });
    return { base, out };
  }
  morph(change) {
    if (!this.card || this.calm()) {
      change();
      this.owner.sized?.(this);
      return;
    }
    const old = this.parts(),
      card = this.card,
      k = old.base.width / (card.offsetWidth || 1) || 1,
      w0 = card.offsetWidth,
      h0 = card.offsetHeight,
      before = card.firstChild,
      ghost = before.cloneNode(true),
      radius = getComputedStyle(card).borderRadius;
    card
      .getAnimations()
      .filter((x) => x.id === "size")
      .forEach((x) => x.cancel());
    change();
    const now = this.parts(),
      inner = card.firstChild,
      w = card.offsetWidth,
      h = card.offsetHeight;
    if (!this.owner.sized) {
      card.style.width = w0 + "px";
      card.style.height = h0 + "px";
      const start = card.getBoundingClientRect(),
        dx = (old.base.left - start.left) / k,
        dy = (old.base.top - start.top) / k;
      card.style.width = this.wide;
      card.style.height = "";
      inner.style.width = w + "px";
      const run = card.animate(
        [
          {
            width: w0 + "px",
            height: h0 + "px",
            borderRadius: radius,
            transform: "translate(" + dx + "px," + dy + "px)",
          },
          { width: w + "px", height: h + "px", borderRadius: card.style.borderRadius, transform: "none" },
        ],
        { duration: TIME, easing: EASE },
      );
      run.id = "size";
      run.onfinish = () => {
        inner.style.width = "";
      };
    } else this.owner.sized(this);
    card.querySelectorAll("[data-ghost]").forEach((x) => x.remove());
    ghost.dataset.ghost = "";
    ghost.inert = true;
    ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, { position: "absolute", left: 0, top: 0, width: w0 + "px", pointerEvents: "none" });
    ghost.querySelectorAll("[data-part]").forEach((e) => {
      const n = now.out[e.dataset.part];
      if (n && n.sign === e.dataset.sign) e.style.visibility = "hidden";
    });
    card.append(ghost);
    ghost.animate(
      [
        { opacity: 1, filter: "blur(0)" },
        { opacity: 0, filter: "blur(5px)" },
      ],
      { duration: 200, easing: "ease-out", fill: "forwards" },
    ).onfinish = () => ghost.remove();
    let step = 0;
    inner.querySelectorAll("[data-part]").forEach((e) => {
      const n = now.out[e.dataset.part],
        o = old.out[e.dataset.part];
      if (!n || e.parentElement.closest("[data-part]")) return;
      e.style.transformOrigin = "0 0";
      if (o && o.sign === n.sign)
        e.animate(
          [
            {
              transform:
                "translate(" +
                (o.x - n.x) / k +
                "px," +
                (o.y - n.y) / k +
                "px)" +
                (/^(media|photo)/.test(e.dataset.part) ? " scale(" + o.w / n.w + "," + o.h / n.h + ")" : ""),
            },
            { transform: "none" },
          ],
          { duration: TIME, easing: EASE },
        );
      else
        e.animate(
          [
            { opacity: 0, filter: "blur(5px)", transform: "translateY(6px)" },
            { opacity: 1, filter: "blur(0)", transform: "none" },
          ],
          { duration: 400, delay: 110 + 40 * step++, easing: "ease-out", fill: "backwards" },
        );
      const bar = e.querySelector("[data-bar]");
      if (bar && o?.bar)
        bar.animate([{ width: o.bar + "%" }, { width: bar.dataset.bar + "%" }], { duration: 800, easing: EASE });
    });
  }
  draw(doc, move, custom) {
    this.doc = doc;
    clearTimeout(this.t2);
    let made;
    try {
      made = this.build(doc);
    } catch {
      return;
    }
    let { inner, look, a } = made;
    if (custom) {
      inner = custom(this);
      look.bg = inner.dataset.ground;
    }
    if (!this.card) {
      this.card = this.el(
        "div",
        "position:relative;box-sizing:border-box;flex:none;max-width:100%;overflow:hidden;text-align:left;letter-spacing:-0.005em;transition:background-color 420ms",
      );
      this.card.append(this.el("div", ""));
    }
    const only =
      !custom &&
      !doc.expanded &&
      doc.content.length < 2 &&
      ["title", "description", "text"].includes(doc.content[0].kind) &&
      !this.owner.sized;
    const change = () => {
      const dark = a.theme === "dark" || custom;
      this.wide = this.owner.sized ? "100%" : only ? "max-content" : "372px";
      this.owner.place?.(a);
      Object.assign(this.card.style, {
        width: this.wide,
        backgroundColor: look.bg,
        borderRadius: (a.radius ?? 22) + "px",
        backdropFilter: "blur(26px) saturate(1.7)",
        webkitBackdropFilter: "blur(26px) saturate(1.7)",
        fontFamily:
          { serif: "Georgia, serif", mono: "ui-monospace, monospace", rounded: "ui-rounded, system-ui, sans-serif" }[
            a.font
          ] ?? "-apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif",
        boxShadow: a.flat
          ? "none"
          : (dark || a.background
              ? "inset 0 0 0 0.5px rgba(255,255,255,0.2), 0 0 0 0.5px rgba(0,0,0,0.4)"
              : "inset 0 0 0 0.5px rgba(255,255,255,0.8), 0 0 0 0.5px rgba(16,24,40,0.13)") +
            ", 0 20px 48px -14px rgba(10,14,28,0.42), 0 3px 9px rgba(10,14,28,0.07)",
      });
      if (only) {
        inner.style.paddingLeft = inner.style.paddingRight = (a.padding ?? 14) + 8 + "px";
        inner.style.whiteSpace = "nowrap";
      }
      if (a.font)
        inner.querySelectorAll("button").forEach((b) => {
          b.style.fontFamily = "inherit";
        });
      this.card.firstChild.replaceWith(inner);
    };
    move ? this.morph(change) : change();
    if (this.owner.still) this.card.style.backdropFilter = this.card.style.webkitBackdropFilter = "none";
    this.count(doc, look);
  }
  count(doc, look) {
    this.timer?.cancel();
    this.timer = null;
    this.fuse?.remove();
    const b = doc.behavior ?? {};
    const tone =
      doc.appearance?.accent ?? { success: "#1fa855", warning: "#f0940c", error: "#e5534b" }[doc.type] ?? "#1f7cf0";
    const loop = !this.owner.sized || this.owner.still;
    if (b.sticky || (loop && !b.progress)) return;
    this.fuse = this.el(
      "div",
      "position:absolute;inset:0;pointer-events:none;border-radius:inherit;opacity:" +
        (b.progress && !this.calm() ? 1 : 0) +
        ";color:" +
        tone +
        ";box-shadow:inset 0 2px,inset 0 8px 14px -10px;mask:linear-gradient(90deg,#000 48%,transparent 52%) 0 0/208% 100%",
    );
    this.fuse.setAttribute("aria-hidden", "true");
    this.card.append(this.fuse);
    this.timer = this.fuse.animate(
      { maskPosition: ["0% 0%", "100% 0%"], color: [tone, tone, "#efb43d", "#ff7059"] },
      { duration: b.duration ?? 6000, fill: "forwards", iterations: loop ? Infinity : 1 },
    );
    if (!loop) this.timer.onfinish = () => this.owner.leave(this);
  }
}
export { EASE, Note, TIME };
