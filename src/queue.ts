'use client';
import { createFlash } from './create-flash.js';
import { emit } from './emit.js';
import { loadCards } from './card-loader.js';
import {
  composeNotification,
  parseNotification,
  notificationDescription,
  notificationTitle,
  type MessageInput,
  type NotificationJSON,
} from './json.js';
import { toast } from './renderer.js';
import type { payload } from './channels.js';

/** A channel of createNotifier that only adds the message to the history of the page. */
export const inboxChannel = ({ notification, title, body }: ReturnType<typeof payload>) =>
  emit('delivered', createFlash(notification.type, title, body ? { description: body.slice(0, 480) } : {}));
type Entry = { queuedAt: number; doc: NotificationJSON; count: number; critical: boolean };
/** The card, or its text when the code that draws cards did not load. */
const show = (doc: NotificationJSON) =>
  loadCards().then(
    () => toast.send(doc),
    () => {
      const { sticky, duration } = doc.behavior ?? {};
      return toast[doc.type](notificationTitle(doc), {
        ...(doc.id && { id: doc.id }),
        description: notificationDescription(doc),
        ...(sticky ? { duration: Infinity } : duration && { duration }),
      });
    },
  );
export interface QueueSettings {
  /** Keeps apart the messages of each account. Tabs with the same scope show a message once. */
  scope: string;
  /** Keep the messages that wait in this browser, up to a day. */
  persist?: boolean;
  /** Wait this many ms for more messages of the same group. */
  delay?: number;
  /** Show the message. `toast.send` by default. */
  deliver?: (card: NotificationJSON) => unknown;
  onError?: (error: unknown) => void;
}
/** Groups messages, and waits while the reader types, is on another tab or has no connection. */
export function createQueue({ scope, persist = false, delay = 350, deliver = show, onError }: QueueSettings) {
  if (!scope.trim() || !Number.isFinite(delay) || delay < 0) throw TypeError('Provide a scope and nonnegative delay');
  const pending = new Map<string, Entry>();
  const key = 'sonner-ssr:claims:' + scope;
  let timer: number | undefined,
    disposed = false;
  let claims: Record<string, number> = {};
  let last: Promise<void> = Promise.resolve();
  const prefix = 'sonner-ssr:pending:' + JSON.stringify(scope) + ':';
  const storedEntries = new Map<string, string>();
  function remove(id: string, entry: Entry) {
    if (pending.get(id) !== entry) return;
    pending.delete(id);
    const k = prefix + id;
    if (storedEntries.has(id))
      try {
        if (localStorage.getItem(k) === storedEntries.get(id)) localStorage.removeItem(k);
      } catch (e) {
        onError?.(e);
      }
    storedEntries.delete(id);
  }
  function trim() {
    while (pending.size > 100) {
      // Ordinary messages make room first. Whoever sent the queue its messages learns about each loss.
      const entries = [...pending];
      const drop = entries.find(([, entry]) => !entry.critical) ?? entries[0];
      if (!drop) break;
      remove(...drop);
      onError?.(Error('Queue full, oldest notification discarded'));
    }
  }
  if (persist)
    try {
      for (const k of Object.keys(localStorage)) {
        if (!k.startsWith(prefix)) continue;
        const id = k.slice(prefix.length);
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        try {
          const { doc, queuedAt, count, critical } = JSON.parse(raw);
          if (
            !Number.isSafeInteger(queuedAt) ||
            queuedAt > Date.now() ||
            Date.now() - queuedAt > 86400000 ||
            !Number.isSafeInteger(count) ||
            count < 1 ||
            typeof critical !== 'boolean'
          )
            throw TypeError('Invalid or expired entry');
          pending.set(id, { queuedAt, count, critical, doc: parseNotification(doc) });
          storedEntries.set(id, raw);
        } catch {
          localStorage.removeItem(k);
        }
      }
      trim();
      if (pending.size) schedule();
    } catch (e) {
      onError?.(e);
    }
  function schedule() {
    if (timer === undefined && !disposed)
      timer = window.setTimeout(() => {
        timer = undefined;
        void flush();
      }, delay);
  }
  async function flush() {
    if (disposed || !navigator.onLine) return;
    const typing =
      'input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=button],[type=submit],[type=reset]),textarea,[contenteditable=true]';
    const deferred = () => document.hidden || document.activeElement?.matches(typing);
    for (const [id, entry] of [...pending].sort((a, b) => Number(b[1].critical) - Number(a[1].critical))) {
      if (!entry.critical && deferred()) continue;
      const send = async () => {
        if (disposed || pending.get(id) !== entry) return;
        const now = Date.now();
        // The message is part of the digest. Two different ones in a row are both news.
        const message = JSON.stringify([id, entry.doc]);
        // Only short-lived digests and timestamps are shared between tabs.
        const hash = crypto.subtle
          ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(message)))).join(
              '-',
            )
          : null;
        const token = hash ?? message;
        if (hash)
          try {
            const stored = JSON.parse(localStorage.getItem(key) ?? 'null');
            if (stored && typeof stored === 'object') claims = stored;
          } catch {}
        if (disposed || pending.get(id) !== entry || !navigator.onLine || (!entry.critical && deferred())) return;
        // Gone means another tab delivered or cleared it. A different copy is only that tab waiting to be seen.
        if (storedEntries.has(id) && localStorage.getItem(prefix + id) === null) return remove(id, entry);
        // Compare the enqueue time so a background tab cannot replay an already delivered message.
        const at = claims[token];
        if (typeof at === 'number' && at <= now && entry.queuedAt - at < Math.max(delay, 1500))
          return remove(id, entry);
        claims = Object.fromEntries(
          Object.entries(claims)
            .filter(([k, t]) => k !== token && typeof t === 'number' && t <= now && now - t < 300000)
            .slice(-99),
        );
        const doc = structuredClone(entry.doc);
        if (entry.count > 1 && doc.content.length < 48)
          doc.content.unshift({ kind: 'badge', text: '× ' + entry.count });
        await deliver(doc);
        if (storedEntries.has(id))
          try {
            // The copy that another tab stored is delivered too.
            const other = JSON.parse(localStorage.getItem(prefix + id) ?? 'null');
            if (JSON.stringify(other?.doc) === JSON.stringify(entry.doc)) localStorage.removeItem(prefix + id);
          } catch {}
        remove(id, entry);
        claims = { ...claims, [token]: Date.now() };
        if (hash)
          try {
            localStorage.setItem(key, JSON.stringify(claims));
          } catch {}
      };
      try {
        if (navigator.locks) await navigator.locks.request(key, send);
        else {
          // Plain HTTP pages have no locks. Two urgent messages at once must still wait for each other.
          last = last.then(send, send);
          await last;
        }
      } catch (e) {
        onError?.(e);
      }
    }
  }
  window.addEventListener('online', schedule);
  document.addEventListener('focusout', schedule);
  document.addEventListener('visibilitychange', schedule);
  return {
    /** Throws when the card is not valid. */
    send(
      card: MessageInput | NotificationJSON,
      { group, critical = false }: { group?: string; critical?: boolean } = {},
    ) {
      if (disposed) throw Error('Queue disposed');
      const doc = composeNotification(card);
      const id = group ?? doc.id ?? doc.type + ':' + notificationTitle(doc);
      const existing = pending.get(id);
      pending.set(id, {
        queuedAt: Date.now(),
        doc,
        count: (existing?.count ?? 0) + 1,
        critical: critical || !!existing?.critical,
      });
      if (persist)
        try {
          const raw = JSON.stringify(pending.get(id));
          localStorage.setItem(prefix + id, raw);
          storedEntries.set(id, raw);
        } catch (e) {
          storedEntries.delete(id);
          onError?.(e);
        }
      trim();
      if (critical) return flush();
      schedule();
    },
    flush,
    clear() {
      for (const [id, entry] of pending) remove(id, entry);
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      pending.clear();
      window.removeEventListener('online', schedule);
      document.removeEventListener('focusout', schedule);
      document.removeEventListener('visibilitychange', schedule);
    },
  };
}
