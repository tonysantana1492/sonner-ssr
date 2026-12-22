// The flow canvas of the playground: blocks, their ports and the lines between them.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icon.jsx";

const WIDE = 224, HEAD = 70, BAR = 14, ROW = 38, FOOT = 8;
const rows = (s) => Math.max(1, s.ports.length);
const tall = (s) => HEAD + (s.bar === null ? 0 : BAR) + rows(s) * ROW + FOOT;
const inlet = (p) => ({ x: p.x - 9, y: p.y + HEAD / 2 });
const outlet = (s, p, i) => ({ x: p.x + WIDE, y: p.y + HEAD + (s.bar === null ? 0 : BAR) + ROW * i + ROW / 2 });
const useLayout = typeof document === "undefined" ? useEffect : useLayoutEffect;

// Blocks without a place of their own go in columns, one per step away from the start.
export function arrange(blocks) {
  const level = new Map([[blocks[0].id, 0]]), used = [], places = new Map();
  for (const [id, depth] of level)
    for (const { to } of blocks.find((b) => b.id === id).ports) if (to && !level.has(to)) level.set(to, depth + 1);
  for (const b of blocks) if (!level.has(b.id)) level.set(b.id, 0);
  const columns = Map.groupBy ? Map.groupBy(blocks, (b) => level.get(b.id)) : blocks.reduce((m, b) => m.set(level.get(b.id), [...(m.get(level.get(b.id)) ?? []), b]), new Map());
  const high = (list) => list.reduce((sum, b) => sum + tall(b) + 32, -32), most = Math.max(...[...columns.values()].map(high));
  for (const b of blocks) {
    const depth = level.get(b.id), y = used[depth] ?? (most - high(columns.get(depth))) / 2;
    places.set(b.id, b.pos ?? { x: depth * (WIDE + 96), y: Math.round(y) });
    used[depth] = y + tall(b) + 32;
  }
  return places;
}

function curve(a, b) {
  if (b.x > a.x + 24) {
    const pull = Math.max(44, (b.x - a.x) / 2);
    return { d: `M${a.x} ${a.y}C${a.x + pull} ${a.y} ${b.x - pull} ${b.y} ${b.x} ${b.y}`, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
  // A line that goes back passes between both blocks, or over them when they are side by side.
  const y = Math.abs(b.y - a.y) > 110 ? (b.y > a.y ? b.y - 54 : a.y - 110) : Math.min(a.y, b.y) - 96;
  return { d: `M${a.x} ${a.y}C${a.x + 70} ${a.y} ${a.x + 70} ${y} ${a.x} ${y}H${b.x}C${b.x - 70} ${y} ${b.x - 70} ${b.y} ${b.x} ${b.y}`, mid: { x: (a.x + b.x) / 2, y } };
}

const Glyph = ({ d, size = 18 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export function Flow({ blocks, kinds, at, live, fit, room, undo, redo, pick, move, link, add, drop, first, tidy }) {
  const box = useRef(null), carried = useRef(false);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 }), [drag, setDrag] = useState(null), [wire, setWire] = useState(null), [ghost, setGhost] = useState(null), [soft, setSoft] = useState(false);
  const places = arrange(blocks), chosen = blocks[at];
  if (drag?.to) places.set(drag.id, drag.to);

  const palette = () => (box.current.clientWidth >= 720 ? 120 : 0);
  const show = (smooth) => {
    const all = blocks.map((b) => [places.get(b.id), tall(b)]), el = box.current, left = palette(), pad = 28;
    const back = blocks.some((b, i) => b.ports.some((p) => p.to && places.get(p.to).x <= places.get(blocks[i].id).x + WIDE + 24));
    const x0 = Math.min(...all.map(([p]) => p.x)) - 14, y0 = Math.min(...all.map(([p]) => p.y)) - (back ? 66 : 0), x1 = Math.max(...all.map(([p]) => p.x)) + WIDE + 14, y1 = Math.max(...all.map(([p, h]) => p.y + h));
    const w = el.clientWidth - left - pad, top = left ? 24 : 92, h = el.clientHeight - top - 76, k = Math.max(left ? 0.4 : 0.6, Math.min(1, w / (x1 - x0), h / (y1 - y0)));
    // A flow too wide for a small screen starts at its first block.
    setSoft(smooth);
    setView({ k, x: left + pad / 2 + Math.max(0, (w - (x1 - x0) * k) / 2) - x0 * k, y: top + (h - (y1 - y0) * k) / 2 - y0 * k });
  };
  const placed = useRef(null);
  useLayout(() => show(false), [fit]);
  const latest = useRef(show);
  latest.current = show;
  useEffect(() => {
    let was = box.current.clientWidth;
    const watch = new ResizeObserver(([e]) => { const now = Math.round(e.contentRect.width); if (now !== was) { was = now; latest.current(false); } });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const zoom = (by, cx = box.current.clientWidth / 2, cy = box.current.clientHeight / 2) =>
    setView((v) => { const k = Math.min(1.6, Math.max(0.3, v.k * by)); return { k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k }; });
  // Only a pinch or Ctrl with the wheel zooms. The wheel alone keeps scrolling the page.
  useEffect(() => {
    const el = box.current, wheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setSoft(false);
      const r = el.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.006), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  useEffect(() => {
    if (!wire) return;
    const key = (e) => e.key === "Escape" && setWire(null);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [wire]);
  // A block that was just chosen or made must be on the screen.
  useEffect(() => {
    if (placed.current !== fit) { placed.current = fit; return; }
    const p = places.get(chosen.id), el = box.current, left = p.x * view.k + view.x, right = left + WIDE * view.k, up = p.y * view.k + view.y, down = up + tall(chosen) * view.k;
    const dx = left < palette() + 12 ? palette() + 12 - left : right > el.clientWidth - 12 ? el.clientWidth - 12 - right : 0, dy = up < 12 ? 12 - up : down > el.clientHeight - 64 ? el.clientHeight - 64 - down : 0;
    if (dx || dy) { setSoft(true); setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy })); }
  }, [chosen.id, fit]);

  // What was pressed is gone, so the keyboard goes back to the chosen block.
  const lost = useRef(false);
  useEffect(() => {
    if (!lost.current) return;
    lost.current = false;
    box.current.querySelector(`[data-block="${chosen.id}"] .fl-head`)?.focus({ preventScroll: true });
  });
  const after = (change) => { lost.current = true; change(); };

  const spot = (e) => { const r = box.current.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; };
  const under = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-block]")?.dataset.block;
  const inside = (e) => { const r = box.current.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
  const snap = (n) => Math.round(n / 8) * 8;
  const far = (e, from) => Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 5;
  const joined = (id) => { if (!wire || id === wire.id) return false; link(wire.id, wire.port, id); setWire(null); return true; };
  const named = (w) => blocks.find((b) => b.id === w.id)?.ports[w.port]?.label;

  const grab = (e, b) => {
    if (e.button) return;
    e.stopPropagation();
    if (joined(b.id)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id: b.id, from: { clientX: e.clientX, clientY: e.clientY }, start: spot(e), origin: places.get(b.id) });
  };
  const pull = (e, b, port) => {
    if (e.button) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setWire({ id: b.id, port, from: { clientX: e.clientX, clientY: e.clientY }, held: true });
  };
  const moving = (e) => {
    if (wire?.held && (wire.end || far(e, wire.from))) { const over = under(e); setWire({ ...wire, end: spot(e), over: over === wire.id ? undefined : over }); }
    else if (drag?.pan) { setSoft(false); setView((v) => ({ ...v, x: drag.pan.x + e.clientX - drag.from.clientX, y: drag.pan.y + e.clientY - drag.from.clientY })); }
    else if (drag && (drag.to || far(e, drag.from))) { const p = spot(e); setDrag({ ...drag, to: { x: snap(drag.origin.x + p.x - drag.start.x), y: snap(drag.origin.y + p.y - drag.start.y) } }); }
  };
  const release = (e) => {
    if (wire?.held) {
      const over = under(e);
      if (!wire.end) setWire({ id: wire.id, port: wire.port });
      else if (over && over !== wire.id) { link(wire.id, wire.port, over); setWire(null); }
      else { if (!over && room && inside(e)) { const p = spot(e); add("success", { x: snap(p.x), y: snap(p.y - HEAD / 2) }, wire); } setWire(null); }
    }
    if (drag?.id) { if (drag.to) move(drag.id, drag.to); pick(drag.id); }
    setDrag(null);
  };
  const cancel = () => { setDrag(null); setWire(null); };
  const keys = (e, b) => {
    const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key], p = places.get(b.id);
    if (step) { e.preventDefault(); pick(b.id); move(b.id, { x: p.x + step[0], y: p.y + step[1] }); }
    else if ((e.key === "Delete" || e.key === "Backspace") && blocks.length > 1) { e.preventDefault(); after(() => drop(b.id)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!joined(b.id)) pick(b.id); }
  };
  // A new block goes beside the chosen one, in the first free place.
  const free = () => {
    const p = places.get(chosen.id), x = p.x + WIDE + 96;
    let y = p.y;
    for (const b of [...blocks].sort((a, c) => places.get(a.id).y - places.get(c.id).y)) { const q = places.get(b.id); if (Math.abs(q.x - x) < WIDE + 20 && y + 150 > q.y && y < q.y + tall(b) + 20) y = q.y + tall(b) + 32; }
    return { x: snap(x), y: snap(y) };
  };
  const carry = (kind) => ({
    onPointerDown: (e) => { if (e.button) return; carried.current = false; e.currentTarget.setPointerCapture(e.pointerId); setGhost({ kind, from: { clientX: e.clientX, clientY: e.clientY } }); },
    onPointerMove: (e) => { if (ghost && (ghost.x !== undefined || far(e, ghost.from))) { carried.current = true; setGhost({ ...ghost, x: e.clientX, y: e.clientY }); } },
    onPointerUp: (e) => { if (ghost?.x !== undefined && inside(e)) { const p = spot(e); add(kind, { x: snap(p.x - WIDE / 2), y: snap(p.y - HEAD / 2) }); } setGhost(null); },
    onPointerCancel: () => setGhost(null),
    onClick: () => { if (!carried.current) add(kind, free()); carried.current = false; },
  });

  const lines = blocks.flatMap((b) => b.ports.map((p, i) => p.to && places.has(p.to) && { b, i, p, ...curve(outlet(b, places.get(b.id), i), inlet(places.get(p.to))) }).filter(Boolean));
  const source = wire && blocks.find((b) => b.id === wire.id), loose = source && wire.end && curve(outlet(source, places.get(wire.id), wire.port), wire.over ? inlet(places.get(wire.over)) : wire.end);
  const art = ghost?.x !== undefined && kinds.find((k) => k.id === ghost.kind);

  return (
    <section
      ref={box}
      className="fl"
      aria-label="Flow"
      data-pan={drag?.pan ? "" : undefined}
      onPointerDown={(e) => { if (e.button || e.target.closest("button")) return; if (wire) return setWire(null); e.currentTarget.setPointerCapture(e.pointerId); setDrag({ pan: view, from: { clientX: e.clientX, clientY: e.clientY } }); }}
      onPointerMove={moving}
      onPointerUp={release}
      onPointerCancel={cancel}
      style={{ backgroundSize: `${22 * view.k}px ${22 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
    >
      <div className="fl-plane" data-soft={soft && !drag ? "" : undefined} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})` }}>
        <svg className="fl-lines" aria-hidden="true">
          <defs>
            <marker id="fl-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="4.6" markerHeight="4.6" orient="auto"><path d="M1 1 7 4 1 7" fill="none" stroke="context-stroke" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></marker>
          </defs>
          {lines.map(({ b, i, p, d }) => <path key={b.id + i} d={d} markerEnd="url(#fl-tip)" data-then={p.then ? "" : undefined} data-on={b === chosen || live === b.id ? "" : undefined} data-run={live === b.id ? "" : undefined} />)}
          {loose && <path d={loose.d} data-on="" data-loose="" />}
        </svg>
        {blocks.map((b, n) => {
          const p = places.get(b.id);
          return (
            <div key={b.id} role="group" aria-label={`Block ${n + 1}, ${b.title}`} className="fl-block" data-block={b.id} data-on={b === chosen ? "" : undefined} data-live={live === b.id ? "" : undefined} data-over={wire?.over === b.id || (wire && !wire.held && wire.id !== b.id) ? "" : undefined} style={{ left: p.x, top: p.y, width: WIDE, height: tall(b), zIndex: drag?.id === b.id ? 3 : b === chosen ? 2 : 1 }}>
              {n === 0 && <span className="fl-start">Start</span>}
              <button type="button" className="fl-head" style={{ height: HEAD }} aria-pressed={b === chosen} aria-label={b.title} onPointerDown={(e) => grab(e, b)} onKeyDown={(e) => keys(e, b)}>
                <span className="fl-in" />
                {b.art && <span className="fl-art"><Icon kind={b.icon} flat={true} /></span>}
                <span className="fl-words"><b>{b.title}</b>{b.text && <span>{b.text}</span>}</span>
              </button>
              {b.bar !== null && <span className={b.bar < 100 && b.type !== "error" && b.type !== "warning" ? "fl-bar run" : "fl-bar"}><i style={{ width: b.bar + "%" }} /></span>}
              {b.ports.map((o, i) => (
                <div key={i} className="fl-row" style={{ height: ROW }}>
                  <span className={o.then ? "fl-then" : "fl-key"}>{o.label}</span>
                  <button type="button" className="fl-port" data-set={o.to ? "" : undefined} data-then={o.then ? "" : undefined} aria-label={`Connect “${o.label}” of ${b.title}`} aria-pressed={wire?.id === b.id && wire.port === i} onPointerDown={(e) => pull(e, b, i)} onClick={(e) => { if (!e.detail) setWire({ id: b.id, port: i }); }} />
                </div>
              ))}
              {b === chosen && blocks.length > 1 && !drag?.to && (
                <div className="fl-acts">
                  {n > 0 && <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => after(() => first(b.id))}>Start here</button>}
                  <button type="button" aria-label={"Delete " + b.title} title="Delete" onPointerDown={(e) => e.stopPropagation()} onClick={() => after(() => drop(b.id))}><Glyph size={15} d="M4 5.5h12M8 5.500V3.800h4v1.700M5.500 5.500l.7 11h7.600l.7-11" /></button>
                </div>
              )}
            </div>
          );
        })}
        {!wire && lines.map(({ b, i, p, mid }) => (
          <button key={b.id + i} type="button" className="fl-cut" aria-label={`Disconnect “${p.label}” of ${b.title}`} title="Disconnect" style={{ left: mid.x, top: mid.y }} onPointerDown={(e) => e.stopPropagation()} onClick={() => after(() => link(b.id, i, null))}><Glyph size={12} d="M5 5l10 10M15 5 5 15" /></button>
        ))}
      </div>
      <div className="fl-kinds" role="group" aria-label="Blocks" onPointerDown={(e) => e.stopPropagation()}>
        {kinds.map((k) => (
          <button key={k.id} type="button" disabled={!room} title={"Drag it in, or press to add"} {...carry(k.id)}><span><Icon kind={k.icon} flat={true} /></span>{k.label}</button>
        ))}
      </div>
      {wire && !wire.held && (
        <div className="fl-hint" role="status" onPointerDown={(e) => e.stopPropagation()}>
          <span>Press the block “{named(wire)}” leads to</span>
          <button type="button" onClick={() => setWire(null)}>Cancel</button>
        </div>
      )}
      <div className="fl-tools" role="group" aria-label="Canvas" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Undo" title="Undo" disabled={!undo} onClick={undo}><Glyph d="M7 4 3.500 7.500 7 11M4 7.500h7.500a4.500 4.500 0 0 1 0 9H8" /></button>
        <button type="button" aria-label="Redo" title="Redo" disabled={!redo} onClick={redo}><Glyph d="m13 4 3.500 3.500L13 11M16 7.500H8.500a4.500 4.500 0 0 0 0 9H12" /></button>
        <i />
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => { setSoft(true); zoom(1 / 1.2); }}><Glyph d="M4.500 10h11" /></button>
        <button type="button" className="fl-fit" aria-label="Show everything" title="Show everything" onClick={() => show(true)}>{Math.round(view.k * 100)}%</button>
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => { setSoft(true); zoom(1.2); }}><Glyph d="M10 4.500v11M4.500 10h11" /></button>
        <i />
        <button type="button" className="fl-word" onClick={tidy}>Tidy up</button>
      </div>
      {art && <div className="fl-ghost" aria-hidden="true" style={{ left: ghost.x, top: ghost.y }}><span><Icon kind={art.icon} flat={true} /></span>{art.label}</div>}
    </section>
  );
}
