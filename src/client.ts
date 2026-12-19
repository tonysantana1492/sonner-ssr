'use client';
import { useEffect, useRef } from 'react';
import { isFlash, type Adapter, type Flash } from './core.js';
import type { Delivery } from './transport.js';

export interface InboxOptions {
  /** Coalesce equivalent events for this many ms. Off by default. */
  dedupeMs?: number;
  onEvent?: (event: Flash, status: 'delivered' | 'duplicate') => void;
}

/** Use one inbox per mounted receiver. No shared server or process state. */
export function createInbox() {
  const seen = new Map<string, number>();
  return (event: Flash, adapter: Adapter, options: InboxOptions = {}, token = event.id, verifiedAt?: number) => {
    const now = Date.now();
    const reference = verifiedAt ?? now;
    if (!isFlash(event, reference)) return;
    const expiry = now + Math.min(event.expiresAt - reference, 300000);
    for (const [key, expiry] of seen) if (expiry <= now) seen.delete(key);
    const ms = options.dedupeMs ?? 0;
    if (!Number.isFinite(ms) || ms < 0 || ms > 60000) throw new RangeError('Invalid dedupe window');
    if (seen.has(token)) {
      options.onEvent?.(event, 'duplicate');
      return;
    }
    const fingerprint =
      ms && JSON.stringify([event.toasterId, event.type, event.title, event.description, event.metadata]);
    const duplicate = !!fingerprint && seen.has(fingerprint);
    if (!duplicate) adapter(event);
    // A coalesced event still needs an identity so re-renders cannot resurrect it.
    seen.set(token, expiry);
    if (fingerprint && !duplicate) seen.set(fingerprint, now + ms);
    while (seen.size > 128) seen.delete(seen.keys().next().value as string);
    options.onEvent?.(event, duplicate ? 'duplicate' : 'delivered');
  };
}

export function useFlash(event: Flash | null | undefined, adapter: Adapter, options?: InboxOptions) {
  const inbox = useRef<ReturnType<typeof createInbox> | null>(null);
  const last = useRef<Flash | null>(null);
  useEffect(() => {
    if (!event || event === last.current) return;
    inbox.current ??= createInbox();
    inbox.current(event, adapter, options, event.id, event.issuedAt);
    last.current = event;
  }, [event, adapter, options]);
}

export interface ReceiverProps extends InboxOptions {
  deliveries: readonly Delivery[];
  adapter: Adapter;
}
export function FlashReceiver({ deliveries, adapter, dedupeMs = 0, onEvent }: ReceiverProps) {
  const inbox = useRef<ReturnType<typeof createInbox> | null>(null);
  useEffect(() => {
    inbox.current ??= createInbox();
    for (const { cookie, event, verifiedAt } of deliveries) {
      if (!/^(?:__Host-)?ssrflash-[a-f0-9-]{36}$/.test(cookie)) continue;
      if (!document.cookie.split(';').some((item) => item.trim().startsWith(cookie + '='))) continue;
      // biome-ignore lint/suspicious/noDocumentCookie: expire only the signed delivery cookie, including on browsers without Cookie Store.
      document.cookie =
        cookie + '=; Path=/; Max-Age=0; SameSite=Lax' + (cookie.startsWith('__Host-') ? '; Secure' : '');
      inbox.current(event, adapter, { dedupeMs, ...(onEvent && { onEvent }) }, cookie, verifiedAt);
    }
  }, [deliveries, adapter, dedupeMs, onEvent]);
  return null;
}
