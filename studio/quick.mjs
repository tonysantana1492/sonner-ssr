'use client';
import { createElement as h, useState, useRef, useEffect } from 'react';

import { paths, safeUrl, execute } from './primitives.mjs';
export const actionIcon = (key) =>
  h('svg', { viewBox: '0 0 24 24', 'aria-hidden': true }, h('path', { d: paths[key] }));
export { symbols, safeUrl, execute } from './primitives.mjs';
export function Quick({ event, quick, close, simulate, preview = false, renderBody, renderExpanded, renderIcon }) {
  const [expanded, setExpanded] = useState(!!quick.startExpanded),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState('');
  const [holding, hold] = useState(false);
  const [hover, setHover] = useState(false),
    [focus, setFocus] = useState(false);
  const [away, setAway] = useState(false);
  const root = useRef(null),
    gesture = useRef({}),
    shown = useRef(null),
    alive = useRef(false);
  // An update gets its own reading time, even inside the same state.
  if (shown.current?.event !== event)
    shown.current = { event, left: event.duration ?? 4000, count: (shown.current?.count ?? 0) + 1 };
  const fold = (quick.layout ?? 'expandable') === 'expandable',
    paused = away || holding || hover || focus || busy || (fold && expanded && quick.pause !== false);
  useEffect(() => {
    if (preview || paused || quick.sticky) return;
    const card = shown.current,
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
    alive.current = true;
    check();
    on(document, 'visibilitychange', check);
    if (stack?.matches(':hover') && matchMedia('(hover:hover)').matches) setHover(true);
    on(stack, 'pointerenter', (e) => setHover(e.pointerType === 'mouse'));
    on(stack, 'pointerleave', () => setHover(false));
    return () => {
      alive.current = false;
      stop.abort();
    };
  }, []);
  useEffect(() => {
    if (!preview && quick.vibrate) navigator.vibrate?.(25);
    return () => clearTimeout(gesture.current.timer);
  }, []);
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
    const timer = setTimeout(setDone, 1700, '');
    return () => clearTimeout(timer);
  }, [done]);
  async function run(a) {
    if (busy || (a.confirm && !window.confirm(a.label + '?'))) return;
    setBusy(true);
    setNotice('');
    try {
      const message = await (simulate ? simulate(a) : execute(a, event));
      if (a.close !== false || a.type === 'dismiss') {
        // The action can replace this card. The new one stays.
        if (alive.current && shown.current.event === event) close();
      } else {
        setNotice(message || a.label + ' ✓');
        setDone(a.label);
      }
    } catch (err) {
      if (err.name !== 'AbortError') setNotice(err.message || 'Action unavailable');
    } finally {
      setBusy(false);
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
            disabled: busy,
            'data-done': done === a.label ? '' : undefined,
            className: 'qa-' + (a.variant || 'plain'),
            style: { '--qa-color': a.color || undefined },
            onPointerUp: (e) => {
              if (e.pointerType !== 'touch') return;
              const g = gesture.current;
              g.touchEnd = Date.now();
              if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 10) void run(a);
            },
            onClick: (e) => {
              // Touch may synthesize a second click after pointerup.
              if (e.detail === 0 || !gesture.current.touchEnd || Date.now() - gesture.current.touchEnd > 750)
                void run(a);
            },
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
        key: 'countdown' + shown.current.count,
        className: 'qa-progress',
        style: {
          animationDuration: (event.duration ?? 4000) + 'ms',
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
