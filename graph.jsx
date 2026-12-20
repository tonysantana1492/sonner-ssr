import { notificationTitle } from "sonner-ssr/json";
import { useState, useRef } from "react";
import { validName } from "sonner-ssr/flow";

const width = 202,
  row = 30;
const height = (s) => 103 + row * Object.keys(s.on).length;
const clamp = (n) => Math.round(Math.min(50000, Math.max(16, n)));
function layout(flow) {
  const levels = new Map([[flow.initial, 0]]),
    positions = new Map(),
    offsets = [];
  for (const [name, level] of levels)
    for (const dest of Object.values(flow.states[name].on))
      if (dest !== "$dismiss" && !levels.has(dest)) levels.set(dest, level + 1);
  for (const name of Object.keys(flow.states))
    if (!levels.has(name)) levels.set(name, 0);
  for (const [name, level] of levels) {
    const y = offsets[level] ?? 32;
    positions.set(name, { x: 42 + level * 316, y });
    offsets[level] = y + height(flow.states[name]) + 28;
  }
  return positions;
}
function path(a, b) {
  if (b.x > a.x + 48)
    return `M${a.x} ${a.y} C${a.x + 60} ${a.y} ${b.x - 60} ${b.y} ${b.x} ${b.y}`;
  const y = Math.max(3, Math.min(a.y, b.y) - 40);
  return `M${a.x} ${a.y} C${a.x + 45} ${a.y} ${a.x + 45} ${y} ${a.x} ${y} H${b.x} C${b.x - 45} ${y} ${b.x - 45} ${b.y} ${b.x} ${b.y}`;
}
export function Graph({
  flow,
  selected,
  select,
  commit,
  info,
  unlink,
  attach,
}) {
  const [zoom, scale] = useState(1),
    [drag, move] = useState(null),
    [wire, link] = useState(null);
  const area = useRef(null),
    plane = useRef(null);
  const states = flow.states,
    positions = layout(flow);
  for (const [name, s] of Object.entries(states))
    if (s.position) positions.set(name, s.position);
  if (drag?.position) positions.set(drag.name, drag.position);
  const w = Math.max(
    ...Array.from(positions.values(), (p) => p.x + width + 48),
  );
  const h = Math.max(
    ...Array.from(positions, ([name, p]) => p.y + height(states[name]) + 28),
  );
  function point(e) {
    const rect = plane.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    };
  }
  function start(e, name, event) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    select(name);
    const p = point(e);
    move({ name, event, p, origin: positions.get(name) });
    link(event !== undefined ? { name, event } : null);
  }
  function moving(e) {
    if (!drag) return;
    const view = area.current,
      rect = view.getBoundingClientRect();
    if (e.clientX > rect.right - 24) view.scrollLeft += 14;
    if (e.clientX < rect.left + 24) view.scrollLeft -= 14;
    if (e.clientY > rect.bottom - 24) view.scrollTop += 14;
    if (e.clientY < rect.top + 24) view.scrollTop -= 14;
    const p = point(e);
    if (drag.event !== undefined) move({ ...drag, end: p });
    else
      move({
        ...drag,
        position: {
          x: clamp(drag.origin.x + p.x - drag.p.x),
          y: clamp(drag.origin.y + p.y - drag.p.y),
        },
      });
  }
  function finish(e) {
    move(null);
    if (!drag) return;
    if (drag.position) {
      const next = structuredClone(flow);
      next.states[drag.name].position = drag.position;
      commit(next, drag.name);
    } else if (drag.end) {
      const target = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("[data-node]")?.dataset.node;
      if (
        target &&
        (target !== drag.name || Math.abs(point(e).x - drag.p.x) > 30)
      )
        connect(target);
    }
  }
  function connect(target) {
    if (!wire || !Object.hasOwn(states, wire.name)) return;
    const next = structuredClone(flow),
      state = next.states[wire.name];
    let event = wire.event;
    if (!event) {
      let i = 1;
      event = "next";
      while (Object.hasOwn(state.on, event)) event = "next" + ++i;
      if (Object.keys(state.on).length >= 32)
        return info("Maximum 32 transitions per state");
      attach(state.notification, event);
    }
    state.on[event] = target;
    commit(next, wire.name);
    link(null);
  }
  function add() {
    let i = 1;
    while (Object.hasOwn(states, "step" + i)) i++;
    const name = "step" + i;
    if (!validName(name) || positions.size >= 32)
      return info("Maximum 32 states");
    const next = structuredClone(flow);
    next.states[name] = {
      notification: {
        version: 1,
        type: "info",
        appearance: states[selected].notification.appearance,
        content: [{ kind: "title", text: "New notification" }],
      },
      on: {},
    };
    const pos = positions.get(selected);
    let y = pos.y;
    const x = pos.x + 316;
    for (const [k, p] of [...positions].sort((a, b) => a[1].y - b[1].y))
      if (
        Math.abs(p.x - x) < width + 15 &&
        y + 120 > p.y &&
        y < p.y + height(states[k]) + 24
      )
        y = p.y + height(states[k]) + 24;
    next.states[name].position = { x: clamp(x), y: clamp(y) };
    commit(next, name);
    requestAnimationFrame(() =>
      area.current?.scrollTo({
        left: Math.max(0, (x + width + 30) * zoom - area.current.clientWidth),
        top: Math.max(0, (y + 120) * zoom - area.current.clientHeight),
      }),
    );
  }
  const edges = [];
  return (
    <section
      aria-label="Node editor"
      className="fs-graph"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          link(null);
          move(null);
        }
      }}
    >
      <div className="fs-line graph-tools">
        <button onClick={add}>＋ Node</button>
        <button
          onClick={() => {
            const next = structuredClone(flow);
            for (const s of Object.values(next.states)) delete s.position;
            commit(next);
            area.current.scrollTo(0, 0);
          }}
        >
          Arrange
        </button>
        <small className="fs-grow">
          Drag a header to move · Connect a port to another node
        </small>
        <button
          aria-label="Zoom out"
          onClick={() => scale(Math.max(0.25, zoom - 0.125))}
        >
          −
        </button>
        <button onClick={() => scale(1)}>{Math.round(zoom * 100)}%</button>
        <button
          aria-label="Zoom in"
          onClick={() => scale(Math.min(2, zoom + 0.125))}
        >
          ＋
        </button>
        <button
          onClick={() => {
            scale(
              Math.min(
                1,
                area.current.clientWidth / w,
                area.current.clientHeight / h,
              ),
            );
            area.current.scrollTo(0, 0);
          }}
        >
          Fit
        </button>
      </div>
      <div
        className="graph-scroll"
        ref={area}
        onPointerMove={moving}
        onPointerUp={finish}
        onPointerCancel={() => {
          move(null);
          link(null);
        }}
      >
        <div
          style={{
            width: w * zoom,
            height: h * zoom,
            overflow: "hidden",
            marginLeft: "max(0px, min(50% - 305px, 100% - " + w * zoom + "px))",
          }}
        >
          <div
            ref={plane}
            style={{
              width: w,
              height: h,
              transform: "scale(" + zoom + ")",
              transformOrigin: "0 0",
              position: "relative",
            }}
          >
            {[...positions].map(([name, { x, y }]) => {
              const s = states[name],
                active = name === selected;
              return (
                <div
                  key={name}
                  className="graph-node"
                  data-node={name}
                  data-active={active}
                  style={{ left: x, top: y, width, height: height(s) }}
                >
                  <button
                    className="node-head"
                    onPointerDown={(e) => start(e, name)}
                    onClick={() => select(name)}
                  >
                    <span>{name === flow.initial ? "▶" : "⠿"}</span>
                    <b>{name}</b>
                    <small>{s.notification.type}</small>
                  </button>
                  <button
                    className="port input-port"
                    aria-label={"Connect to " + name}
                    onClick={() => (wire ? connect(name) : select(name))}
                  />
                  <div
                    className="node-description"
                    title={notificationTitle(s.notification)}
                  >
                    {notificationTitle(s.notification)}
                  </div>
                  {[...Object.keys(s.on), ""].map((event, i) => {
                    const dest = s.on[event],
                      from = { x: x + width, y: y + 80 + i * row },
                      to = positions.get(dest);
                    const focus = wire?.name === name && wire.event === event;
                    if (to)
                      edges.push(
                        <path
                          key={name + ":" + event}
                          d={path(from, { x: to.x, y: to.y + 20 })}
                          data-active={active}
                        />,
                      );
                    if (focus && drag?.end)
                      edges.push(
                        <path
                          key="drawing"
                          d={path(from, drag.end)}
                          data-active="true"
                          strokeDasharray="4 4"
                        />,
                      );
                    return (
                      <div className="node-row" key={event}>
                        {event && (
                          <button
                            aria-label={"Remove " + name + " " + event}
                            onClick={() => {
                              link(null);
                              unlink(event, name);
                            }}
                          >
                            ×
                          </button>
                        )}
                        <button
                          className="out-label"
                          onClick={() => {
                            select(name);
                            link({ name, event });
                          }}
                        >
                          {event || "＋ Quick action"}
                          {dest === "$dismiss" ? " ↗ Close" : ""}
                        </button>
                        <button
                          className="port output-port"
                          aria-label={
                            "Link " + name + " " + (event || "new action")
                          }
                          aria-pressed={focus}
                          onPointerDown={(e) => start(e, name, event)}
                          onKeyDown={(e) => {
                            if (["Enter", " "].includes(e.key)) {
                              select(name);
                              link({ name, event });
                            }
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
            <svg
              aria-hidden="true"
              className="graph-edges"
              style={{ width: w, height: h }}
            >
              {edges}
            </svg>
          </div>
        </div>
      </div>
      {wire && states[wire.name] && (
        <div className="fs-line graph-tools">
          <b>
            {wire.name} / {wire.event || "New action"} →
          </b>
          <select
            aria-label="Connect destination"
            value=""
            onChange={(e) => connect(e.target.value)}
          >
            <option value="" disabled>
              Choose destination
            </option>
            {[...positions.keys(), "$dismiss"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <button onClick={() => link(null)}>Cancel link</button>
        </div>
      )}
    </section>
  );
}
