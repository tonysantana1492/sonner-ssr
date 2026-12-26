'use client';
import { useEffect, useRef } from 'react';
import { emit } from './emit.js';
import { toast } from './renderer.js';
import { parseFrame } from './flow.js';
import { openStream } from './stream.js';
import { createLiveReceiver, frameReceiver, type Command, type LiveOptions } from './live-receiver.js';
export { createLiveReceiver, type Command, type LiveOptions };
export function connectLive(url: string, options: LiveOptions = {}) {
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
      emit('diagnostic', 'Invalid update');
      options.onError?.(err);
    }
  };
  const stop = openStream(url, {
    message,
    error(e) {
      emit('diagnostic', 'Stream disconnected');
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
    // A sign-in page is not an answer.
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  if (!response.ok) throw Error('Action declined or expired');
}
export function connectSocket(socket: WebSocket, options: LiveOptions = {}) {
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
