'use client';
import { Component, createRef, useContext, type ReactNode, type Ref } from 'react';
import { adopt } from './adopt.js';
import { logoutVersion } from './disconnect.js';
import { emit } from './emit.js';
import { defaultsFor, type Appearance } from './card-loader.js';
import { refresh, Texts } from './renderer.js';
import { dismiss, send } from './toast-store.js';
import type { Durations, Flash } from './core.js';
import { createFlash } from './create-flash.js';
import { Quick, statusIcon, type Buttons } from './quick.mjs';
import css from './cards-css.js';
import {
  composeNotification,
  decodeNotification,
  parseNotification,
  notificationDescription,
  notificationTitle,
  type Block,
  type IconSource,
  type JsonAction,
  type MessageInput,
  type NotificationJSON,
} from './json.js';

import { view, mediaURL, tint } from './json-view.js';
import { glow } from './glow.js';
import { say, type Labels } from './labels.js';
import { media } from './media.js';
import { morph, shoot, type Shot } from './motion.js';
function picture(source: IconSource, alt = '', size = 20, kind = 'icon') {
  const url = mediaURL(source),
    style = tint(source);
  if (style)
    return (
      <span
        className={'json-' + kind}
        role="img"
        aria-label={alt || undefined}
        aria-hidden={!alt || undefined}
        style={{ ...style, width: size, height: size }}
      />
    );
  // biome-ignore lint/performance/noImgElement: static SVG data images must work outside Next.js.
  return <img className={'json-' + kind} alt={alt} width={size} height={size} referrerPolicy="no-referrer" src={url} />;
}
function blocks(contents: Block[], buttons: Buttons, labels?: Labels): ReactNode {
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
            <span style={{ display: 'block', width: block.size ?? 22, color: 'var(--mark)' }}>
              {statusIcon(block.name)}
            </span>
          ) : (
            picture(block, block.alt, block.size ?? 22)
          );
        case 'avatar':
        case 'image':
          return picture(block, block.alt, block.size ?? (block.kind === 'avatar' ? 40 : 124), block.kind);
        case 'divider':
          return <hr />;
        case 'spacer':
          return <div style={{ height: block.size ?? 8, width: block.size ?? 8 }} />;
        case 'progress':
          return <progress value={block.value} max={100} aria-label={block.label ?? say(labels, 'Progress')} />;
        case 'expandable':
          return (
            <details>
              <summary>{block.label ?? say(labels, 'Details')}</summary>
              {blocks(block.children, buttons, labels)}
            </details>
          );
        case 'row':
        case 'column':
          return (
            <div className={'json-' + block.kind} style={{ gap: block.gap ?? 6 }}>
              {blocks(block.children, buttons, labels)}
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
export interface CardOptions {
  event?: Flash;
  simulate?: Simulate;
  instanceKey?: string;
  /** The times of the receiver. They come before those of the Toaster. */
  durations?: Durations | undefined;
  /** The work goes on. A card with the ordinary look shows the loading icon. */
  running?: boolean;
  /** Someone closed the card. Not called when its time runs out. */
  onClose?: () => void;
}
function Body({
  doc,
  event,
  instance,
  round,
  preview = false,
  simulate,
  anchor,
  onExpire,
}: {
  doc: NotificationJSON;
  event: Flash;
  instance?: string;
  /** What an action says belongs to one round. A new one starts clean. */
  round?: unknown;
  anchor?: Ref<HTMLDivElement> | undefined;
  preview?: boolean;
  simulate?: Simulate | undefined;
  onExpire?: (() => void) | undefined;
}) {
  const b = doc.behavior ?? {},
    labels = useContext(Texts);
  return (
    <>
      <style href="sonner-ssr-cards" precedence="low" ref={(el) => adopt(el, css)}>
        {css}
      </style>
      <Quick
        event={event}
        labels={labels}
        instance={instance}
        round={round}
        preview={preview}
        simulate={simulate}
        close={(auto) => {
          if (auto) onExpire?.();
          if (!preview) dismiss(event.id);
        }}
        quick={{
          layout: doc.expanded ? 'expandable' : 'bottom',
          pause: b.pauseOnExpand,
          startExpanded: b.startExpanded,
          sticky: b.sticky || event.duration === Infinity,
          gestures: b.gestures ?? true,
          progress: b.progress ?? doc.appearance?.preset === 'progress',
        }}
        renderIcon={(icon) => (icon && typeof icon === 'object' ? picture(icon) : null)}
        renderBody={(buttons) => (
          <div ref={anchor} className="qa-text json-body">
            {blocks(doc.content, buttons, labels)}
          </div>
        )}
        renderExpanded={(buttons) =>
          doc.expanded ? <div className="json-expanded">{blocks(doc.expanded, buttons, labels)}</div> : null
        }
      />
    </>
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
export function asFlash(doc: NotificationJSON, id = doc.id) {
  const description = notificationDescription(doc);
  const event = createFlash(doc.type, notificationTitle(doc), description ? { description } : {});
  return id ? { ...event, id } : event;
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
const narrow = '(max-width: 600px)',
  night = '(prefers-color-scheme: dark)';
let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  for (const query of [narrow, night]) media(query).addEventListener('change', refresh);
}
/** Only what the card asks for. Its Toaster decides the rest. */
function place({ position, mobile, theme, limit }: Appearance) {
  watch();
  return {
    position: (media(narrow).matches && mobile) || position,
    theme: theme !== 'system' ? theme : media(night).matches ? ('dark' as const) : ('light' as const),
    limit,
  };
}
export function showCard(input: unknown, options: CardOptions = {}) {
  let doc = composeNotification(input);
  const base = options.event ?? asFlash(doc),
    defaults = defaultsFor(base.toasterId) ?? {},
    appearance = doc.appearance ?? defaults.appearance;
  // Without a design of its own, the card looks like the other toasts of its Toaster.
  const themed = !appearance;
  if (appearance) doc = { ...doc, appearance };
  const event = {
      ...base,
      duration:
        doc.behavior?.duration ??
        base.duration ??
        // As in the renderer, 0 is the same as nothing.
        (options.durations?.[doc.type] ||
          defaults.toastOptions?.duration ||
          defaults.durations?.[doc.type] ||
          defaults.duration ||
          4000),
    },
    // An update keeps the focus and the open section, unless it asks for another start.
    instance = options.instanceKey ?? event.id + ':' + !!doc.behavior?.startExpanded;
  let expired = false;
  return send(themed && options.running && doc.type === 'info' ? 'loading' : doc.type)(
    <Carry
      doc={doc}
      render={(anchor) => (
        <Body
          key={instance}
          instance={instance}
          round={options.instanceKey ?? event}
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
      // A card that brings its design keeps it, also where the Toaster leaves the design of toasts to the page.
      ...(themed ? { className: 'ssr-themed' } : { ...view(doc), unstyled: false }),
      id: event.id,
      ...(event.toasterId && { toasterId: event.toasterId }),
      replace: true,
      card: doc.behavior?.gestures === false ? 'still' : true,
      hapticKey: notificationTitle(doc),
      ...(doc.behavior?.vibrate !== undefined && { haptics: doc.behavior.vibrate }),
      onDismiss: () => expired || options.onClose?.(),
      ...(doc.behavior?.closeButton !== undefined && { closeButton: doc.behavior.closeButton }),
      ...(!(themed && !pictured(doc.content)) && { icon: null }),
      duration: Infinity,
      ...(appearance && { place: () => place(appearance) }),
    },
  );
}
/** Draw a message of the server and return its id. Nothing when it is plain text, or does not fit in a card. */
export function receiveCard(event: Flash, message: MessageInput, durations?: Durations, card?: NotificationJSON) {
  // A Toaster with a design draws plain messages as cards.
  const doc = card ?? readCard(event) ?? (defaultsFor(event.toasterId)?.appearance && message);
  try {
    // The id in the document names the card, so sending it again updates that card.
    return doc && showCard(doc, { event: doc.id ? { ...event, id: doc.id } : event, durations });
  } catch (error) {
    // A translation can be empty or longer than a card allows. The message was valid, so it still shows.
    console.warn('Sonner SSR:', error);
  }
}
/** What toast.send does. The history of the page learns about the card. */
export function sendCard(input: unknown, options?: Pick<CardOptions, 'onClose'>) {
  const doc = composeNotification(input);
  const event = asFlash(doc);
  // A synchronous toast subscriber may sign out while showCard publishes.
  const session = logoutVersion;
  const id = showCard(doc, { ...options, event });
  if (session === logoutVersion) emit('delivered', event);
  return id;
}
const decoded = new WeakMap<Flash, NotificationJSON | undefined>();
/** The document that a message carries. Undefined, with a warning, when it cannot be read. */
export function readCard(event: Flash) {
  if (!decoded.has(event))
    try {
      decoded.set(event, decodeNotification(event));
    } catch {
      decoded.set(event, undefined);
      console.warn('Sonner SSR: invalid JSON notification or missing template. Showing the title only.');
    }
  return decoded.get(event);
}
