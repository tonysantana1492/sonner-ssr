'use client';
import { useEffect, useRef } from 'react';
import { createFlash } from './core.js';
import { notificationTitle } from './json.js';
import { showNotification } from './json-client.js';
import { toast } from './renderer.js';
import { execute } from './quick.mjs';
import { parseFrame, type Frame } from './flow.js';
export type Command = { id: string; seq: number; event: string };
type Options = {
  onAction?: (command: Command) => unknown;
  onFrame?: (frame: Frame) => void;
  onError?: (error: unknown) => void;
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
  const seen = new Map<string, number>();
  return (f: Frame) => {
    if (f.seq <= (seen.get(f.id) ?? 0)) {
      diagnostic('Ignored stale update ' + f.id + ' #' + f.seq);
      return false;
    }
    const { notification: doc, id, seq } = f;
    if (doc) {
      const event = createFlash(doc.type, notificationTitle(doc), { id, duration: doc.behavior?.duration ?? 4000 });
      showNotification(doc, {
        event,
        instanceKey: id + ':' + f.state,
        simulate: (a) => {
          if (a.type !== 'custom') return execute(a, event);
          if (!options.onAction || !a.value) throw Error('Action not connected');
          return options.onAction({ id, seq, event: a.value });
        },
      });
    } else toast.dismiss(id);
    seen.set(id, seq);
    if (seen.size > 256) seen.delete(seen.keys().next().value ?? id);
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail: f }));
    options.onFrame?.(f);
    return true;
  };
}
export function connectLive(url: string, options: Options = {}) {
  const receive = frameReceiver({ onAction: (cmd) => postAction(url, cmd), ...options });
  const s = new EventSource(url);
  let current: string | undefined;
  s.onmessage = (e) => {
    try {
      const frame = parseFrame(e.data);
      const { id, done } = frame;
      if (!receive(frame)) return;
      current = id;
      if (done) s.close();
    } catch (err) {
      diagnostic('Invalid update');
      options.onError?.(err);
    }
  };
  s.onerror = (e) => {
    diagnostic('Stream disconnected');
    options.onError?.(e);
  };
  return () => {
    s.close();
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
