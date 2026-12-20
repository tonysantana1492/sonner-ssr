import { useEffect, useState } from "react";
import { transition } from "sonner-ssr/flow";
import { toast } from "sonner-ssr/sonner";
import { Quick } from "./quick.mjs";
const paths = {
  phone:
    "M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4q0 2-2 2C10 21 3 14 3 5q0-2 2-2Z",
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  message: "M21 11a9 8 0 0 1-12 7.5L3 21l1.6-5A9 8 0 1 1 21 11Z",
  reminder: "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 2 4 0",
  sparkle: "M10 4q1 9 8 9-7 1-8 9-1-8-8-9 7 0 8-9ZM18 2v6m-3-3h6",
  done: "m5 12 5 5L20 7",
};
function Glyph({ name }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export const colors = {
  MC: "#7452c5",
  LN: "#166baa",
  NP: "#b44d68",
  SR: "#137675",
  ER: "#3764bd",
  DP: "#9d5235",
};
function Portrait({ sample }) {
  const badge = { mail: "mail", call: "phone", message: "message" }[
    sample.kind
  ];
  return (
    <span aria-hidden="true" className="demo-portraits">
      {sample.people?.map((person, index) => (
        <span
          key={index}
          style={{
            "--avatar": sample.colors?.[index] ?? colors[person] ?? "#6756bc",
          }}
        >
          {person}
        </span>
      ))}
      {!sample.people && <Glyph name="reminder" />}
      {badge && (
        <i>
          <Glyph name={badge} />
        </i>
      )}
      {sample.kind === "slack" && <i className="demo-channel">#</i>}
    </span>
  );
}
function Message({ sample, event, close, simulate, preview }) {
  const { layout, kind } = sample;
  const actions = sample.actions.map((action) =>
    action.type === "custom" && action.value === "call"
      ? { ...action, icon: "phone" }
      : action,
  );
  return (
    <Quick
      preview={preview}
      renderExpanded={(buttons) => buttons(actions)}
      event={event}
      simulate={simulate}
      close={close}
      quick={{
        layout: layout === "countdown" ? "bottom" : layout,
        progress: layout === "countdown",
        pause: false,
        gestures: true,
        startExpanded: layout === "expandable" && sample.startExpanded,
        actions,
      }}
      renderIcon={(icon) => (icon === "phone" ? <Glyph name="phone" /> : null)}
      renderBody={() => (
        <>
          <Portrait sample={sample} />
          <div className="qa-text" data-example={kind}>
            <span className="demo-source">{sample.source}</span>
            <strong>{event.title}</strong>
            <small>{event.description}</small>
          </div>
        </>
      )}
    />
  );
}
function Job({ sample, event, close, simulate, preview, stage }) {
  const { flow, steps } = sample;
  const [current, setState] = useState(flow.initial);
  const state = stage ?? current;
  const delay = sample.delays[steps.indexOf(state)];
  const { notification, on } = flow.states[state];
  const done = !on.next;
  useEffect(() => {
    if (done || stage) return;
    const timer = setTimeout(
      () => setState(transition(flow, state, "next")),
      delay,
    );
    return () => clearTimeout(timer);
  }, [flow, state, done, delay, stage]);
  const [title, detail] = notification.content;
  const actions = done
    ? notification.expanded[0].items
    : [{ type: "dismiss", label: sample.cancel }];
  return (
    <Quick
      preview={preview}
      renderExpanded={(buttons) => buttons(actions)}
      key={done ? "ready" : "running"}
      event={event}
      close={close}
      simulate={simulate}
      quick={{ layout: "bottom", sticky: !done, gestures: true, actions }}
      renderBody={() => (
        <>
          <span className="demo-task-icon" aria-hidden="true">
            {!done && <span data-loading="" />}
            <Glyph name={done ? "done" : "sparkle"} />
          </span>
          <div
            className="qa-text"
            data-example="job"
            data-step={state}
            aria-live="polite"
            aria-atomic="true"
          >
            <span className="demo-source">
              {done
                ? sample.source + " · " + sample.complete
                : sample.source +
                  " · Step " +
                  (steps.indexOf(state) + 1) +
                  " of " +
                  (steps.length - 1)}
            </span>
            <strong>{title.text}</strong>
            <small key={state}>{detail.text}</small>
          </div>
        </>
      )}
    />
  );
}
function classes({ sample, variant }) {
  return (
    "demo-toast demo-toast--" + variant + " demo-example demo-" + sample.kind
  );
}
export function Preview({ design, stage, simulate, close }) {
  const { sample, type } = design;
  const Content = sample.flow ? Job : Message;
  return (
    <div className={"style-preview " + classes(design)} data-type={type}>
      <Content
        preview
        sample={sample}
        stage={stage}
        event={design}
        close={close ?? (() => {})}
        simulate={simulate ?? (() => {})}
      />
    </div>
  );
}
export function demoRenderer(design, simulate) {
  const { sample } = design;
  return (event) => {
    const Content = sample.flow ? Job : Message;
    toast[event.type](
      <Content
        sample={sample}
        event={event}
        close={() => toast.dismiss(event.id)}
        simulate={simulate}
      />,
      {
        id: event.id,
        toasterId: event.toasterId,
        duration: Infinity,
        icon: null,
        className: classes(design),
      },
    );
  };
}
