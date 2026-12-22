import { Component, Fragment } from "react";
import { Icon } from "./Icon.jsx";

export class Toast extends Component {
  state = { writing: false, draft: "" };
  box = (el) => {
    this.card = el;
  };
  veil = (el) => {
    this.cover = el;
  };
  settle() {
    const old = this.old;
    this.old = null;
    if (!old || !this.card || !this.cover) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) return;
    const body = this.card.firstElementChild,
      ease = "cubic-bezier(0.22, 1, 0.36, 1)",
      h = body.offsetHeight;
    old.node.style.width = old.w + "px";
    this.cover.replaceChildren(old.node);
    old.node.animate(
      [
        { opacity: 1, filter: "blur(0)" },
        { opacity: 0, filter: "blur(5px)" },
      ],
      { duration: 210, easing: "ease-out", fill: "forwards" },
    ).onfinish = () => old.node.remove();
    const row = body.children[0],
      same = old.face === this.props.item?.face;
    if (same) old.node.children[0].children[0].style.visibility = "hidden";
    [...(same ? [] : [row.children[0]]), row.children[1], ...[...body.children].slice(1)].forEach((x) =>
      x.animate(
        [
          { opacity: 0, filter: "blur(5px)", transform: "translateY(5px)" },
          { opacity: 1, filter: "blur(0)", transform: "none" },
        ],
        { duration: 420, delay: 90, easing: "ease-out", fill: "backwards" },
      ),
    );
    this.size?.cancel();
    if (h !== old.h)
      this.size = this.card.animate([{ height: old.h + "px" }, { height: h + "px" }], { duration: 520, easing: ease });
  }
  componentDidUpdate(prev) {
    this.settle();
    if (prev.item?.key !== this.props.item?.key && this.state.writing) this.setState({ writing: false, draft: "" });
  }
  renderVals() {
    const dark = (this.props.look ?? "light") === "dark";
    const it = this.props.item ?? {
      face: "maya",
      badge: "message",
      title: "Maya Chen",
      text: "Can we ship the new icons today?",
      time: "now",
      actions: [{ label: "Reply", reply: () => {} }, { label: "Like" }, { label: "Mark as read" }],
    };
    const accent = dark ? "#7ab8ff" : "#0a5fdc";
    const writing = this.state.writing;
    const mark = [
      it.title,
      it.from,
      (it.text ?? "").replace(/\d+/g, ""),
      it.face,
      writing,
      (it.actions ?? []).map((a) => a.label),
    ].join("|");
    if (this.mark !== undefined && this.mark !== mark && this.card) {
      const node = this.card.firstElementChild.cloneNode(true);
      node.inert = true;
      this.old = { node, face: this.face, h: this.card.offsetHeight, w: this.card.offsetWidth };
    }
    this.mark = mark;
    this.face = it.face;
    const actions = (it.actions ?? []).map((a, i) => ({
      label: a.label,
      bar: i > 0,
      color: a.danger ? (dark ? "#ff8d85" : "#c9281f") : i === 0 ? accent : dark ? "#e6e8ec" : "#33373f",
      weight: i === 0 ? 600 : 500,
      run: a.reply ? () => this.setState({ writing: true }) : (a.run ?? (() => {})),
    }));
    const reply = (it.actions ?? []).find((a) => a.reply)?.reply;
    return {
      box: this.box,
      veil: this.veil,
      title: it.title,
      text: it.text,
      from: it.from ?? "",
      time: it.time ?? "now",
      face: it.face,
      second: it.second,
      one: !it.second,
      two: !!it.second,
      badge: it.badge ?? "",
      hasBar: it.progress != null,
      width: (it.progress ?? 0) + "%",
      bar: it.stalled ? "#e5534b" : dark ? "#7ab8ff" : "#1f7cf0",
      track: dark ? "rgba(255,255,255,0.18)" : "rgba(20,30,50,0.12)",
      hasActions: actions.length > 0 && !writing,
      actions,
      writing,
      draft: this.state.draft,
      write: (e) => this.setState({ draft: e.target.value }),
      submit: (e) => {
        e.preventDefault();
        const text = this.state.draft.trim();
        if (!text) return;
        this.setState({ writing: false, draft: "" });
        reply?.(text);
      },
      ground: dark ? "rgba(32,35,42,0.86)" : "rgba(252,252,253,0.86)",
      ink: dark ? "#ffffff" : "#14171c",
      quiet: dark ? "#d6d9df" : "#3f444d",
      faint: dark ? "#b4b9c3" : "#666c77",
      line: dark ? "rgba(255,255,255,0.15)" : "rgba(20,28,44,0.12)",
      field: dark ? "rgba(255,255,255,0.1)" : "#ffffff",
      shadow: dark
        ? "inset 0 0 0 0.5px rgba(255,255,255,0.22), 0 0 0 0.5px rgba(0,0,0,0.5), 0 16px 40px -8px rgba(0,0,0,0.45)"
        : "inset 0 0 0 0.5px rgba(255,255,255,0.8), 0 0 0 0.5px rgba(16,24,40,0.13), 0 2px 6px rgba(16,24,40,0.06), 0 18px 44px -10px rgba(16,24,40,0.28)",
    };
  }
  render() {
    const v = this.renderVals();
    return (
      <div
        ref={v.box}
        style={{
          position: "relative",
          boxSizing: "border-box",
          width: "100%",
          borderRadius: "22px",
          background: `${v.ground}`,
          color: `${v.ink}`,
          backdropFilter: "blur(28px) saturate(1.7)",
          WebkitBackdropFilter: "blur(28px) saturate(1.7)",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
          textAlign: "left",
          letterSpacing: "-0.008em",
          boxShadow: `${v.shadow}`,
          overflow: "hidden",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "11px", padding: "12px 15px 12px 13px" }}>
            <div style={{ position: "relative", flex: "none", width: "40px", height: "40px" }}>
              {v.one ? (
                <>
                  <Icon kind={v.face} />
                </>
              ) : null}
              {v.two ? (
                <>
                  <div style={{ position: "absolute", left: "0", top: "0", width: "27px", height: "27px" }}>
                    <Icon kind={v.face} flat={true} />
                  </div>
                  <div style={{ position: "absolute", right: "0", bottom: "0", width: "27px", height: "27px" }}>
                    <Icon kind={v.second} />
                  </div>
                </>
              ) : null}
              {v.badge ? (
                <>
                  <div style={{ position: "absolute", right: "-4px", bottom: "-4px", width: "18px", height: "18px" }}>
                    <Icon kind={v.badge} />
                  </div>
                </>
              ) : null}
            </div>
            <div style={{ flex: "1", minWidth: "0" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
                <span style={{ flex: "1", minWidth: "0", fontSize: "15px", lineHeight: "20px", fontWeight: "600" }}>
                  {v.title}
                </span>
                <span style={{ flex: "none", fontSize: "13px", color: `${v.faint}` }}>{v.time}</span>
              </div>
              {v.from ? (
                <>
                  <div style={{ fontSize: "14.5px", lineHeight: "19px", fontWeight: "500" }}>{v.from}</div>
                </>
              ) : null}
              <div style={{ fontSize: "14.5px", lineHeight: "19px", color: `${v.quiet}` }}>{v.text}</div>
              {v.hasBar ? (
                <>
                  <div
                    style={{
                      height: "4px",
                      margin: "8px 0 2px",
                      borderRadius: "4px",
                      background: `${v.track}`,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${v.width}`,
                        borderRadius: "4px",
                        background: `${v.bar}`,
                        transition: "width 300ms linear",
                      }}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </div>
          {v.hasActions ? (
            <>
              <div style={{ display: "flex", alignItems: "center", height: "44px", borderTop: `1px solid ${v.line}` }}>
                {v.actions.map((a, aKey) => (
                  <Fragment key={aKey}>
                    {a.bar ? (
                      <>
                        <span
                          aria-hidden="true"
                          style={{ flex: "none", width: "1px", height: "17px", background: `${v.line}` }}
                        />
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={a.run}
                      style={{
                        flex: "1 1 auto",
                        height: "44px",
                        padding: "0 6px",
                        border: "0",
                        background: "transparent",
                        color: `${a.color}`,
                        font: `${a.weight} 14.5px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif`,
                        letterSpacing: "-0.008em",
                        whiteSpace: "nowrap",
                        cursor: "pointer",
                      }}
                    >
                      {a.label}
                    </button>
                  </Fragment>
                ))}
              </div>
            </>
          ) : null}
          {v.writing ? (
            <>
              <form
                onSubmit={v.submit}
                style={{ display: "flex", alignItems: "center", gap: "8px", padding: "0 8px 9px 13px" }}
              >
                <input
                  type="text"
                  aria-label="Reply"
                  placeholder="Message"
                  value={v.draft}
                  onChange={v.write}
                  maxLength="120"
                  style={{
                    flex: "1",
                    minWidth: "0",
                    height: "34px",
                    padding: "0 14px",
                    border: `1px solid ${v.line}`,
                    borderRadius: "17px",
                    background: `${v.field}`,
                    color: `${v.ink}`,
                    font: "400 15px -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif",
                    outlineOffset: "1px",
                  }}
                />
                <button
                  type="submit"
                  aria-label="Send reply"
                  style={{
                    flex: "none",
                    width: "44px",
                    height: "44px",
                    margin: "-5px 0",
                    padding: "5px",
                    border: "0",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34">
                    <circle cx="17" cy="17" r="15" fill="#0a66ee" />
                    <path
                      d="M17 24V11M11.500 16 17 10.500l5.500 5.500"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.200"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </form>
            </>
          ) : null}
        </div>
        <div
          ref={v.veil}
          aria-hidden="true"
          style={{ position: "absolute", inset: "0 0 auto 0", pointerEvents: "none" }}
        />
      </div>
    );
  }
}
