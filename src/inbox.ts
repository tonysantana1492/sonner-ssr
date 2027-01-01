import { progressTick, stale } from './history.js';
import { forget as removeStored, keptInbox, keptRows, watchLogout } from './disconnect.js';
import { checkInbox, defaultInbox, type InboxSettings } from './agent.js';
import { parseFrame } from './flow.js';
import { notificationTitle } from './json.js';
import { el, panel, button, type Skin } from './panel.js';
import { say, type Label, type Labels } from './labels.js';
export interface InboxItem {
  id: string;
  title: string;
  app: string;
  sender: string;
  category: string;
  read: boolean;
  time: number;
  active: boolean;
  seq: number;
  /** When the server sent it. A new run of the same task starts its sequence again. */
  sentAt?: number;
}
export type InboxOptions = Skin & {
  scope: string;
  labels?: Labels;
  onOpen?: (item: InboxItem) => void;
  onError?: (error: unknown) => void;
};
type Notice = Pick<InboxItem, 'id' | 'title'> & Partial<Omit<InboxItem, 'id' | 'title' | 'read' | 'time'>>;
export function notifyInbox(item: Notice, scope: string) {
  window.dispatchEvent(new CustomEvent('sonner-ssr:inbox', { detail: { item, scope } }));
}
// Each message has its own storage key. Two tabs adding different IDs never
// write the same value, even when the browser delays cross-process storage events.
const prefixFor = (scope: string) => keptRows + JSON.stringify(scope) + ':';
export function clearInbox(scope: string) {
  let error: unknown;
  try {
    const prefix = prefixFor(scope);
    error = removeStored(localStorage, keptInbox + scope);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(prefix)) error = removeStored(localStorage, key) ?? error;
    }
  } catch (cause) {
    error = cause;
  }
  window.dispatchEvent(new CustomEvent('sonner-ssr:clear', { detail: scope }));
  if (error) window.dispatchEvent(new CustomEvent('sonner-ssr:clear-error', { detail: { scope, error } }));
}
function valid(x: InboxItem) {
  return (
    x &&
    [x.title, x.app, x.sender, x.category, x.id].every((s) => typeof s === 'string' && s.length <= 512) &&
    !!x.id &&
    typeof x.read === 'boolean' &&
    typeof x.active === 'boolean' &&
    Number.isSafeInteger(x.time) &&
    Number.isSafeInteger(x.seq) &&
    (x.sentAt === undefined || Number.isSafeInteger(x.sentAt))
  );
}
export function mountInbox(host: HTMLElement, settings: InboxSettings = defaultInbox, options: InboxOptions) {
  const config = checkInbox(settings);
  const { scope, onOpen, onError, labels } = options;
  const word = (text: Label) => say(labels, text);
  if (!scope) throw TypeError('Provide an account scope');
  const legacy = keptInbox + scope;
  const prefix = prefixFor(scope);
  const key = (id: string) => prefix + id;
  const stored = new Map<string, string>();
  // Keep the old order for equal timestamps without exposing a storage field in onOpen.
  const positions = new Map<string, number>();
  function encode(item: InboxItem) {
    const position = positions.get(item.id);
    return JSON.stringify(position === undefined ? item : { ...item, position });
  }
  const box = panel(
    host,
    options,
    `
 header,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header h3{flex:1}header span{padding:2px 8px;border-radius:20px;background:var(--wash);color:var(--tint)}
 nav{margin-top:8px}nav button,header button{font-size:12px}button[aria-pressed=true]{background:var(--wash)}
 .list{max-height:350px;overflow:auto;margin-top:8px}article{display:flex;align-items:center;border-top:1px solid var(--line);gap:6px}article button:first-child{flex:1;text-align:left;color:inherit;font-weight:500}article button:last-child{padding:10px}small{display:block;font-weight:400}h4{margin:12px 0 4px;font-size:12px;color:var(--muted)}p{padding:14px 0}
 `,
  );
  let items: InboxItem[] = [],
    filter = 'All';
  // A job can end while no page is open, and its last update does not come again.
  const heard = new Set<string>();
  const working = (item: InboxItem) => item.active && (!item.seq || heard.has(item.id));
  const head = el('header'),
    badge = el('span'),
    search = el('input'),
    nav = el('nav'),
    list = el('div', '', 'list');
  badge.setAttribute('aria-live', 'polite');
  search.type = 'search';
  search.placeholder = word('Search notifications');
  search.setAttribute('aria-label', search.placeholder);
  head.append(
    el('h3', config.title),
    badge,
    button(word('Mark all read'), () => {
      change((list) => list.map((i) => ({ ...i, read: true })));
    }),
  );
  const tabs = (['All', 'Unread', 'Active'] as const).map((name) => {
    const tab = button(word(name), () => {
      filter = name;
      draw();
    });
    nav.append(tab);
    return { name, tab };
  });
  nav.append(
    button(word('Clear'), () => {
      // A failed migration can leave both a legacy snapshot and individual rows.
      if (config.persist) clearInbox(scope);
      else change(() => []);
    }),
  );
  box.append(head, search, nav, list);
  type Row = { row: HTMLElement; title: Text; details: HTMLElement; toggle: HTMLButtonElement };
  // Each item keeps its elements. A press or the focus on one does not end because the list changed meanwhile.
  const rows = new Map<string, Row>();
  function rowOf({ id }: InboxItem) {
    const known = rows.get(id);
    if (known) return known;
    const row = el('article'),
      title = new Text(),
      details = el('small'),
      now = () => items.find((i) => i.id === id);
    const open = button('', () => {
      mark(id, true);
      const item = now();
      if (item?.read) onOpen?.({ ...item });
    });
    const toggle = button('', () => mark(id, !now()?.read));
    open.append(title, details);
    row.append(open, toggle);
    const made = { row, title, details, toggle };
    rows.set(id, made);
    return made;
  }
  function write(node: Node, text: string) {
    if (node.textContent !== text) node.textContent = text;
  }
  function draw() {
    const retained = new Set(items.map((item) => item.id));
    for (const id of heard) if (!retained.has(id)) heard.delete(id);
    write(badge, String(items.filter((i) => !i.read).length));
    for (const { name, tab } of tabs) tab.setAttribute('aria-pressed', String(name === filter));
    const { activeElement: from } = list.getRootNode() as Document | ShadowRoot;
    const at = Array.from(list.querySelectorAll('button')).indexOf(from as HTMLButtonElement);
    const groups = new Map<string, InboxItem[]>();
    for (const item of items) {
      if (
        (filter === 'Unread' && item.read) ||
        (filter === 'Active' && !working(item)) ||
        ![item.title, item.sender, item.category, item.app].join(' ').toLowerCase().includes(search.value.toLowerCase())
      )
        continue;
      const group = config.groupBy === 'none' ? '' : item[config.groupBy];
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)?.push(item);
    }
    const next: HTMLElement[] = [];
    if (!groups.size) next.push(el('p', word(items.length ? 'No matches' : 'No notifications yet')));
    for (const [group, entries] of groups) {
      if (group) next.push(el('h4', group));
      for (const item of entries) {
        const { row, title, details, toggle } = rowOf(item);
        write(title, item.title);
        write(
          details,
          [
            item.sender,
            item.app,
            working(item) ? word('In progress') : '',
            new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          ]
            .filter(Boolean)
            .join(' · '),
        );
        write(toggle, item.read ? '○' : '●');
        toggle.setAttribute('aria-label', word(item.read ? 'Mark unread' : 'Mark read') + ' ' + item.title);
        next.push(row);
      }
    }
    for (const [i, node] of next.entries()) {
      const old = list.children[i];
      // A heading has no state, so one with the same words serves.
      if (old !== node && !(old?.matches('h4,p') && old.isEqualNode(node))) list.insertBefore(node, old ?? null);
    }
    while (list.childElementCount > next.length) list.lastElementChild?.remove();
    for (const id of rows.keys()) if (!retained.has(id)) rows.delete(id);
    // An item can leave the list, or move in it, while it has the focus.
    if (at >= 0 && !list.contains((list.getRootNode() as Document | ShadowRoot).activeElement)) {
      const buttons = list.querySelectorAll('button');
      const same = from?.isConnected ? (from as HTMLElement) : undefined;
      (same ?? buttons[Math.min(at, buttons.length - 1)] ?? search).focus({ preventScroll: true });
    }
  }
  // An edit in another tab can race with the one-second progress write. Keep the
  // newer payload, but accept a read edit for an earlier tick of the same run.
  function tick(old: InboxItem, next: InboxItem) {
    return old.active && next.active && progressTick(old.seq, next.seq, old.title, next.title);
  }
  function load(shared = false, changes?: Set<string>) {
    const known = new Map(items.map((item) => [item.id, item]));
    if (config.persist)
      try {
        const next = changes ? items.filter((item) => !changes.has(key(item.id))) : [];
        if (!changes) {
          stored.clear();
          positions.clear();
        }
        for (const name of changes ?? Object.keys(localStorage)) {
          if (!name.startsWith(prefix)) continue;
          const id = name.slice(prefix.length);
          const raw = localStorage.getItem(name);
          stored.delete(id);
          positions.delete(id);
          if (!raw) continue;
          try {
            const { position, ...row } = JSON.parse(raw);
            if (!valid(row) || row.id !== id) continue;
            if (Number.isSafeInteger(position) && position >= 0) positions.set(id, position);
            next.push(row);
            stored.set(row.id, raw);
          } catch (e) {
            onError?.(e);
          }
        }
        // Import only missing rows. A malformed snapshot must not hide newer messages.
        const prior = changes ? null : localStorage.getItem(legacy);
        if (prior !== null) {
          try {
            const list = JSON.parse(prior);
            if (Array.isArray(list)) {
              const missing: InboxItem[] = [];
              for (const [index, item] of list.filter(valid).slice(0, config.limit).entries()) {
                if (stored.has(item.id) || positions.has(item.id)) continue;
                positions.set(item.id, index);
                missing.push(item);
              }
              next.push(...missing);
              for (const item of missing) {
                const raw = encode(item);
                localStorage.setItem(key(item.id), raw);
                stored.set(item.id, raw);
              }
            }
            localStorage.removeItem(legacy);
          } catch (e) {
            onError?.(e);
          }
        }
        // Concurrent tabs may share a timestamp. Use a stable tie-breaker for eviction.
        next.sort(
          (a, b) =>
            b.time - a.time || (positions.get(a.id) ?? -1) - (positions.get(b.id) ?? -1) || (a.id < b.id ? -1 : 1),
        );
        items = next.slice(0, config.limit);
        for (const item of next.slice(config.limit)) drop(item.id);
      } catch (e) {
        onError?.(e);
      }
    // Read marks are not proof of activity. A new run can reuse both id and sequence.
    if (shared) {
      let repair = false;
      items = items.map((item) => {
        const previous = known.get(item.id);
        if (!previous || !stale(previous, item.seq, item.sentAt)) heard.add(item.id);
        else if (item.seq && previous.seq && !stale(item, previous.seq, previous.sentAt)) {
          // The stored list still decides membership. Never resurrect a cleared item.
          repair = true;
          return tick(item, previous) ? { ...previous, read: item.read } : previous;
        }
        return item;
      });
      if (repair) store();
    }
    draw();
  }
  let timer: number | undefined;
  function defer() {
    if (config.persist) timer ??= window.setTimeout(() => store(), 1000);
  }
  function drop(id: string) {
    if (localStorage.getItem(key(id)) === stored.get(id)) localStorage.removeItem(key(id));
    stored.delete(id);
    positions.delete(id);
  }
  function store(incoming?: string) {
    clearTimeout(timer);
    timer = undefined;
    if (!config.persist) return;
    try {
      const retained = new Set(items.map((item) => item.id));
      for (const id of stored.keys()) if (!retained.has(id)) drop(id);
      for (const item of items) {
        const raw = encode(item);
        const before = stored.get(item.id);
        if (raw === before) continue;
        // Only a new delivery may replace a remote revision. A read edit or
        // a progress flush can run before the other window's storage event.
        if (item.id !== incoming && localStorage.getItem(key(item.id)) !== (before ?? null)) continue;
        localStorage.setItem(key(item.id), raw);
        stored.set(item.id, raw);
      }
    } catch (e) {
      onError?.(e);
    }
  }
  function save(incoming?: string) {
    store(incoming);
    draw();
  }
  // Another Inbox of this account on the page does the same with its own list.
  function change(edit: (list: InboxItem[]) => InboxItem[]) {
    window.dispatchEvent(new CustomEvent('sonner-ssr:inbox-edit', { detail: { scope, edit } }));
  }
  function mark(id: string, read: boolean) {
    change((list) => list.map((i) => (i.id === id ? { ...i, read } : i)));
  }
  // Another view can finish and close before its storage event. Check the
  // persisted row for both replacements and removals. An error handler can
  // synchronously clear the inbox, unmount it or sign out during this read.
  let generation = 0;
  function reconcile(id: string, incoming?: InboxItem) {
    if (!config.persist) return true;
    const current = generation;
    const name = key(id);
    try {
      const raw = localStorage.getItem(name);
      if (raw !== (stored.get(id) ?? null)) {
        const removed = raw === null && items.find((item) => item.id === id);
        load(true, new Set([name]));
        // A progress tick is an edit to the row just cleared. Only a fresh
        // delivery (a new state, result or restart) may create a row again.
        if (removed && incoming && (tick(removed, incoming) || stale(removed, incoming.seq, incoming.sentAt)))
          return false;
      }
    } catch (error) {
      onError?.(error);
    }
    return current === generation && !controller.signal.aborted;
  }
  function add(x: Notice, event: Event) {
    const entry = {
      id: x.id,
      title: x.title,
      app: x.app ?? '',
      sender: x.sender ?? '',
      category: x.category ?? 'Updates',
      // Multiple views on the page must persist the same revision for one dispatch.
      time: Math.max(Math.floor(performance.timeOrigin + event.timeStamp), (items[0]?.time ?? 0) + 1),
      active: x.active ?? false,
      seq: x.seq ?? 0,
      ...(x.sentAt !== undefined && { sentAt: x.sentAt }),
      read: false,
    };
    if (!valid(entry)) return;
    if (entry.seq > 0 && !reconcile(entry.id, entry)) return;
    const old = items.find((i) => i.id === entry.id);
    const first = !heard.has(entry.id);
    if (old && entry.seq > 0 && stale(old, entry.seq, entry.sentAt)) {
      // Only an exact replay confirms that a restored task is still active.
      if (first && old.seq === entry.seq && old.sentAt === entry.sentAt) {
        heard.add(entry.id);
        draw();
      }
      return;
    }
    heard.add(entry.id);
    // A progress tick is not news. It keeps the place and the read mark, and is stored at most once a second.
    if (old && tick(old, entry)) {
      // A partial tick keeps omitted metadata, but an explicit change must reach search and grouping.
      entry.sender = x.sender ?? old.sender;
      entry.app = x.app ?? old.app;
      entry.category = x.category ?? old.category;
      const changed =
        old.title !== entry.title ||
        old.app !== entry.app ||
        old.sender !== entry.sender ||
        old.category !== entry.category;
      old.title = entry.title;
      old.sender = entry.sender;
      old.app = entry.app;
      old.category = entry.category;
      old.seq = entry.seq;
      if (entry.sentAt !== undefined) old.sentAt = entry.sentAt;
      if (changed || first) draw();
      defer();
      return;
    }
    positions.delete(entry.id);
    items = [entry, ...items.filter((i) => i.id !== entry.id)].slice(0, config.limit);
    save(entry.id);
  }
  const controller = new AbortController();
  function listen<T = unknown>(name: string, fn: (detail: T, event: Event) => void) {
    window.addEventListener(name, (e) => fn((e as CustomEvent).detail, e), { signal: controller.signal });
  }
  listen<{ scope: string; item: Notice }>('sonner-ssr:inbox', (d, event) => {
    if (d?.scope === scope) add(d.item, event);
  });
  listen<{ scope: string; edit: (list: InboxItem[]) => InboxItem[] }>('sonner-ssr:inbox-edit', (d) => {
    if (d?.scope !== scope) return;
    const edited = d.edit(items);
    // Reconcile only rows involved in the click. A new result with the same
    // ID stays unread. A later progress tick can inherit the read mark.
    const changed = new Set<string>();
    if (config.persist) {
      try {
        for (const [index, item] of edited.entries()) {
          if (item.read !== items[index]?.read && localStorage.getItem(key(item.id)) !== (stored.get(item.id) ?? null))
            changed.add(key(item.id));
        }
      } catch (e) {
        onError?.(e);
      }
    }
    if (changed.size) {
      const earlier = new Map(edited.map((item) => [item.id, item]));
      load(true, changed);
      items = items.map((item) => {
        const old = earlier.get(item.id);
        return old && (!changed.has(key(item.id)) || tick(old, item)) ? { ...item, read: old.read } : item;
      });
    } else items = edited;
    save();
  });
  listen<{ id: string; title: string; type: string }>('sonner-ssr:delivered', (d, event) => {
    if (d?.title) add({ id: d.id, title: d.title, category: d.type }, event);
  });
  listen('sonner-ssr:frame', (d, event) => {
    const f = parseFrame(d);
    if (f.notification)
      add(
        {
          id: f.id,
          title: notificationTitle(f.notification),
          category: 'Live',
          active: !f.done,
          seq: f.seq,
          sentAt: f.sentAt,
        },
        event,
      );
    else {
      if (!reconcile(f.id)) return;
      const old = items.find((item) => item.id === f.id);
      if (!old?.seq || stale(old, f.seq, f.sentAt)) return;
      items = items.filter((i) => i.id !== f.id);
      save();
    }
  });
  // Read the latest value, not a possibly superseded event payload. Show the first
  // change immediately, then merge the rest of the burst in one render per frame.
  const dirty = new Set<string>();
  let batch: number | undefined;
  function cancelBatch() {
    clearTimeout(batch);
    batch = undefined;
    dirty.clear();
  }
  function synchronize() {
    if (dirty.size) {
      const changes = new Set(dirty);
      dirty.clear();
      load(true, changes);
    }
  }
  function forget() {
    generation++;
    cancelBatch();
    positions.clear();
    clearTimeout(timer);
    timer = undefined;
    items = [];
    stored.clear();
    heard.clear();
    draw();
  }
  listen('sonner-ssr:clear', (s) => {
    if (s === scope) forget();
  });
  listen<{ scope: string; error: unknown }>('sonner-ssr:clear-error', (d) => {
    if (d.scope !== scope || !config.persist) return;
    // A row that could not be removed must still be visible after Clear, just as on reload.
    load();
    onError?.(d.error);
  });
  // Also what is stored, which would return with the next page.
  const unwatch = watchLogout(() => {
    search.value = '';
    filter = 'All';
    forget();
  });
  // A reload can discard both the progress timer and the framework's cleanup.
  function flushProgress() {
    if (timer !== undefined) store();
  }
  window.addEventListener('pagehide', flushProgress, { signal: controller.signal });
  window.addEventListener(
    'storage',
    (e) => {
      if (!config.persist || (e.storageArea && e.storageArea !== localStorage)) return;
      if (!e.key || e.key === legacy) {
        cancelBatch();
        load(true);
      } else if (e.key.startsWith(prefix)) {
        dirty.add(e.key);
        if (batch !== undefined) return;
        batch = window.setTimeout(() => {
          batch = undefined;
          synchronize();
        }, 16);
        synchronize();
      }
    },
    { signal: controller.signal },
  );
  search.oninput = draw;
  load();
  return () => {
    unwatch();
    controller.abort();
    cancelBatch();
    flushProgress();
    box.remove();
  };
}
