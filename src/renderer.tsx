'use client';
import { media, news } from './media.js';
import {
  Component,
  createContext,
  isValidElement,
  useImperativeHandle,
  type MouseEvent,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { adopt } from './adopt.js';
import css from './renderer-css.js';
// Do not import client.ts here. The receiver would reach the first download of every application.
import { loadCards, setDefaults, type Appearance } from './card-loader.js';
import { failed } from './outcome.js';
import type { MessageInput, NotificationJSON } from './json.js';
import type { RealtimeOption } from './realtime-stream.js';
import { useRealtime } from './use-realtime.js';
import { say, type Labels } from './labels.js';
import { onScrollbar } from './scrollbar.js';

type Kind = 'message' | 'success' | 'error' | 'warning' | 'info' | 'loading';
type ID = string | number;
type Content = ReactNode | (() => ReactNode);
type Side = 'left' | 'right' | 'top' | 'bottom';
type Insets = number | string | Partial<Record<Side, string | number>>;
type Position = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`;
export type ToastClassnames = Partial<
  Record<
    | Kind
    | 'default'
    | 'toast'
    | 'title'
    | 'description'
    | 'loader'
    | 'closeButton'
    | 'cancelButton'
    | 'actionButton'
    | 'content'
    | 'icon',
    string
  >
>;
export interface Action {
  label: ReactNode;
  /** Without it the button only closes the toast. */
  onClick?: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
  actionButtonStyle?: CSSProperties | undefined;
}
export interface ToastOptions {
  id?: ID | undefined;
  /** Vibrate the phone, or keep it still, whatever the Toaster says. */
  haptics?: boolean | undefined;
  /** Text that stands for a card drawn with JSX. The phone vibrates again when it changes. */
  hapticKey?: string | undefined;
  toasterId?: string | undefined;
  /** Start clean: take nothing from the toast that had this id, and leave nothing to its next update. */
  replace?: boolean | undefined;
  duration?: number | undefined;
  action?: Action | ReactNode | undefined;
  cancel?: Action | ReactNode | undefined;
  icon?: ReactNode | undefined;
  description?: Content | undefined;
  classNames?: ToastClassnames | undefined;
  className?: string | undefined;
  descriptionClassName?: string | undefined;
  style?: CSSProperties | undefined;
  cancelButtonStyle?: CSSProperties | undefined;
  actionButtonStyle?: CSSProperties | undefined;
  closeButtonAriaLabel?: string | undefined;
  closeButton?: boolean | undefined;
  richColors?: boolean | undefined;
  unstyled?: boolean | undefined;
  invert?: boolean | undefined;
  dismissible?: boolean | undefined;
  testId?: string | undefined;
  position?: Position | undefined;
  /** The toast was closed or dismissed. Its action and cancel buttons only run their own onClick. */
  onDismiss?: ((toast: ToastT) => void) | undefined;
  onAutoClose?: ((toast: ToastT) => void) | undefined;
  /** @internal A card of toast.send, which has its own design and its own gestures. A still one has none. */
  card?: boolean | 'still' | undefined;
  /** @internal Where a card asks to be. The viewport decides what it leaves out. One position is always one stack. */
  place?: () => Arrangement | undefined;
}
export type ExternalToast = ToastOptions;
export type ToastToDismiss = { id: ID; dismiss: boolean };
export interface ToastT extends ToastOptions {
  id: ID;
  title?: Content;
  type?: Kind | 'normal' | 'action' | 'default';
  jsx?: ReactNode;
  delete?: boolean;
  promise?: PromiseLike<unknown> | (() => PromiseLike<unknown>);
}
export type Arrangement = {
  position?: Position | undefined;
  theme?: 'light' | 'dark' | undefined;
  limit?: number | undefined;
};
// What a card keeps when it mounts again, because it follows a dialog or returns from the queue.
type Memory = {
  /** The first version of this toast. An update keeps it. */
  born: number;
  cue?: string;
  shown?: number;
  /** The last version on screen, and the one that left it. A screen reader already said that one. */
  said?: number | undefined;
  quiet?: number | undefined;
  time?: { version: number; ms: number; left: number } | undefined;
  card?: { shown?: unknown };
  /** The name of the button that had the focus when this toast went to another place. */
  focused?: string | null | undefined;
  /** A card looks again at who uses the stack. */
  look?: () => void;
  /** Where a person can drag it to close it. */
  swipe?: Side[];
};
export const Felt = createContext<Memory | null>(null);
/** True while a tap keeps the whole stack open. */
export const Reading = createContext(false);
/** What the Toaster translates, for the cards inside it. */
export const Texts = createContext<Labels | undefined>(undefined);
type Item = ToastT & { removed?: boolean; type: Kind; version: number; felt: Memory };
export interface ToasterProps {
  /** Vibrate the phone when a card arrives or its news changes. Android only: iPhone browsers cannot. */
  haptics?: boolean | undefined;
  /** The texts of the library in your language, such as `{ 'Expand notification': 'Abrir' }`. */
  labels?: Labels | undefined;
  ref?: Ref<HTMLElement> | undefined;
  /** What each toast has unless it says something else. */
  toastOptions?: Pick<
    ToastOptions,
    | 'className'
    | 'classNames'
    | 'descriptionClassName'
    | 'style'
    | 'actionButtonStyle'
    | 'cancelButtonStyle'
    | 'closeButton'
    | 'closeButtonAriaLabel'
    | 'duration'
    | 'haptics'
    | 'invert'
    | 'toasterId'
    | 'unstyled'
  >;
  invert?: boolean | undefined;
  hotkey?: string[] | undefined;
  customAriaLabel?: string | undefined;
  dir?: 'ltr' | 'rtl' | 'auto' | undefined;
  swipeDirections?: Side[] | undefined;
  containerAriaLabel?: string | undefined;
  closeButtonPosition?: 'left' | 'right' | undefined;
  closeOnHover?: boolean | undefined;
  direction?: 'top' | 'bottom' | undefined;
  popover?: boolean | undefined;
  durations?: Partial<Record<Kind, number>> | undefined;

  id?: string | undefined;
  theme?: 'system' | 'light' | 'dark' | undefined;
  position?: Position | undefined;
  duration?: number | undefined;
  closeButton?: boolean | undefined;
  visibleToasts?: number | undefined;
  richColors?: boolean | undefined;
  expand?: boolean | undefined;
  icons?: Partial<Record<Kind | 'close', ReactNode>> | undefined;
  style?: CSSProperties | undefined;
  className?: string | undefined;
  gap?: number | undefined;
  offset?: Insets | undefined;
  mobileOffset?: Insets | undefined;
  /** Show the realtime messages of the person who signed in. */
  realtime?: RealtimeOption | undefined;
  /** The default design for messages of the server and for cards that bring none. */
  appearance?: Appearance | undefined;
  /** What changes on a narrow screen. */
  mobile?:
    Pick<ToasterProps, 'position' | 'visibleToasts' | 'expand' | 'richColors' | 'closeButton' | 'duration'> | undefined;
  /** In pixels. 600 by default. */
  mobileBreakpoint?: number | undefined;
}
// The server and the first render of the browser see this one.
const empty: Item[] = [];
let items: Item[] = [],
  open = empty,
  serial = 0;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function publish(next: Item[]) {
  // CSS can open a dialog without a DOM change, so look again when a card arrives.
  if (next.length > items.length) scan();
  items = next;
  // The ones on their way out are not in it, as in Sonner.
  open = next.filter((item) => !item.removed);
  for (const fn of listeners) fn();
}
/** Ask every open card for its place again. */
export function refresh() {
  publish([...items]);
}
const observers = new Set<(type: Kind | 'dismiss', id: ID) => void>();
const mounts = new Map<string | undefined, number>();
function observe(type: Kind | 'dismiss', id: ID) {
  for (const fn of observers) fn(type, id);
}
// Store only bounded scalar summaries. DOM nodes, callbacks and JSX must be collectable.
const history = new Map<ID, ToastT>();
const scalar = (value: Content) => (typeof value === 'string' || typeof value === 'number' ? value : undefined);
// Cards of toast.send whose code is still on its way. A later toast or dismiss with the same id takes them out.
const pending = new Map<ID, unknown>();
// As in Sonner, an empty id is no id.
const named = (id?: ID) => (id === '' ? undefined : id) ?? 'auto-' + ++serial;
const send = (type: Kind) => (title: Content, options?: ToastOptions | null, jsx?: ReactNode) => {
  const opts = options ?? {};
  const id = named(opts.id),
    version = ++serial;
  // An update keeps its place and whatever it does not mention.
  const old = items.find((x) => x.id === id && !x.removed);
  const kept = !opts.replace && !old?.replace && old;
  const next = { ...kept, ...opts, id, title, type, version, jsx, felt: old?.felt ?? { born: version } };
  pending.delete(id);
  history.set(id, { id, type, title: scalar(title), description: scalar(next.description) });
  if (history.size > 100) history.delete(history.keys().next().value ?? id);
  const all = old ? items.map((x) => (x === old ? next : x)) : [next, ...items.filter((x) => x.id !== id)];
  publish(all.slice(0, 64));
  observe(type, id);
  for (const item of all.slice(64))
    if (!item.removed) {
      observe('dismiss', item.id);
      item.onAutoClose?.(item);
    }
  return id;
};
function expire(item: Item, by?: 'time' | 'button') {
  if (item.removed || !items.includes(item)) return;
  const leaving = { ...item, removed: true };
  publish(items.map((x) => (x === item ? leaving : x)));
  const remove = () => {
    if (items.includes(leaving)) publish(items.filter((x) => x !== leaving));
  };
  if (typeof window === 'undefined' || media('(prefers-reduced-motion: reduce)').matches) remove();
  else setTimeout(remove, 410);
  observe('dismiss', item.id);
  if (by !== 'button') (by ? item.onAutoClose : item.onDismiss)?.(item);
}
type Result = ReactNode | ({ message: ReactNode } & ToastOptions);
type Message<T> = Result | ((value: T) => Result | Promise<Result>);
type PromiseOptions<T> = Omit<ToastOptions, 'description'> & {
  loading?: ReactNode;
  success?: Message<T>;
  // biome-ignore lint/suspicious/noExplicitAny: anything can be thrown, and Sonner lets you read error.message.
  error?: Message<any>;
  // biome-ignore lint/suspicious/noExplicitAny: it gets the value or the error.
  description?: ReactNode | ((value: any) => ReactNode | Promise<ReactNode>);
  signal?: AbortSignal;
  finally?: () => void | Promise<void>;
};
// The last promise of each id. An older one says nothing more.
const runs = new Map<ID, object>();
function promise<T>(
  operation: PromiseLike<T> | (() => PromiseLike<T>),
  { loading, success, error, description, signal, finally: complete, ...opts }: PromiseOptions<T> = {},
) {
  const id = named(opts.id);
  const run = {};
  runs.set(id, run);
  if (loading != null)
    send('loading')(loading, { ...opts, id, description: typeof description === 'function' ? undefined : description });
  const current = () => items.find((x) => x.id === id && !x.removed);
  const initial = current();
  // Progress sent with the same id, or a closed loading toast, still wait for the result. Any other news wins over it.
  const replaced = () => {
    const item = current();
    return runs.get(id) !== run || (!!item && item !== initial && item.type !== 'loading');
  };
  const abort = () => {
    const item = current();
    if (loading != null && item && !replaced()) expire(item);
  };
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  const stale = () => signal?.aborted || replaced();
  async function finish<V>(kind: 'success' | 'error', message: Message<V>, value: V) {
    if (stale()) return;
    const result = typeof message === 'function' ? await message(value) : message;
    if (result == null) return abort();
    const detail = typeof description === 'function' ? await description(value) : description;
    if (stale()) return;
    // Any other object is a set of options without a title. React would throw on it, and the page would go.
    const { message: title, ...extra } =
      typeof result === 'object' && !isValidElement(result) && !(Symbol.iterator in result)
        ? (result as { message?: ReactNode })
        : { message: result };
    send(kind)(title, { ...opts, description: detail, ...extra, id });
  }
  const task = (async () => {
    let settled = false;
    try {
      const value = await (typeof operation === 'function' ? operation() : operation);
      settled = true;
      const problem = failed(value);
      if (isValidElement(value)) await finish('success', value, value);
      else if (problem) await finish('error', error, problem);
      else await finish('success', success, value);
      return value;
    } catch (reason) {
      // The operation went well and the function that writes its message did not. Nobody else reports it.
      if (settled) console.error(reason);
      try {
        await finish('error', error, reason);
      } catch (e) {
        console.error(e);
        abort();
      }
      throw reason;
    } finally {
      signal?.removeEventListener('abort', abort);
      if (runs.get(id) === run) runs.delete(id);
      await complete?.();
    }
  })();
  // A toast can be fire-and-forget or awaited with either API.
  task.catch(() => {});
  return Object.assign(task, { id, unwrap: () => task });
}
export const toast = Object.assign(send('message'), {
  success: send('success'),
  error: send('error'),
  info: send('info'),
  warning: send('warning'),
  loading: send('loading'),
  message: send('message'),
  custom(render: (id: ID) => React.ReactElement, opts: ToastOptions = {}) {
    const id = named(opts.id);
    return send('message')(undefined, { ...opts, id }, render(id));
  },
  /** Show a card, or update the one with its id. Its code loads the first time. Rejects when the card is not valid. */
  async send(card: MessageInput | NotificationJSON, options?: { onClose?: () => void }): Promise<ID> {
    const id = named(card.id);
    const turn = {};
    pending.set(id, turn);
    let failure: unknown;
    const cards = await loadCards().catch((error) => {
      failure = error;
    });
    if (pending.get(id) !== turn) return id;
    pending.delete(id);
    if (cards) return cards.sendCard(card, options);
    if (!('title' in card)) throw failure;
    return send(card.type)(card.title, { id, description: card.description });
  },
  getHistory: (): Omit<ToastT, 'card' | 'place'>[] => Array.from(history.values(), (entry) => ({ ...entry })),
  promise,
  /** From the oldest to the newest. */
  getToasts: () => [...open].reverse(),
  subscribe(fn: (type: Kind | 'dismiss', id: ID) => void) {
    observers.add(fn);
    return () => {
      observers.delete(fn);
    };
  },
  dismiss(target?: ID | { id: ID } | null) {
    const id = typeof target === 'object' ? target?.id : target;
    if (id === undefined) pending.clear();
    else pending.delete(id);
    for (const item of items) if (id === undefined || item.id === id) expire(item);
    return id ?? 'all';
  },
});
const useItems = (read: () => Item[]) => useSyncExternalStore(subscribe, read, () => empty);
export function useSonner() {
  return { toasts: useItems(() => open) };
}
const homeOf = (item: Item) => item.toasterId || undefined;
const icons = {
  message: null,
  success: '✓',
  error: <span data-cross="">×</span>,
  warning: '!',
  info: 'i',
  loading: <span data-loading="">◌</span>,
};
function renderContent(value: Content) {
  return typeof value === 'function' ? value() : value;
}
function classes(...names: (string | undefined)[]) {
  return names.filter(Boolean).join(' ');
}
const label = (el: Element) => el.getAttribute('aria-label') || el.textContent;
const interactive = 'button,a,input,textarea,select,summary,[contenteditable]';
/** An update can replace the button in use, and a new position or a dialog the whole toast. The focus follows. */
class Follow extends Component<{
  node: RefObject<HTMLElement | null>;
  felt: Memory;
  lost(): void;
  children: ReactNode;
}> {
  /** The element in use, or nothing when only the ones inside of the toast count. */
  active(inside?: boolean) {
    const node = this.props.node.current;
    const active = (node?.getRootNode() as Document | undefined)?.activeElement;
    return inside && !node?.contains(active as Node) ? null : active;
  }
  name() {
    const active = this.active(true);
    return active && label(active);
  }
  find(name?: string | null) {
    const active = this.active();
    // Someone else took it.
    if (name == null || (active && active !== document.body)) return;
    const keys = Array.from(
      this.props.node.current?.querySelectorAll<HTMLElement>(':is(' + interactive + '):not(.qa-ghost *,[inert] *)') ??
        [],
    );
    // The same button, or the one that cannot do harm. Another in its place could take a second press.
    const next =
      keys.find((key) => label(key) === name) ?? keys.find((key) => key.matches('.qa-toggle')) ?? keys.at(-1);
    if (next) next.focus({ preventScroll: true });
    else this.props.lost();
  }
  override componentDidMount() {
    this.find(this.props.felt.focused);
    this.props.felt.focused = undefined;
  }
  override getSnapshotBeforeUpdate() {
    return this.name();
  }
  override componentDidUpdate(_: unknown, __: unknown, name?: string | null) {
    this.find(name);
  }
  override componentWillUnmount() {
    this.props.felt.focused = this.name();
  }
  override render() {
    return this.props.children;
  }
}
/** The keyboard is on the list itself, after the hotkey, or on one of its toasts. */
export const inUse = (stack: Element) =>
  stack.matches(':focus-visible') || !!stack.querySelector('li:not([inert]) :focus-visible');
// The names of our own entrances. Other animations on a card belong to the application.
const entrance = /^(ssr-|transform$|opacity$)/;
type Running = Animation & Partial<CSSAnimation & CSSTransition>;
type PointerEventOf = { clientX: number; clientY: number };
function Notice({
  item,
  options,
  index,
  theme,
  waiting,
  reading,
  edge,
  back,
}: {
  /** The edge of the screen that the stack holds on to. */
  edge: Side;
  /** What had the focus before it came to the toasts. */
  back: RefObject<HTMLElement | null>;
  index: number;
  waiting: boolean;
  reading: boolean;
  item: Item;
  options: ToasterProps;
  theme: string | undefined;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const drag = useRef<{ x: number; y: number; at: number } | null>(null);
  const resume = useRef<(() => void) | undefined>(undefined);
  const held = useRef(reading);
  function reset(node: HTMLElement) {
    drag.current = null;
    node.style.translate = node.style.userSelect = '';
  }
  const defaults = options.toastOptions;
  // Wrappers often pass an option that their caller left out.
  const data: Record<string, unknown> & Item = { ...item };
  for (const [name, value] of Object.entries(defaults ?? {})) data[name] ??= value;
  const slot = (name: keyof ToastClassnames) =>
    classes(defaults?.classNames?.[name], item.classNames?.[name]) || undefined;
  const dismissible = item.dismissible !== false;
  const { card } = item;
  const swipe = options.swipeDirections ?? (card ? ['left', 'right'] : [edge, 'left', 'right']);
  item.felt.swipe = swipe;
  const vertical = swipe.includes('top') || swipe.includes('bottom');
  function direction(e: PointerEventOf) {
    const x = e.clientX - (drag.current?.x ?? 0),
      y = e.clientY - (drag.current?.y ?? 0);
    const flat = Math.abs(x) > Math.abs(y);
    const side = flat ? (x < 0 ? 'left' : 'right') : y < 0 ? 'top' : 'bottom';
    return { flat, by: swipe.includes(side) ? (flat ? x : y) : 0 };
  }
  const lost = () => back.current?.focus({ preventScroll: true });
  // The browser takes the focus from a toast that leaves. Without this it would end on the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it leaves.
  useLayoutEffect(() => {
    const node = ref.current,
      stack = node?.parentElement;
    const leave = () => {
      const active = document.activeElement;
      // The hotkey focuses the list, which keeps the focus while it has more toasts.
      if (active && (active === stack ? !stack.querySelector('li:not([data-removed=true])') : node?.contains(active)))
        lost();
    };
    if (item.removed) leave();
    return () => {
      if (!items.some((x) => x.id === item.id)) leave();
    };
  }, [item.removed]);
  function button(kind: 'action' | 'cancel') {
    const value = data[kind];
    if (!value || typeof value !== 'object' || !('label' in value)) return value;
    const cancel = kind === 'cancel';
    return (
      <button
        type="button"
        data-button=""
        data-action={cancel ? undefined : ''}
        data-cancel={cancel ? '' : undefined}
        className={slot(cancel ? 'cancelButton' : 'actionButton')}
        style={value.actionButtonStyle ?? (cancel ? data.cancelButtonStyle : data.actionButtonStyle)}
        onClick={(e) => {
          value.onClick?.(e);
          if (!e.defaultPrevented) expire(item, 'button');
        }}
      >
        {value.label}
      </button>
    );
  }
  const cue = news(item.type, item.hapticKey ?? (typeof item.title === 'string' ? item.title : ''));
  // biome-ignore lint/correctness/useExhaustiveDependencies: only news may vibrate, not a changed option.
  useEffect(() => {
    // A card mounts again when it returns from the queue or a dialog opens. That is not news.
    if (item.felt.cue === cue) return;
    item.felt.cue = cue;
    // Few pages ask for it, so its code is not in the first download.
    if (data.haptics ?? options.haptics) import('./haptics.js').then((x) => x.buzz(item.type)).catch(() => {});
  }, [cue, item.felt]);
  // As in Sonner, 0 is the same as nothing.
  const ms = +(item.duration || defaults?.duration || options.durations?.[item.type] || options.duration || 4000);
  useEffect(() => {
    const node = ref.current;
    if (item.removed || waiting || !node || !Number.isFinite(ms) || item.type === 'loading') return;
    // Reading one card holds the whole stack, so its neighbours do not leave or move meanwhile.
    const stack = node.parentElement ?? node;
    let hover = stack.matches(':hover') && media('(hover:hover)').matches,
      pressed = false;
    const { felt, version } = item;
    if (felt.time?.version !== version || felt.time.ms !== ms) felt.time = { version, ms, left: ms };
    const time = felt.time;
    for (const a of (node.getAnimations?.({ subtree: true }) ?? []) as Running[])
      if (a.animationName === 'demo-progress') a.currentTime = ms - time.left;
    let start = 0,
      timer: number | undefined;
    function stop() {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
        time.left -= performance.now() - start;
      }
    }
    function sync() {
      stop();
      // A click leaves focus on its button. Only keyboard focus on another card holds this one.
      if (document.hidden || held.current || node?.matches(':focus-within') || inUse(stack) || hover || pressed) return;
      start = performance.now();
      // A longer wait overflows the timer of the browser, which would then fire at once.
      timer = window.setTimeout(() => expire(item, 'time'), Math.min(time.left, 2 ** 31 - 1));
    }
    sync();
    resume.current = sync;
    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener('visibilitychange', sync, { signal });
    stack.addEventListener('focusin', sync, { signal });
    stack.addEventListener('focusout', sync, { signal });
    const up = () => {
      pressed = false;
      sync();
    };
    stack.addEventListener(
      'pointerenter',
      (e) => {
        hover ||= e.pointerType !== 'touch';
        sync();
      },
      { signal },
    );
    stack.addEventListener(
      'pointerleave',
      () => {
        hover = false;
        sync();
      },
      { signal },
    );
    // A finger on one toast holds its neighbours too.
    stack.addEventListener(
      'pointerdown',
      () => {
        pressed = true;
        stop();
      },
      { signal },
    );
    window.addEventListener('pointerup', up, { signal, capture: true });
    window.addEventListener('pointercancel', up, { signal, capture: true });
    window.addEventListener('blur', up, { signal });
    return () => {
      stop();
      resume.current = undefined;
      controller.abort();
    };
  }, [item, ms, waiting]);
  // A card that leaves while focused reports no blur. Look again whenever the stack changes.
  useEffect(() => {
    held.current = reading;
    resume.current?.();
    item.felt.look?.();
  });
  const icon =
    item.icon === undefined
      ? options.icons?.[item.type] === undefined
        ? icons[item.type]
        : options.icons[item.type]
      : item.icon;
  const description = !!item.description && (
    <div
      data-description=""
      className={classes(slot('description'), defaults?.descriptionClassName, item.descriptionClassName)}
    >
      {renderContent(item.description)}
    </div>
  );
  return (
    <Follow node={ref} felt={item.felt} lost={lost}>
      <li
        ref={ref}
        data-sonner-toast=""
        data-styled={!(item.jsx || data.unstyled)}
        data-own={(!card && !!(item.jsx || data.unstyled)) || undefined}
        data-sonner-theme={theme}
        data-testid={item.testId}
        data-invert={data.invert ?? options.invert}
        data-back={index > 0}
        data-removed={!!item.removed}
        data-waiting={waiting || undefined}
        inert={waiting || !!item.removed}
        aria-live={item.felt.quiet === item.version ? 'off' : undefined}
        onPointerDown={(e) => {
          if (
            !dismissible ||
            card === 'still' ||
            !swipe.length ||
            (item.type === 'loading' && !item.jsx) ||
            (e.pointerType === 'mouse' && (card || e.button)) ||
            !e.isPrimary ||
            !(e.target instanceof Element) ||
            e.target.closest(interactive) ||
            onScrollbar(e.target, e.nativeEvent.offsetX) ||
            !e.currentTarget.contains(e.target)
          )
            return;
          drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp };
          e.target.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          // The page already has a selection that this movement extends.
          if (e.pointerType === 'mouse' && getSelection()?.toString()) return reset(e.currentTarget);
          const { flat, by } = direction(e);
          e.currentTarget.style.userSelect = 'none';
          e.currentTarget.style.translate = flat ? by + 'px' : '0 ' + by + 'px';
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          if (!start) return;
          const { flat, by } = direction(e);
          reset(e.currentTarget);
          const far = Math.abs(by);
          // A quick flick is enough. The distances are those of Sonner, but a tap that slips is not a swipe.
          if (far >= 45 || (far > 15 && far / (e.timeStamp - start.at) > 0.11)) {
            if (flat) e.currentTarget.style.translate = by < 0 ? '-120%' : '120%';
            expire(item);
          }
        }}
        onPointerCancel={(e) => reset(e.currentTarget)}
        onLostPointerCapture={(e) => drag.current && reset(e.currentTarget)}
        data-toast-id={item.id}
        data-type={item.type}
        data-rich-colors={item.richColors ?? options.richColors}
        className={classes(
          defaults?.className,
          item.className,
          slot('toast'),
          slot(item.type === 'message' ? 'default' : item.type),
        )}
        style={
          {
            '--depth': index,
            touchAction: vertical ? 'none' : undefined,
            ...defaults?.style,
            ...item.style,
          } as CSSProperties
        }
        onKeyDown={(e) => {
          if (!dismissible || e.key !== 'Escape' || e.defaultPrevented || !e.currentTarget.contains(e.target as Node))
            return;
          // The dialog that holds the toast stays open.
          e.preventDefault();
          expire(item);
        }}
      >
        <Felt value={item.felt}>
          <Reading value={reading}>
            <>
              {icon != null && icon !== false && (
                <span
                  key={item.type}
                  data-icon=""
                  aria-hidden="true"
                  className={classes(slot('icon'), item.type === 'loading' ? slot('loader') : undefined)}
                >
                  {icon}
                </span>
              )}
              {item.jsx ?? (
                <div data-content="" className={slot('content')}>
                  <div data-title="" className={slot('title')}>
                    {renderContent(item.title)}
                  </div>
                  {description}
                </div>
              )}
              {item.jsx && description}
              {button('cancel')}
              {button('action')}
              {!item.jsx && dismissible && (data.closeButton ?? options.closeButton) && (
                <button
                  type="button"
                  data-close-button=""
                  className={slot('closeButton')}
                  aria-label={data.closeButtonAriaLabel ?? say(options.labels, 'Close toast')}
                  onClick={() => expire(item)}
                >
                  {options.icons?.close ?? '×'}
                </button>
              )}
            </>
          </Reading>
        </Felt>
      </li>
    </Follow>
  );
}
// A modal can make every sibling of its portal inert, including a global live region.
const dialogs = 'dialog[open],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]';
// Headless UI marks its dialog, the panel and the backdrop. An application can give the panel its own id.
const headless = '[data-headlessui-state]';
const hosts = new Set<() => void>();
let modal: Element | undefined,
  frame: number | undefined,
  observer: MutationObserver | undefined,
  size: ResizeObserver | undefined;
function scan() {
  if (!hosts.size) return;
  const next = Array.from(document.querySelectorAll(dialogs))
    .reverse()
    .find(
      (el) =>
        !el.closest('[hidden],[inert],[aria-hidden="true"],[data-sonner-toaster]') &&
        el.getClientRects().length &&
        getComputedStyle(el).visibility === 'visible',
    );
  if (next !== modal) {
    modal = next;
    // CSS alone can close it. Its box then goes away without a DOM change.
    size?.disconnect();
    if (next && window.ResizeObserver) {
      size = new ResizeObserver(scan);
      size.observe(next);
    }
  }
  // Also for the same dialog, because its page can have replaced what is inside.
  for (const fn of hosts) fn();
}
const opens = (n: Node) => n instanceof Element && (n.matches(dialogs) || n.querySelector(dialogs));
// One observer serves every viewport. It searches the page at most once per frame, and only for a change that
// involves a dialog or while one is open, because CSS can hide it without touching an attribute.
function watch(fn: () => void) {
  if (!hosts.size) {
    observer = new MutationObserver((records) => {
      if (
        frame === undefined &&
        (modal ||
          records.some((r) =>
            r.type === 'attributes'
              ? !(r.target as Element).closest('[data-sonner-toaster]')
              : Array.from(r.addedNodes).some(opens),
          ))
      )
        frame = requestAnimationFrame(() => {
          frame = undefined;
          scan();
        });
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'hidden', 'aria-modal', 'inert', 'aria-hidden'],
    });
  }
  hosts.add(fn);
  scan();
  return () => {
    hosts.delete(fn);
    if (hosts.size) return;
    observer?.disconnect();
    size?.disconnect();
    modal = undefined;
  };
}
/** The panel of a Headless UI dialog. With an id of its own, it is the first part that can hold a toast. */
function panelOf(dialog: Element) {
  const named = [dialog.getAttribute('aria-labelledby'), dialog.getAttribute('aria-describedby')].join(' ').split(' ');
  return (
    dialog.querySelector('[id^=headlessui-dialog-panel]') ??
    Array.from(
      dialog.querySelectorAll(
        headless + ':not([aria-hidden],a,button,input,select,textarea,label,p,h1,h2,h3,h4,h5,h6)',
      ),
    ).find((el) => !named.includes(el.id))
  );
}
function useModalHost(scoped: boolean) {
  const anchor = useRef<HTMLSpanElement>(null);
  // True when the open dialog already holds this viewport.
  const [host, setHost] = useState<{ node: Element } | boolean>(false);
  useEffect(() => {
    if (scoped) return;
    let node: Element | undefined;
    const update = () => {
      if (!modal || modal.contains(anchor.current)) {
        node = undefined;
        setHost(!!modal);
        return;
      }
      // Headless UI closes a dialog when a press comes from outside of its panel.
      const parent = (modal.matches(headless) && panelOf(modal)) || modal;
      if (node?.parentNode !== parent) {
        // An element of our own, because React fails when the page removes one of the elements that it drew.
        node ??= Object.assign(document.createElement('ssr-host'), { style: 'display:contents' });
        parent.append(node);
        // A new object also for the same element, so that its lists return to the top layer.
        setHost({ node });
      }
    };
    return watch(update);
  }, [scoped]);
  const node = typeof host === 'object' ? host.node : undefined;
  // By now React has moved the toasts out of it.
  useEffect(() => () => node?.remove(), [node]);
  return { anchor, held: !scoped && host, host: scoped ? undefined : node };
}

/** False on the server, before the first effect and without a query. */
function useMedia(query: string | false) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    if (!query) return;
    const list = media(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => {
      list.removeEventListener('change', update);
      setMatches(false);
    };
  }, [query]);
  return matches;
}
const combination = ['altKey', 'KeyT'];
let crowded = false;
export function Toaster({ realtime, appearance, mobile, mobileBreakpoint = 600, ...rest }: ToasterProps) {
  const compact = useMedia(!!mobile && '(max-width: ' + mobileBreakpoint + 'px)');
  // As in Sonner, an empty id is no id.
  const { id, ...props } = { ...rest, ...(compact && mobile) };
  const home = id || undefined;
  // A receiver of the same commit runs after this and finds them.
  useLayoutEffect(() => {
    if (appearance) loadCards().catch(() => {});
    return setDefaults(home, { ...props, appearance });
  });
  useRealtime(realtime);
  const { anchor, held, host } = useModalHost(home !== undefined);
  const toasts = useItems(() => items);
  const position = props.position ?? 'bottom-right';
  const edge = (offset: Insets | undefined, fallback: number, side: string) => {
    const value = typeof offset === 'object' ? (offset[side as Side] ?? fallback) : (offset ?? fallback);
    // CSS cannot compare a plain 0 with another length.
    return typeof value === 'number' || value === '0' ? value + 'px' : value;
  };
  const dark = useMedia(props.theme === 'system' && '(prefers-color-scheme: dark)');
  // A dialog can transform, animate or clip what it holds. The top layer keeps the place of the viewport.
  const lifted = props.popover || held;
  const placed = useRef(held);
  const moved = placed.current !== held;
  useEffect(() => {
    placed.current = held;
  });
  const list = useRef<HTMLOListElement>(null);
  // The toast that has the focus stays, whatever comes after it.
  const [kept, setKept] = useState<string>();
  const keep = (el: Element | null) => setKept(el?.closest<HTMLElement>('[data-toast-id]')?.dataset.toastId);
  const back = useRef<HTMLElement>(null);
  useEffect(() => {
    mounts.set(home, (mounts.get(home) ?? 0) + 1);
    // A page can change one Toaster for another, so only the ones that stay count.
    let crowd: ReturnType<typeof setTimeout> | undefined;
    if (process.env.NODE_ENV !== 'production')
      crowd = setTimeout(() => {
        if (crowded || (mounts.get(home) ?? 0) < 2) return;
        crowded = true;
        console.warn(
          'sonner-ssr: this page has more than one Toaster, and each toast shows in all of them. Keep one, or give the others an id.',
        );
      }, 2000);
    return () => {
      clearTimeout(crowd);
      const count = (mounts.get(home) ?? 1) - 1;
      if (count) {
        mounts.set(home, count);
        return;
      }
      mounts.delete(home);
      const cutoff = serial;
      queueMicrotask(() => {
        if (!mounts.has(home)) publish(items.filter((x) => homeOf(x) !== home || x.version > cutoff));
      });
    };
  }, [home]);
  const { hotkey = combination } = props;
  const keys = hotkey.join('+').replace(/Key|Digit/g, '');
  // biome-ignore lint/correctness/useExhaustiveDependencies: an application often writes the list again in each render.
  useEffect(() => {
    if (!keys) return;
    const focus = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !hotkey.every((k) => e.code === k || e.key === k || Reflect.get(e, k) === true)) return;
      // Toasts can be at several positions, and in other Toasters with the same keys. Each press goes to the next one.
      const lists = Array.from(document.querySelectorAll('.ssr-live>ol')).filter(
        (x) => x.childElementCount && x.parentElement?.dataset.keys === list.current?.parentElement?.dataset.keys,
      );
      const next = lists[(lists.findIndex((x) => x.contains(document.activeElement)) + 1) % lists.length];
      if (!next) return;
      e.preventDefault();
      (next as HTMLElement).focus();
    };
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, [keys]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new list node replaces the ref when its key or portal parent changes.
  useImperativeHandle(props.ref, () => list.current as HTMLElement, [position, host]);
  const [opened, setOpened] = useState<HTMLOListElement | null>(null);
  useEffect(() => {
    if (!opened) return;
    const outside = (e: PointerEvent) => {
      if (e.composedPath().includes(opened)) return;
      // After a swipe, mobile browsers can leave focus on the stack and suppress
      // the next synthetic click. Release that focus on the outside tap itself.
      opened.blur();
      setOpened(null);
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [opened]);
  const scoped = toasts.filter((item) => homeOf(item) === home);
  const places = new Map(scoped.map((item) => [item, item.place?.()]));
  const where = (item: Item) => places.get(item)?.position ?? item.position ?? position;
  const positions = new Set([position, ...scoped.map(where)]);
  const lists = Array.from(positions, (place) => {
    const [y = 'bottom', x = 'right'] = place.split('-');
    let depth = 0;
    const placed = scoped.filter((item) => where(item) === place);
    const visible = placed.filter(
      (item, i) => i < Math.max(1, places.get(item)?.limit ?? props.visibleToasts ?? 3) || String(item.id) === kept,
    );
    // React of the app loses its state when it unmounts, so what was on screen waits hidden. Cards keep their own.
    const drawn = placed.filter((item) => visible.includes(item) || (item.jsx && !item.place && item.felt.shown));
    return (
      <ol
        key={place}
        tabIndex={-1}
        dir={props.dir}
        ref={(el) => {
          if (place === position) list.current = el;
          if (!el) return;
          if (el === opened && depth < 2) setOpened(null);
          else if (el !== opened && opened?.dataset.place === place) setOpened(el);
          if (lifted && el.isConnected && el.showPopover && !el.matches(':popover-open')) el.showPopover();
          // Grid siblings share an anchor, so removing one never jumps the rest.
          const layout = (resize = false) => {
            let y = 0;
            // The browser puts a toast that is not as wide as the list at the side where text starts.
            const side = { center: 0.5, right: 1 }[x] ?? 0,
              start = +(getComputedStyle(el).direction === 'rtl');
            for (const card of el.children as HTMLCollectionOf<HTMLElement>) {
              if (card.inert) continue;
              // A card scrolls by itself.
              const words = card.querySelector('[data-content]');
              if (words && !words.querySelector('.qa-card')) {
                const mark = () => words.toggleAttribute('data-long', words.scrollHeight > innerHeight - 130);
                // Another size inside the observer is an error event on the page.
                if (resize) requestAnimationFrame(mark);
                else mark();
              }
              card.style.setProperty('--x', (side - start) * (el.clientWidth - card.offsetWidth) + 'px');
              // A resizing sibling is already animated. Following it with another
              // transition makes the cards overlap until that transition catches up.
              const offset = y + 'px';
              if (resize && card.style.getPropertyValue('--y') !== offset) {
                // Its height keeps its own transition. A jump here is an error in Safari.
                card.style.transitionProperty = 'height, opacity';
                card.style.setProperty('--y', offset);
                void card.offsetHeight;
                card.style.transitionProperty = '';
              } else card.style.setProperty('--y', offset);
              if (!y) el.style.setProperty('--front', card.offsetHeight + 'px');
              y += card.offsetHeight + (props.gap ?? 6);
            }
            // Cache the trailing edge before a queued card mounts, even for mixed heights.
            el.style.setProperty('--end', y + 'px');
          };
          layout();
          // A card that waits its turn gets its whole reading time when it returns.
          for (const item of placed)
            if (!visible.includes(item)) {
              item.felt.time = undefined;
              item.felt.quiet = item.felt.said;
              if (item.felt.card) item.felt.card.shown = undefined;
            }
          // Following a dialog mounts every card again. Its entrance goes on from where it was.
          const now = performance.now();
          drawn.forEach((item, i) => {
            if (visible.includes(item)) item.felt.said = item.version;
            if (!moved && item.felt.shown !== undefined) return;
            // Seek new entrances to zero as well. Firefox can otherwise report the resting
            // opacity for the first frame of a collapsed card while its transition is pending.
            item.felt.shown ??= now;
            for (const a of (el.children[i]?.getAnimations?.() ?? []) as Running[])
              if (entrance.test(a.id || a.animationName || a.transitionProperty || ''))
                a.currentTime = now - item.felt.shown;
          });
          const again = () => layout(true);
          const observer = window.ResizeObserver && new ResizeObserver(again);
          window.addEventListener('resize', again);
          for (const card of el.children) observer?.observe(card);
          return () => {
            observer?.disconnect();
            window.removeEventListener('resize', again);
            if (list.current === el) list.current = null;
          };
        }}
        popover={lifted ? 'manual' : undefined}
        data-stack={!props.expand && opened?.dataset.place !== place}
        data-place={place}
        onPointerEnter={(e) => e.currentTarget.toggleAttribute('data-touch', e.pointerType === 'touch')}
        onClickCapture={(e) => {
          const node = e.currentTarget;
          // Only consume the first tap on the card body. Swipes never need a click.
          if (
            props.expand ||
            opened === node ||
            !node.hasAttribute('data-touch') ||
            depth < 2 ||
            (e.target as Element).closest(interactive)
          )
            return;
          e.stopPropagation();
          setOpened(node);
        }}
        onKeyDown={(e) => {
          // A plain toast has nothing to focus, so from the list this closes the one in front.
          const front = visible.find((item) => !item.removed && item.dismissible !== false);
          if (e.key !== 'Escape' || e.defaultPrevented || e.target !== e.currentTarget || !front) return;
          e.preventDefault();
          expire(front);
        }}
        data-close={props.closeOnHover === false ? 'always' : 'hover'}
        data-toaster-id={home}
        data-sonner-toaster=""
        // React Aria hides the page behind its modals, except what says this.
        data-react-aria-top-layer="true"
        data-x-position={x}
        data-y-position={y}
        data-sonner-theme={props.theme === 'system' ? (dark ? 'dark' : 'light') : (props.theme ?? 'light')}
        className={'ssr-native ' + (props.className ?? '')}
        style={
          // A strict policy refuses the style attributes in the HTML of the server, and hydration would not repeat them.
          toasts !== empty
            ? ({
                '--close-order': props.closeButtonPosition === 'left' ? -1 : 1,
                '--entry': (props.direction ?? y) === 'top' ? '-100%' : '100%',
                '--vertical': edge(props.offset, 24, y),
                '--mobile-y': edge(props.mobileOffset, 16, y),
                '--offset': edge(props.offset, 24, x),
                '--mobile-left': edge(props.mobileOffset, 16, 'left'),
                '--mobile-right': edge(props.mobileOffset, 16, 'right'),
                '--gap': (props.gap ?? 6) + 'px',
                ...props.style,
              } as CSSProperties)
            : undefined
        }
      >
        {drawn.map((item, index) => (
          <Notice
            index={item.removed || !visible.includes(item) ? index : depth++}
            waiting={!visible.includes(item)}
            reading={opened?.dataset.place === place}
            // A toast that reuses the id of one on its way out is another one, without its swipe.
            key={item.felt.born}
            item={item}
            options={props}
            theme={places.get(item)?.theme}
            edge={y as Side}
            back={back}
          />
        ))}
      </ol>
    );
  });
  // It is there before the first toast, or a screen reader would miss the first one of a new position.
  const view = (
    <section
      className="ssr-live"
      data-keys={keys}
      aria-label={
        props.customAriaLabel ?? (props.containerAriaLabel ?? say(props.labels, 'Notifications')) + (keys && ' ' + keys)
      }
      aria-live="polite"
      aria-relevant="additions text"
      onFocus={(e) => {
        // It is empty when the browser gives the focus back, as after a visit to another tab.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          back.current = e.relatedTarget as HTMLElement;
        keep(e.target);
      }}
      onBlur={(e) => {
        // Where the focus goes, or what is pressed, because Safari does not give it to a button. When the person goes
        // to another window, it stays.
        const next = e.relatedTarget ?? e.currentTarget.querySelector('li:active') ?? document.activeElement;
        if (!e.currentTarget.contains(next)) back.current = null;
        keep(next);
      }}
      onKeyDown={(e) => {
        // MUI closes its dialog also when a toast already used the key.
        if (e.key === 'Escape' && e.defaultPrevented) e.stopPropagation();
      }}
    >
      <Texts value={props.labels}>{lists}</Texts>
    </section>
  );
  return (
    <>
      <style href={'sonner-ssr-' + css.length} precedence="low" ref={(el) => adopt(el, css)}>
        {css}
      </style>
      <span hidden ref={anchor} />
      {host ? createPortal(view, host) : view}
    </>
  );
}
