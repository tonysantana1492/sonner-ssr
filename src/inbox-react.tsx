'use client';
import { useRef, useEffect } from 'react';
import { mountInbox, type InboxOptions } from './inbox.js';
import type { InboxSettings } from './agent.js';
export function NotificationInbox({ settings, ...options }: InboxOptions & { settings?: InboxSettings }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scope, accent, radius, theme, onOpen, onError } = options;
  useEffect(() => {
    if (ref.current)
      return mountInbox(ref.current, settings, {
        scope,
        ...(accent && { accent }),
        ...(radius !== undefined && { radius }),
        ...(theme && { theme }),
        ...(onOpen && { onOpen }),
        ...(onError && { onError }),
      });
  }, [scope, settings, accent, radius, theme, onOpen, onError]);
  return <div ref={ref} />;
}
