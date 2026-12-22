'use client';
import { Component, createRef, type ReactNode, type Ref } from 'react';
import { FlashViewport, toast, useSonner, sonnerAdapter } from './sonner.js';
import { FlashReceiver } from './client.js';
import { createFlash, type Flash } from './core.js';
import type { Delivery } from './transport.js';
import { Quick, type Buttons } from './quick.mjs';
import { viewport, statusIcon } from './presets.mjs';
import {
  parseNotification,
  notificationTitle,
  type Block,
  type IconSource,
  type JsonAction,
  type NotificationJSON,
} from './json.js';

import { view, mediaURL } from './json-view.js';
import { glow } from './glow.js';
import { morph, shoot, type Shot } from './motion.js';
function media(source: IconSource, alt = '', size = 20, kind = 'icon') {
  const url = mediaURL(source);
  // biome-ignore lint/performance/noImgElement: static SVG data images must work outside Next.js.
  return <img className={'json-' + kind} alt={alt} width={size} height={size} referrerPolicy="no-referrer" src={url} />;
}
function blocks(contents: Block[], buttons: Buttons): ReactNode {
  return contents.map((block, i) => {
    const body = () => {
      switch (block.kind) {
        case 'title':
        case 'text':
        case 'description':
        case 'badge':
          return (
            <span
              style={{
                display: block.size && block.kind !== 'badge' ? 'block' : undefined,
                fontSize: block.size,
                color: block.color,
                fontWeight: block.weight,
              }}
            >
              {block.text}
            </span>
          );
        case 'icon':
          return 'name' in block ? (
            <span style={{ display: 'block', width: block.size ?? 22, color: 'var(--tone)' }}>
              {statusIcon(block.name)}
            </span>
          ) : (
            media(block, block.alt, block.size)
          );
        case 'avatar':
        case 'image':
          return media(block, block.alt, block.size ?? (block.kind === 'avatar' ? 40 : 124), block.kind);
        case 'divider':
          return <hr />;
        case 'spacer':
          return <div style={{ height: block.size ?? 8, width: block.size ?? 8 }} />;
        case 'progress':
          return <progress value={block.value} max={100} aria-label={block.label ?? 'Progress'} />;
        case 'expandable':
          return (
            <details>
              <summary>{block.label ?? 'Details'}</summary>
              {blocks(block.children, buttons)}
            </details>
          );
        case 'row':
        case 'column':
          return (
            <div className={'json-' + block.kind} style={{ gap: block.gap ?? 6 }}>
              {blocks(block.children, buttons)}
            </div>
          );
        case 'actions':
          return buttons(
            block.items.map((a) => (a.url ? { ...a, value: a.url } : a)),
            (block.layout ?? 'bottom') + (block.divider ? ' qa-line' : ''),
            block.labels ?? true,
          );
      }
    };
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: blocks have stable positions within an immutable notification.
      <div key={i} className={'json-block json-block-' + block.kind}>
        {body()}
      </div>
    );
  });
}
type Simulate = (action: JsonAction) => unknown;
function Body({
  doc,
  event,
  preview = false,
  simulate,
  anchor,
}: {
  doc: NotificationJSON;
  event: Flash;
  anchor?: Ref<HTMLDivElement> | undefined;
  preview?: boolean;
  simulate?: Simulate | undefined;
}) {
  const b = doc.behavior ?? {};
  return (
    <Quick
      event={event}
      preview={preview}
      simulate={simulate}
      close={() => {
        if (!preview) toast.dismiss(event.id);
      }}
      quick={{
        layout: doc.expanded ? 'expandable' : 'bottom',
        pause: b.pauseOnExpand,
        startExpanded: b.startExpanded,
        sticky: b.sticky,
        gestures: b.gestures ?? true,
        vibrate: b.vibrate,
        progress: b.progress ?? doc.appearance?.preset === 'progress',
      }}
      renderIcon={(icon) => (icon && typeof icon === 'object' ? media(icon) : null)}
      renderBody={(buttons) => (
        <div ref={anchor} className="qa-text json-body">
          {blocks(doc.content, buttons)}
        </div>
      )}
      renderExpanded={(buttons) =>
        doc.expanded ? <div className="json-expanded">{blocks(doc.expanded, buttons)}</div> : null
      }
    />
  );
}
// React replaces the card before effects run. The outgoing state is measured just before that commit.
class Carry extends Component<{ doc: NotificationJSON; render: (anchor: Ref<HTMLDivElement>) => ReactNode }> {
  anchor = createRef<HTMLDivElement>();
  panel() {
    return this.anchor.current?.closest<HTMLElement>('[data-sonner-toast]');
  }
  override componentDidMount() {
    const panel = this.panel(),
      { appearance: a, type } = this.props.doc;
    if (panel && a?.glow) glow(panel, type, a.accent);
  }
  override getSnapshotBeforeUpdate(prev: Readonly<{ doc: NotificationJSON }>) {
    const panel = this.panel();
    return (prev.doc !== this.props.doc && panel && shoot(panel)) || null;
  }
  override componentDidUpdate(_: unknown, __: unknown, shot?: Shot | null) {
    const panel = this.panel();
    if (panel && shot) morph(panel, shot);
  }
  override render() {
    return this.props.render(this.anchor);
  }
}
function asFlash(doc: NotificationJSON) {
  return createFlash(doc.type, notificationTitle(doc), { duration: doc.behavior?.duration ?? 4000 });
}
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
const prefix = 'json:';
export function showNotification(
  input: unknown,
  options: { event?: Flash; simulate?: Simulate; instanceKey?: string; localViewport?: boolean } = {},
) {
  const doc = parseNotification(input),
    event = options.event ?? asFlash(doc),
    a = doc.appearance ?? {};
  const toasterId =
    prefix + JSON.stringify([a.position ?? 'bottom-right', a.mobile ?? null, a.theme ?? 'system', a.limit ?? 3]);
  return toast[doc.type](
    <Carry
      doc={doc}
      render={(anchor) => (
        <Body
          key={options.instanceKey ?? event.id}
          doc={doc}
          event={event}
          simulate={options.simulate}
          anchor={anchor}
        />
      )}
    />,
    {
      ...view(doc),
      id: event.id,
      ...(!options.localViewport && { toasterId }),
      ...(doc.behavior?.closeButton !== undefined && { closeButton: doc.behavior.closeButton }),
      icon: null,
      duration: Infinity,
    },
  );
}
export function JsonHost({
  deliveries = [],
  documents = {},
}: {
  deliveries?: Delivery[];
  documents?: Record<string, NotificationJSON>;
}) {
  const { toasts } = useSonner();
  const ids = new Set(
    toasts.flatMap((t) =>
      t.toasterId?.startsWith(prefix) && /^json:\[[a-z0-9",\-]+\]$/.test(t.toasterId) ? [t.toasterId] : [],
    ),
  );
  const groups = deliveries.filter(
    (d) => Object.hasOwn(documents, d.event.id) && documents[d.event.id]?.behavior?.grouping,
  );
  const rest = deliveries.filter((d) => !groups.includes(d));
  const render = (event: Flash) => {
    const doc = Object.hasOwn(documents, event.id) ? documents[event.id] : undefined;
    if (doc) showNotification(doc, { event });
    else sonnerAdapter()(event);
  };
  return (
    <>
      <FlashViewport closeButton />
      {Array.from(ids, (id) => {
        try {
          const [position, mobile, theme, limit] = JSON.parse(id.slice(prefix.length));
          return <FlashViewport key={id} id={id} {...viewport({ position, mobile, theme, limit })} />;
        } catch {
          return null;
        }
      })}
      <FlashReceiver deliveries={groups} dedupeMs={800} adapter={render} />
      <FlashReceiver deliveries={rest} adapter={render} />
    </>
  );
}
