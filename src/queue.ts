'use client';
import { createFlash } from './create-flash.js';
import { emit } from './emit.js';
import { loadCards } from './card-loader.js';
import {
  composeNotification,
  parseNotification,
  notificationTitle,
  type MessageInput,
  type NotificationJSON,
} from './json.js';
import { sendCard as sendText } from './card-text.js';
import { named, send as publish } from './toast-store.js';
import { cancelledQueue, keptQueue, queueClaims, watchLogout } from './disconnect.js';
import { deliveryReceipts } from './queue-receipts.js';
import { counters } from './queue-counters.js';
import { uid } from './uid.js';
import type { payload } from './channels.js';

/** A channel of createNotifier that only adds the message to the history of the page. */
export const inboxChannel = ({ notification, title, body }: ReturnType<typeof payload>) =>
  emit('delivered', createFlash(notification.type, title, body ? { description: body } : {}));
type Entry = { startedAt: number; queuedAt: number; doc: NotificationJSON; count: number; critical: boolean };
export interface QueueSettings {
  /** Keeps apart the messages of each account. Tabs with the same scope show a message once. */
  scope: string;
  /** Keep the messages that wait in this browser, up to a day. */
  persist?: boolean;
  /** Wait this many ms for more messages of the same group. */
  delay?: number;
  /** Show the message. `toast.send` by default. */
  deliver?: (card: NotificationJSON) => unknown;
  /** A message that `deliver` could not show is tried again after this many ms, then after twice that, six times. */
  retryMs?: number;
  onError?: (error: unknown) => void;
}
const field =
  'input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=button],[type=submit],[type=reset]),textarea';
function typing() {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return !!element && (element.matches(field) || (element as HTMLElement).isContentEditable);
}
// A synchronous lookup can capture this delivery, even when the sender is used
// after awaiting I/O. Do not lend the lock to unrelated browser events.
type Delivery = { key: string; active: boolean; tail?: Promise<void> };
let invoking: Delivery | undefined;
const localLocks = new Map<string, Promise<void>>();
async function localLock(key: string, send: () => Promise<void>) {
  const task = (localLocks.get(key) ?? Promise.resolve()).then(send, send);
  localLocks.set(key, task);
  try {
    await task;
  } finally {
    if (localLocks.get(key) === task) localLocks.delete(key);
  }
}
function within<T>(frame: Delivery, callback: () => T) {
  const parent = invoking;
  invoking = frame;
  try {
    return callback();
  } finally {
    invoking = parent;
  }
}
async function deliverUnderLock(key: string, deliver: (doc: NotificationJSON) => unknown, doc: NotificationJSON) {
  const frame: Delivery = { key, active: true };
  try {
    await within(frame, () => deliver(doc));
  } finally {
    frame.active = false;
    // A child can be fire-and-forget. Its siblings use the same lock in order.
    await frame.tail;
  }
}

/** Groups messages, and waits while the reader types, is on another tab or has no connection. */
export function createQueue({ scope, persist = false, delay = 350, deliver, retryMs = 1000, onError }: QueueSettings) {
  if (!scope.trim() || ![delay, retryMs].every((ms) => Number.isFinite(ms) && ms >= 0))
    throw TypeError('Provide a scope and nonnegative delay');
  const pending = new Map<string, Entry>();
  const key = queueClaims + scope;
  const parts = persist ? counters(scope) : undefined;
  let wakeAt = 0;
  let timer: number | undefined,
    disposed = false;
  let claims: Record<string, number> = {};
  function readClaims() {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (stored && typeof stored === 'object') claims = stored;
    } catch {}
  }
  // What this tab showed itself, and what it is showing now.
  const own = new Map<string, number>();
  const showing = new WeakSet<Entry>();
  // Retry state belongs to this exact version of a group. Never serialize timer handles.
  const retries = new Map<Entry, { failures: number; timer: number | undefined }>();
  function cancel(entry: Entry) {
    clearTimeout(retries.get(entry)?.timer);
    retries.delete(entry);
  }
  function retry(id: string, entry: Entry) {
    if (disposed || pending.get(id) !== entry) return;
    const state = retries.get(entry) ?? { failures: 0, timer: undefined };
    if (state.timer !== undefined || state.failures > 6) return;
    retries.set(entry, state);
    if (++state.failures > 6) return;
    state.timer = window.setTimeout(
      () => {
        state.timer = undefined;
        if (pending.get(id) === entry) void run(false, entry);
      },
      retryMs * 2 ** (state.failures - 1),
    );
  }
  function waiting(entry: Entry) {
    const state = retries.get(entry);
    return state && (state.timer !== undefined || state.failures > 6);
  }
  const suffix = JSON.stringify(scope) + ':';
  const prefix = keptQueue + suffix;
  const cancelled = cancelledQueue + suffix;
  // Old versions stored only the enqueue time. New writes have their own identity,
  // even if a group is replaced twice in the same millisecond.
  function revision(raw: string): string {
    const entry = JSON.parse(raw);
    return entry.revision ?? String(entry.queuedAt);
  }
  const storedEntries = new Map<string, string>();
  // Compare on every attempt. A different tab may have replaced the group since clear().
  function eraseCopy(id: string, raw: string, attempt = 0) {
    if (storedEntries.has(id)) return;
    const k = prefix + id;
    try {
      const latest = localStorage.getItem(k);
      if (latest === raw) localStorage.removeItem(k);
      if (latest === raw || latest === null) parts?.clear(id);
      const marker = localStorage.getItem(cancelled + id);
      if (marker && marker === revision(raw)) localStorage.removeItem(cancelled + id);
    } catch (e) {
      if (!attempt) {
        // A navigation drops all retry timers. Persist the cancellation without
        // copying the notification body or blindly deleting another tab's write.
        try {
          localStorage.setItem(cancelled + id, revision(raw));
        } catch (error) {
          onError?.(error);
        }
      }
      // Retry after the current call first, before a navigation can restore the cancelled entry.
      if (!attempt) queueMicrotask(() => eraseCopy(id, raw, 1));
      else if (!disposed && attempt < 6)
        window.setTimeout(() => eraseCopy(id, raw, attempt + 1), retryMs * 2 ** (attempt - 1));
      if (!attempt) onError?.(e);
    }
  }
  function remove(id: string, entry: Entry) {
    if (pending.get(id) !== entry) return;
    cancel(entry);
    pending.delete(id);
    const raw = storedEntries.get(id);
    storedEntries.delete(id);
    if (raw !== undefined) eraseCopy(id, raw);
  }
  function store(id: string, entry: Entry, delta: number, reset = false) {
    try {
      const raw = JSON.stringify({ ...entry, revision: uid() });
      localStorage.setItem(prefix + id, raw);
      storedEntries.set(id, raw);
    } catch (e) {
      const previous = storedEntries.get(id);
      storedEntries.delete(id);
      if (previous) eraseCopy(id, previous);
      onError?.(e);
      return;
    }
    // A full store can still hold the card even when its extra counter does not fit.
    try {
      if (reset) parts?.clear(id);
      parts?.add(id, entry, delta);
    } catch (e) {
      onError?.(e);
    }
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
  // Missing storage and a missing entry mean different things. Finish the scan
  // even if one key fails, then retry only the keys we could not read.
  let generation = 0;
  let restoreTimer: number | undefined;
  let unread: Set<string> | undefined;
  function restore(attempt = 0) {
    if (disposed) return;
    const current = generation;
    const errors: unknown[] = [];
    try {
      unread ??= new Set(Object.keys(localStorage).filter((k) => k.startsWith(prefix)));
      for (const k of unread) {
        const id = k.slice(prefix.length);
        try {
          if (!pending.has(id)) {
            const raw = localStorage.getItem(k);
            if (raw !== null) {
              const marker = localStorage.getItem(cancelled + id);
              recover(id, raw, marker);
              if (marker) localStorage.removeItem(cancelled + id);
            }
          }
          unread.delete(k);
        } catch (e) {
          errors.push(e);
        }
      }
    } catch (e) {
      errors.push(e);
    }
    trim();
    if (disposed || generation !== current) return;
    if (pending.size) schedule();
    if (errors.length && attempt < 6)
      restoreTimer = window.setTimeout(() => restore(attempt + 1), retryMs * 2 ** attempt);
    for (const error of errors) onError?.(error);
  }
  function decode(raw: string, marker: string | null): Entry {
    const { doc, queuedAt, startedAt, count, critical, revision } = JSON.parse(raw);
    if (
      (marker && marker === (revision ?? String(queuedAt))) ||
      !Number.isSafeInteger(queuedAt) ||
      queuedAt > Date.now() ||
      Date.now() - queuedAt > 86400000 ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      typeof critical !== 'boolean'
    )
      throw TypeError('Invalid or expired entry');
    return {
      startedAt: Number.isSafeInteger(startedAt) && startedAt <= queuedAt ? startedAt : queuedAt,
      queuedAt,
      count,
      critical,
      doc: parseNotification(doc),
    };
  }
  function recover(id: string, raw: string, marker: string | null) {
    try {
      pending.set(id, decode(raw, marker));
      storedEntries.set(id, raw);
    } catch {
      localStorage.removeItem(prefix + id);
      parts?.clear(id);
    }
  }
  // A group restored by another window can be cleared or edited before this
  // window queues its next message. Never inherit an obsolete count or priority.
  function groupBeforeSend(id: string, entry?: Entry) {
    const before = storedEntries.get(id);
    // A peer can create the group after our initial scan. Keep a local-only
    // entry if persistence failed, even when the storage still has an older copy.
    if (!persist || (!before && entry) || unread?.has(prefix + id)) return entry;
    try {
      if (!before && !(prefix + id in localStorage)) return;
      const raw = localStorage.getItem(prefix + id);
      if (!raw) return;
      const marker = localStorage.getItem(cancelled + id);
      if (marker === revision(raw)) {
        // A failed removal left the cancelled row and its counters behind.
        // Retire those contributions before a replacement starts at one.
        parts?.clear(id);
        return;
      }
      if (raw === before) return entry;
      return decode(raw, marker);
    } catch (error) {
      onError?.(error);
      return;
    }
  }
  if (persist) restore();
  function wake(deadline: number) {
    if (disposed || (timer !== undefined && wakeAt <= deadline)) return;
    clearTimeout(timer);
    wakeAt = deadline;
    timer = window.setTimeout(
      () => {
        timer = undefined;
        void run();
      },
      Math.max(0, deadline - Date.now()),
    );
  }
  function schedule() {
    // Re-evaluate saved deadlines after restoring, reconnecting or leaving an editor.
    if (pending.size) wake(Date.now());
  }
  // An explicit flush may also retry exhausted entries.
  const flush = () => {
    if (persist && (!unread || unread.size)) {
      clearTimeout(restoreTimer);
      restore();
    }
    return run(false, undefined, true);
  };
  function run(urgent = false, only?: Entry, manual = false) {
    const parent = invoking?.key === key ? invoking : undefined;
    if (!parent) return drain(urgent, only, manual, false);
    const start = () => drain(urgent, only, manual, true);
    const task = (parent.tail ?? Promise.resolve()).then(start, start);
    parent.tail = task.catch(() => {});
    return task;
  }
  async function drain(urgent: boolean, only: Entry | undefined, manual: boolean, nested: boolean) {
    if (disposed || !navigator.onLine || !pending.size) return;
    const ledger = navigator.locks ? deliveryReceipts(key) : undefined;
    try {
      await deliverPending(urgent, only, manual, nested, ledger?.access);
    } finally {
      ledger?.close();
    }
  }
  async function deliverPending(
    urgent: boolean,
    only: Entry | undefined,
    manual: boolean,
    nested: boolean,
    receipts?: ReturnType<typeof deliveryReceipts>['access'],
  ) {
    if (parts) {
      try {
        parts.merge(pending);
      } catch (error) {
        onError?.(error);
      }
    }
    const deferred = () => document.hidden || typing();
    for (const [id, entry] of [...pending].sort((a, b) => Number(b[1].critical) - Number(a[1].critical))) {
      if ((only && only !== entry) || showing.has(entry) || (!manual && waiting(entry))) continue;
      // The others keep waiting for the rest of their group.
      if (!entry.critical && (urgent || deferred())) continue;
      // A wake-up for another group must not shorten this group's first window.
      if (!entry.critical && !manual && !only && entry.startedAt + delay > Date.now()) {
        wake(entry.startedAt + delay);
        continue;
      }
      const send = async () => {
        if (disposed || showing.has(entry) || pending.get(id) !== entry || (!manual && waiting(entry))) return;
        if (manual) cancel(entry);
        // The message is part of the digest. Two different ones in a row are both news.
        const message = JSON.stringify([id, entry.doc]);
        // Only short-lived digests and timestamps are shared between tabs.
        const hash = crypto.subtle
          ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(message)))).join(
              '-',
            )
          : null;
        const token = hash ?? message;
        if (hash) readClaims();
        const paused = () => !navigator.onLine || (!entry.critical && deferred());
        if (disposed || showing.has(entry) || pending.get(id) !== entry || paused()) return;
        // Foreground and background tabs may have queued identical copies independently.
        // The visible tab can claim the stored copy, but never a different payload or group count.
        let raw = storedEntries.get(id);
        const superseded = () => {
          if (!raw) return false;
          const latest = localStorage.getItem(prefix + id);
          if (!latest || localStorage.getItem(cancelled + id) === revision(latest)) return true;
          if (raw !== latest) {
            const other = JSON.parse(latest);
            if (
              other.count !== entry.count ||
              other.critical !== entry.critical ||
              JSON.stringify(other.doc) !== JSON.stringify(entry.doc)
            )
              return true;
            storedEntries.set(id, latest);
            raw = latest;
          }
          return false;
        };
        if (superseded()) return remove(id, entry);
        if (hash && receipts) {
          const committed = await receipts();
          if (disposed || pending.get(id) !== entry || paused()) return;
          if (superseded()) return remove(id, entry);
          if (committed) claims = { ...claims, ...committed };
        }
        const now = Date.now();
        // Compare the enqueue time so a background tab cannot replay an already delivered message.
        const at = claims[token];
        // Sent again by this same tab, an urgent one is another event, such as a second failed payment.
        const repeated = entry.critical && at !== undefined && own.get(token) === at;
        if (typeof at === 'number' && at <= now && entry.queuedAt - at < Math.max(delay, 1500) && !repeated)
          return remove(id, entry);
        const doc = structuredClone(entry.doc);
        if (entry.count > 1 && doc.content.length < 48) {
          // A counter is optional. The original document already passed validation.
          doc.content.unshift({ kind: 'badge', text: '× ' + entry.count });
          if (new TextEncoder().encode(JSON.stringify(doc)).length > 65536) doc.content.shift();
        }
        const current = generation;
        try {
          if (deliver) {
            showing.add(entry);
            await deliverUnderLock(key, deliver, doc);
            // A completed application callback can outlive the queue. Retire only its exact copy.
            if (disposed && raw && storedEntries.get(id) === raw) {
              storedEntries.delete(id);
              eraseCopy(id, raw);
            }
          } else {
            const cards = await loadCards().catch(() => undefined);
            // Clear, logout and disposal invalidate both render paths. Keep an unshown
            // persisted entry on disposal so the next page can deliver it once.
            if (current !== generation || pending.get(id) !== entry || paused()) return;
            if (superseded()) return remove(id, entry);
            showing.add(entry);
            if (cards) cards.sendCard(doc);
            else sendText(doc, undefined, named(doc.id), publish);
          }
        } catch (error) {
          // A newer message of the group began to count again. This one was not seen, so it counts too.
          const newer = pending.get(id);
          if (generation === current && newer && newer !== entry) {
            const before = storedEntries.get(id);
            if (
              before &&
              (localStorage.getItem(prefix + id) !== before ||
                localStorage.getItem(cancelled + id) === revision(before))
            ) {
              // Retire only our copy. A later delivery may have replaced or cleared it.
              remove(id, newer);
            } else {
              newer.count += entry.count;
              if (before) store(id, newer, entry.count);
            }
          }
          throw error;
        } finally {
          showing.delete(entry);
        }
        // An old completion must not claim a message sent after clear or logout.
        if (current !== generation) return;
        // Retire only the revision claimed before delivery, even if another tab
        // queued the same content again during an asynchronous callback.
        remove(id, entry);
        const shown = Date.now();
        // A different queue may have committed a child while deliver was awaiting it.
        if (hash && deliver) readClaims();
        claims = Object.fromEntries(
          Object.entries(claims)
            .filter(([k, t]) => k !== token && typeof t === 'number' && t <= shown && shown - t < 300000)
            .slice(-99),
        );
        claims[token] = shown;
        own.set(token, shown);
        if (own.size > 100) own.delete(own.keys().next().value ?? token);
        if (hash)
          try {
            localStorage.setItem(key, JSON.stringify(claims));
            await receipts?.(claims);
          } catch {}
      };
      try {
        // Two instances of the same scope use the same Web Lock.
        if (nested) await send();
        else if (navigator.locks) await navigator.locks.request(key, send);
        else await localLock(key, send);
      } catch (e) {
        // A failed storage read or lock request needs the same recovery as a failed delivery.
        retry(id, entry);
        onError?.(e);
      }
    }
  }
  function clear() {
    generation++;
    clearTimeout(restoreTimer);
    clearTimeout(timer);
    timer = undefined;
    for (const [id, entry] of pending) remove(id, entry);
    if (persist) {
      try {
        for (const k of unread ?? Object.keys(localStorage))
          if (k.startsWith(prefix)) {
            localStorage.removeItem(k);
            parts?.clear(k.slice(prefix.length));
          }
      } catch (e) {
        onError?.(e);
      }
      unread = new Set();
    }
  }
  const unwatch = watchLogout(() => {
    claims = {};
    own.clear();
    clear();
  });
  window.addEventListener('online', schedule);
  document.addEventListener('focusout', schedule);
  document.addEventListener('visibilitychange', schedule);
  const queue = {
    /** Throws when the card is not valid. */
    send(
      card: MessageInput | NotificationJSON,
      { group, critical = false }: { group?: string; critical?: boolean } = {},
    ) {
      if (disposed) throw Error('Queue disposed');
      const current = generation;
      const doc = composeNotification(card);
      const id = group ?? doc.id ?? doc.type + ':' + notificationTitle(doc);
      const previous = pending.get(id);
      const existing = groupBeforeSend(id, previous);
      if (current !== generation) return;
      const queuedAt = Date.now();
      const groupEntry = existing && !showing.has(existing) ? existing : undefined;
      // Two already-open tabs may receive the very same push independently.
      const duplicate = !previous && groupEntry && JSON.stringify(groupEntry.doc) === JSON.stringify(doc);
      const entry = {
        startedAt: groupEntry?.startedAt ?? queuedAt,
        queuedAt,
        doc,
        count: groupEntry ? groupEntry.count + (duplicate ? 0 : 1) : 1,
        critical: critical || !!existing?.critical,
      };
      if (previous) cancel(previous);
      pending.set(id, entry);
      if (persist) {
        const replacing = unread?.delete(prefix + id);
        store(id, entry, duplicate ? 0 : 1, replacing || (!!existing && showing.has(existing)));
      }
      trim();
      if (critical) return run(true, entry);
      wake(entry.critical ? queuedAt : entry.startedAt + delay);
    },
    flush,
    clear,
    dispose() {
      if (disposed) return;
      disposed = true;
      generation++;
      clearTimeout(restoreTimer);
      clearTimeout(timer);
      for (const entry of retries.keys()) cancel(entry);
      pending.clear();
      unwatch();
      window.removeEventListener('online', schedule);
      document.removeEventListener('focusout', schedule);
      document.removeEventListener('visibilitychange', schedule);
    },
  };
  // Keep the ordinary method stable outside deliver. A reference obtained
  // inside deliver is scoped to that call, including its asynchronous work.
  let sender = queue.send;
  return Object.defineProperty(queue, 'send', {
    get() {
      const frame = invoking;
      if (frame?.key !== key) return sender;
      const current = generation;
      const captured = sender;
      return (...args: Parameters<typeof captured>) => {
        if (generation !== current) return;
        return frame.active ? within(frame, () => captured(...args)) : captured(...args);
      };
    },
    set(fn: typeof sender) {
      sender = fn;
    },
  });
}
