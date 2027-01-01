'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { adopt } from './adopt.js';
import type { Flash } from './core.js';
import { isFlash } from './core.js';
import { cardIdPattern } from './rule-tags.js';
import { progressTick, stale } from './history.js';
import { kept, watchLogout } from './disconnect.js';
import { say, type Labels } from './labels.js';
import { loadCards, type Appearance } from './card-loader.js';
import type { Frame } from './flow.js';
import { toast } from './renderer.js';
const css = `.ssr-center{font:14px system-ui;max-width:360px;padding:12px;border:1px solid #8884;border-radius:14px;max-height:420px;overflow:auto}
.ssr-center summary{min-height:24px;box-sizing:border-box;font-weight:600;cursor:pointer;padding:3px 0}
.ssr-center button,.ssr-center select{border:none;cursor:pointer;background:transparent;color:inherit;text-align:left;padding:9px;border-radius:8px}
.ssr-center option{background:Canvas;color:CanvasText}
.ssr-center button:hover{background:#8882}
.ssr-center>button,.ssr-center small{display:block;width:100%}
.ssr-center small{opacity:.75;margin-top:4px}`;
/** Realtime messages change. Their sequence tells which one is the latest. */
type Entry = { event: Flash; read: boolean; seq?: number; sentAt?: number; active?: boolean };
type Props = {
  /** Keep the list in this tab, under this name. Use another one for each account. */
  storageKey?: string;
  /** The design of a message that is shown again. */
  appearance?: Appearance;
  limit?: number;
  labels?: Labels;
};
// Cards may use joined emoji in their IDs. Keep the stricter Flash rules for plain messages.
const cardId = new RegExp(cardIdPattern);
const cardEntry = (event?: Flash) =>
  typeof event?.id === 'string' &&
  event.id.length <= 128 &&
  [...event.id].length <= 64 &&
  cardId.test(event.id) &&
  isFlash({ ...event, id: 'card' }, event.issuedAt);
const listable = (event?: Flash) => isFlash(event, event?.issuedAt) || cardEntry(event);
function merge(entries: Entry[], entry: Entry) {
  const old = entries.find((x) => x.event.id === entry.event.id);
  if (old && entry.seq !== undefined && old.seq !== undefined) {
    if (stale(old, entry.seq, entry.sentAt)) return entries;
    if (old.active && entry.active && progressTick(old.seq, entry.seq, old.event.title, entry.event.title))
      return entries.map((x) => (x === old ? { ...entry, read: old.read } : x));
  }
  return [entry, ...entries.filter((x) => x !== old)];
}
function replay({ type, title, description }: Flash, valid: () => boolean, appearance?: Appearance) {
  const message = { type, title, ...(description && { description }), ...(appearance && { appearance }) };
  // Not toast.send, which would add it to the list again.
  loadCards().then(
    ({ showCard }) => {
      if (valid()) showCard(message);
    },
    () => {
      if (valid()) toast[type](title, { description });
    },
  );
}
export function NotificationCenter(props: Props) {
  return <History key={props.storageKey} {...props} />;
}
function History({ storageKey, appearance, limit = 40, labels }: Props) {
  const [entries, set] = useState<Entry[]>([]);
  const [ready, readySet] = useState(false);
  const [filter, filterSet] = useState('all');
  const max = Math.min(100, Math.max(1, limit));
  // Invalidate both replay and pending frames on Clear, sign-out or a different history.
  const revision = useRef(0);
  const [pending] = useState(() => new Map<string, Frame>());
  const clear = useCallback(() => {
    revision.current++;
    pending.clear();
    set([]);
  }, [pending]);
  const key = storageKey ? kept + storageKey : null;
  // Resizing a view must not cancel a pending import or replay a saved snapshot.
  const capacity = useRef(max);
  useLayoutEffect(() => {
    capacity.current = max;
    set((list) => (list.length > max ? list.slice(0, max) : list));
  }, [max]);
  useEffect(() => {
    if (key)
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? '[]');
        if (Array.isArray(saved))
          set(saved.filter((x) => typeof x?.read === 'boolean' && listable(x.event)).slice(0, capacity.current));
      } catch {}
    readySet(true);
    function add(event: Flash, frame?: Partial<Entry>) {
      if (listable(event)) set((prev) => merge(prev, { ...frame, event, read: false }).slice(0, capacity.current));
    }
    // A removal or a new local delivery can arrive before asFlash is available.
    const deliver = (e: Event) => {
      const event = (e as CustomEvent<Flash>).detail;
      if (event) pending.delete(event.id);
      add(event);
    };
    const receive = (e: Event) => {
      const frame = (e as CustomEvent<Frame>).detail;
      const { id, notification, seq, sentAt, done } = frame;
      const previous = pending.get(id);
      if (previous && stale(previous, seq, sentAt)) return;
      if (!notification) {
        // Dismissing live work retires its progress. A completed result stays in history.
        if (!previous?.done) pending.delete(id);
        set((prev) => prev.filter((x) => x.event.id !== id || !x.active || stale(x, seq, sentAt)));
        return;
      }
      pending.set(id, frame);
      loadCards()
        .then(({ asFlash }) => {
          if (pending.get(id) === frame) add(asFlash(notification, id), { seq, sentAt, active: !done });
        })
        .catch(() => {})
        .finally(() => {
          if (pending.get(id) === frame) pending.delete(id);
        });
    };
    const unwatch = watchLogout(() => {
      filterSet('all');
      clear();
    });
    window.addEventListener('sonner-ssr:delivered', deliver);
    window.addEventListener('sonner-ssr:frame', receive);
    return () => {
      revision.current++;
      pending.clear();
      unwatch();
      window.removeEventListener('sonner-ssr:delivered', deliver);
      window.removeEventListener('sonner-ssr:frame', receive);
    };
  }, [key, clear, pending]);
  useEffect(() => {
    if (key && ready)
      try {
        sessionStorage.setItem(key, JSON.stringify(entries));
      } catch {}
  }, [key, ready, entries]);
  // An item can leave the list while it has the focus. The next one takes it.
  const box = useRef<HTMLDetailsElement>(null);
  const place = useRef(-1);
  const items = () => Array.from(box.current?.querySelectorAll<HTMLElement>(':scope>button') ?? []);
  useLayoutEffect(() => {
    if (place.current < 0 || box.current?.matches(':focus-within')) return;
    const left = items();
    (left[Math.min(place.current, left.length - 1)] ?? box.current?.querySelector('select'))?.focus();
  });
  const unread = entries.filter((x) => !x.read).length;
  return (
    <details
      className="ssr-center"
      ref={box}
      onFocus={(e) => {
        place.current = items().indexOf(e.target);
      }}
      onBlur={() => {
        place.current = -1;
      }}
    >
      <style href="sonner-ssr-center" precedence="low" ref={(el) => adopt(el, css)}>
        {css}
      </style>
      <summary>
        {say(labels, 'Notifications')} <span aria-live="polite">{unread}</span>
      </summary>
      <div>
        <select
          aria-label={say(labels, 'Filter notifications')}
          value={filter}
          onChange={(e) => filterSet(e.target.value)}
        >
          {['all', 'unread', 'success', 'info', 'warning', 'error'].map((v) => (
            <option key={v} value={v}>
              {say(labels, v)}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => set((prev) => prev.map((x) => ({ ...x, read: true })))}>
          {say(labels, 'Mark all read')}
        </button>
        <button type="button" onClick={clear}>
          {say(labels, 'Clear')}
        </button>
      </div>
      {entries
        .filter((x) => filter === 'all' || (filter === 'unread' ? !x.read : x.event.type === filter))
        .map(({ event, read }) => (
          <button
            type="button"
            key={event.id}
            onClick={() => {
              set((prev) => prev.map((x) => (x.event.id === event.id ? { ...x, read: true } : x)));
              const before = revision.current;
              replay(event, () => before === revision.current, appearance);
            }}
          >
            {!read && '● '}
            {event.title}
            <small>{event.description}</small>
          </button>
        ))}
    </details>
  );
}
