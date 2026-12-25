'use client';
import { createElement, useEffect } from 'react';
import type { payload } from './channels.js';
import { JsonHost, showNotification } from './json-client.js';
import { createQueue } from './queue.js';
export { createQueue as createSmart, inboxChannel } from './queue.js';
export const toastChannel = ({ notification }: ReturnType<typeof payload>) => showNotification(notification);
type Priority = { group?: string; critical?: boolean };
const receivers = new Map<string, (input: unknown, p: Priority) => unknown>();
export function notify(input: unknown, { scope = 'default', ...priority }: Priority & { scope?: string } = {}) {
  const receive = receivers.get(scope);
  if (!receive) throw Error('Mount a smart Toaster for this scope first');
  return receive(input, priority);
}
export function Toaster({
  smart = false,
  persist = false,
  scope = 'default',
  delay = 350,
}: {
  smart?: boolean;
  persist?: boolean;
  scope?: string;
  delay?: number;
}) {
  useEffect(() => {
    const queue = smart ? createQueue({ scope, persist, delay }) : undefined;
    const receive =
      (queue?.send as ((input: unknown, p: Priority) => unknown) | undefined) ??
      ((input: unknown) => showNotification(input));
    receivers.set(scope, receive);
    return () => {
      if (receivers.get(scope) === receive) receivers.delete(scope);
      queue?.dispose();
    };
  }, [scope, delay, smart, persist]);
  return createElement(JsonHost, {});
}
