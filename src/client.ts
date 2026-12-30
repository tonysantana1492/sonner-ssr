'use client';
import { logoutVersion } from './disconnect.js';
import { useEffect, useRef } from 'react';
import { readFlashCookies } from './cookies.js';
import { isFlash, type Adapter, type Flash } from './core.js';
import { loadCards } from './card-loader.js';
import { emit } from './emit.js';
import { deliver, outline, wantsGrouping, type ReceiveOptions } from './delivery.js';
import type { NotificationJSON } from './json.js';
import type { Delivery } from './transport.js';

export interface InboxOptions {
  /** Coalesce equivalent events for this many ms. Off by default. */
  dedupeMs?: number;
  onEvent?: (event: Flash, status: 'delivered' | 'duplicate') => void;
}

/** Use one inbox per mounted receiver. No shared server or process state. */
export function createInbox() {
  const seen = new Map<string, number>();
  let session = logoutVersion;
  return (
    event: Flash,
    adapter: Adapter,
    { dedupeMs = 0, onEvent }: InboxOptions = {},
    token = event.id,
    verifiedAt = Date.now(),
  ) => {
    // A receiver can stay mounted across accounts. Old fingerprints must not suppress new notices.
    if (session !== logoutVersion) {
      seen.clear();
      session = logoutVersion;
    }
    const now = Date.now();
    if (!isFlash(event, verifiedAt)) return;
    const expiry = now + Math.min(event.expiresAt - verifiedAt, 300000);
    for (const [key, expiry] of seen) if (expiry <= now) seen.delete(key);
    // NaN fails too.
    if (!(dedupeMs >= 0 && dedupeMs <= 60000)) throw new RangeError('Invalid dedupe window');
    if (seen.has(token)) {
      onEvent?.(event, 'duplicate');
      return;
    }
    const fingerprint =
      dedupeMs && JSON.stringify([event.toasterId, event.type, event.title, event.description, event.metadata]);
    const duplicate = !!fingerprint && seen.has(fingerprint);
    if (!duplicate) adapter(event);
    // A coalesced event still needs an identity so re-renders cannot resurrect it.
    seen.set(token, expiry);
    if (fingerprint && !duplicate) seen.set(fingerprint, now + dedupeMs);
    while (seen.size > 128) seen.delete(seen.keys().next().value as string);
    onEvent?.(event, duplicate ? 'duplicate' : 'delivered');
  };
}

export interface FlashSettings extends ReceiveOptions {
  /** Your own UI. Without it, messages show as toasts. */
  adapter?: Adapter | undefined;
  onEvent?: ((event: Flash, status: 'delivered' | 'duplicate') => void) | undefined;
}
type Cards = Record<string, NotificationJSON>;
/** The inbox of a mounted receiver, with what it does by default. */
function useInbox() {
  const inbox = useRef<ReturnType<typeof createInbox> | null>(null);
  return (
    event: Flash,
    { adapter, onEvent, durations, translate }: FlashSettings,
    dedupeMs: ReceiverProps['dedupeMs'],
    documents: Cards = {},
    ...identity: [token: string, verifiedAt: number]
  ) => {
    inbox.current ??= createInbox();
    const card = Object.hasOwn(documents, event.id) ? documents[event.id] : undefined;
    const show = (event: Flash) => {
      const session = logoutVersion;
      deliver(event, { durations, translate }, card);
      // The history may mount in the same commit, after this receiver. By then it listens.
      queueMicrotask(() => session === logoutVersion && emit('delivered', outline(event, card)));
    };
    const ms = typeof dedupeMs === 'function' ? dedupeMs(event) : (dedupeMs ?? (wantsGrouping(event, card) ? 800 : 0));
    inbox.current(event, adapter ?? show, { dedupeMs: ms, ...(onEvent && { onEvent }) }, ...identity);
  };
}
/** Show the message that a form action returned. */
export function useFlash(
  flash: Flash | null | undefined,
  { dedupeMs, ...settings }: FlashSettings & { dedupeMs?: number } = {},
) {
  const receive = useInbox();
  const last = useRef<Flash | null>(null);
  useEffect(() => {
    if (!flash || flash === last.current) return;
    // Distinct results can share both a toast id and a millisecond.
    receive(flash, settings, dedupeMs, undefined, JSON.stringify(flash), flash.issuedAt);
    last.current = flash;
  });
}

export interface ReceiverProps extends FlashSettings {
  /** What the server verified. Without it, the receiver reads the public messages of this browser on every render. */
  deliveries?: readonly Delivery[] | undefined;
  /** Cards that the server already resolved, by message id. */
  documents?: Cards | undefined;
  /** Set it to false if the server sends with `secure: false`, as Next.js does in development. */
  secure?: boolean | undefined;
  /** Coalesce equivalent events for this many ms, for all of them or for each one. Cards decide it by default. */
  dedupeMs?: number | ((event: Flash) => number) | undefined;
}
let explained = false;
/** @internal */
export function useReceiver({ deliveries, documents, secure = true, dedupeMs, ...settings }: ReceiverProps) {
  const receive = useInbox();
  // No dependencies: a new message changes the cookies and none of these props. A consumed one is gone.
  useEffect(() => {
    if (secure && window.isSecureContext === false && !explained) {
      explained = true;
      console.warn('sonner-ssr: the messages of the server need HTTPS. Over HTTP a browser refuses their cookies.');
    }
    // The page uses templates, so a card may come at any moment. Its code is ready before.
    if (documents) loadCards().catch(() => {});
    const session = logoutVersion;
    for (const { cookie, event, verifiedAt } of deliveries ?? readFlashCookies(document.cookie, secure)) {
      // Only a message that this browser still has. Another render or another tab may have consumed it.
      if (!/^(__Host-)?ssrflash-/.test(cookie) || !('; ' + document.cookie).includes('; ' + cookie + '=')) continue;
      // biome-ignore lint/suspicious/noDocumentCookie: expire only the delivery cookie, including on browsers without Cookie Store.
      document.cookie =
        cookie + '=; Path=/; Max-Age=0; SameSite=Lax' + (cookie.startsWith('__Host-') ? '; Secure' : '');
      // Finish expiring the original batch even if a callback signs out synchronously.
      if (session === logoutVersion) receive(event, settings, dedupeMs, documents, cookie, verifiedAt);
    }
  });
}
export function FlashReceiver(props: ReceiverProps) {
  useReceiver(props);
  return null;
}
