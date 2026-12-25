'use client';
import { Component, createRef, isValidElement, useSyncExternalStore, type ReactNode, type Ref } from 'react';
import { toast, Toaster, type ToastT } from './renderer.js';
import { sonnerAdapter } from './sonner.js';
import { FlashReceiver } from './client.js';
import { createFlash, type Flash } from './core.js';
import type { Delivery } from './transport.js';
import { Quick, type Buttons } from './quick.mjs';
import { statusIcon } from './presets.mjs';
import {
  decodeNotification,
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
  instance,
  preview = false,
  simulate,
  anchor,
  onExpire,
}: {
  doc: NotificationJSON;
  event: Flash;
  instance?: string;
  anchor?: Ref<HTMLDivElement> | undefined;
  preview?: boolean;
  simulate?: Simulate | undefined;
  onExpire?: (() => void) | undefined;
}) {
  const b = doc.behavior ?? {};
  return (
    <Quick
      event={event}
      instance={instance}
      preview={preview}
      simulate={simulate}
      close={(auto) => {
        if (auto) onExpire?.();
        if (!preview) toast.dismiss(event.id);
      }}
      quick={{
        layout: doc.expanded ? 'expandable' : 'bottom',
        pause: b.pauseOnExpand,
        startExpanded: b.startExpanded,
        sticky: b.sticky,
        gestures: b.gestures ?? true,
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
const pictured = (contents: Block[]): boolean =>
  contents.some((b) => ['icon', 'avatar', 'image'].includes(b.kind) || ('children' in b && pictured(b.children)));
// The id in the document names the card, so sending it again updates that card.
const named = (doc: NotificationJSON, event: Flash) => (doc.id ? { ...event, id: doc.id } : event);
function asFlash(doc: NotificationJSON) {
  return named(doc, createFlash(doc.type, notificationTitle(doc), { duration: doc.behavior?.duration ?? 4000 }));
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
export function showNotification(
  input: unknown,
  options: {
    event?: Flash;
    simulate?: Simulate;
    instanceKey?: string;
    /** Every card now uses the mounted viewport. Kept so existing calls compile. */
    localViewport?: boolean;
    /** A card without `appearance` looks like the other toasts of the viewport: its theme, colors and icons. */
    themed?: boolean;
    /** The work goes on. A themed card shows the loading icon. */
    running?: boolean;
    /** Someone closed the card. Not called when its time runs out. */
    onClose?: () => void;
  } = {},
) {
  const doc = parseNotification(input),
    event = options.event ?? asFlash(doc),
    instance = options.instanceKey ?? event.id + event.issuedAt;
  let expired = false;
  const themed = options.themed && !doc.appearance;
  return toast[themed && options.running && doc.type === 'info' ? 'loading' : doc.type](
    <Carry
      doc={doc}
      render={(anchor) => (
        <Body
          key={instance}
          instance={instance}
          doc={doc}
          event={event}
          simulate={options.simulate}
          anchor={anchor}
          onExpire={() => {
            expired = true;
          }}
        />
      )}
    />,
    {
      ...(themed ? { className: 'ssr-themed' } : view(doc)),
      id: event.id,
      replace: true,
      hapticKey: notificationTitle(doc),
      ...(doc.behavior?.vibrate !== undefined && { haptics: doc.behavior.vibrate }),
      onDismiss: () => expired || options.onClose?.(),
      ...(doc.behavior?.closeButton !== undefined && { closeButton: doc.behavior.closeButton }),
      ...(!(themed && !pictured(doc.content)) && { icon: null }),
      duration: Infinity,
    },
  );
}
const decoded = new WeakMap<Flash, NotificationJSON | undefined>();
function carried(event: Flash) {
  if (!decoded.has(event))
    try {
      decoded.set(event, decodeNotification(event));
    } catch {
      decoded.set(event, undefined);
      console.warn('Sonner SSR: invalid JSON notification or missing template. Showing the title only.');
    }
  return decoded.get(event);
}
const mediaQuery = (query: string) => {
  const subscribe = (fn: () => void) => {
    const list = matchMedia(query);
    list.addEventListener('change', fn);
    return () => list.removeEventListener('change', fn);
  };
  return () =>
    useSyncExternalStore(
      subscribe,
      () => matchMedia(query).matches,
      () => false,
    );
};
const useMobile = mediaQuery('(max-width: 600px)'),
  useDark = mediaQuery('(prefers-color-scheme: dark)');
export function JsonHost({
  deliveries = [],
  documents = {},
  flash,
  haptics = false,
}: {
  deliveries?: Delivery[];
  documents?: Record<string, NotificationJSON>;
  /** Read the public messages of this browser instead. See `secure` in FlashReceiver. */
  flash?: { secure: boolean };
  /** Vibrate the phone when a card arrives or its news changes. `behavior.vibrate` decides for one card. */
  haptics?: boolean;
}) {
  const mobile = useMobile(),
    dark = useDark();
  // Cards differ in theme and limit, yet one position is always one stack.
  const arrange = ({ title }: ToastT) => {
    if (!isValidElement<{ doc: NotificationJSON }>(title) || title.type !== Carry) return;
    const { position = 'bottom-right', mobile: small, theme, limit = 3 } = title.props.doc.appearance ?? {};
    return {
      position: (mobile && small) || position,
      theme: theme && theme !== 'system' ? theme : dark ? ('dark' as const) : ('light' as const),
      limit,
    };
  };
  const find = (event: Flash) =>
    flash ? carried(event) : Object.hasOwn(documents, event.id) ? documents[event.id] : undefined;
  const render = (event: Flash) => {
    const doc = find(event);
    if (doc) showNotification(doc, { event: named(doc, event) });
    else sonnerAdapter()(event);
  };
  return (
    <>
      <Toaster closeButton haptics={haptics} arrange={arrange} />
      <FlashReceiver
        {...(flash ?? { deliveries })}
        dedupeMs={(event) => (find(event)?.behavior?.grouping ? 800 : 0)}
        adapter={render}
      />
    </>
  );
}
