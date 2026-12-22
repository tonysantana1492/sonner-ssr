import { asset } from "./asset.js";
import { fileOf, titleOf } from "./docs-files.js";
import { Component, Fragment } from "react";
import PAGES from "./docs-pages.json";
import { Fire } from "./Fire.jsx";
import { Icon } from "./Icon.jsx";
import { Live } from "./Live.jsx";
import { Scene } from "./Scene.jsx";
import { Toast } from "./Toast.jsx";

export class Docs extends Component {
  pages = PAGES;
  list = this.pages.flatMap(([group, all]) =>
    all.map(([title, lead, blocks]) => ({
      group,
      title,
      lead,
      blocks,
      words: (
        title +
        " " +
        lead +
        " " +
        group +
        " " +
        JSON.stringify(blocks.map((b) => [b.h, b.p, b.note, b.table, b.list, b.code?.map((f) => [f[0], f[1]])]))
      ).toLowerCase(),
    })),
  );
  state = {
    page: this.props.page ?? 0,
    tabs: {},
    at: null,
    seen: null,
    view: "done",
    shown: true,
    first: true,
    copied: "",
    query: "",
    open: false,
    width: 1300,
    shot: null,
    answer: "",
  };
  shots = 0;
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
  article = (el) => {
    this.art = el;
  };
  stage = (el) => {
    this.stageEl = el;
  };
  link(page) {
    return {
      href: asset("/docs/" + fileOf(this.list[page].title)),
      go: (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (page === this.state.page) return this.setState({ open: false, query: "" });
        history.pushState({ page }, "", fileOf(this.list[page].title));
        this.turn(page);
      },
    };
  }
  back = () => {
    const name = location.pathname.split("/").pop() || "index.html",
      page = this.list.findIndex((p) => fileOf(p.title) === name);
    if (page >= 0 && page !== this.state.page) this.turn(page);
  };
  componentDidMount() {
    addEventListener("popstate", this.back);
    this.was = this.state.page;
  }
  componentWillUnmount() {
    removeEventListener("popstate", this.back);
    [this.t1, this.t2, this.timer].forEach(clearTimeout);
    this.watch?.disconnect();
  }
  componentDidUpdate() {
    if (this.was === this.state.page) return;
    this.was = this.state.page;
    document.title = titleOf(this.list[this.was].title);
    scrollTo(0, 0);
    this.art?.querySelector("h1")?.focus({ preventScroll: true });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.art?.animate(
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
  }
  turn(page) {
    [this.t1, this.t2].forEach(clearTimeout);
    this.go = (this.go ?? 0) + 1;
    this.setState({
      page,
      tabs: {},
      at: null,
      seen: null,
      view: "done",
      shown: true,
      first: true,
      query: "",
      open: false,
      answer: "",
      ...(this.state.shot && { shot: { id: ++this.shots, say: this.hello(page), state: "Ready" } }),
    });
  }
  hello(i) {
    return this.list[i].blocks.some((b) => b.play || b.demo || b.code?.some((f) => f[2]))
      ? "Run any example on this page"
      : "Waiting for the next message";
  }
  fire(shot) {
    this.setState({ shot: { id: ++this.shots, ...shot } });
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
  inline(text) {
    return text
      .split(/(`[^`]+`|\[[A-Z][^\]]+\])/)
      .filter(Boolean)
      .map((t) => {
        if (t[0] === "`") return { text: t.slice(1, -1), code: true, wrap: t.length < 30 ? "nowrap" : "normal" };
        const to = t[0] === "[" ? this.list.findIndex((p) => p.title === t.slice(1, -1)) : -1;
        return to >= 0 ? { text: t.slice(1, -1), link: true, ...this.link(to) } : { text: t, plain: true };
      });
  }
  play(p) {
    const s = this.state,
      at = s.at ?? p.start,
      seen = s.seen ?? p.start,
      can = p.next[at],
      doc = p.lines[seen][2];
    const show = (i) => {
      const [say, , next] = p.lines[i],
        last = p.lines[this.state.seen ?? p.start][2];
      if (next) this.kept = next;
      else this.kept ??= last;
      this.setState({ at: i, answer: "" });
      const go = this.go,
        done = () => {
          if (this.go === go) this.setState({ seen: i });
        };
      const card = this.stageEl?.querySelector("[data-card]")?.getBoundingClientRect();
      if (!next || !card?.width) {
        done();
        return this.fire({ say });
      }
      this.fire({
        say,
        to: { x: card.left, y: card.top, w: card.width, h: card.height },
        type: next.type,
        reveal: done,
      });
    };
    const act = (a, r) => {
      const event = a.value ?? a.label.toLowerCase(),
        to = p.on?.[event];
      this.fire({
        back: { x: r.left, y: r.top, w: r.width, h: r.height },
        code: 'POST /events  { event: "' + event + '" }',
      });
      if (to === undefined) return;
      const go = this.go;
      clearTimeout(this.t2);
      this.t2 = setTimeout(() => {
        if (this.go === go) show(to);
      }, 1500);
    };
    return {
      file: p.file,
      doc: doc ?? this.kept ?? p.lines[p.start][2],
      act,
      seen: doc ? 1 : 0,
      vis: doc ? "visible" : "hidden",
      lift: doc ? "none" : "translateY(-16px) scale(0.97)",
      hint:
        at === p.start && p.hint
          ? p.hint
          : can.length === 1 && can[0] === 0 && at
            ? "This job is over. Start it again with the first line."
            : "Press a line to send it.",
      lines: p.lines.map(([code, note], i) => {
        const on = i === at,
          off = !can.includes(i);
        return {
          code,
          note,
          on,
          off,
          go: () => show(i),
          bg: on ? "#2b3a50" : "transparent",
          fg: on ? "#ffffff" : off ? "#7d8492" : "#dfe3ea",
          cursor: off ? "default" : "pointer",
        };
      }),
    };
  }
  block(b, i) {
    const s = this.state,
      narrow = s.width < 880,
      out = { i };
    if (b.demo) return { ...out, isDemo: true };
    if (b.h) return { ...out, isH: true, text: b.h, gap: i ? "48px" : "4px" };
    if (b.p)
      return {
        ...out,
        isP: true,
        segs: this.inline(b.p),
        top: this.list[s.page].blocks[i - 1]?.h ? "6px" : i ? "20px" : "0",
      };
    if (b.note) return { ...out, isNote: true, segs: this.inline(b.note) };
    if (b.list) return { ...out, isList: true, items: b.list.map((t) => ({ segs: this.inline(t) })) };
    if (b.scene) return { ...out, isScene: true, scene: b.scene };
    if (b.play) return { ...out, isPlay: true, ...this.play(b.play) };
    if (b.table) {
      const [head, rows] = b.table,
        n = head.length;
      return {
        ...out,
        isTable: true,
        head,
        headShow: narrow ? "none" : "grid",
        cols: narrow
          ? "minmax(0, 1fr)"
          : n === 3
            ? "minmax(0, 0.9fr) minmax(0, 1.15fr) minmax(0, 1.05fr)"
            : "minmax(0, 1.1fr) minmax(0, 1fr)",
        rows: rows.map((r) => r.map((c, j) => ({ segs: this.inline(c), color: j ? "#4b515c" : "#14171c" }))),
      };
    }
    const pick = Math.min(s.tabs[i] ?? 0, b.code.length - 1),
      [name, source, item, own] = b.code[pick],
      at = own ?? b.at,
      key = i + ":" + pick,
      many = b.code.length > 1;
    return {
      ...out,
      isCode: true,
      told: at === "server" || at === "page",
      where: {
        server: "On your server",
        page: "In your page",
        term: "In your terminal",
        ai: "In your coding assistant",
      }[at],
      lamp: { server: "#1fa855", page: "#1f7cf0" }[at] ?? "#8a919d",
      code: at === "ai" ? [{ text: source, color: "#dfe3ea" }] : this.paint(source),
      files: b.code.map(([label], j) => ({
        label,
        on: j === pick,
        pad: many ? "12px" : "0",
        cursor: many ? "pointer" : "default",
        fg: j === pick ? "#ffffff" : "#aeb5c1",
        line: many && j === pick ? "inset 0 -2px #7ab8ff" : "none",
        pick: () => this.setState((x) => ({ tabs: { ...x.tabs, [i]: j } })),
      })),
      run: item
        ? () =>
            this.fire({
              items: [
                {
                  ...item,
                  doc: {
                    ...item.doc,
                    behavior: {
                      ...item.doc.behavior,
                      closeButton: true,
                      ...(item.doc.behavior?.sticky ? {} : { duration: 7000, progress: true }),
                    },
                  },
                },
              ],
            })
        : null,
      copyLabel: s.copied === key ? "Copied" : "Copy",
      copy: () => {
        navigator.clipboard?.writeText(source).catch(() => {});
        clearTimeout(this.timer);
        this.setState({ copied: key });
        this.timer = setTimeout(() => this.setState({ copied: "" }), 1500);
      },
    };
  }
  renderVals() {
    const s = this.state,
      here = this.list[s.page],
      narrow = s.width < 880,
      q = s.query.trim().toLowerCase(),
      done = s.view === "done";
    const groups = this.pages
      .map(([label]) => ({
        label,
        pages: this.list
          .map((p, i) => ({ p, i }))
          .filter(({ p }) => p.group === label && (!q || p.words.includes(q)))
          .map(({ p, i }) => ({
            label: p.title,
            ...this.link(i),
            on: i === s.page ? "page" : "false",
            color: i === s.page ? "#0a5fdc" : "#4b515c",
            weight: i === s.page ? 600 : 400,
          })),
      }))
      .filter((g) => g.pages.length);
    const save = () => {
      const go = this.go;
      this.fire({ say: "await toast.success('Profile saved', { redirect: '/profile' })" });
      this.setState({ view: "blank", first: false });
      this.t1 = setTimeout(() => this.go === go && this.setState({ view: "done" }), 650);
      this.t2 = setTimeout(() => this.go === go && this.setState({ shown: true }), 900);
    };
    const back = () => {
      clearTimeout(this.t1);
      clearTimeout(this.t2);
      this.setState({ view: "start", shown: false, first: false });
    };
    return {
      root: this.root,
      article: this.article,
      stage: this.stage,
      title: here.title,
      lead: here.lead,
      blocks: here.blocks.map((b, i) => this.block(b, i)),
      groups,
      empty: !groups.length,
      query: s.query,
      search: (e) => this.setState({ query: e.target.value }),
      narrow,
      open: s.open,
      toggle: () => this.setState({ open: !s.open }),
      menuLabel: s.open ? "Hide pages" : "All pages",
      listed: !narrow || s.open || !!q,
      rowH: narrow ? "44px" : "33px",
      sideAt: narrow ? "static" : "sticky",
      sideH: narrow ? "none" : "100vh",
      sideB: narrow ? "0" : "96px",
      rail: s.width > 1150 && here.blocks.filter((b) => b.h).length > 1,
      marks: here.blocks.flatMap((b, i) =>
        b.h
          ? [
              {
                text: b.h.replace(/^\d\. /, ""),
                go: () =>
                  this.art
                    ?.querySelector('[data-block="' + i + '"]')
                    ?.scrollIntoView({
                      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                    }),
              },
            ]
          : [],
      ),
      around: [
        [s.page - 1, "Before", "left", "0"],
        [s.page + 1, "Next", "right", "auto"],
      ]
        .filter(([i]) => this.list[i])
        .map(([i, word, side, push]) => ({ label: this.list[i].title, word, side, push, ...this.link(i) })),
      shot: s.shot,
      bar: !narrow || !!s.shot,
      lights: narrow ? "none" : "flex",
      demoH: narrow ? "400px" : "300px",
      sceneH: narrow ? "510px" : "470px",
      hello: this.hello(s.page),
      pageTitle: done ? "Maya Chen" : "Edit profile",
      pageUrl: done ? "pottersrow.example/profile" : "pottersrow.example/profile/edit",
      heading: done ? "Maya Chen" : "Edit your profile",
      line: done ? "This is the next page." : "Saving runs on your server, then the page changes.",
      act: done ? back : save,
      actLabel: done ? "Edit profile" : "Save profile",
      busy: s.view === "blank",
      calm: s.view !== "blank",
      fade: s.view === "blank" ? 0 : 1,
      shown: s.shown,
      land: s.first ? "none" : "landA",
      toast: { face: "ok", title: "Profile saved", text: "Sent before the page changed", actions: [] },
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
              aria-current="page"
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
                color: "#5a606b",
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
        <div
          ref={v.root}
          style={{
            maxWidth: "1312px",
            margin: "0 auto",
            paddingLeft: "24px",
            paddingRight: "24px",
            boxSizing: "border-box",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            gap: "20px clamp(32px, 4.500vw, 64px)",
            paddingTop: "22px",
            paddingBottom: "150px",
          }}
        >
          <div
            style={{
              flex: "1 1 200px",
              minWidth: "0",
              position: `${v.sideAt}`,
              top: "0",
              maxHeight: `${v.sideH}`,
              overflowY: "auto",
              scrollbarWidth: "none",
              boxSizing: "border-box",
              padding: `4px 4px ${v.sideB}`,
              margin: "-4px",
              fontSize: "16px",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "9px",
                height: "44px",
                marginBottom: "22px",
                padding: "0 13px",
                border: "1px solid #cfd4dc",
                borderRadius: "11px",
                background: "#ffffff",
                color: "#5a606b",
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
                <path d="M14 8.500a5.500 5.500 0 1 1-11 0 5.500 5.500 0 0 1 11 0ZM12.600 12.600 17 17" />
              </svg>
              <input
                type="search"
                value={v.query}
                onChange={v.search}
                aria-label="Search the docs"
                placeholder="Search"
                style={{
                  flex: "1",
                  minWidth: "0",
                  border: "0",
                  background: "transparent",
                  color: "#14171c",
                  font: "400 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                }}
              />
            </label>
            {v.narrow ? (
              <>
                <button
                  type="button"
                  onClick={v.toggle}
                  aria-expanded={v.open}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    minHeight: "46px",
                    marginTop: "-14px",
                    padding: "0 2px",
                    border: "0",
                    background: "transparent",
                    color: "#14171c",
                    font: "500 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                    cursor: "pointer",
                  }}
                >
                  <span>{v.menuLabel}</span>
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
                    <path d="M5 8l5 5 5-5" />
                  </svg>
                </button>
              </>
            ) : null}
            {v.listed ? (
              <>
                <nav aria-label="Documentation" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                  {v.groups.map((g, gKey) => (
                    <Fragment key={gKey}>
                      <div>
                        <div style={{ paddingBottom: "2px", fontWeight: "600" }}>{g.label}</div>
                        {g.pages.map((d, dKey) => (
                          <Fragment key={dKey}>
                            <a
                              href={d.href}
                              onClick={d.go}
                              aria-current={d.on}
                              style={{
                                textDecoration: "none",
                                display: "flex",
                                alignItems: "center",
                                width: "100%",
                                minHeight: `${v.rowH}`,
                                padding: "0",
                                border: "0",
                                background: "transparent",
                                color: `${d.color}`,
                                font: `${d.weight} 16px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                                textAlign: "left",
                                cursor: "pointer",
                              }}
                            >
                              {d.label}
                            </a>
                          </Fragment>
                        ))}
                      </div>
                    </Fragment>
                  ))}
                  {v.empty ? (
                    <>
                      <p style={{ margin: "0", color: "#4b515c" }}>
                        Nothing about that yet. Try “redirect”, “retry” or “email”.
                      </p>
                    </>
                  ) : null}
                </nav>
              </>
            ) : null}
          </div>
          <main id="main" style={{ flex: "999 1 540px", minWidth: "0", maxWidth: "800px" }}>
            <article ref={v.article}>
              <h1
                tabIndex="-1"
                style={{
                  margin: "0",
                  outline: "0",
                  fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif",
                  fontSize: "clamp(40px, 4.600vw, 62px)",
                  lineHeight: "1.02",
                  fontWeight: "500",
                  letterSpacing: "-0.045em",
                }}
              >
                {v.title}
              </h1>
              <p
                style={{
                  maxWidth: "620px",
                  margin: "16px 0 30px",
                  fontSize: "20px",
                  lineHeight: "1.45",
                  color: "#4b515c",
                }}
              >
                {v.lead}
              </p>
              {v.blocks.map((b, bKey) => (
                <Fragment key={bKey}>
                  <div data-block={b.i} style={{ scrollMarginTop: "24px" }}>
                    {b.isDemo ? (
                      <>
                        <div
                          style={{
                            width: "100%",
                            height: `${v.demoH}`,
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
                            <div style={{ padding: "30px 28px", opacity: `${v.fade}`, transition: "opacity 180ms" }}>
                              <div style={{ fontSize: "25px", fontWeight: "600", letterSpacing: "-0.02em" }}>
                                {v.heading}
                              </div>
                              <div style={{ marginTop: "4px", color: "#5b626d", fontSize: "15px" }}>{v.line}</div>
                              <button
                                type="button"
                                onClick={v.act}
                                style={{
                                  minHeight: "44px",
                                  marginTop: "20px",
                                  padding: "0 18px",
                                  border: "0",
                                  borderRadius: "9px",
                                  background: "#14171c",
                                  color: "#ffffff",
                                  font: "500 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                  cursor: "pointer",
                                }}
                              >
                                {v.actLabel}
                              </button>
                            </div>
                            <div
                              style={{
                                position: "absolute",
                                right: "14px",
                                bottom: "14px",
                                width: "min(340px, calc(100% - 28px))",
                              }}
                            >
                              {v.shown ? (
                                <>
                                  <div
                                    aria-live="polite"
                                    style={{ animation: `${v.land} 540ms cubic-bezier(0.25, 0.9, 0.3, 1)` }}
                                  >
                                    <Toast item={v.toast} look="light" />
                                  </div>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : null}
                    {b.isH ? (
                      <>
                        <h2
                          style={{
                            margin: "0",
                            paddingTop: `${b.gap}`,
                            fontSize: "25px",
                            lineHeight: "1.3",
                            fontWeight: "600",
                            letterSpacing: "-0.02em",
                          }}
                        >
                          {b.text}
                        </h2>
                      </>
                    ) : null}
                    {b.isP ? (
                      <>
                        <p style={{ maxWidth: "640px", margin: `${b.top} 0 0`, color: "#3f444d" }}>
                          {b.segs.map((g, gKey) => (
                            <Fragment key={gKey}>
                              {g.link ? (
                                <>
                                  <a
                                    href={g.href}
                                    onClick={g.go}
                                    style={{ color: "#0a5fdc", textUnderlineOffset: "3px" }}
                                  >
                                    {g.text}
                                  </a>
                                </>
                              ) : null}
                              {g.code ? (
                                <>
                                  <code
                                    style={{
                                      padding: "2px 5px",
                                      borderRadius: "5px",
                                      background: "#e6e8ed",
                                      color: "#14171c",
                                      font: "400 0.86em 'JetBrains Mono', ui-monospace, monospace",
                                      whiteSpace: `${g.wrap}`,
                                      overflowWrap: "anywhere",
                                      boxDecorationBreak: "clone",
                                      WebkitBoxDecorationBreak: "clone",
                                    }}
                                  >
                                    {g.text}
                                  </code>
                                </>
                              ) : null}
                              {g.plain ? (
                                <>
                                  <span>{g.text}</span>
                                </>
                              ) : null}
                            </Fragment>
                          ))}
                        </p>
                      </>
                    ) : null}
                    {b.isCode ? (
                      <>
                        <div style={{ marginTop: "14px" }}>
                          {b.told ? (
                            <>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: "12px",
                                  minHeight: "44px",
                                  fontSize: "15px",
                                }}
                              >
                                <span style={{ display: "flex", alignItems: "center", gap: "9px", fontWeight: "500" }}>
                                  <span
                                    aria-hidden="true"
                                    style={{
                                      width: "9px",
                                      height: "9px",
                                      borderRadius: "50%",
                                      background: `${b.lamp}`,
                                    }}
                                  />
                                  {b.where}
                                </span>
                                {b.run ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={b.run}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "7px",
                                        minHeight: "44px",
                                        padding: "0 2px",
                                        border: "0",
                                        background: "transparent",
                                        color: "#0a5fdc",
                                        font: "600 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                        cursor: "pointer",
                                      }}
                                    >
                                      <svg
                                        aria-hidden="true"
                                        width="17"
                                        height="17"
                                        viewBox="0 0 20 20"
                                        fill="currentColor"
                                      >
                                        <path d="M6 4.200v11.600c0 .8.900 1.300 1.600.8l8.300-5.800c.6-.4.6-1.200 0-1.600L7.600 3.400C6.900 2.900 6 3.400 6 4.200Z" />
                                      </svg>
                                      Run it
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </>
                          ) : null}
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
                                "0 0 0 0.5px rgba(0,0,0,0.6), inset 0 0 0 0.5px rgba(255,255,255,0.18), 0 18px 40px -24px rgba(16,24,40,0.5)",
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
                              <div
                                role="group"
                                aria-label="File"
                                style={{ display: "flex", flex: "1", minWidth: "0", overflowX: "auto" }}
                              >
                                {b.files.map((s, sKey) => (
                                  <Fragment key={sKey}>
                                    <button
                                      type="button"
                                      onClick={s.pick}
                                      aria-pressed={s.on}
                                      style={{
                                        flex: "none",
                                        minHeight: "44px",
                                        padding: `0 ${s.pad}`,
                                        border: "0",
                                        background: "transparent",
                                        color: `${s.fg}`,
                                        boxShadow: `${s.line}`,
                                        font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                                        cursor: `${s.cursor}`,
                                      }}
                                    >
                                      {s.label}
                                    </button>
                                  </Fragment>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={b.copy}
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
                                {b.copyLabel}
                              </button>
                            </div>
                            <pre
                              tabIndex="0"
                              style={{
                                margin: "0",
                                padding: "18px 20px 20px",
                                overflowX: "auto",
                                font: "400 14px/1.75 'JetBrains Mono', ui-monospace, monospace",
                              }}
                            >
                              {b.code.map((c, cKey) => (
                                <Fragment key={cKey}>
                                  <span style={{ color: `${c.color}` }}>{c.text}</span>
                                </Fragment>
                              ))}
                            </pre>
                          </div>
                        </div>
                      </>
                    ) : null}
                    {b.isTable ? (
                      <>
                        <div role="table" style={{ marginTop: "18px", fontSize: "16px" }}>
                          <div
                            role="row"
                            style={{
                              display: `${b.headShow}`,
                              gridTemplateColumns: `${b.cols}`,
                              gap: "4px 24px",
                              paddingBottom: "9px",
                              borderBottom: "1px solid #b9bfca",
                              fontWeight: "600",
                            }}
                          >
                            {b.head.map((c, cKey) => (
                              <Fragment key={cKey}>
                                <div role="columnheader">{c}</div>
                              </Fragment>
                            ))}
                          </div>
                          {b.rows.map((r, rKey) => (
                            <Fragment key={rKey}>
                              <div
                                role="row"
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: `${b.cols}`,
                                  gap: "3px 24px",
                                  padding: "11px 0",
                                  borderBottom: "1px solid #dadde3",
                                }}
                              >
                                {r.map((c, cKey) => (
                                  <Fragment key={cKey}>
                                    <div role="cell" style={{ minWidth: "0", color: `${c.color}` }}>
                                      {c.segs.map((g, gKey) => (
                                        <Fragment key={gKey}>
                                          {g.link ? (
                                            <>
                                              <a
                                                href={g.href}
                                                onClick={g.go}
                                                style={{ color: "#0a5fdc", textUnderlineOffset: "3px" }}
                                              >
                                                {g.text}
                                              </a>
                                            </>
                                          ) : null}
                                          {g.code ? (
                                            <>
                                              <code
                                                style={{
                                                  padding: "2px 5px",
                                                  borderRadius: "5px",
                                                  background: "#e6e8ed",
                                                  color: "#14171c",
                                                  font: "400 0.86em 'JetBrains Mono', ui-monospace, monospace",
                                                  whiteSpace: `${g.wrap}`,
                                                  overflowWrap: "anywhere",
                                                  boxDecorationBreak: "clone",
                                                  WebkitBoxDecorationBreak: "clone",
                                                }}
                                              >
                                                {g.text}
                                              </code>
                                            </>
                                          ) : null}
                                          {g.plain ? (
                                            <>
                                              <span>{g.text}</span>
                                            </>
                                          ) : null}
                                        </Fragment>
                                      ))}
                                    </div>
                                  </Fragment>
                                ))}
                              </div>
                            </Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                    {b.isList ? (
                      <>
                        <ul style={{ maxWidth: "640px", margin: "12px 0 0", paddingLeft: "22px", color: "#3f444d" }}>
                          {b.items.map((t, tKey) => (
                            <Fragment key={tKey}>
                              <li style={{ marginTop: "7px" }}>
                                {t.segs.map((g, gKey) => (
                                  <Fragment key={gKey}>
                                    {g.link ? (
                                      <>
                                        <a
                                          href={g.href}
                                          onClick={g.go}
                                          style={{ color: "#0a5fdc", textUnderlineOffset: "3px" }}
                                        >
                                          {g.text}
                                        </a>
                                      </>
                                    ) : null}
                                    {g.code ? (
                                      <>
                                        <code
                                          style={{
                                            padding: "2px 5px",
                                            borderRadius: "5px",
                                            background: "#e6e8ed",
                                            color: "#14171c",
                                            font: "400 0.86em 'JetBrains Mono', ui-monospace, monospace",
                                            whiteSpace: `${g.wrap}`,
                                            overflowWrap: "anywhere",
                                            boxDecorationBreak: "clone",
                                            WebkitBoxDecorationBreak: "clone",
                                          }}
                                        >
                                          {g.text}
                                        </code>
                                      </>
                                    ) : null}
                                    {g.plain ? (
                                      <>
                                        <span>{g.text}</span>
                                      </>
                                    ) : null}
                                  </Fragment>
                                ))}
                              </li>
                            </Fragment>
                          ))}
                        </ul>
                      </>
                    ) : null}
                    {b.isNote ? (
                      <>
                        <p
                          style={{
                            maxWidth: "640px",
                            boxSizing: "border-box",
                            margin: "26px 0 0",
                            padding: "15px 18px",
                            borderRadius: "13px",
                            background: "#e6edf8",
                            color: "#23303f",
                            fontSize: "16px",
                          }}
                        >
                          {b.segs.map((g, gKey) => (
                            <Fragment key={gKey}>
                              {g.link ? (
                                <>
                                  <a
                                    href={g.href}
                                    onClick={g.go}
                                    style={{ color: "#0a5fdc", textUnderlineOffset: "3px" }}
                                  >
                                    {g.text}
                                  </a>
                                </>
                              ) : null}
                              {g.code ? (
                                <>
                                  <code
                                    style={{
                                      padding: "2px 5px",
                                      borderRadius: "5px",
                                      background: "#e6e8ed",
                                      color: "#14171c",
                                      font: "400 0.86em 'JetBrains Mono', ui-monospace, monospace",
                                      whiteSpace: `${g.wrap}`,
                                      overflowWrap: "anywhere",
                                      boxDecorationBreak: "clone",
                                      WebkitBoxDecorationBreak: "clone",
                                    }}
                                  >
                                    {g.text}
                                  </code>
                                </>
                              ) : null}
                              {g.plain ? (
                                <>
                                  <span>{g.text}</span>
                                </>
                              ) : null}
                            </Fragment>
                          ))}
                        </p>
                      </>
                    ) : null}
                    {b.isScene ? (
                      <>
                        <div
                          style={{
                            height: `${v.sceneH}`,
                            marginTop: "18px",
                            padding: "clamp(14px, 2.200vw, 26px)",
                            boxSizing: "border-box",
                            borderRadius: "18px",
                            background: "#dde6f0",
                          }}
                        >
                          <Scene scene={b.scene} style="display: block; width: 100%; height: 100%" />
                        </div>
                      </>
                    ) : null}
                    {b.isPlay ? (
                      <>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            marginTop: "8px",
                            borderRadius: "16px",
                            overflow: "hidden",
                            background: "#171a20",
                            boxShadow: "0 0 0 0.5px rgba(0,0,0,0.6), 0 26px 60px -30px rgba(16,24,40,0.6)",
                          }}
                        >
                          <div style={{ flex: "1 1 340px", minWidth: "0", color: "#dfe3ea" }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "18px",
                                minHeight: "44px",
                                padding: "0 16px",
                                borderBottom: "1px solid #262a32",
                                font: "500 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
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
                              <span>{b.file}, on your server</span>
                            </div>
                            <div
                              style={{
                                padding: "12px 10px 14px",
                                font: "400 13.500px/1.5 'JetBrains Mono', ui-monospace, monospace",
                              }}
                            >
                              {b.lines.map((f, fKey) => (
                                <Fragment key={fKey}>
                                  <button
                                    type="button"
                                    onClick={f.go}
                                    disabled={f.off}
                                    aria-pressed={f.on}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: "12px",
                                      width: "100%",
                                      minHeight: "46px",
                                      padding: "6px 12px",
                                      border: "0",
                                      borderRadius: "10px",
                                      background: `${f.bg}`,
                                      color: `${f.fg}`,
                                      font: "inherit",
                                      textAlign: "left",
                                      cursor: `${f.cursor}`,
                                      transition: "background-color 260ms, color 260ms",
                                    }}
                                  >
                                    <span style={{ flex: "1", minWidth: "0", overflowWrap: "anywhere" }}>{f.code}</span>
                                    <span
                                      style={{
                                        flex: "none",
                                        font: "400 14px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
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
                            className="wall-w3"
                            style={{ flex: "1 1 340px", minWidth: "0", minHeight: "270px", display: "flex" }}
                          >
                            <div
                              ref={v.stage}
                              style={{
                                flex: "1",
                                minWidth: "0",
                                display: "flex",
                                opacity: `${b.seen}`,
                                transform: `${b.lift}`,
                                visibility: `${b.vis}`,
                                transition:
                                  "opacity 340ms, transform 460ms cubic-bezier(0.22, 1, 0.36, 1), visibility 340ms",
                              }}
                            >
                              <Live doc={b.doc} onAct={b.act} style="display: block; width: 100%" />
                            </div>
                          </div>
                        </div>
                        <p
                          role="status"
                          style={{ margin: "12px 0 0", minHeight: "26px", color: "#4b515c", fontSize: "16px" }}
                        >
                          {b.hint}
                        </p>
                      </>
                    ) : null}
                  </div>
                </Fragment>
              ))}
            </article>
            <nav
              aria-label="More pages"
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: "6px 24px",
                marginTop: "64px",
                paddingTop: "16px",
                borderTop: "1px solid #dadde3",
              }}
            >
              {v.around.map((d, dKey) => (
                <Fragment key={dKey}>
                  <a
                    href={d.href}
                    onClick={d.go}
                    style={{
                      textDecoration: "none",
                      minHeight: "60px",
                      padding: "0",
                      border: "0",
                      background: "transparent",
                      color: "#14171c",
                      font: "600 18px/1.4 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                      textAlign: `${d.side}`,
                      marginLeft: `${d.push}`,
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ display: "block", fontSize: "15px", fontWeight: "400", color: "#5a606b" }}>
                      {d.word}
                    </span>
                    {d.label}
                  </a>
                </Fragment>
              ))}
            </nav>
          </main>
          {v.rail ? (
            <>
              <nav
                aria-label="On this page"
                style={{ flex: "0 0 176px", position: "sticky", top: "14px", fontSize: "15px" }}
              >
                <div style={{ padding: "10px 0 4px", fontWeight: "600" }}>On this page</div>
                {v.marks.map((m, mKey) => (
                  <Fragment key={mKey}>
                    <button
                      type="button"
                      onClick={m.go}
                      style={{
                        display: "block",
                        width: "100%",
                        padding: "6px 0",
                        border: "0",
                        background: "transparent",
                        color: "#4b515c",
                        font: "400 15px/1.35 -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      {m.text}
                    </button>
                  </Fragment>
                ))}
              </nav>
            </>
          ) : null}
        </div>
        <Fire shot={v.shot} bar={v.bar} hello={v.hello} />
      </div>
    );
  }
}
