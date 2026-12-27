'use client';
import { useRef, useEffect } from 'react';
import { mountInbox, type InboxOptions } from './inbox.js';
import type { InboxSettings } from './agent.js';
export function NotificationInbox({ settings, ...options }: InboxOptions & { settings?: InboxSettings }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scope, accent, radius, theme } = options;
  const words = options.labels && JSON.stringify(options.labels);
  // Inline callbacks and settings are new objects on every render. Mounting again would drop the search.
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  const config = settings && JSON.stringify(settings);
  useEffect(() => {
    if (ref.current)
      return mountInbox(ref.current, config && JSON.parse(config), {
        scope,
        ...(accent && { accent }),
        ...(radius !== undefined && { radius }),
        ...(theme && { theme }),
        ...(words && { labels: JSON.parse(words) }),
        onOpen: (item) => latest.current.onOpen?.(item),
        onError: (error) => latest.current.onError?.(error),
      });
  }, [scope, config, accent, radius, theme, words]);
  return <div ref={ref} />;
}
