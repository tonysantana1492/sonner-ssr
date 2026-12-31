'use client';
import { useState, useEffect } from 'react';
import { view } from './json-view.js';
import { Body, asFlash, showCard, type Simulate } from './cards.js';
import { notificationTitle, parseNotification, type NotificationJSON } from './json.js';
import { parseFrame, walk } from './flow.js';
import { toast } from './renderer.js';

export function NotificationPreview({ notification, simulate }: { notification: unknown; simulate?: Simulate }) {
  const doc = parseNotification(notification),
    v = view(doc);
  return (
    <div
      {...v}
      className={'style-preview ' + v.className}
      data-position={doc.appearance?.position}
      data-type={doc.type}
    >
      <Body
        key={Number(!!doc.expanded && !!doc.behavior?.startExpanded)}
        doc={doc}
        event={asFlash(doc)}
        preview
        simulate={simulate}
      />
    </div>
  );
}

export function inspectNotification(doc: NotificationJSON) {
  const warnings: string[] = [];
  let title = false;
  walk(doc, (b) => {
    if (b.kind === 'title') title = true;
  });
  if (!title) warnings.push('Check the accessible title');
  if (doc.behavior?.duration && doc.behavior.duration < 3000) warnings.push('Short reading time');
  if (doc.appearance?.foreground && doc.appearance?.background) {
    const lum = (s: string) =>
      [1, 3, 5].reduce((t, i, n) => {
        const c = parseInt(s.slice(i, i + 2), 16) / 255;
        return t + (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * ([0.2126, 0.7152, 0.0722][n] ?? 0);
      }, 0);
    const a = lum(doc.appearance.foreground),
      b = lum(doc.appearance.background);
    if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) warnings.push('Low text contrast');
  }
  return warnings;
}
export function NotificationDevTools() {
  const [entries, set] = useState<{ label: string; doc?: NotificationJSON }[]>([]);
  useEffect(() => {
    const push = (label: string, doc?: NotificationJSON) =>
      set((old) => [{ label, ...(doc && { doc }) }, ...old].slice(0, 40));
    const stop = toast.subscribe((kind, id) => push(kind + ' · ' + id));
    function receive(e: Event) {
      const { notification, seq, sentAt, state, id } = parseFrame((e as CustomEvent).detail);
      if (notification)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const el = document.querySelector('[data-toast-id="' + id + '"]');
            if (!el) push('Not visible · check Toaster, visible limit or dismissal · ' + id);
            else if (!el.textContent?.includes(notificationTitle(notification))) push('Check rendered title · ' + id);
          }),
        );
      if (notification)
        push(
          '#' + seq + ' ' + state + ' · ' + notificationTitle(notification) + ' · ' + (Date.now() - sentAt) + 'ms',
          notification,
        );
    }
    window.addEventListener('sonner-ssr:frame', receive);
    const onError = (e: Event) => push('Live delivery · ' + String((e as CustomEvent).detail));
    window.addEventListener('sonner-ssr:diagnostic', onError);
    return () => {
      window.removeEventListener('sonner-ssr:diagnostic', onError);
      stop();
      window.removeEventListener('sonner-ssr:frame', receive);
    };
  }, []);
  return (
    <details>
      <summary>Notification DevTools ({entries.length})</summary>
      <button type="button" onClick={() => set([])}>
        Clear
      </button>
      <button type="button" onClick={() => toast.error('Simulated error')}>
        Simulate error
      </button>
      {entries.map(({ label, doc }, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: diagnostic entries may be identical
        <details key={index + label}>
          <summary>{label}</summary>
          {doc && (
            <>
              <button type="button" onClick={() => showCard(doc, { simulate: () => 'Simulated' })}>
                Replay
              </button>
              {inspectNotification(doc).join(' · ')}
              <pre>{JSON.stringify(doc, null, 2)}</pre>
            </>
          )}
        </details>
      ))}
    </details>
  );
}
