'use client';
import { useEffect, useRef } from 'react';
import { emit } from './emit.js';
import { toast } from './renderer.js';
import { parseFrame } from './flow.js';
import { openStream } from './stream.js';
import { createLiveReceiver, frameReceiver, type Command, type LiveOptions } from './live-receiver.js';
export { createLiveReceiver, type Command, type LiveOptions };
function follow(options: LiveOptions) {
  const receive = frameReceiver(options);
  const open = new Set<string>();
  return {
    /** Returns whether it was the last update of its job. */
    message(data: string) {
      try {
        const frame = parseFrame(data);
        const { id, done } = frame;
        if (!receive(frame)) return false;
        // A result outlives its connection. It leaves when its time runs out or someone closes it.
        if (done) open.delete(id);
        else open.add(id);
        return done;
      } catch (error) {
        emit('diagnostic', 'Invalid update');
        options.onError?.(error);
        return false;
      }
    },
    close() {
      for (const id of open) toast.dismiss(id);
    },
  };
}
export function connectLive(url: string, options: LiveOptions = {}) {
  const { message, close } = follow({ onAction: (cmd) => postAction(url, cmd), ...options });
  const stop = openStream(url, {
    message(data) {
      if (message(data)) stop();
    },
    error(e) {
      emit('diagnostic', 'Stream disconnected');
      options.onError?.(e);
    },
  });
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
  return () => {
    socket.removeEventListener('message', listen);
    close();
  };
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
