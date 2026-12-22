import { Component } from "react";
import { EASE, Note } from "./note.js";

export class Gallery extends Component {
  still = true;
  notes = [];
  list = [
    [
      "Success",
      {
        version: 1,
        type: "success",
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "icon", name: "success", size: 32 },
              { kind: "column", gap: 2, children: [{ kind: "title", text: "Changes saved" }] },
            ],
          },
        ],
      },
      "await toast.success('Changes saved')",
    ],
    [
      "Messages",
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
      "await toast.send(message)",
    ],
    [
      "Errors",
      {
        version: 1,
        type: "error",
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "icon", name: "error", size: 32 },
              {
                kind: "column",
                gap: 2,
                children: [
                  { kind: "title", text: "Payment declined" },
                  { kind: "description", text: "The bank refused the card ending 4242" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.error('Payment declined', { description })",
    ],
    [
      "Rich designs",
      {
        version: 1,
        type: "info",
        content: [
          { kind: "image", url: "/photos/map.webp", alt: "The route to your door", size: 320 },
          { kind: "title", text: "Your courier is 4 minutes away" },
          { kind: "description", text: "Tomás, on a blue bicycle" },
        ],
      },
      "await toast.template('courier', { minutes: 4 })",
    ],
    [
      "Information",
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
                  { kind: "title", text: "Maintenance tonight" },
                  { kind: "description", text: "23:00 to 23:15, Lisbon time" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.info('Maintenance tonight', { description })",
    ],
    [
      "Loading",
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
                  { kind: "title", text: "Preparing your invoice" },
                  { kind: "description", text: "It takes a few seconds" },
                ],
              },
            ],
          },
        ],
        behavior: { sticky: true },
      },
      "const job = toast.live('Preparing your invoice')",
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
                  { kind: "title", text: "Your invoice is ready" },
                  { kind: "description", text: "Order 1042, $49.00" },
                ],
              },
            ],
          },
        ],
      },
      "job.success('Your invoice is ready')",
    ],
    [
      "Warnings",
      {
        version: 1,
        type: "warning",
        appearance: { accent: "#e08600" },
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
                  { kind: "title", text: "Storage is almost full" },
                  { kind: "progress", value: 94, label: "47 of 50 GB" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.send(storage)",
    ],
    [
      "Success",
      {
        version: 1,
        type: "success",
        content: [
          { kind: "description", text: "Sales today" },
          {
            kind: "row",
            gap: 10,
            children: [
              { kind: "title", text: "$12,480", size: 32 },
              { kind: "badge", text: "18% up", color: "#12813f" },
            ],
          },
        ],
      },
      "await toast.send(sales)",
    ],
    [
      "Errors",
      {
        version: 1,
        type: "error",
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "icon", name: "error", size: 32 },
              {
                kind: "column",
                gap: 2,
                children: [
                  { kind: "title", text: "Check two fields" },
                  { kind: "description", text: "Email is missing an @" },
                  { kind: "description", text: "Postcode has one digit too many" },
                ],
              },
            ],
          },
        ],
      },
      "return createFlash('error', 'Check two fields')",
    ],
    [
      "Messages",
      {
        version: 1,
        type: "info",
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "icon", url: "/icons/group.webp", size: 40 },
              {
                kind: "column",
                gap: 2,
                children: [
                  { kind: "title", text: "Weekend in Lisbon" },
                  { kind: "description", text: "Leo: four seats left on the 9:40 train" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.send(chat)",
    ],
    [
      "Rich designs",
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
        ],
      },
      "await toast.template('table', { until: '19:30' })",
    ],
    [
      "Information",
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
                      { kind: "title", text: "Version 2.4 is out" },
                      { kind: "badge", text: "New", color: "#0a5fdc" },
                    ],
                  },
                  { kind: "description", text: "Faster search and dark mode" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.send(release)",
    ],
    [
      "Loading",
      {
        version: 1,
        type: "info",
        content: [
          { kind: "title", text: "Publishing your shop" },
          { kind: "spacer", size: 8 },
          {
            kind: "row",
            gap: 10,
            children: [
              { kind: "icon", name: "success", size: 18 },
              { kind: "description", text: "Photos resized" },
            ],
          },
          { kind: "spacer", size: 6 },
          {
            kind: "row",
            gap: 10,
            children: [
              { kind: "icon", url: "/icons/spinner.svg", size: 18 },
              { kind: "description", text: "Building pages" },
            ],
          },
          { kind: "spacer", size: 6 },
          {
            kind: "row",
            gap: 10,
            children: [
              {
                kind: "icon",
                svg: '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="7.5" fill="none" stroke="#a3aab6" stroke-width="2"/></svg>',
                size: 18,
              },
              { kind: "description", text: "Going live" },
            ],
          },
        ],
        behavior: { sticky: true },
      },
      "job.update(building)",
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
                  { kind: "title", text: "Your shop is live" },
                  { kind: "description", text: "pottersrow.example" },
                ],
              },
            ],
          },
        ],
      },
      "job.finish(live)",
    ],
    [
      "Warnings",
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
                  { kind: "title", text: "You’ll be signed out in 2 minutes" },
                  { kind: "description", text: "Your draft is saved" },
                ],
              },
            ],
          },
        ],
        behavior: { duration: 8000, progress: true },
      },
      "await toast.warning('You’ll be signed out in 2 minutes')",
    ],
    [
      "Success",
      {
        version: 1,
        type: "success",
        appearance: { theme: "dark", radius: 64, padding: 12 },
        content: [{ kind: "title", text: "Link copied" }],
      },
      "await toast.success('Link copied')",
    ],
    [
      "Messages",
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
      "await toast.send(photo)",
    ],
    [
      "Errors",
      {
        version: 1,
        type: "error",
        appearance: { preset: "glass", theme: "dark" },
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "icon", name: "error", size: 32 },
              {
                kind: "column",
                gap: 2,
                children: [
                  { kind: "title", text: "Search is down" },
                  { kind: "description", text: "We expect it back at 14:00" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.error('Search is down', { description })",
    ],
    [
      "Rich designs",
      {
        version: 1,
        type: "info",
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              {
                kind: "column",
                children: [
                  { kind: "description", text: "Lisbon" },
                  { kind: "title", text: "9:40", size: 22 },
                ],
              },
              { kind: "divider" },
              {
                kind: "column",
                children: [
                  { kind: "description", text: "Porto" },
                  { kind: "title", text: "12:52", size: 22 },
                ],
              },
              { kind: "divider" },
              {
                kind: "column",
                children: [
                  { kind: "description", text: "Seat" },
                  { kind: "title", text: "14A", size: 22 },
                ],
              },
            ],
          },
        ],
      },
      "await toast.template('ticket', { seat: '14A' })",
    ],
    [
      "Warnings",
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
                  { kind: "title", text: "New sign-in from Porto" },
                  { kind: "description", text: "Chrome on a Mac, a minute ago" },
                ],
              },
            ],
          },
          {
            kind: "actions",
            layout: "bottom",
            items: [
              { type: "accept", label: "It was me" },
              { type: "decline", label: "Block it", color: "#c9281f" },
            ],
          },
        ],
      },
      "await toast.send(signIn)",
    ],
    [
      "Information",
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
                  { kind: "title", text: "Design review in 10 minutes" },
                  { kind: "description", text: "Room Atlântico, second floor" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.send(reminder)",
    ],
    [
      "Loading",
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
                  { kind: "progress", value: 62, label: "5 of 8" },
                ],
              },
            ],
          },
        ],
        behavior: { sticky: true },
      },
      "job.progress(62)",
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
        ],
      },
      "job.send('complete')",
    ],
    [
      "Success",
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
                  { kind: "description", text: "Arrives Thursday" },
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
      },
      "await toast.send(shipped)",
    ],
    [
      "Rich designs",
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
        ],
      },
      "await toast.template('kiln', { until: 'Sunday' })",
    ],
    [
      "Errors",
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
      "job.send('fail')",
    ],
    [
      "Messages",
      {
        version: 1,
        type: "info",
        appearance: { preset: "glass", theme: "dark" },
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "avatar", url: "/people/daniel.webp", size: 40 },
              {
                kind: "column",
                gap: 2,
                children: [
                  { kind: "title", text: "Missed call" },
                  { kind: "description", text: "Daniel Ruiz, 8 minutes ago" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.send(missedCall)",
    ],
    [
      "Information",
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
                  { kind: "title", text: "Your trial ends in 3 days" },
                  { kind: "description", text: "You keep everything you made" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.info('Your trial ends in 3 days')",
    ],
    [
      "Warnings",
      {
        version: 1,
        type: "warning",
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
                  { kind: "title", text: "Only 2 left in stock" },
                  { kind: "description", text: "Tall terracotta vase" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.warning('Only 2 left in stock')",
    ],
    [
      "Errors",
      {
        version: 1,
        type: "error",
        content: [
          {
            kind: "row",
            gap: 12,
            children: [
              { kind: "icon", name: "error", size: 32 },
              {
                kind: "column",
                gap: 2,
                children: [
                  { kind: "title", text: "That’s on us" },
                  { kind: "description", text: "Error 502. We’re already looking into it." },
                ],
              },
            ],
          },
        ],
      },
      "await toast.error('That’s on us', { description })",
    ],
    [
      "Success",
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
                  { kind: "title", text: "Password updated" },
                  { kind: "description", text: "You’re signed out everywhere else" },
                ],
              },
            ],
          },
        ],
      },
      "await toast.success('Password updated')",
    ],
    [
      "Messages",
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
      "createAgentJob(approval, deploy.id, store)",
    ],
  ];
  sized() {
    cancelAnimationFrame(this.f);
    this.f = requestAnimationFrame(() => this.lay());
  }
  leave(note) {
    note.draw(note.doc, true);
  }
  acted(note, x) {
    this.props.onAct?.(x, note.card.getBoundingClientRect());
  }
  mount = (el) => {
    if (!el || this.stage === el) return;
    this.stage = el;
    el.replaceChildren();
    el.className = "gal";
    this.list.forEach(([kind, doc, code, next, nextCode], i) => {
      const n = new Note(this);
      n.kind = kind;
      n.draw({ ...doc, behavior: doc.behavior?.progress ? doc.behavior : { ...doc.behavior, sticky: true } }, false);
      const c = n.card,
        s = c.style,
        inner = c.firstChild;
      s.position = "absolute";
      s.left = s.top = 0;
      s.width = "100%";
      const hit = n.el(
        "button",
        "position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:inherit;background:transparent;cursor:pointer",
      );
      hit.type = "button";
      hit.className = "hit";
      const words = inner.innerText.split("\n")[0];
      hit.setAttribute("aria-label", "Send " + words);
      c.insertBefore(hit, null);
      hit.onclick = () => this.props.onSend?.({ doc: this.ready(doc), code, next: next && this.ready(next), nextCode });
      hit.onpointerenter = () => this.props.onPeek?.(code);
      el.append(c);
      this.notes.push(n);
    });
    this.watch = new ResizeObserver(() => this.lay(true));
    this.watch.observe(el);
    this.seen = new IntersectionObserver(([e]) =>
      this.notes.forEach((n) => (e.isIntersecting ? n.timer?.play() : n.timer?.pause())),
    );
    this.seen.observe(el);
    this.lay(true);
    document.fonts?.ready.then(() => this.lay(true));
  };
  ready(doc) {
    const b = doc.behavior ?? {};
    return { ...doc, behavior: { ...b, closeButton: true, ...(b.sticky ? {} : { duration: b.duration ?? 7000 }) } };
  }
  lay(now) {
    const el = this.stage,
      w = el?.clientWidth;
    if (!w) return;
    const calm = this.notes[0].calm(),
      cols = w >= 1160 ? 4 : w >= 860 ? 3 : w >= 560 ? 2 : 1,
      gap = 16,
      cw = (w - gap * (cols - 1)) / cols,
      tall = Array(cols).fill(0),
      pick = this.props.filter ?? "All",
      max = this.props.max ?? 99;
    let shown = 0;
    this.notes.forEach((n) => {
      n.card.style.width = cw + "px";
    });
    const sizes = this.notes.map((n) => n.card.firstChild.offsetHeight);
    this.notes.forEach((n, i) => {
      const on = (pick === "All" || n.kind === pick) && shown < max,
        s = n.card.style;
      if (on) shown++;
      n.card.inert = !on;
      const first = now || calm || n.on === undefined;
      s.transition = first ? "none" : "transform 620ms " + EASE + ",opacity 320ms ease";
      if (on) {
        const k = tall.indexOf(Math.min(...tall));
        if (n.on === false && !first) {
          s.transition = "none";
          s.transform = `translate(${k * (cw + gap)}px,${tall[k] + 26}px) scale(0.94)`;
          n.card.getBoundingClientRect();
          s.transition = "transform 620ms " + EASE + ",opacity 320ms ease";
        }
        s.transform = `translate(${k * (cw + gap)}px,${tall[k]}px)`;
        s.opacity = 1;
        s.visibility = "";
        tall[k] += sizes[i] + gap;
      } else {
        s.opacity = 0;
        if (n.on !== false) s.transform += " scale(0.94)";
        const hide = () => {
          if (!n.on) s.visibility = "hidden";
        };
        first ? ((n.on = false), hide()) : setTimeout(hide, 340);
      }
      n.on = on;
    });
    el.style.transition = now || calm ? "none" : "height 620ms " + EASE;
    el.style.height = Math.max(0, ...tall) - gap + 24 + "px";
  }
  componentDidUpdate(prev) {
    if (prev.filter !== this.props.filter || prev.max !== this.props.max) this.lay();
  }
  componentWillUnmount() {
    this.watch?.disconnect();
    this.seen?.disconnect();
    this.notes.forEach((n) => n.stop());
    cancelAnimationFrame(this.f);
  }
  renderVals() {
    return { mount: this.mount };
  }
  render() {
    const v = this.renderVals();
    return <div ref={v.mount} style={{ position: "relative", width: "100%" }} />;
  }
}
