'use client';
import { createElement as h, useContext, useState, useRef, useEffect } from 'react';

import { Felt, toast } from './renderer.js';
import { paths, safeUrl, execute, shapes } from './primitives.mjs';
export const actionIcon = (key) =>
  h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: paths[key] }));
export function statusIcon(type) {
  const [d, fill, width] = shapes[type] ?? shapes.info;
  return h("svg", { viewBox:"0 0 24 24", "aria-hidden":true, "data-status-icon":type },
    h("path", {d, fill, stroke:width ? "currentColor" : "none", strokeWidth:width, strokeLinecap:"round",strokeLinejoin:"round"}));
}
export { symbols, safeUrl, execute } from './primitives.mjs';
export function Quick({ event, instance, round, quick, close, simulate, preview = false, renderBody, renderExpanded, renderIcon }) {
  // Following a dialog mounts the card again. What it shows, its time and a running action go on.
  const felt = useContext(Felt),
    [memory] = useState(
      () =>
        (felt?.card?.instance === instance && felt?.card) || {
          instance,
          round,
          view: { expanded: !!quick.startExpanded, notice: '', busy: false, done: '' },
        },
    );
  if (felt) felt.card = memory;
  const [, render] = useState(memory.view);
  // Another card with the same id keeps the open section and the focus, without the result of the last action.
  if (memory.round !== round) {
    memory.round = round;
    memory.view = { expanded: memory.view.expanded, notice: '', busy: false, done: '' };
  }
  // Read here and not from the state, because React can repeat a render that it did not finish.
  const { expanded, notice, busy, done } = memory.view;
  const put = (change) => memory.render?.((memory.view = { ...memory.view, ...change })),
    setExpanded = (expanded) => put({ expanded });
  const [holding, hold] = useState(false);
  const [hover, setHover] = useState(false),
    [focus, setFocus] = useState(false);
  const [away, setAway] = useState(false),
    [listed, setListed] = useState(false);
  const root = useRef(null),
    gesture = useRef({});
  // An update gets its own reading time, even inside the same state.
  const time = event.duration ?? 4000;
  if (memory.shown?.event !== event) memory.shown = { event, left: time, count: (memory.shown?.count ?? 0) + 1 };
  const fold = (quick.layout ?? 'expandable') === 'expandable',
    paused = away || holding || hover || focus || listed || busy || (fold && expanded && quick.pause !== false);
  useEffect(() => {
    if (preview || paused || quick.sticky) return;
    const card = memory.shown,
      start = Date.now(),
      timer = setTimeout(close, card.left, true);
    return () => {
      clearTimeout(timer);
      card.left -= Date.now() - start;
    };
  }, [paused, preview, quick.sticky, event]);
  useEffect(() => {
    // Hold every card of the stack while the pointer is on one of them or the tab is hidden.
    const stack = root.current?.closest('[data-sonner-toaster]') ?? root.current,
      stop = new AbortController(),
      on = (target, name, fn) => target?.addEventListener(name, fn, { signal: stop.signal }),
      check = () => setAway(document.hidden);
    if (!memory.render && !preview && quick.vibrate) navigator.vibrate?.(25);
    memory.render = render;
    render(memory.view);
    const bar = root.current?.querySelector('.qa-progress');
    for (const a of bar?.getAnimations?.() ?? []) a.currentTime = time - memory.shown.left;
    check();
    on(document, 'visibilitychange', check);
    if (stack?.matches(':hover') && matchMedia('(hover:hover)').matches) setHover(true);
    on(stack, 'pointerenter', (e) => setHover(e.pointerType === 'mouse'));
    on(stack, 'pointerleave', () => setHover(false));
    // The hotkey moves the focus to the list itself.
    const listed = (e) => e.target === stack && setListed(e.type === 'focusin' && stack.matches(':focus-visible'));
    on(stack, 'focusin', listed);
    on(stack, 'focusout', listed);
    if (stack?.matches(':focus-visible')) setListed(true);
    return () => stop.abort();
  }, []);
  useEffect(() => () => clearTimeout(gesture.current.timer), []);
  function begin(e) {
    if (!e.isPrimary) return;
    hold(true);
    gesture.current = { startX: e.clientX, startY: e.clientY };
    if (!quick.gestures || e.target.closest('button')) return;
    e.target.setPointerCapture?.(e.pointerId);
    const g = (gesture.current = { x: e.clientX, y: e.clientY });
    if (fold)
      g.timer = setTimeout(() => {
        g.used = true;
        setExpanded(true);
      }, 480);
  }
  function finish(e) {
    hold(false);
    const g = gesture.current;
    clearTimeout(g.timer);
    if (g.x == null) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (Math.abs(dx) > 76 && Math.abs(dx) > Math.abs(dy)) {
      g.used = true;
      if (preview || e.pointerType === 'mouse') close();
    } else if (fold && Math.abs(dy) > 24) {
      g.used = true;
      setExpanded(dy > 0);
    }
  }
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(put, 1700, { done: '' });
    return () => clearTimeout(timer);
  }, [done]);
  async function run(a) {
    if (memory.view.busy || (a.confirm && !window.confirm(a.label + '?'))) return;
    const card = () => toast.getToasts().find((x) => x.id === event.id),
      pressed = card(),
      // The answer can come when another card is here.
      say = (change) => memory.round === round && put(change);
    say({ busy: true, notice: '' });
    try {
      const message = await (simulate ? simulate(a) : execute(a, event));
      if (a.close !== false || a.type === 'dismiss') {
        // The action can replace this card. The new one stays.
        if (card() === pressed) close();
      } else say({ notice: message || a.label + ' ✓', done: a.label });
    } catch (err) {
      if (err.name !== 'AbortError') say({ notice: err.message || 'Action unavailable' });
    } finally {
      say({ busy: false });
    }
  }
  const buttons = (items, layout = quick.layout, labels = quick.labels) =>
    h(
      'div',
      { className: 'qa-buttons qa-' + layout },
      items.map((a, i) =>
        h(
          'button',
          {
            key: i,
            type: 'button',
            title: a.label,
            'aria-label': a.label,
            // A disabled button loses the focus. While it works, run() ignores more presses.
            'aria-disabled': busy || undefined,
            'data-done': done === a.label ? '' : undefined,
            className: 'qa-' + (a.variant || 'plain'),
            style: { '--qa-color': a.color || undefined },
            onTouchEnd: (e) => {
              // The card can leave before the browser sends its click, which would then press the page below.
              if (e.cancelable) e.preventDefault();
              const g = gesture.current,
                at = e.changedTouches[0];
              if (Math.hypot(at.clientX - g.startX, at.clientY - g.startY) < 10) void run(a);
            },
            onClick: () => void run(a),
          },
          a.icon !== 'none' && h('span', { 'aria-hidden': true }, renderIcon?.(a.icon) ?? actionIcon(a.icon || a.type)),
          labels !== false && a.label,
        ),
      ),
    );
  const image = safeUrl(quick.image);
  const details = renderExpanded ? renderExpanded(buttons) : !renderBody && !!quick.actions.length && buttons(quick.actions);
  return h(
    'div',
    {
      ref: root,
      className: 'qa-card qa-' + (quick.layout ?? 'expandable') + (quick.gestures ? ' qa-touch' : ''),
      onPointerDown: begin,
      onPointerUp: finish,
      onPointerCancel: () => {
        hold(false);
        clearTimeout(gesture.current.timer);
      },
      onPointerLeave: (e) => {
        if (!quick.gestures || e.target.closest('button')) hold(false);
      },
      onFocus: (e) => setFocus(e.target.matches(':focus-visible')),
      onBlur: (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      },
      onKeyDown: (e) => {
        if (e.key === 'Escape' && expanded) {
          e.preventDefault();
          setExpanded(false);
        }
      },
    },
    quick.progress &&
      !quick.sticky &&
      h('div', {
        key: 'countdown' + memory.shown.count,
        className: 'qa-progress',
        style: {
          animationDuration: time + 'ms',
          animationPlayState: paused || preview ? 'paused' : 'running',
        },
      }),
    h(
      'div',
      {
        className: 'qa-summary',
        onClick: (e) => {
          if (fold && !gesture.current.used && !e.target.closest('button,details')) setExpanded(!expanded);
        },
      },
      image &&
        h('img', { src: image, alt: '', referrerPolicy: 'no-referrer', className: quick.avatar ? 'qa-avatar' : '' }),
      renderBody
        ? renderBody(buttons)
        : h(
            'div',
            { className: 'qa-text' },
            h('strong', null, event.title),
            event.description && h('small', null, event.description),
          ),
      fold &&
        h(
          'button',
          {
            type: 'button',
            className: 'qa-toggle',
            'aria-expanded': expanded,
            'aria-label': expanded ? 'Collapse notification' : 'Expand notification',
            onClick: () => setExpanded(!expanded),
          },
          h('svg',{viewBox:'0 0 24 24','aria-hidden':true}, h('path',{d:'M5 9l7 7 7-7'})),
        ),
    ),
    fold ? h('div', { className:'fold', inert:!expanded }, details) : details,
    notice && h('small', { role: 'status', className: notice.endsWith(' ✓') ? 'qa-said' : undefined }, notice),
  );
}
