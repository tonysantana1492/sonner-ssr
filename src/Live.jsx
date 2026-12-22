import { Component } from "react";
import { EASE, Note } from "./note.js";

export class Live extends Component {
  get doc() {
    return (
      this.props.doc ?? {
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
      }
    );
  }
  mount = (el) => {
    if (!el || this.stage === el) return;
    this.stage = el;
    this.note = new Note(this);
    this.note.draw(this.doc, false);
    this.note.card.dataset.card = "";
    el.replaceChildren(this.note.card);
  };
  componentDidUpdate(prev) {
    if (
      this.note &&
      JSON.stringify(
        prev.doc ?? {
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
      ) !== JSON.stringify(this.doc)
    ) {
      clearTimeout(this.t);
      this.note.card.style.visibility = "";
      this.note.draw(this.doc, !this.props.quick);
    }
  }
  componentWillUnmount() {
    clearTimeout(this.t);
    this.note?.stop();
  }
  acted(note, x) {
    this.props.onAct?.(x, note.card.getBoundingClientRect());
  }
  place(a) {
    const [v, h] = (a.position ?? "middle-center").split("-");
    this.stage.style.alignItems = { top: "flex-start", middle: "center", bottom: "flex-end" }[v];
    this.stage.style.justifyContent = { left: "flex-start", center: "center", right: "flex-end" }[h];
  }
  leave(note) {
    clearTimeout(this.t);
    const c = note.card,
      calm = note.calm();
    if (!calm)
      c.animate(
        [
          { opacity: 1, transform: "none", filter: "blur(0)" },
          { opacity: 0, transform: "translateY(-14px) scale(0.96)", filter: "blur(4px)" },
        ],
        { duration: 260, easing: "ease-in", fill: "forwards" },
      ).id = "out";
    this.t = setTimeout(
      () => {
        c.style.visibility = "hidden";
        this.t = setTimeout(() => {
          c.getAnimations()
            .filter((x) => x.id === "out")
            .forEach((x) => x.cancel());
          note.draw(this.doc, false);
          c.style.visibility = "";
          if (!calm)
            c.animate(
              [
                { opacity: 0, transform: "translateY(-22px) scale(0.95)", filter: "blur(4px)" },
                { opacity: 1, transform: "none", filter: "blur(0)" },
              ],
              { duration: 620, easing: EASE },
            );
        }, 700);
      },
      calm ? 0 : 250,
    );
  }
  renderVals() {
    return { mount: this.mount };
  }
  render() {
    const v = this.renderVals();
    return (
      <div
        ref={v.mount}
        style={{
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          minHeight: "100%",
          padding: "24px",
        }}
      />
    );
  }
}
