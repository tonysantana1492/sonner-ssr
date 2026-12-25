'use client';
import { useEffect, useRef } from 'react';
import { createFlash } from './core.js';
import { notificationTitle } from './json.js';
import { showNotification } from './json-client.js';
import { toast } from './renderer.js';
import { execute } from './quick.mjs';
import { parseFrame, type Frame } from './flow.js';
import { openStream } from './stream.js';
export type Command = { id: string; seq: number; event: string };
type Options = {
  onAction?: (command: Command) => unknown;
  onFrame?: (frame: Frame) => void;
  onError?: (error: unknown) => void;
  /** Cards without `appearance` look like the other toasts of the viewport. */
  themed?: boolean;
};
function diagnostic(message: string) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('sonner-ssr:diagnostic', { detail: message }));
}
export function createLiveReceiver(options: Options = {}) {
  const receive = frameReceiver(options);
  return (input: unknown) => receive(parseFrame(input));
}
function frameReceiver(options: Options) {
  const seen = new Map<string, { seq: number; closed?: string }>();
  return (f: Frame) => {
    const last = seen.get(f.id);
    if (last && f.seq <= last.seq) {
      diagnostic('Ignored stale update ' + f.id + ' #' + f.seq);
      return false;
    }
    const { notification: doc, id, seq } = f;
    const entry: { seq: number; closed?: string } = { seq };
    // Someone closed this card. It returns with the next state or the result, not with the next tick.
    if (doc && !f.done && last?.closed === f.state) entry.closed = f.state;
    else if (doc) {
      const event = createFlash(doc.type, notificationTitle(doc), { id, duration: doc.behavior?.duration ?? 4000 });
      showNotification(doc, {
        event,
        instanceKey: id + ':' + f.state,
        themed: !!options.themed,
        running: !f.done,
        onClose: () => {
          const now = seen.get(id);
          if (now) now.closed = f.state;
        },
        simulate: (a) => {
          if (a.type !== 'custom') return execute(a, event);
          if (!options.onAction || !a.value) throw Error('Action not connected');
          return options.onAction({ id, seq, event: a.value });
        },
      });
    } else toast.dismiss(id);
    seen.set(id, entry);
    if (seen.size > 256) seen.delete(seen.keys().next().value ?? id);
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail: f }));
    options.onFrame?.(f);
    return true;
  };
}
export function connectLive(url: string, options: Options = {}) {
  const receive = frameReceiver({ onAction: (cmd) => postAction(url, cmd), ...options });
  let current: string | undefined;
  const message = (data: string) => {
    try {
      const frame = parseFrame(data);
      const { id, done } = frame;
      if (!receive(frame)) return;
      // A result outlives its connection. It leaves when its time runs out or someone closes it.
      current = done ? undefined : id;
      if (done) stop();
    } catch (err) {
      diagnostic('Invalid update');
      options.onError?.(err);
    }
  };
  const stop = openStream(url, {
    message,
    error(e) {
      diagnostic('Stream disconnected');
      options.onError?.(e);
    },
  });
  return () => {
    stop();
    if (current) toast.dismiss(current);
  };
}
export async function postAction(url: string, command: Command) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!response.ok) throw Error('Action declined or expired');
}
export function connectSocket(socket: WebSocket, options: Options = {}) {
  const receive = createLiveReceiver(options);
  const listen = (e: MessageEvent) => {
    try {
      receive(e.data);
    } catch (error) {
      options.onError?.(error);
    }
  };
  socket.addEventListener('message', listen);
  return () => socket.removeEventListener('message', listen);
}
export function LiveNotifications({ url, ...options }: Options & { url: string }) {
  const ref = useRef(options);
  useEffect(() => {
    ref.current = options;
  });
  useEffect(
    () =>
      connectLive(url, {
        onAction: (c) => {
          return ref.current.onAction ? ref.current.onAction(c) : postAction(url, c);
        },
        onFrame: (f) => ref.current.onFrame?.(f),
        onError: (e) => ref.current.onError?.(e),
      }),
    [url],
  );
  return null;
}
