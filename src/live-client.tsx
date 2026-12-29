'use client';
import { useEffect, useRef } from 'react';
import { watchLogout } from './disconnect.js';
import { emit } from './emit.js';
import { expire, open } from './toast-store.js';
import { parseFrame } from './flow.js';
import { openStream } from './stream.js';
import { createLiveReceiver, frameReceiver, type Command, type LiveOptions } from './live-receiver.js';
export { createLiveReceiver, type Command, type LiveOptions };
function follow(options: LiveOptions) {
  // Only dismiss snapshots still owned by this connection. Evicted cards must be collectable.
  const owned = new WeakSet<object>();
  const receive = frameReceiver(options, owned);
  return {
    /** Returns whether it was the last update of its job. */
    message(data: string) {
      try {
        const frame = parseFrame(data);
        return receive(frame) && frame.done;
      } catch (error) {
        emit('diagnostic', 'Invalid update');
        options.onError?.(error);
        return false;
      }
    },
    close() {
      for (const item of open) if (owned.has(item)) expire(item);
    },
  };
}
// A notification subscription ends at sign-out even if the application keeps its own socket open.
function untilLogout(stop: () => void) {
  // The socket adapter can also run without a browser.
  if (typeof window === 'undefined') return stop;
  let active = true;
  const dispose = () => {
    if (!active) return;
    active = false;
    unwatch();
    stop();
  };
  const unwatch = watchLogout(dispose);
  return dispose;
}
export function connectLive(url: string, options: LiveOptions = {}) {
  const { message, close } = follow({ onAction: (cmd) => postAction(url, cmd), ...options });
  const disconnect = openStream(url, {
    message(data) {
      if (message(data)) stop();
    },
    error(e) {
      emit('diagnostic', 'Stream disconnected');
      options.onError?.(e);
    },
  });
  const stop = untilLogout(disconnect);
  return () => {
    stop();
    close();
  };
}
export async function postAction(url: string, command: Command) {
  const response = await fetch(url, {
    method: 'POST',
    // A sign-in page is not an answer.
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!response.ok) throw Error('Action declined or expired');
}
export function connectSocket(socket: WebSocket, options: LiveOptions = {}) {
  const { message, close } = follow(options);
  const listen = (e: MessageEvent) => void message(e.data);
  socket.addEventListener('message', listen);
  return untilLogout(() => {
    socket.removeEventListener('message', listen);
    close();
  });
}
export function LiveNotifications({ url, ...options }: LiveOptions & { url: string }) {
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
