import {
  parseNotification,
  notificationTitle,
  type NotificationJSON,
  type Block,
  type IconSource,
  type JsonAction,
} from './json.js';
import { parseFlow, parseFrame, transition, progress, walk, type Flow } from './flow.js';
import { openStream } from './stream.js';
import { openRealtime, defaultRealtimeUrl } from './realtime-stream.js';
import { mediaURL, tint, view } from './json-view.js';
import { media } from './media.js';
import { execute, paths, shapes } from './primitives.mjs';
import { calm, halt, morph, play, shoot, type Shot } from './motion.js';
import { adopt } from './adopt.js';
import { glow, type Light } from './glow.js';
import css from './web-css.js';
import { buzz, news } from './haptics.js';

export interface WebAction {
  id: string;
  action: JsonAction;
  command?: { id: string; seq: number; event: string };
  result?: Promise<unknown>;
}
export interface SonnerNotifications extends HTMLElement {
  notification: NotificationJSON | string | null;
  src: string;
  realtime: boolean;
  show(input: unknown): string;
  dismiss(id?: string): void;
  receive(input: unknown): boolean;
  play(input: unknown, id?: string): string;
  send(id: string, event: string): void;
  progress(id: string, value: number): void;
}
declare global {
  interface HTMLElementTagNameMap {
    'sonner-notifications': SonnerNotifications;
  }
}
const tag = 'sonner-notifications';
let serial = 0;
const nextId = () => 'web_' + ++serial;
function node<K extends keyof HTMLElementTagNameMap>(name: K, cls = '', text = '') {
  const n = document.createElement(name);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}
function button(label: string, cls: string, text = label) {
  const b = node('button', cls, text);
  b.type = 'button';
  b.ariaLabel = label;
  return b;
}
function picture(source: IconSource, size = 20, alt = '', kind = 'icon') {
  const style = tint(source);
  if (style) {
    const icon = node('span', 'json-' + kind);
    if (alt) {
      icon.role = 'img';
      icon.ariaLabel = alt;
    } else icon.ariaHidden = 'true';
    Object.assign(icon.style, style, { width: size + 'px', height: size + 'px' });
    return icon;
  }
  const img = node('img', 'json-' + kind);
  img.alt = alt;
  img.width = img.height = size;
  img.referrerPolicy = 'no-referrer';
  img.src = mediaURL(source);
  return img;
}
function glyph(d: string, size?: number) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  path.setAttribute('d', d);
  if (size) svg.style.width = size + 'px';
  svg.append(path);
  return svg;
}
type Run = (a: JsonAction, key: HTMLElement) => void;
function blocks(parent: HTMLElement, list: Block[], run: Run) {
  for (const b of list) {
    const el = node('div', 'json-block json-block-' + b.kind);
    switch (b.kind) {
      case 'title':
      case 'description':
      case 'text':
      case 'badge': {
        const text = node('span', '', b.text);
        if (b.color) text.style.color = b.color;
        if (b.weight) text.style.fontWeight = String(b.weight);
        if (b.size) {
          text.style.fontSize = b.size + 'px';
          if (b.kind !== 'badge') text.style.display = 'block';
        }
        el.append(text);
        break;
      }
      case 'image':
      case 'avatar':
      case 'icon': {
        const size = b.size ?? (b.kind === 'icon' ? 22 : b.kind === 'avatar' ? 40 : 124);
        if (!('name' in b)) el.append(picture(b, size, b.alt, b.kind));
        else {
          el.append(glyph(shapes[b.name][0], size));
        }
        break;
      }
      case 'progress': {
        const meter = node('progress');
        meter.max = 100;
        meter.value = b.value;
        meter.ariaLabel = b.label ?? 'Progress';
        el.append(meter);
        break;
      }
      case 'divider':
        el.append(node('hr'));
        break;
      case 'spacer':
        el.style.height = el.style.width = (b.size ?? 8) + 'px';
        break;
      case 'row':
      case 'column': {
        const wrap = node('div', 'json-' + b.kind);
        wrap.style.gap = (b.gap ?? 6) + 'px';
        blocks(wrap, b.children, run);
        el.append(wrap);
        break;
      }
      case 'expandable': {
        const details = node('details');
        details.append(node('summary', '', b.label ?? 'Details'));
        blocks(details, b.children, run);
        el.append(details);
        break;
      }
      case 'actions': {
        const group = node('div', 'qa-buttons qa-' + (b.layout ?? 'bottom') + (b.divider ? ' qa-line' : ''));
        for (const a of b.items) {
          const key = button(a.label, 'qa-' + (a.variant ?? 'plain'), '');
          key.title = a.label;
          if (a.color) key.style.setProperty('--qa-color', a.color);
          if (a.icon !== 'none') {
            const icon = typeof a.icon === 'object' ? picture(a.icon) : glyph(paths[a.icon ?? a.type]);
            icon.ariaHidden = 'true';
            key.append(icon);
          }
          if (b.labels !== false || a.icon === 'none') key.append(a.label);
          key.onclick = () => run(a, key);
          group.append(key);
        }
        el.append(group);
        break;
      }
    }
    parent.append(el);
  }
}
type Route = { flow: Flow; state: string };
type Live = { seq: number; url: string | undefined; state: string };
type Card = {
  doc: NotificationJSON;
  el: HTMLElement;
  panel: HTMLElement;
  pause: (key: string, value: boolean) => void;
  renew: () => void;
  destroy: () => void;
  /** The button that folds the card, and what it does. */
  toggle: HTMLElement | undefined;
  expand: ((yes: boolean) => void) | undefined;
  route?: Route;
  live?: Live;
  light?: Light | undefined;
};
// Everything except words and percentages. When it matches, an update can keep the card, its focus and its clicks.
const shape = (doc: NotificationJSON) =>
  JSON.stringify(doc, (key, value) => (key === 'text' || (key === 'value' && value === +value) ? 0 : value));
function makeCard(
  id: string,
  doc: NotificationJSON,
  close: (x?: number, expired?: boolean) => void,
  act: (action: JsonAction) => Promise<string | undefined>,
) {
  const settings = doc.behavior ?? {},
    a = doc.appearance ?? {};
  const el = node('div', 'entry'),
    v = view(doc);
  const panel = node('div', v.className);
  el.append(panel);
  panel.dataset.sonnerToast = '';
  panel.dataset.type = doc.type;
  panel.part.add('notification');
  panel.role = doc.type === 'error' ? 'alert' : 'status';
  el.dataset.id = id;
  for (const [key, value] of Object.entries(v.style)) {
    if (key.startsWith('--')) panel.style.setProperty(key, String(value));
    else Reflect.set(panel.style, key, key === 'padding' ? value + 'px' : value);
  }
  const body = node(
    'div',
    'qa-card qa-' + (doc.expanded ? 'expandable' : 'bottom') + (settings.gestures === false ? '' : ' qa-touch'),
  );
  const summary = node('div', 'qa-summary'),
    content = node('div', 'json-body qa-text'),
    notice = node('div');
  // Reasons can overlap. A sticky card still has to track in-flight actions.
  const paused = new Set<string>(['hidden']);
  let remaining = settings.duration ?? 4000,
    start = 0,
    timer: number | undefined,
    hold: number | undefined,
    disposed = false;
  let bar: HTMLElement | undefined;
  if ((settings.progress ?? a.preset === 'progress') && !settings.sticky) {
    bar = node('div', 'qa-progress');
    bar.style.animationDuration = remaining + 'ms';
    panel.append(bar);
  }
  function pause(reason: string, yes: boolean) {
    if (disposed) return;
    if (yes) paused.add(reason);
    else paused.delete(reason);
    if (settings.sticky) return;
    if (paused.size && timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
      remaining -= performance.now() - start;
    }
    if (bar) bar.style.animationPlayState = paused.size ? 'paused' : 'running';
    if (!paused.size && timer === undefined) {
      start = performance.now();
      timer = window.setTimeout(() => close(0, true), remaining);
    }
  }
  const run: Run = async (action, key) => {
    if (disposed || paused.has('busy') || (action.confirm && !window.confirm(action.label + '?'))) return;
    pause('busy', true);
    const buttons = body.querySelectorAll('button');
    // A disabled button would lose the focus.
    for (const b of buttons) b.ariaDisabled = 'true';
    notice.textContent = notice.className = '';
    try {
      const msg = await act(action);
      if (!disposed) {
        if (action.close !== false || action.type === 'dismiss') close();
        else {
          notice.textContent = msg || action.label + ' ✓';
          notice.className = msg ? '' : 'qa-said';
          key.dataset.done = '';
          setTimeout(() => delete key.dataset.done, 1700);
        }
      }
    } catch (err) {
      // Closing the share sheet is a choice, not a failure.
      if (!disposed && (err as Error)?.name !== 'AbortError')
        notice.textContent = err instanceof Error ? err.message : 'Action unavailable';
    } finally {
      for (const b of buttons) b.ariaDisabled = null;
      pause('busy', false);
    }
  };
  blocks(content, doc.content, run);
  summary.append(content);
  body.prepend(summary);
  let used = false;
  let expand: ((yes: boolean) => void) | undefined, toggle: HTMLElement | undefined;
  if (doc.expanded) {
    const fold = node('div', 'fold'),
      extra = node('div', 'json-expanded'),
      key = button('', 'qa-toggle');
    toggle = key;
    key.append(glyph('M5 9l7 7 7-7'));
    expand = (yes) => {
      fold.inert = !yes;
      key.ariaExpanded = String(yes);
      key.ariaLabel = (yes ? 'Collapse' : 'Expand') + ' notification';
      if (settings.pauseOnExpand !== false) pause('expanded', yes);
    };
    blocks(extra, doc.expanded, run);
    fold.append(extra);
    body.append(fold);
    summary.append(key);
    expand(!!settings.startExpanded);
    key.onclick = () => expand?.(!!fold.inert);
    summary.onclick = (e) => {
      if (!used && !(e.target as Element).closest('button,details')) expand?.(!!fold.inert);
    };
  }
  body.append(notice);
  panel.append(body);
  if (settings.closeButton !== false) {
    const dismiss = button('Dismiss notification', '', '×');
    dismiss.dataset.closeButton = '';
    dismiss.onclick = () => close();
    panel.append(dismiss);
  }
  el.onkeydown = (e) => {
    if (e.key !== 'Escape') return;
    if (toggle?.ariaExpanded === 'true') expand?.(false);
    else close();
  };
  el.addEventListener('focusin', () => pause('focus', true));
  el.addEventListener('focusout', (e) => {
    if (!el.contains(e.relatedTarget as Node | null)) pause('focus', false);
  });
  if (settings.gestures !== false) {
    let down: PointerEvent | undefined;
    body.onpointerdown = (e) => {
      used = false;
      if ((e.target as Element).closest('button,details') || !e.isPrimary || e.button !== 0) return;
      down = e;
      (e.target as Element).setPointerCapture?.(e.pointerId);
      pause('touch', true);
      if (expand)
        hold = window.setTimeout(() => {
          used = true;
          expand?.(true);
        }, 480);
    };
    body.onpointerup = body.onpointercancel = (e) => {
      if (!down || down.pointerId !== e.pointerId) return;
      clearTimeout(hold);
      pause('touch', false);
      const dx = e.clientX - down.clientX,
        x = Math.abs(dx),
        y = e.clientY - down.clientY;
      down = undefined;
      if (e.type === 'pointercancel') return;
      if (x > 76 && x > Math.abs(y)) {
        used = true;
        close(dx);
      } else if (expand && Math.abs(y) > 24) {
        used = true;
        expand(y > 0);
      }
    };
  }
  return {
    el,
    panel,
    doc,
    pause,
    toggle,
    expand,
    // New words get their own reading time.
    renew() {
      clearTimeout(timer);
      timer = undefined;
      remaining = settings.duration ?? 4000;
      for (const a of bar?.getAnimations() ?? []) a.currentTime = 0;
      pause('', false);
    },
    destroy() {
      disposed = true;
      clearTimeout(timer);
      clearTimeout(hold);
    },
  };
}
function register() {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;
  class Host extends HTMLElement implements SonnerNotifications {
    static observedAttributes = ['src', 'notification', 'realtime', 'session-key'] as const;
    #root = this.attachShadow({ mode: 'open' });
    #style = node('style', '', css);
    #items = new Map<string, Card>();
    // The last sequence of each job, and the state in which someone closed its card.
    #seen = new Map<string, { seq: number; closed?: string }>();
    #hover: HTMLElement | undefined;
    #update = () => this.#layout();

    #mobile = media('(max-width: 600px)');
    #dark = media('(prefers-color-scheme: dark)');
    #stream: (() => void) | undefined;
    #bound: string | undefined;
    // What had the focus before it came to a card.
    #back: HTMLElement | null = null;
    #value: NotificationJSON | null = null;
    constructor() {
      super();
      this.#root.append(this.#style);
      // Before the first card, or a screen reader could miss it.
      this.addEventListener('focusin', (e) => {
        this.#back = e.relatedTarget as HTMLElement | null;
      });
      const internals = this.attachInternals?.();
      if (internals) internals.ariaLive = 'polite';
    }
    connectedCallback() {
      // A style element has no sheet before it is in the page.
      adopt(this.#style, css, this.#root);
      // Recover properties assigned by a framework before the element was upgraded.
      for (const key of ['src', 'notification', 'realtime'] as const)
        if (Object.hasOwn(this, key)) {
          const value = this[key];
          Reflect.deleteProperty(this, key);
          Reflect.set(this, key, value);
        }
      for (const query of [this.#mobile, this.#dark]) query.addEventListener('change', this.#update);
      document.addEventListener('visibilitychange', this.#update);
      if (this.#value && !this.#bound) this.#bound = this.#show(this.#value);
      else this.#layout();
      if (!this.#stream) this.#connect();
    }
    disconnectedCallback() {
      for (const query of [this.#mobile, this.#dark]) query.removeEventListener('change', this.#update);
      document.removeEventListener('visibilitychange', this.#update);
      this.#disconnect();
      this.#hover = undefined;
      this.dismiss();
      for (const el of this.#root.querySelectorAll('.entry')) el.remove();
    }
    attributeChangedCallback(name: string, old: string | null, value: string | null) {
      if (old === value) return;
      try {
        if (name === 'notification') this.notification = value;
        else if (this.isConnected) this.#connect();
      } catch (error) {
        this.#emit('error', error);
      }
    }
    get notification() {
      return structuredClone(this.#value);
    }
    set notification(input: NotificationJSON | string | null) {
      const value = input === null ? null : parseNotification(input);
      // The same id is an update.
      if (this.#bound && this.#bound !== value?.id) this.dismiss(this.#bound);
      this.#value = value;
      if (value && this.isConnected) this.#bound = this.#show(value);
    }
    #show(doc: NotificationJSON) {
      return this.#put(doc.id ?? nextId(), doc);
    }
    get src() {
      return this.getAttribute('src') ?? '';
    }
    set src(value: string) {
      if (value) this.setAttribute('src', value);
      else this.removeAttribute('src');
    }
    get realtime() {
      return this.hasAttribute('realtime');
    }
    set realtime(value: boolean) {
      this.toggleAttribute('realtime', value);
    }
    #emit(type: string, detail: unknown, cancelable = false) {
      return this.dispatchEvent(
        new CustomEvent('sonner-' + type, { detail, cancelable, bubbles: true, composed: true }),
      );
    }
    // Read positions before the DOM changes. Every card then glides from where it was painted.
    #where() {
      const tops = new Map<string, number>();
      for (const [id, { el }] of this.#items) {
        const r = el.getBoundingClientRect();
        if (r.height) tops.set(id + el.parentElement?.dataset.place, r.top);
      }
      return tops;
    }
    #layout(before = this.#where(), shot?: Shot, updated?: HTMLElement) {
      const counts: Record<string, number> = {};
      const shown: [Card, string][] = [];
      for (const card of [...this.#items.values()].reverse()) {
        const a = card.doc.appearance ?? {};
        const place = (this.#mobile.matches && a.mobile) || a.position || 'bottom-right';
        let group = this.#root.querySelector<HTMLElement>('[data-place="' + place + '"]');
        if (!group) {
          const stack = node('div', 'stack');
          group = stack;
          group.dataset.place = place;
          // Reading one card holds the whole stack, so its neighbours do not leave or move meanwhile.
          group.onpointerenter = group.onpointerleave = (e) => {
            this.#hover = e.type === 'pointerenter' && e.pointerType === 'mouse' ? stack : undefined;
            for (const c of this.#items.values()) c.pause('hover', c.el.parentElement === this.#hover);
          };
          group.part.add('stack');
          this.#root.append(group);
        }
        card.el.dataset.theme = !a.theme || a.theme === 'system' ? (this.#dark.matches ? 'dark' : 'light') : a.theme;
        const index = counts[place] ?? 0;
        const sibling = group.querySelectorAll(':scope>:not([inert])').item(index);
        if (sibling !== card.el) group.insertBefore(card.el, sibling);
        card.el.hidden = index >= (a.limit ?? 3);
        card.pause('hidden', card.el.hidden || !this.isConnected || document.hidden);
        card.pause('hover', group === this.#hover);
        counts[place] = index + 1;
        if (!card.el.hidden && this.isConnected && !calm(card.panel)) shown.push([card, place]);
      }
      // The height of an updated card starts at the old value, so siblings do not jump.
      if (shot && updated) morph(updated, shot);
      for (const [{ el }] of shown) halt(el);
      const moves = shown.map(
        ([card, place]) =>
          [card, place, before.get(card.el.dataset.id + place), card.el.getBoundingClientRect().top] as const,
      );
      for (const [card, place, old, top] of moves) {
        const { el, panel, doc } = card,
          a = doc.appearance;
        if (old === undefined) {
          if (a?.glow && !card.light) {
            card.light = glow(panel, doc.type, a.accent, el.parentElement);
            if (card.light) continue;
          }
          // An explicit appearance.motion keeps its own entrance.
          if (!a?.motion)
            play(panel, {
              opacity: [0, 1],
              filter: ['blur(7px)', 'blur(0)'],
              transform: ['translateY(' + (place[0] === 't' ? -26 : 26) + 'px) scale(.95)', 'none'],
            });
        } else if (Math.abs(old - top) > 1) play(el, { translate: ['0 ' + (old - top) + 'px', '0 0'] });
      }
    }
    #leave({ el, panel }: Card, x: number) {
      const group = el.parentElement;
      if (!group || el.hidden || !this.isConnected || calm(panel)) return el.remove();
      const top = group.dataset.place?.[0] === 't';
      // Out of the flow, the rest of the stack closes the gap while this card fades.
      el.style.cssText =
        'position:absolute;width:100%;z-index:-1;' +
        (top ? 'top:' + el.offsetTop : 'bottom:' + (group.offsetHeight - el.offsetTop - el.offsetHeight)) +
        'px';
      el.inert = true;
      el.ariaHidden = 'true';
      delete panel.dataset.sonnerToast;
      play(
        panel,
        {
          opacity: [1, 0],
          filter: ['blur(0)', 'blur(4px)'],
          transform: [
            'none',
            x ? 'translateX(' + Math.sign(x) * 110 + '%)' : 'translateY(' + (top ? -14 : 14) + 'px) scale(.96)',
          ],
        },
        { duration: 260, easing: 'ease-in', fill: 'forwards' },
      ).onfinish = () => el.remove();
    }
    #put(id: string, doc: NotificationJSON, route?: Route, live?: Live) {
      const old = this.#items.get(id),
        state = (live ?? route)?.state,
        cue = (d: NotificationJSON) => news(d.type, notificationTitle(d));
      if ((doc.behavior?.vibrate ?? this.hasAttribute('haptics')) && (!old || cue(old.doc) !== cue(doc)))
        buzz(doc.type);
      if (old && state && state === (old.live ?? old.route)?.state && shape(doc) === shape(old.doc)) {
        const before = this.#where(),
          shot = shoot(old.panel),
          parts = old.el.querySelectorAll('.json-block');
        let i = 0;
        walk(doc, (b) => {
          const part = parts[i++]?.firstElementChild;
          if ('text' in b && part) part.textContent = b.text;
          else if (b.kind === 'progress') (part as HTMLProgressElement).value = b.value;
        });
        old.doc = doc;
        if (live) old.live = live;
        old.renew();
        this.#layout(before, shot, old.panel);
        return id;
      }
      const card: Card = makeCard(
        id,
        doc,
        (x, expired) => this.#close(id, x, expired),
        async (action) => {
          const event = action.type === 'custom' && action.value,
            live = card.live;
          const command = live && event ? { id, seq: live.seq, event } : undefined;
          const detail: WebAction = structuredClone({ id, action, ...(command && { command }) });
          if (!this.#emit('action', detail, true)) {
            await detail.result;
            return;
          }
          if (this.#items.get(id) !== card) return;
          if (route && event) {
            this.send(id, event);
            return;
          }
          if (command && live?.url) {
            const res = await fetch(live.url, {
              method: 'POST',
              redirect: 'error',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(command),
            });
            if (!res.ok) throw Error('Action unavailable');
            return;
          }
          const issuedAt = Date.now();
          return execute(action.url ? { ...action, value: action.url } : action, {
            id,
            type: doc.type,
            title: notificationTitle(doc),
            issuedAt,
            expiresAt: issuedAt + (doc.behavior?.duration ?? 4000),
          });
        },
      );
      if (route) card.route = route;
      if (live) card.live = live;
      const before = this.#where(),
        shot = old && shoot(old.panel);
      // An update continues the arrival light where the previous card left it.
      card.light = old?.light;
      card.light?.follow(card.panel);
      const { activeElement } = this.#root,
        focused = old?.el.contains(activeElement) && activeElement?.ariaLabel;
      // As in React, sending the card again keeps it open. Another state or another start does not.
      if (
        old?.toggle?.ariaExpanded === 'true' &&
        !state &&
        !doc.behavior?.startExpanded &&
        !old.doc.behavior?.startExpanded
      )
        card.expand?.(true);
      old?.destroy();
      old?.el.remove();
      this.#items.delete(id);
      this.#items.set(id, card);
      if (this.#items.size > 100) this.#close(this.#items.keys().next().value as string, 0, true);
      this.#layout(before, shot, card.panel);
      if (focused) {
        // The same button, or the one that cannot do harm. Another in its place could take a second press.
        const keys = [...card.el.querySelectorAll<HTMLElement>('button:not(.qa-ghost *)')];
        const same = keys.find((key) => key.ariaLabel === focused) ?? card.toggle ?? keys.at(-1);
        const back = this.#back;
        (same ?? back)?.focus({ preventScroll: true });
        this.#back = back;
      }
      return id;
    }
    show(input: unknown) {
      return this.#show(parseNotification(input));
    }
    dismiss(id?: string) {
      this.#close(id);
    }
    #close(id?: string, x = 0, expired = false) {
      const before = this.#where();
      let focused = false;
      for (const [key, c] of this.#items)
        if (id === undefined || key === id) {
          focused ||= c.el.contains(this.#root.activeElement);
          const last = this.#seen.get(key);
          if (last && c.live && !expired) last.closed = c.live.state;
          c.destroy();
          this.#leave(c, x);
          this.#items.delete(key);
          if (key === this.#bound) this.#bound = undefined;
        }
      if (focused) this.#back?.focus({ preventScroll: true });
      this.#layout(before);
    }
    play(input: unknown, id: string = nextId()) {
      const flow = parseFlow(input);
      return this.#enter(id, flow, flow.initial);
    }
    #enter(id: string, flow: Flow, state: string) {
      // parseFlow validates the initial state and every transition target.
      const next = flow.states[state];
      if (!next) throw TypeError('Invalid flow');
      return this.#put(id, next.notification, { flow, state });
    }
    #route(id: string) {
      const card = this.#items.get(id);
      if (!card?.route) throw Error('Invalid flow');
      return card as Card & { route: Route };
    }
    send(id: string, event: string) {
      const { flow, state } = this.#route(id).route;
      const target = transition(flow, state, event);
      if (target === '$dismiss') this.dismiss(id);
      else this.#enter(id, flow, target);
    }
    progress(id: string, value: number) {
      const { doc, route } = this.#route(id);
      this.#put(id, progress(doc, value), route);
    }
    receive(input: unknown) {
      return this.#receive(input);
    }
    #receive(input: unknown, url?: string) {
      const data = typeof input === 'string' ? JSON.parse(input) : input;
      if (data?.version === 1) {
        this.show(data);
        return true;
      }
      const frame = parseFrame(data);

      const { id, seq, notification, state } = frame,
        last = this.#seen.get(id),
        entry: { seq: number; closed?: string } = { seq };
      if (last && seq <= last.seq) return false;
      // A closed card returns with the next state or the result, not with the next tick.
      if (notification && !frame.done && last?.closed === state) entry.closed = state;
      else if (notification) this.#put(id, notification, undefined, { seq, url, state });
      else this.dismiss(id);
      if (url && frame.done && !this.realtime) this.#stream?.();
      this.#seen.set(id, entry);
      if (this.#seen.size > 256) this.#seen.delete(this.#seen.keys().next().value as string);
      return true;
    }
    #disconnect() {
      this.#stream?.();
      this.#stream = undefined;
      this.#seen.clear();
    }
    #connect() {
      this.#disconnect();
      const reset = () => {
        this.#seen.clear();
        for (const [id, c] of this.#items) if (c.live?.url) this.dismiss(id);
      };
      reset();
      if (!this.src && !this.realtime) return;
      const url = new URL(this.src || defaultRealtimeUrl, location.href);
      if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || url.username || url.password)
        throw Error('Expected same-origin live URL');
      const handlers = {
        reset,
        message: (data: string) => {
          try {
            this.#receive(data, url.href);
          } catch (error) {
            this.#emit('error', error);
          }
        },
        error: () => this.#emit('error', Error('Live stream disconnected')),
      };
      this.#stream = this.realtime
        ? openRealtime(url.href, handlers, this.getAttribute('session-key') || undefined)
        : openStream(url, handlers);
    }
  }
  customElements.define(tag, Host);
}
register();
