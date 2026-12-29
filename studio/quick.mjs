'use client';
import { createElement as h, useContext, useState, useRef, useEffect } from 'react';

import { Felt, inUse, Reading } from './renderer.js';
import { findToast } from './toast-store.js';
import { say as inWords } from './labels.js';
import { onScrollbar } from './scrollbar.js';
import { paths, safeUrl, execute, ink, shapes, tall } from './primitives.mjs';
export const actionIcon = (key) =>
  h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: paths[key] }));
export function statusIcon(type) {
  const [d, fill, width] = shapes[type] ?? shapes.info;
  return h("svg", { viewBox:"0 0 24 24", "aria-hidden":true, "data-status-icon":type },
    h("path", {d, fill, stroke:width ? "currentColor" : "none", strokeWidth:width, strokeLinecap:"round",strokeLinejoin:"round"}));
}
export { symbols, safeUrl, execute } from './primitives.mjs';
export function Quick({ event, instance, round, quick, close, simulate, preview = false, renderBody, renderExpanded, renderIcon, labels: texts }) {
  const word = (text) => inWords(texts, text);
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
    setExpanded = (expanded) => {
      // What closes would take the focus with it.
      if (!expanded && root.current.querySelector('.fold')?.matches(':focus-within'))
        root.current.querySelector('.qa-toggle').focus({ preventScroll: true });
      put({ expanded });
    };
  const [holding, hold] = useState(false);
  const [hover, setHover] = useState(false),
    [focus, setFocus] = useState(false);
  const [away, setAway] = useState(false),
    [details, setDetails] = useState(false),
    [long, setLong] = useState(false);
  // A tap opened the stack to read it.
  const reading = useContext(Reading);
  const root = useRef(null),
    gesture = useRef({});
  // An update gets its own reading time, even inside the same state.
  const time = event.duration ?? 4000;
  if (memory.shown?.event !== event) memory.shown = { event, left: time, count: (memory.shown?.count ?? 0) + 1 };
  const fold = (quick.layout ?? 'expandable') === 'expandable',
    paused =
      away || holding || hover || focus || busy || reading || details || (fold && expanded && quick.pause !== false);
  useEffect(() => {
    if (preview || paused || quick.sticky) return;
    const card = memory.shown,
      start = Date.now(),
      // A longer wait overflows the timer of the browser, which would then fire at once.
      timer = setTimeout(close, Math.min(card.left, 2 ** 31 - 1), true);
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
      release = () => hold(false),
      // An update or a neighbour that leaves can take the focus and the open details without an event.
      check = () => {
        const card = root.current;
        if (!card) return;
        setAway(document.hidden);
        setFocus(inUse(stack));
        setDetails(!!card.querySelector('details[open]:not([inert] *)'));
      };
    memory.look = check;
    if (felt) felt.look = check;
    if (!memory.render && !preview && quick.vibrate) navigator.vibrate?.(25);
    memory.render = render;
    render(memory.view);
    const bar = root.current?.querySelector('.qa-progress');
    for (const a of bar?.getAnimations?.() ?? []) a.currentTime = time - memory.shown.left;
    check();
    on(document, 'visibilitychange', check);
    if (stack?.matches(':hover') && matchMedia('(hover:hover)').matches) setHover(true);
    on(stack, 'pointerenter', (e) => setHover(e.pointerType !== 'touch'));
    on(stack, 'pointerleave', () => setHover(false));
    // Keyboard focus or a finger on one card holds the whole stack.
    on(stack, 'focusin', check);
    on(stack, 'focusout', check);
    on(stack, 'pointerdown', () => hold(true));
    for (const name of ['pointerup', 'pointercancel', 'blur'])
      window.addEventListener(name, release, { signal: stop.signal, capture: true });
    const card = root.current;
    card.addEventListener('toggle', check, { signal: stop.signal, capture: true });
    const free = tall(card, setLong);
    return () => {
      stop.abort();
      free();
    };
  }, []);
  useEffect(() => memory.look());
  useEffect(() => () => clearTimeout(gesture.current.timer), []);
  function begin(e) {
    if (!e.isPrimary || e.button > 0) return;
    gesture.current = { startX: e.clientX, startY: e.clientY };
    if (!quick.gestures || e.target.closest('button') || onScrollbar(e.target, e.nativeEvent.offsetX)) return;
    // A synthetic pointer has no active browser pointer ID to capture.
    if (e.isTrusted) e.target.setPointerCapture?.(e.pointerId);
    const g = (gesture.current = { x: e.clientX, y: e.clientY });
    if (fold)
      g.timer = setTimeout(() => {
        g.used = true;
        setExpanded(true);
      }, 480);
  }
  function move(e) {
    const g = gesture.current;
    // A long press and a click stay in their place.
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) {
      g.used = true;
      clearTimeout(g.timer);
    }
  }
  function finish(e) {
    const g = gesture.current;
    clearTimeout(g.timer);
    // Another button or finger did not start this one.
    if (g.x == null || !e.isPrimary || e.button > 0) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    g.x = undefined;
    if (Math.abs(dx) > 76 && Math.abs(dx) > Math.abs(dy)) {
      g.used = true;
      if (preview || (e.pointerType === 'mouse' && (felt?.swipe ?? ['left', 'right']).includes(dx < 0 ? 'left' : 'right'))) close();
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
    const card = () => findToast(event.id),
      pressed = card(),
      // The answer can come when another card is here.
      say = (change) => memory.round === round && put(change);
    say({ busy: true, notice: '' });
    try {
      const message = await (simulate ? simulate(a) : execute(a, event));
      if (a.close !== false || a.type === 'dismiss') {
        // The action can replace this card. The new one stays.
        if (card() === pressed) close();
      } else say({ notice: message ? word(message) : a.label + ' ✓', done: a.label });
    } catch (err) {
      if (err.name !== 'AbortError') say({ notice: word(err.message || 'Action unavailable') });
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
            style: { '--qa-color': a.color || undefined, '--on-tone': a.color ? ink(a.color) : undefined },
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
          // Without an icon there is nothing else to see.
          (labels !== false || a.icon === 'none') && a.label,
        ),
      ),
    );
  const image = safeUrl(quick.image);
  const more = renderExpanded ? renderExpanded(buttons) : !renderBody && !!quick.actions.length && buttons(quick.actions);
  return h(
    'div',
    {
      ref: root,
      className: 'qa-card qa-' + (quick.layout ?? 'expandable') + (quick.gestures ? ' qa-touch' : '') + (long ? ' qa-long' : ''),
      onPointerDown: begin,
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel: () => {
        clearTimeout(gesture.current.timer);
        gesture.current.x = undefined;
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
          const { used, startX, startY } = gesture.current;
          // A drag that selects words is not a click. Assistive technology clicks without a pointer, and detail is 0.
          const dragged = e.detail > 0 && Math.hypot(e.clientX - startX, e.clientY - startY) > 10;
          if (fold && !used && !dragged && !e.target.closest('button,details')) setExpanded(!expanded);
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
            'aria-label': word(expanded ? 'Collapse notification' : 'Expand notification'),
            onClick: () => setExpanded(!expanded),
          },
          h('svg',{viewBox:'0 0 24 24','aria-hidden':true}, h('path',{d:'M5 9l7 7 7-7'})),
        ),
    ),
    fold ? h('div', { className:'fold', inert:!expanded }, more) : more,
    notice && h('small', { role: 'status', className: notice.endsWith(' ✓') ? 'qa-said' : undefined }, notice),
  );
}
