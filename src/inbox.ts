import { keptInbox } from './disconnect.js';
import { checkInbox, defaultInbox, type InboxSettings } from './agent.js';
import { parseFrame } from './flow.js';
import { notificationTitle } from './json.js';
import { el, panel, button, type Skin } from './panel.js';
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
  onOpen?: (item: InboxItem) => void;
  onError?: (error: unknown) => void;
};
type Notice = Pick<InboxItem, 'id' | 'title'> & Partial<Omit<InboxItem, 'id' | 'title' | 'read' | 'time'>>;
export function notifyInbox(item: Notice, scope: string) {
  window.dispatchEvent(new CustomEvent('sonner-ssr:inbox', { detail: { item, scope } }));
}
export function clearInbox(scope: string) {
  try {
    localStorage.removeItem(keptInbox + scope);
  } catch {
    // Without storage there is nothing to remove. Signing out goes on.
  }
  window.dispatchEvent(new CustomEvent('sonner-ssr:clear', { detail: scope }));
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
  const { scope, onOpen, onError } = options;
  if (!scope) throw TypeError('Provide an account scope');
  const key = keptInbox + scope;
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
  search.placeholder = 'Search notifications';
  search.setAttribute('aria-label', search.placeholder);
  head.append(
    el('h3', config.title),
    badge,
    button('Mark all read', () => {
      change((list) => list.map((i) => ({ ...i, read: true })));
    }),
  );
  for (const name of ['All', 'Unread', 'Active'])
    nav.append(
      button(name, () => {
        filter = name;
        draw();
      }),
    );
  nav.append(
    button('Clear', () => {
      change(() => []);
    }),
  );
  box.append(head, search, nav, list);
  function draw() {
    badge.textContent = String(items.filter((i) => !i.read).length);
    for (const tab of nav.querySelectorAll('button'))
      if (tab.textContent !== 'Clear') tab.setAttribute('aria-pressed', String(tab.textContent === filter));
    // Drawing again removes the button that has the focus.
    const root = list.getRootNode() as Document | ShadowRoot;
    const from = root.activeElement as HTMLButtonElement;
    const at = Array.from(list.querySelectorAll('button')).indexOf(from);
    list.replaceChildren();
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
    if (!groups.size) list.append(el('p', items.length ? 'No matches' : 'No notifications yet'));
    for (const [group, entries] of groups) {
      if (group) list.append(el('h4', group));
      for (const item of entries) {
        const row = el('article'),
          open = button(item.title, () => {
            mark(item.id, true);
            onOpen?.({ ...item, read: true });
          });
        open.append(
          el(
            'small',
            [
              item.sender,
              item.app,
              working(item) ? 'In progress' : '',
              new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ]
              .filter(Boolean)
              .join(' · '),
          ),
        );
        const toggle = button(item.read ? '○' : '●', () => {
          mark(item.id, !item.read);
        });
        toggle.setAttribute('aria-label', (item.read ? 'Mark unread ' : 'Mark read ') + item.title);
        open.dataset.item = toggle.dataset.item = item.id;
        row.append(open, toggle);
        list.append(row);
      }
    }
    if (at >= 0) {
      const buttons = Array.from(list.querySelectorAll('button'));
      const same = buttons.filter((key) => key.dataset.item === from.dataset.item)[
        from.matches(':first-child') ? 0 : 1
      ];
      (same ?? buttons[Math.min(at, buttons.length - 1)] ?? search).focus();
    }
  }
  function load(shared = false) {
    const known = new Set(items.map((i) => i.id + i.seq));
    if (config.persist)
      try {
        const data = JSON.parse(localStorage.getItem(key) ?? '[]');
        items = Array.isArray(data) ? data.filter(valid).slice(0, config.limit) : [];
      } catch (e) {
        onError?.(e);
      }
    // Another tab hears what it changed.
    if (shared) for (const i of items) if (!known.has(i.id + i.seq)) heard.add(i.id);
    draw();
  }
  let timer: number | undefined;
  function store(leaving = false) {
    clearTimeout(timer);
    timer = undefined;
    if (config.persist)
      try {
        // Signing out may have erased the history already. Do not write it back.
        if (leaving && localStorage.getItem(key) === null) return;
        localStorage.setItem(key, JSON.stringify(items));
      } catch (e) {
        onError?.(e);
      }
  }
  function save() {
    store();
    draw();
  }
  // Another Inbox of this account on the page does the same with its own list.
  function change(edit: (list: InboxItem[]) => InboxItem[]) {
    window.dispatchEvent(new CustomEvent('sonner-ssr:inbox-edit', { detail: { scope, edit } }));
  }
  function mark(id: string, read: boolean) {
    change((list) => list.map((i) => (i.id === id ? { ...i, read } : i)));
  }
  function add(x: Notice) {
    const entry = {
      id: x.id,
      title: x.title,
      app: x.app ?? '',
      sender: x.sender ?? '',
      category: x.category ?? 'Updates',
      time: Date.now(),
      active: x.active ?? false,
      seq: x.seq ?? 0,
      ...(x.sentAt !== undefined && { sentAt: x.sentAt }),
      read: false,
    };
    const old = items.find((i) => i.id === entry.id);
    if (!valid(entry)) return;
    const first = !heard.has(entry.id);
    heard.add(entry.id);
    const later = old && entry.sentAt !== undefined && entry.sentAt > (old.sentAt ?? old.time);
    if (old && entry.seq > 0 && old.seq >= entry.seq && !later) return first && draw();
    // A progress tick is not news. It keeps the place and the read mark, and is stored at most once a second.
    const words = (title: string) => title.replace(/\d+/g, '0');
    if (old && entry.seq > 0 && old.active && entry.active && words(old.title) === words(entry.title)) {
      const changed = old.title !== entry.title;
      old.title = entry.title;
      old.seq = entry.seq;
      if (entry.sentAt !== undefined) old.sentAt = entry.sentAt;
      if (changed || first) draw();
      timer ??= window.setTimeout(() => store(), 1000);
      return;
    }
    items = [entry, ...items.filter((i) => i.id !== entry.id)].slice(0, config.limit);
    save();
  }
  const controller = new AbortController();
  function listen<T = unknown>(name: string, fn: (detail: T) => void) {
    window.addEventListener(name, (e) => fn((e as CustomEvent).detail), { signal: controller.signal });
  }
  listen<{ scope: string; item: Notice }>('sonner-ssr:inbox', (d) => {
    if (d?.scope === scope) add(d.item);
  });
  listen<{ scope: string; edit: (list: InboxItem[]) => InboxItem[] }>('sonner-ssr:inbox-edit', (d) => {
    if (d?.scope !== scope) return;
    items = d.edit(items);
    save();
  });
  listen<{ id: string; title: string; type: string }>('sonner-ssr:delivered', (d) => {
    if (d?.title) add({ id: d.id, title: d.title, category: d.type });
  });
  listen('sonner-ssr:frame', (d) => {
    const f = parseFrame(d);
    if (f.notification)
      add({
        id: f.id,
        title: notificationTitle(f.notification),
        category: 'Live',
        active: !f.done,
        seq: f.seq,
        sentAt: f.sentAt,
      });
    else {
      items = items.filter((i) => i.id !== f.id);
      save();
    }
  });
  function forget() {
    clearTimeout(timer);
    timer = undefined;
    items = [];
    draw();
  }
  listen('sonner-ssr:clear', (s) => {
    if (s === scope) forget();
  });
  listen('sonner-ssr:logout', forget);
  window.addEventListener(
    'storage',
    (e) => {
      if (config.persist && (e.key === key || !e.key)) load(true);
    },
    { signal: controller.signal },
  );
  search.oninput = draw;
  load();
  return () => {
    controller.abort();
    if (timer !== undefined) store(true);
    box.remove();
  };
}
