'use client';
import { useEffect, useState } from 'react';
import type { Flash } from './core.js';
import { isFlash } from './core.js';
import { uid } from './uid.js';
import type { Design } from './studio.js';
import { createPresetAdapter } from './presets.mjs';
const css = `.ssr-center{font:14px system-ui;max-width:360px;padding:12px;border:1px solid #8884;border-radius:14px;max-height:420px;overflow:auto}
.ssr-center summary{font-weight:600;cursor:pointer}
.ssr-center button,.ssr-center select{border:none;cursor:pointer;background:transparent;color:inherit;text-align:left;padding:9px;border-radius:8px}
.ssr-center button:hover{background:#8882}
.ssr-center>button,.ssr-center small{display:block;width:100%}
.ssr-center small{opacity:.75;margin-top:4px}`;
type Entry = { event: Flash; read: boolean };
type Props = { storageKey?: string; design?: Design; limit?: number };
export function NotificationCenter(props: Props) {
  return <History key={props.storageKey} {...props} />;
}
function History({ storageKey, design = {}, limit = 40 }: Props) {
  const [entries, set] = useState<Entry[]>([]);
  const [ready, readySet] = useState(false);
  const [filter, filterSet] = useState('all');
  const max = Math.min(100, Math.max(1, limit));
  const key = storageKey ? 'sonner-ssr:' + storageKey : null;
  useEffect(() => {
    if (key)
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? '[]');
        if (Array.isArray(saved))
          set(saved.filter((x) => typeof x?.read === 'boolean' && isFlash(x.event, x.event?.issuedAt)).slice(0, max));
      } catch {}
    readySet(true);
    function add(e: Event) {
      const event = (e as CustomEvent<Flash>).detail;
      if (isFlash(event, event?.issuedAt))
        set((prev) => [{ event, read: false }, ...prev.filter((x) => x.event.id !== event.id)].slice(0, max));
    }
    window.addEventListener('sonner-ssr:delivered', add);
    return () => window.removeEventListener('sonner-ssr:delivered', add);
  }, [key, max]);
  useEffect(() => {
    if (key && ready)
      try {
        sessionStorage.setItem(key, JSON.stringify(entries));
      } catch {}
  }, [key, ready, entries]);
  const unread = entries.filter((x) => !x.read).length;
  return (
    <details className="ssr-center">
      <style href="sonner-ssr-center" precedence="low">
        {css}
      </style>
      <summary>
        Notifications <span aria-live="polite">{unread}</span>
      </summary>
      <div>
        <select aria-label="Filter notifications" value={filter} onChange={(e) => filterSet(e.target.value)}>
          {['all', 'unread', 'success', 'info', 'warning', 'error'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button type="button" onClick={() => set((prev) => prev.map((x) => ({ ...x, read: true })))}>
          Mark all read
        </button>
        <button type="button" onClick={() => set([])}>
          Clear
        </button>
      </div>
      {entries
        .filter((x) => filter === 'all' || (filter === 'unread' ? !x.read : x.event.type === filter))
        .map(({ event, read }) => (
          <button
            type="button"
            key={event.id}
            onClick={() => {
              set((prev) => prev.map((x) => (x.event.id === event.id ? { event, read: true } : x)));
              createPresetAdapter(design.preset ?? 'native', { design })({ ...event, id: uid() });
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
