import {
  parseNotification,
  notificationTitle,
  type NotificationJSON,
  type Block,
  type IconSource,
  type JsonAction,
} from './json.js';
import { parseFlow, parseFrame, transition, progress, walk, type Flow } from './flow.js';
import { advances, frameHistory } from './history.js';
import { openStream } from './stream.js';
import { liveURL, openRealtime, defaultRealtimeUrl, watchExit } from './realtime-stream.js';
import { mediaURL, tint, view } from './json-view.js';
import { media, news } from './media.js';
import { execute, ink, paths, shapes, tall } from './primitives.mjs';
import { say, type Labels } from './labels.js';
import { onScrollbar } from './scrollbar.js';
import { calm, halt, morph, play, shoot, type Shot } from './motion.js';
import { adopt } from './adopt.js';
import { glow, type Light } from './glow.js';
import css from './web-css.js';
import { buzz } from './haptics.js';

export interface WebAction {
  id: string;
  action: JsonAction;
  command?: { id: string; seq: number; event: string };
  result?: Promise<unknown>;
}
export interface SonnerNotifications extends HTMLElement {
  notification: NotificationJSON | string | null | undefined;
  src: string;
  realtime: boolean;
  /** The texts of the library in your language. Cards already on screen keep theirs. */
  labels: Labels | undefined;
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
function blocks(parent: HTMLElement, list: Block[], run: Run, labels?: Labels) {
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
        meter.ariaLabel = b.label ?? say(labels, 'Progress');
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
        blocks(wrap, b.children, run, labels);
        el.append(wrap);
        break;
      }
      case 'expandable': {
        const details = node('details');
        details.append(node('summary', '', b.label ?? say(labels, 'Details')));
        blocks(details, b.children, run, labels);
        el.append(details);
        break;
      }
      case 'actions': {
        const group = node('div', 'qa-buttons qa-' + (b.layout ?? 'bottom') + (b.divider ? ' qa-line' : ''));
        for (const a of b.items) {
          const key = button(a.label, 'qa-' + (a.variant ?? 'plain'), '');
          key.title = a.label;
          if (a.color) {
            key.style.setProperty('--qa-color', a.color);
            key.style.setProperty('--on-tone', ink(a.color));
          }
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
type Live = { seq: number; state: string; done: boolean };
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
  /** Goes on while an action of this card has no answer. */
  job?: Promise<unknown> | undefined;
  wait: (job: Promise<unknown>) => void;
  route?: Route | undefined;
  live?: Live | undefined;
  url?: string | undefined;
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
  labels?: Labels,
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
  const duration = settings.duration ?? 4000;
  let remaining = duration,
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
  // The person reads them. Not when their section is folded away.
  const read = () => pause('details', !!body.querySelector('details[open]:not([inert] *)'));
  body.addEventListener('toggle', read, true);
  function busy(yes: boolean) {
    // A disabled button would lose the focus.
    for (const b of body.querySelectorAll('button')) b.ariaDisabled = yes ? 'true' : null;
    pause('busy', yes);
  }
  function wait(job: Promise<unknown>) {
    busy(true);
    const done = () => {
      card.job = undefined;
      busy(false);
    };
    card.job = job;
    job.then(done, done);
  }
  const run: Run = async (action, key) => {
    if (disposed || paused.has('busy') || (action.confirm && !window.confirm(action.label + '?'))) return;
    notice.textContent = notice.className = '';
    const job = act(action);
    wait(job);
    try {
      const msg = await job;
      if (!disposed) {
        if (action.close !== false || action.type === 'dismiss') close();
        else {
          notice.textContent = msg ? say(labels, msg) : action.label + ' ✓';
          notice.className = msg ? '' : 'qa-said';
          key.dataset.done = '';
          setTimeout(() => delete key.dataset.done, 1700);
        }
      }
    } catch (err) {
      // Closing the share sheet is a choice, not a failure.
      if (!disposed && (err as Error)?.name !== 'AbortError')
        notice.textContent = say(labels, err instanceof Error ? err.message : 'Action unavailable');
    }
  };
  blocks(content, doc.content, run, labels);
  summary.append(content);
  body.prepend(summary);
  let used = false,
    from: PointerEvent | undefined;
  let expand: ((yes: boolean) => void) | undefined, toggle: HTMLElement | undefined;
  if (doc.expanded) {
    const fold = node('div', 'fold'),
      extra = node('div', 'json-expanded'),
      key = button('', 'qa-toggle');
    toggle = key;
    key.append(glyph('M5 9l7 7 7-7'));
    expand = (yes) => {
      // What closes would take the focus with it.
      if (!yes && fold.matches(':focus-within')) key.focus({ preventScroll: true });
      fold.inert = !yes;
      key.ariaExpanded = String(yes);
      key.ariaLabel = say(labels, (yes ? 'Collapse' : 'Expand') + ' notification');
      if (settings.pauseOnExpand !== false) pause('expanded', yes);
      read();
    };
    blocks(extra, doc.expanded, run, labels);
    fold.append(extra);
    body.append(fold);
    summary.append(key);
    expand(!!settings.startExpanded);
    key.onclick = () => expand?.(!!fold.inert);
    summary.onclick = (e) => {
      // A drag that selects words is not a click. Assistive technology clicks without a pointer, and detail is 0.
      const moved = e.detail > 0 && (used || (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 10));
      if (!moved && !(e.target as Element).closest('button,details')) expand?.(!!fold.inert);
    };
  }
  body.append(notice);
  panel.append(body);
  if (settings.closeButton !== false) {
    const dismiss = button(say(labels, 'Dismiss notification'), '', '×');
    dismiss.dataset.closeButton = '';
    dismiss.onclick = () => close();
    panel.append(dismiss);
  }
  el.onkeydown = (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    // A dialog around the element stays open.
    e.preventDefault();
    e.stopPropagation();
    if (toggle?.ariaExpanded === 'true') expand?.(false);
    else close();
  };
  if (settings.gestures === false) {
    body.onpointerdown = (e) => {
      from = e;
    };
  } else {
    let down: PointerEvent | undefined;
    body.onpointerdown = (e) => {
      from = e;
      used = false;
      const target = e.target as Element;
      if (target.closest('button,details') || !e.isPrimary || e.button !== 0 || onScrollbar(target, e.offsetX)) return;
      down = e;
      // A synthetic pointer has no active browser pointer ID to capture.
      if (e.isTrusted) target.setPointerCapture(e.pointerId);
      if (expand)
        hold = window.setTimeout(() => {
          used = true;
          expand?.(true);
        }, 480);
    };
    body.onpointermove = (e) => {
      // A long press and a click stay in their place.
      if (!down || down.pointerId !== e.pointerId) return;
      const dx = e.clientX - down.clientX,
        dy = e.clientY - down.clientY;
      if (Math.hypot(dx, dy) > 10) {
        used = true;
        clearTimeout(hold);
      }
      // Under a finger the card moves, as in React.
      if (e.pointerType === 'touch') panel.style.translate = Math.abs(dx) > Math.abs(dy) ? dx + 'px' : '';
    };
    body.onpointerup = body.onpointercancel = (e) => {
      if (!down || down.pointerId !== e.pointerId) return;
      clearTimeout(hold);
      const dx = e.clientX - down.clientX,
        x = Math.abs(dx),
        y = e.clientY - down.clientY,
        // A mouse needs more, because it also selects and presses. A quick flick of a finger is enough.
        far = e.pointerType === 'touch' ? x >= 45 || (x > 15 && x / (e.timeStamp - down.timeStamp) > 0.11) : x > 76,
        closes = e.type === 'pointerup' && far && x > Math.abs(y);
      down = undefined;
      if (!closes) panel.style.translate = '';
      if (e.type === 'pointercancel') return;
      if (closes) {
        used = true;
        close(dx);
      } else if (expand && Math.abs(y) > 24) {
        used = true;
        expand(y > 0);
      }
    };
  }
  const free = tall(body, (yes) => body.classList.toggle('qa-long', yes), 52);
  const card: Card = {
    el,
    panel,
    doc,
    pause,
    wait,
    toggle,
    expand,
    // New words get their own reading time.
    renew() {
      clearTimeout(timer);
      timer = undefined;
      remaining = duration;
      for (const a of bar?.getAnimations() ?? []) a.currentTime = 0;
      pause('', false);
    },
    destroy() {
      disposed = true;
      clearTimeout(timer);
      clearTimeout(hold);
      free();
    },
  };
  return card;
}
function register() {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return;
  class Host extends HTMLElement implements SonnerNotifications {
    static observedAttributes = ['src', 'notification', 'realtime', 'session-key'] as const;
    #root = this.attachShadow({ mode: 'open' });
    #style = node('style', '', css);
    #items = new Map<string, Card>();
    // The last sequence of each job, and the state in which someone closed its card.
    #seen = frameHistory();
    // The stacks that the mouse is over and that a finger holds.
    #hover: HTMLElement | undefined;
    #press: HTMLElement | undefined;
    #update = () => this.#layout();
    #outside = (e: Event) => {
      if (!e.composedPath().includes(this)) this.#back = null;
    };
    #listen(method: 'addEventListener' | 'removeEventListener') {
      for (const query of [this.#mobile, this.#dark]) query[method]('change', this.#update);
      document[method]('visibilitychange', this.#update);
      document[method]('pointerdown', this.#outside, true);
    }
    #release = () => this.#setPress();
    #setPress(stack?: HTMLElement) {
      this.#press = stack;
      const method = stack ? 'addEventListener' : 'removeEventListener';
      for (const type of ['pointerup', 'pointercancel', 'blur']) window[method](type, this.#release, true);
      this.#hold();
    }
    // Using one card holds the whole stack, so its neighbours do not leave or move meanwhile.
    #hold() {
      for (const { el, pause } of this.#items.values()) {
        const stack = el.parentElement;
        pause('hover', !!stack && stack === this.#hover);
        pause('press', !!stack && stack === this.#press);
        pause('focus', el.matches(':focus-within') || !!stack?.querySelector(':focus-visible'));
      }
    }

    #mobile = media('(max-width: 600px)');
    #dark = media('(prefers-color-scheme: dark)');
    #stream: (() => void) | undefined;
    #jobExit: AbortController | undefined;
    #bound: string | undefined;
    // What had the focus before it came to a card.
    #back: HTMLElement | null = null;
    #value: NotificationJSON | null = null;
    #labels: Labels | undefined;
    constructor() {
      super();
      this.#root.append(this.#style);
      // Before the first card, or a screen reader could miss it.
      this.addEventListener('focusin', (e) => {
        // It is empty when the browser gives the focus back, as after a visit to another tab.
        this.#back = (e.relatedTarget as HTMLElement | null) ?? this.#back;
      });
      this.addEventListener('focusout', () => {
        // It stays when the person goes to another window. Safari does not give the focus to a button that is pressed.
        if (!this.#root.activeElement && !this.#root.querySelector('.entry:active')) this.#back = null;
      });
      // From one card to another, the events stay inside of the root.
      this.#root.addEventListener('focusin', () => this.#hold());
      this.#root.addEventListener('focusout', (e) => {
        this.#hold();
        // A card that only stayed because it had the focus goes back to the queue. Not while the person goes to another
        // of its buttons, or presses one, because Safari does not give that one the focus.
        const next =
          ((e as FocusEvent).relatedTarget as Element | null)?.closest('.entry') ??
          this.#root.querySelector('.entry:active');
        if (!next?.contains(e.target as Node)) queueMicrotask(this.#update);
      });
      const internals = this.attachInternals?.();
      if (internals) internals.ariaLive = 'polite';
    }
    connectedCallback() {
      // A style element has no sheet before it is in the page.
      adopt(this.#style, css, this.#root);
      // Recover properties assigned by a framework before the element was upgraded.
      for (const key of ['labels', 'src', 'notification', 'realtime'] as const)
        if (Object.hasOwn(this, key)) {
          const value = this[key];
          Reflect.deleteProperty(this, key);
          this.#try(() => Reflect.set(this, key, value));
        }
      this.#listen('addEventListener');
      if (this.#value && !this.#bound) this.#bound = this.#show(this.#value);
      else this.#layout();
      if (!this.#stream && !this.#jobExit) this.#try(() => this.#connect());
    }
    disconnectedCallback() {
      // To move in the page is to leave it for a moment.
      queueMicrotask(() => {
        if (!this.isConnected) this.#stop();
      });
    }
    #stop() {
      this.#listen('removeEventListener');
      this.#disconnect();
      this.#hover = undefined;
      this.#release();
      this.#seen = frameHistory();
      // Back in the page, the element shows its document again.
      const value = this.#value;
      this.dismiss();
      this.#value = value;
      for (const el of this.#root.querySelectorAll('.entry')) el.remove();
    }
    attributeChangedCallback(name: string, old: string | null, value: string | null) {
      if (old === value) return;
      this.#try(() => {
        if (name === 'notification') this.notification = value;
        else if (this.isConnected) this.#connect(name === 'src' && !this.realtime);
      });
    }
    #try(run: () => void) {
      try {
        run();
      } catch (error) {
        this.#emit('error', error);
      }
    }
    get notification() {
      return structuredClone(this.#value);
    }
    set notification(input: SonnerNotifications['notification']) {
      const value = input == null ? null : parseNotification(input);
      // The same id is an update.
      if (this.#bound && this.#bound !== value?.id) this.dismiss(this.#bound);
      this.#value = value;
      if (value && this.isConnected) this.#bound = this.#show(value);
    }
    #nextId() {
      let id: string;
      do id = 'web_' + ++serial;
      while (this.#items.has(id));
      return id;
    }
    #show(doc: NotificationJSON, url?: string) {
      return this.#put(doc.id ?? this.#nextId(), doc, undefined, undefined, url);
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
    get labels() {
      return this.#labels;
    }
    set labels(value: Labels | undefined) {
      this.#labels = value;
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
        const { el, doc } = card;
        const a = doc.appearance ?? {};
        const place = (this.#mobile.matches && a.mobile) || a.position || 'bottom-right';
        let group = this.#root.querySelector<HTMLElement>('[data-place="' + place + '"]');
        if (!group) {
          const stack = node('div', 'stack');
          group = stack;
          group.dataset.place = place;
          group.onpointerenter = group.onpointerleave = (e) => {
            this.#hover = e.type === 'pointerenter' && e.pointerType !== 'touch' ? stack : undefined;
            this.#hold();
          };
          group.onpointerdown = () => this.#setPress(stack);
          group.part.add('stack');
          this.#root.append(group);
        }
        el.dataset.theme = !a.theme || a.theme === 'system' ? (this.#dark.matches ? 'dark' : 'light') : a.theme;
        const index = counts[place] ?? 0;
        const sibling = group.querySelectorAll(':scope>:not([inert])').item(index);
        if (sibling !== el) group.insertBefore(el, sibling);
        el.hidden = index >= (a.limit ?? 3) && !el.contains(this.#root.activeElement);
        card.pause('hidden', el.hidden || !this.isConnected || document.hidden);
        // It gets its whole reading time when its turn comes.
        if (el.hidden) card.renew();
        counts[place] = index + 1;
        if (!el.hidden && this.isConnected && !calm(card.panel)) shown.push([card, place]);
      }
      this.#hold();
      // The height of an updated card starts at the old value, so siblings do not jump.
      if (shot && updated) morph(updated, shot);
      for (const [{ el }] of shown) halt(el);
      const tops = shown.map(([{ el }]) => el.getBoundingClientRect().top);
      for (const [i, [card, place]] of shown.entries()) {
        const { el, panel, doc } = card,
          a = doc.appearance,
          top = tops[i] as number,
          old = before.get(el.dataset.id + place);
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
    #put(id: string, doc: NotificationJSON, route?: Route, live?: Live, url?: string) {
      const old = this.#items.get(id),
        source = live ?? route,
        cue = (d: NotificationJSON) => news(d.type, notificationTitle(d));
      if ((doc.behavior?.vibrate ?? this.hasAttribute('haptics')) && (!old || cue(old.doc) !== cue(doc)))
        buzz(doc.type);
      // Accepted frames that restart the sequence belong to a new run, even in the same state.
      const same =
        old && source?.state === (old.live ?? old.route)?.state && (!live || advances(old.live?.seq ?? 0, live.seq));
      if (same && shape(doc) === shape(old.doc)) {
        const before = this.#where(),
          shot = shoot(old.panel),
          parts = old.el.querySelectorAll('.json-block');
        let i = 0;
        walk(doc, (b) => {
          const part = parts[i++]?.firstElementChild;
          if ('text' in b && part) {
            // A screen reader would say again what did not change.
            if (part.textContent !== b.text) part.textContent = b.text;
          } else if (b.kind === 'progress') (part as HTMLProgressElement).value = b.value;
        });
        old.doc = doc;
        old.url = url;
        old.live = live;
        old.route = route;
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
            { live, route, doc } = card;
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
          if (command && card.url) {
            const res = await fetch(card.url, {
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
        this.#labels,
      );
      card.route = route;
      card.url = url;
      card.live = live;
      const before = this.#where(),
        shot = old && shoot(old.panel);
      // An update continues the arrival light where the previous card left it.
      card.light = old?.light;
      card.light?.follow(card.panel);
      const back = this.#back,
        { activeElement } = this.#root,
        name = (el: Element | null) => el?.ariaLabel || el?.textContent,
        focused = old?.el.contains(activeElement) && name(activeElement);
      // As in React, sending the card again keeps it open or folded. Another state or another start does not.
      if (old?.toggle && same && !doc.behavior?.startExpanded === !old.doc.behavior?.startExpanded)
        card.expand?.(old.toggle.ariaExpanded === 'true');
      if (same) {
        // The person goes on reading, and a second press does not repeat an action.
        const details = old.el.querySelectorAll('details:not(.qa-ghost *)');
        for (const [i, el] of card.el.querySelectorAll('details').entries())
          el.open = !!(details[i] as HTMLDetailsElement | undefined)?.open;
        if (old.job) card.wait(old.job);
      }
      old?.destroy();
      old?.el.remove();
      this.#items.set(id, card);
      if (this.#items.size > 100) this.#close(this.#items.keys().next().value as string, 0, true);
      this.#layout(before, shot, card.panel);
      if (focused) {
        // The same button, or the one that cannot do harm. Another in its place could take a second press.
        const keys = [...card.el.querySelectorAll<HTMLElement>(':is(button,summary):not(.qa-ghost *,[inert] *)')];
        const next = keys.find((key) => name(key) === focused) ?? card.toggle ?? keys.at(-1);
        (next ?? back)?.focus({ preventScroll: true });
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
      const before = this.#where(),
        back = this.#back;
      let focused = false;
      for (const [key, c] of this.#items)
        if (id === undefined || key === id) {
          focused ||= c.el.contains(this.#root.activeElement);
          const last = this.#seen.active.get(key);
          if (last && c.live && !expired) last.closed = c.live.state;
          c.destroy();
          this.#leave(c, x);
          this.#items.delete(key);
          if (key === this.#bound) {
            this.#bound = undefined;
            this.#value = null;
          }
        }
      if (focused) back?.focus({ preventScroll: true });
      this.#layout(before);
    }
    play(input: unknown, id: string = this.#nextId()) {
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
        // Raw SSE documents have an owner but no sequence or POST command.
        this.#show(parseNotification(data), url);
        return true;
      }
      const frame = parseFrame(data);

      const { id, seq, notification, state, done } = frame;
      const entry = this.#seen.accept(frame);
      if (!entry) return false;
      if (notification) {
        if (!entry.closed) this.#put(id, notification, undefined, { seq, state, done }, url);
      } else if (this.#items.get(id)?.live) this.dismiss(id);
      if (url && done && !this.realtime) this.#stream?.();
      return true;
    }
    #disconnect() {
      this.#jobExit?.abort();
      this.#jobExit = undefined;
      this.#stream?.();
      this.#stream = undefined;
    }
    #connect(keep = false) {
      // What the page gave to receive() before the first connection stays.
      const again = this.#stream || this.#jobExit;
      this.#disconnect();
      const reset = (keep?: boolean) => {
        this.#seen = frameHistory();
        let retained = false;
        for (const [id, { live, url }] of this.#items) {
          if (!url) continue;
          if (keep && live?.done) retained = true;
          else this.dismiss(id);
        }
        return retained;
      };
      // Another job does not take the result of the last one away. Another person takes everything.
      const retained = again && reset(keep);
      // A result can outlive src, including when the replacement URL is invalid.
      if (!this.realtime && (this.src || retained)) {
        this.#jobExit = new AbortController();
        watchExit(this.#jobExit.signal, () => {
          this.#disconnect();
          reset();
        });
      }
      if (!this.src && !this.realtime) return;
      // A bad address is one error, not one more each time that something asks for the stream.
      this.#stream = () => {};
      const url = liveURL(this.src || defaultRealtimeUrl);
      const handlers = {
        reset,
        message: (data: string) => this.#try(() => this.#receive(data, url.href)),
        error: () => this.#emit('error', Error('Live stream disconnected')),
      };
      if (this.realtime) this.#stream = openRealtime(url.href, handlers, this.getAttribute('session-key') || undefined);
      else this.#stream = openStream(url, handlers);
    }
  }
  customElements.define(tag, Host);
}
register();
