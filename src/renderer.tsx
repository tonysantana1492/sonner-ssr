'use client';
import {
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
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { adopt } from './adopt.js';
import css from './renderer-css.js';
// Do not import client.ts here. The receiver would reach the first download of every application.
import { loadCards, setDefaults, type Appearance } from './card-loader.js';
import { buzz, news } from './haptics.js';
import type { MessageInput, NotificationJSON } from './json.js';
import type { RealtimeOption } from './realtime-stream.js';
import { useRealtime } from './use-realtime.js';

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
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  actionButtonStyle?: CSSProperties;
}
export interface ToastOptions {
  id?: ID;
  /** Vibrate the phone, or keep it still, whatever the Toaster says. */
  haptics?: boolean;
  /** Text that stands for a card drawn with JSX. The phone vibrates again when it changes. */
  hapticKey?: string;
  toasterId?: string;
  /** Start clean: take nothing from the toast that had this id, and leave nothing to its next update. */
  replace?: boolean;
  duration?: number;
  action?: Action | ReactNode;
  cancel?: Action | ReactNode;
  icon?: ReactNode;
  description?: Content;
  classNames?: ToastClassnames;
  className?: string;
  descriptionClassName?: string;
  style?: CSSProperties;
  cancelButtonStyle?: CSSProperties;
  actionButtonStyle?: CSSProperties;
  closeButtonAriaLabel?: string;
  closeButton?: boolean;
  richColors?: boolean;
  unstyled?: boolean;
  invert?: boolean;
  dismissible?: boolean;
  testId?: string;
  position?: Position;
  /** The toast was closed or dismissed. Its action and cancel buttons only run their own onClick. */
  onDismiss?: (toast: ToastT) => void;
  onAutoClose?: (toast: ToastT) => void;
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
  cue?: string;
  shown?: number;
  time?: { version: number; ms: number; left: number } | undefined;
  card?: { shown?: unknown };
};
export const Felt = createContext<Memory | null>(null);
type Item = ToastT & { removed?: boolean; type: Kind; version: number; felt: Memory };
export interface ToasterProps {
  /** Vibrate the phone when a card arrives or its news changes. Android only: iPhone browsers cannot. */
  haptics?: boolean;
  ref?: Ref<HTMLElement>;
  toastOptions?: ToastOptions;
  invert?: boolean;
  hotkey?: string[];
  customAriaLabel?: string;
  dir?: 'ltr' | 'rtl' | 'auto';
  swipeDirections?: Side[];
  containerAriaLabel?: string;
  closeButtonPosition?: 'left' | 'right';
  closeOnHover?: boolean;
  direction?: 'top' | 'bottom';
  popover?: boolean;
  durations?: Partial<Record<Kind, number>>;

  id?: string;
  theme?: 'system' | 'light' | 'dark';
  position?: Position;
  duration?: number;
  closeButton?: boolean;
  visibleToasts?: number;
  richColors?: boolean;
  expand?: boolean;
  icons?: Partial<Record<Kind | 'close', ReactNode>>;
  style?: CSSProperties;
  className?: string;
  gap?: number;
  offset?: Insets;
  mobileOffset?: Insets;
  /** Show the realtime messages of the person who signed in. */
  realtime?: RealtimeOption;
  /** The default design for messages of the server and for cards that bring none. */
  appearance?: Appearance;
  /** What changes on a narrow screen. */
  mobile?: Pick<ToasterProps, 'position' | 'visibleToasts' | 'expand' | 'richColors' | 'closeButton' | 'duration'>;
  /** In pixels. 600 by default. */
  mobileBreakpoint?: number;
}
// The server and the first render of the browser see this one.
const empty: Item[] = [];
let items: Item[] = [],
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
const send =
  (type: Kind) =>
  (title: Content, opts: ToastOptions = {}, jsx?: ReactNode) => {
    const version = ++serial,
      id = opts.id ?? 'auto-' + version;
    // An update keeps its place and whatever it does not mention.
    const old = items.find((x) => x.id === id && !x.removed);
    const kept = !opts.replace && !old?.replace && old;
    const next = { ...kept, ...opts, id, title, type, version, jsx, felt: old?.felt ?? {} };
    pending.delete(id);
    history.delete(id);
    history.set(id, { id, type, title: scalar(title), description: scalar(next.description) });
    if (history.size > 100) history.delete(history.keys().next().value ?? id);
    publish(old ? items.map((x) => (x === old ? next : x)) : [next, ...items.filter((x) => x.id !== id)].slice(0, 64));
    observe(type, id);
    return id;
  };
function expire(item: Item, by?: 'time' | 'button') {
  if (item.removed || !items.includes(item)) return;
  const leaving = { ...item, removed: true };
  publish(items.map((x) => (x === item ? leaving : x)));
  const remove = () => {
    if (items.includes(leaving)) publish(items.filter((x) => x !== leaving));
  };
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) remove();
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
  const id = opts.id ?? 'auto-' + ++serial;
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
    const { message: title, ...extra } =
      typeof result === 'object' && 'message' in result ? result : { message: result };
    send(kind)(title, { ...opts, description: detail, ...extra, id });
  }
  const task = (async () => {
    try {
      let value: T;
      try {
        value = await (typeof operation === 'function' ? operation() : operation);
      } catch (reason) {
        await finish('error', error, reason);
        throw reason;
      }
      if (isValidElement(value)) await finish('success', value, value);
      else if (value instanceof Error) await finish('error', error, value);
      else if (value && typeof value === 'object' && 'ok' in value && !value.ok && 'status' in value)
        await finish('error', error, 'HTTP error! status: ' + value.status);
      else await finish('success', success, value);
      return value;
    } catch (reason) {
      abort();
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
    const id = opts.id ?? 'auto-' + ++serial;
    return send('message')(undefined, { ...opts, id }, render(id));
  },
  /** Show a card, or update the one with its id. Its code loads the first time. Rejects when the card is not valid. */
  async send(card: MessageInput | NotificationJSON, options?: { onClose?: () => void }): Promise<ID> {
    const id: ID = card.id ?? 'auto-' + ++serial;
    const turn = {};
    pending.set(id, turn);
    let failure: unknown;
    const cards = await loadCards().catch((error) => {
      failure = error;
    });
    if (pending.get(id) !== turn) return id;
    if (cards) return cards.sendCard(card, options);
    if (!('title' in card)) throw failure;
    return send(card.type)(card.title, { id, description: card.description });
  },
  getHistory: () => Array.from(history.values(), (entry) => ({ ...entry })),
  promise,
  getToasts: () => items.filter((x) => !x.removed),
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
export function useSonner() {
  return {
    toasts: useSyncExternalStore(
      subscribe,
      () => items,
      () => empty,
    ),
  };
}
const icons = {
  message: null,
  success: '✓',
  error: '×',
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
// The names of our own entrances. Other animations on a card belong to the application.
const entrance = /^(ssr-|transform$|opacity$)/;
type Running = Animation & Partial<CSSAnimation & CSSTransition>;
const interactive = 'button,a,input,textarea,select,summary,[contenteditable]';
function Notice({
  item,
  options,
  index,
  theme,
  waiting,
}: {
  index: number;
  waiting: boolean;
  item: Item;
  options: ToasterProps;
  theme: string | undefined;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const resume = useRef<(() => void) | undefined>(undefined);
  function reset(node: HTMLElement) {
    drag.current = null;
    node.style.translate = '';
  }
  const defaults = options.toastOptions;
  const data = { ...defaults, ...item };
  const names = { ...defaults?.classNames, ...item.classNames };
  const dismissible = item.dismissible !== false;
  const swipe = options.swipeDirections;
  const vertical = swipe?.some((side) => side === 'top' || side === 'bottom');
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
        className={cancel ? names.cancelButton : names.actionButton}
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
    if (data.haptics ?? options.haptics) buzz(item.type);
  }, [cue, item.felt]);
  const ms = item.duration ?? defaults?.duration ?? options.durations?.[item.type] ?? options.duration ?? 4000;
  useEffect(() => {
    const node = ref.current;
    if (item.removed || waiting || !node || !Number.isFinite(ms) || item.type === 'loading') return;
    // Reading one card holds the whole stack, so its neighbours do not leave or move meanwhile.
    const stack = node.parentElement ?? node;
    let hover = stack.matches(':hover') && matchMedia('(hover:hover)').matches,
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
      if (
        document.hidden ||
        node?.matches(':focus-within') ||
        // The hotkey moves the focus to the list itself.
        stack.matches(':focus-visible') ||
        stack.querySelector('li:not([inert]) :focus-visible') ||
        hover ||
        pressed
      )
        return;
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
    const enter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        hover = true;
        stop();
      }
    };
    const leave = () => {
      hover = false;
      sync();
    };
    const down = () => {
      pressed = true;
      stop();
    };
    const up = () => {
      if (pressed) {
        pressed = false;
        sync();
      }
    };
    stack.addEventListener('pointerenter', enter, { signal });
    stack.addEventListener('pointerleave', leave, { signal });
    node.addEventListener('pointerdown', down, { signal });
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
  useEffect(() => resume.current?.());
  const icon =
    item.icon === undefined
      ? options.icons && item.type in options.icons
        ? options.icons[item.type]
        : icons[item.type]
      : item.icon;
  return (
    <li
      ref={ref}
      data-sonner-toast=""
      data-styled={!(item.jsx || data.unstyled)}
      data-sonner-theme={theme}
      data-testid={item.testId}
      data-invert={data.invert ?? options.invert}
      data-back={index > 0}
      data-removed={!!item.removed}
      data-waiting={waiting || undefined}
      inert={waiting || !!item.removed}
      onPointerDown={(e) => {
        if (
          !dismissible ||
          swipe?.length === 0 ||
          e.pointerType === 'mouse' ||
          !e.isPrimary ||
          !(e.target instanceof Element) ||
          e.target.closest(interactive) ||
          !e.currentTarget.contains(e.target)
        )
          return;
        drag.current = { x: e.clientX, y: e.clientY };
        e.target.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current) {
          const x = e.clientX - drag.current.x,
            y = e.clientY - drag.current.y;
          e.currentTarget.style.translate = vertical && Math.abs(y) > Math.abs(x) ? '0 ' + y + 'px' : x + 'px';
        }
      }}
      onPointerUp={(e) => {
        const start = drag.current;
        reset(e.currentTarget);
        if (start) {
          const x = e.clientX - start.x,
            y = e.clientY - start.y;
          const horizontal = Math.abs(x) > Math.abs(y);
          const side = horizontal ? (x < 0 ? 'left' : 'right') : y < 0 ? 'top' : 'bottom';
          if ((swipe ? swipe.includes(side) : horizontal) && Math.max(Math.abs(x), Math.abs(y)) > 70) {
            if (horizontal) e.currentTarget.style.translate = x < 0 ? '-120%' : '120%';
            expire(item);
          }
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
        names.toast,
        names[item.type === 'message' ? 'default' : item.type],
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
        if (dismissible && e.key === 'Escape' && !e.defaultPrevented && e.currentTarget.contains(e.target as Node))
          expire(item);
      }}
    >
      <Felt value={item.felt}>
        {item.jsx ?? (
          <>
            {icon != null && icon !== false && (
              <span
                key={item.type}
                data-icon=""
                aria-hidden="true"
                className={classes(names.icon, item.type === 'loading' ? names.loader : undefined)}
              >
                {icon}
              </span>
            )}
            <div data-content="" className={names.content}>
              <div data-title="" className={names.title}>
                {renderContent(item.title)}
              </div>
              {item.description != null && (
                <div data-description="" className={classes(names.description, data.descriptionClassName)}>
                  {renderContent(item.description)}
                </div>
              )}
            </div>
            {button('cancel')}
            {button('action')}
            {dismissible && (data.closeButton ?? options.closeButton) && (
              <button
                type="button"
                data-close-button=""
                className={names.closeButton}
                aria-label={data.closeButtonAriaLabel ?? 'Dismiss notification'}
                onClick={() => expire(item)}
              >
                {options.icons?.close ?? '×'}
              </button>
            )}
          </>
        )}
      </Felt>
    </li>
  );
}
// A modal can make every sibling of its portal inert, including a global live region.
const dialogs = 'dialog[open],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]';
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
  if (next === modal) return;
  modal = next;
  // CSS alone can close it. Its box then goes away without a DOM change.
  size?.disconnect();
  if (next) {
    size = new ResizeObserver(scan);
    size.observe(next);
  }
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
function useModalHost(scoped: boolean) {
  const anchor = useRef<HTMLSpanElement>(null);
  // True when the open dialog already holds this viewport.
  const [host, setHost] = useState<Element | boolean>(false);
  useEffect(() => {
    if (scoped) return;
    const update = () => setHost(modal?.contains(anchor.current) || modal || false);
    const stop = watch(update);
    update();
    return stop;
  }, [scoped]);
  return { anchor, held: !scoped && host };
}

/** False on the server, before the first effect and without a query. */
function useMedia(query: string | false) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    if (!query) return;
    const media = matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => {
      media.removeEventListener('change', update);
      setMatches(false);
    };
  }, [query]);
  return matches;
}
export function Toaster({ realtime, appearance, mobile, mobileBreakpoint = 600, ...rest }: ToasterProps) {
  const compact = useMedia(!!mobile && '(max-width: ' + mobileBreakpoint + 'px)');
  const props = { ...rest, ...(compact && mobile) };
  // A receiver of the same commit runs after this and finds them.
  useLayoutEffect(() => {
    if (appearance) loadCards().catch(() => {});
    return setDefaults(props.id, { ...props, appearance });
  });
  useRealtime(realtime);
  const { anchor, held } = useModalHost(props.id !== undefined);
  const host = held === true ? false : held;
  const { toasts } = useSonner();
  const position = props.position ?? 'bottom-right';
  const edge = (offset: Insets | undefined, fallback: number, side: string) => {
    const value = typeof offset === 'object' ? (offset[side as Side] ?? fallback) : (offset ?? fallback);
    return typeof value === 'number' ? value + 'px' : value;
  };
  const dark = useMedia(props.theme === 'system' && '(prefers-color-scheme: dark)');
  // A dialog can transform, animate or clip what it holds. The top layer keeps the place of the viewport.
  const lifted = props.popover || held;
  const placed = useRef(host);
  const moved = placed.current !== host;
  useEffect(() => {
    placed.current = host;
  }, [host]);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const id = props.id;
    mounts.set(id, (mounts.get(id) ?? 0) + 1);
    return () => {
      const count = (mounts.get(id) ?? 1) - 1;
      if (count) {
        mounts.set(id, count);
        return;
      }
      mounts.delete(id);
      const cutoff = serial;
      queueMicrotask(() => {
        if (!mounts.has(id)) publish(items.filter((x) => x.toasterId !== id || x.version > cutoff));
      });
    };
  }, [props.id]);
  useEffect(() => {
    const keys = props.hotkey ?? ['altKey', 'KeyT'];
    if (!keys.length) return;
    const focus = (e: KeyboardEvent) => {
      if (
        !e.defaultPrevented &&
        list.current?.childElementCount &&
        keys.every((k) => e.code === k || e.key === k || Reflect.get(e, k) === true)
      ) {
        e.preventDefault();
        list.current.focus();
      }
    };
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, [props.hotkey]);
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
  const scoped = toasts.filter((item) => item.toasterId === props.id);
  const places = new Map(scoped.map((item) => [item, item.place?.()]));
  const where = (item: Item) => places.get(item)?.position ?? item.position ?? position;
  const positions = new Set([position, ...scoped.map(where)]);
  const view = Array.from(positions, (place) => {
    const [y = 'bottom', x = 'right'] = place.split('-');
    let depth = 0;
    const placed = scoped.filter((item) => where(item) === place);
    const visible = placed.filter((item, i) => i < Math.max(1, places.get(item)?.limit ?? props.visibleToasts ?? 3));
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
            for (const card of el.children as HTMLCollectionOf<HTMLElement>) {
              if (card.inert) continue;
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
              if (item.felt.card) item.felt.card.shown = undefined;
            }
          // Following a dialog mounts every card again. Its entrance goes on from where it was.
          const now = performance.now();
          drawn.forEach((item, i) => {
            item.felt.shown ??= now;
            if (!moved) return;
            for (const a of (el.children[i]?.getAnimations() ?? []) as Running[])
              if (entrance.test(a.id || a.animationName || a.transitionProperty || ''))
                a.currentTime = now - item.felt.shown;
          });
          const observer = new ResizeObserver(() => layout(true));
          for (const card of el.children) observer.observe(card);
          return () => {
            observer.disconnect();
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
        data-close={props.closeOnHover === false ? 'always' : 'hover'}
        data-toaster-id={props.id}
        aria-label={props.customAriaLabel ?? props.containerAriaLabel ?? 'Notifications'}
        aria-live="polite"
        aria-relevant="additions text"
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
                '--mobile-y': edge(props.mobileOffset, 14, y),
                '--offset': edge(props.offset, 24, x),
                '--mobile': edge(props.mobileOffset, 14, x),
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
            key={typeof item.id + ':' + item.id}
            item={item}
            options={props}
            theme={places.get(item)?.theme}
          />
        ))}
      </ol>
    );
  });
  return (
    <>
      <style href="sonner-ssr-2.2" precedence="low" ref={(el) => adopt(el, css)}>
        {css}
      </style>
      <span hidden ref={anchor} />
      {host ? createPortal(view, host) : view}
    </>
  );
}
