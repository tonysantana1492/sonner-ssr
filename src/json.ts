import * as tag from './rule-tags.js';
import schema from './schema.js';
import { documentText, type Kind, type Flash, type Metadata } from './core.js';
import { descriptionLength, shorten, titleLength } from './shorten.js';
import type { QuickAction, Design } from './design-types.js';
export type IconSource = { url: string } | { svg: string };
type Visits = 'link' | 'share' | 'download';
export type JsonAction = Omit<QuickAction, 'icon' | 'type' | 'value'> & {
  icon?: 'none' | IconSource | QuickAction['icon'];
} & (
    | { type: Visits; url: string; value?: string | undefined }
    | { type: 'copy'; value: string; url?: undefined }
    | { type: Exclude<QuickAction['type'], Visits | 'copy'>; value?: string | undefined; url?: undefined }
  );
export type Block =
  | { kind: 'title' | 'description' | 'text' | 'badge'; text: string; color?: string; size?: number; weight?: number }
  | ({ kind: 'icon'; size?: number } & ((IconSource & { alt?: string }) | { name: Kind; alt?: never }))
  | { kind: 'avatar' | 'image'; url: string; size?: number; alt?: string }
  | { kind: 'row' | 'column' | 'expandable'; children: Block[]; gap?: number; label?: string }
  | { kind: 'progress'; value: number; label?: string }
  | { kind: 'divider' | 'spacer'; size?: number }
  | {
      kind: 'actions';
      items: JsonAction[];
      layout?: 'inline' | 'icons' | 'bottom';
      labels?: boolean;
      /** Draw a line above the row. */ divider?: boolean;
    };
export interface NotificationJSON {
  version: 1;
  id?: string | undefined;
  $schema?: string;
  type: Kind;
  appearance?: Omit<Design, 'quick' | 'grouping' | 'preset'> & {
    preset?: Exclude<Design['preset'], 'default' | undefined>;
    padding?: number;
    motionMs?: number;
    distance?: number;
    easing?: 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'spring';
    font?: 'system' | 'serif' | 'mono' | 'rounded';
    motion?: 'slide' | 'fade' | 'pop';
    background?: string;
    foreground?: string;
  };
  behavior?: {
    duration?: number;
    closeButton?: boolean;
    pauseOnExpand?: boolean;
    startExpanded?: boolean;
    sticky?: boolean;
    gestures?: boolean;
    vibrate?: boolean;
    progress?: boolean;
    grouping?: boolean;
  };
  content: Block[];
  expanded?: Block[] | undefined;
}
// Generated from the public JSON schema in scripts/schema.mjs.
type Rule =
  | [typeof tag.VERSION]
  | [typeof tag.BOOL]
  | [typeof tag.BLOCK]
  | [typeof tag.TEXT, number, string?]
  | [typeof tag.INT, number, number]
  | [typeof tag.ENUM, string[]]
  | [typeof tag.CHOICE, Rule[]]
  | [typeof tag.ARRAY, Rule, number]
  | [typeof tag.OBJECT, { [key: string]: Rule }, string[]];
const [root, blockRule] = schema as [Rule, Rule];
// The standalone build reports the field path. Editors also include the explanation.
declare const __SONNER_WEB__: boolean;
function fail(path: string, reason = 'invalid value'): never {
  throw new TypeError(path + ' — ' + reason);
}
function check(r: Rule, v: unknown, path: string, depth: number) {
  if (depth > 18) fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'nesting too deep' : undefined);
  if (r[0] === tag.BLOCK) r = blockRule;
  if (r[0] === tag.CHOICE) {
    const candidates = r[1].filter((c) => {
      if (c[0] === tag.ENUM) return typeof v === 'string';
      if (c[0] !== tag.OBJECT || !v || typeof v !== 'object') return false;
      const kind = c[1].kind;
      return (
        c[2].every((k) => Object.hasOwn(v, k)) &&
        (!kind || (kind[0] === tag.ENUM && kind[1].includes(String((v as Block).kind))))
      );
    });
    if (candidates.length !== 1)
      fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'unknown block or missing required fields' : undefined);
    r = candidates[0] as Rule;
  }
  if (r[0] === tag.VERSION) {
    if (v !== 1) fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'expected version 1' : undefined);
  } else if (r[0] === tag.OBJECT) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) fail(path);
    for (const name of r[2])
      if (!Object.hasOwn(v, name))
        fail(path + '.' + name, typeof __SONNER_WEB__ === 'undefined' ? 'required' : undefined);
    for (const [k, value] of Object.entries(v)) {
      const field = path + '.' + k;
      if (!Object.hasOwn(r[1], k)) fail(field, typeof __SONNER_WEB__ === 'undefined' ? 'unknown field' : undefined);
      check(r[1][k] as Rule, value, field, depth + 1);
    }
    const x = v as Record<string, unknown>;
    if (x.type && ['link', 'share', 'download'].includes(String(x.type)) !== !!x.url)
      fail(
        path + '.url',
        typeof __SONNER_WEB__ === 'undefined' ? (x.url ? 'unexpected for this action' : 'required') : undefined,
      );
    if (x.type === 'copy' && !x.value)
      fail(path + '.value', typeof __SONNER_WEB__ === 'undefined' ? 'required' : undefined);
  } else if (r[0] === tag.ARRAY) {
    if (!Array.isArray(v) || !v.length || v.length > r[2])
      fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'invalid list length' : undefined);
    for (const [i, entry] of v.entries()) check(r[1], entry, path + '[' + i + ']', depth + 1);
  } else if (r[0] === tag.ENUM) {
    if (typeof v !== 'string' || !r[1].includes(v))
      fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'expected one of ' + r[1].join(', ') : undefined);
  } else if (r[0] === tag.TEXT) {
    if (typeof v !== 'string' || !v.trim() || [...v].length > r[1] || (r[2] && !new RegExp(r[2]).test(v)))
      fail(
        path,
        typeof __SONNER_WEB__ === 'undefined'
          ? r[2]?.startsWith('^#')
            ? 'expected a color such as #3164cd'
            : 'expected a text of 1 to ' + r[1] + ' characters' + (r[2] ? ' in the right format' : '')
          : undefined,
      );
    if (path.endsWith('.url')) {
      let url: URL;
      try {
        url = new URL(v, 'https://local.invalid');
      } catch {
        fail(path);
      }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || /[\\\s]/.test(v))
        fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'unsafe URL' : undefined);
    }
    if (path.endsWith('.svg')) {
      if (
        !/(?:<\/svg>|\/>)\s*$/.test(v) ||
        /<(?!\/?(?:svg|path|circle|rect|g|ellipse|line|polyline|polygon|title|desc|defs|linearGradient|radialGradient|stop|clipPath|mask)(?=[\s/>]))|\bon[a-z]+\s*=|href\s*=|\bstyle\s*=|javascript:|url\((?!#)|&/i.test(
          v,
        )
      )
        fail(path, typeof __SONNER_WEB__ === 'undefined' ? 'use a static SVG with shapes only' : undefined);
    }
  } else if (r[0] === tag.INT) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < r[1] || v > r[2])
      fail(path, typeof __SONNER_WEB__ === 'undefined' ? `expected a whole number from ${r[1]} to ${r[2]}` : undefined);
  } else if (r[0] !== tag.BOOL || typeof v !== 'boolean') fail(path);
}
export function parseNotification(input: unknown): NotificationJSON {
  const raw = typeof input === 'string' ? input : JSON.stringify(input);
  if (!raw) fail('notification');
  if (new TextEncoder().encode(raw).length > 65536)
    fail('notification', typeof __SONNER_WEB__ === 'undefined' ? 'maximum 64 KiB' : undefined);
  const doc = JSON.parse(raw);
  check(root, doc, 'notification', 0);
  return doc;
}
// A valid design near the wire limit must remain importable after formatting.
export function formatNotification(input: unknown) {
  const doc = parseNotification(input);
  const pretty = JSON.stringify(doc, null, 2);
  return new TextEncoder().encode(pretty).length <= 65536 ? pretty : JSON.stringify(doc);
}
export interface MessageInput {
  type: Kind;
  /** `toast.send` with the same id updates the card. In realtime each `send` is a new one: update the job of `start`. */
  id?: string | undefined;
  title: string;
  description?: string | undefined;
  icon?: string | IconSource | undefined;
  actions?: JsonAction[] | undefined;
  appearance?: NotificationJSON['appearance'] | undefined;
  behavior?: NotificationJSON['behavior'] | undefined;
}
// A result is often the message of an error. An empty or very long one must not leave its card loading.
export const titled = (text: string, name: string) =>
  shorten(String(text ?? '').replaceAll('\0', ''), 480).trim() || name;
export function composeNotification(input: unknown): NotificationJSON {
  if (!input || typeof input !== 'object' || !('title' in input)) return parseNotification(input);
  const { title, description = '', icon = '', actions = [], ...props } = input as MessageInput;
  if (!Array.isArray(actions)) fail('notification.actions');
  const short = (text: string) => (typeof text === 'string' ? shorten(text, 480) : text);
  const content: Block[] = [{ kind: 'title', text: short(title) }];
  if (description !== '') content.push({ kind: 'description', text: short(description) });
  if (icon !== '')
    content.unshift({
      ...(typeof icon === 'string' ? (icon.trim().startsWith('<') ? { svg: icon } : { url: icon }) : icon),
      kind: 'icon',
    });
  try {
    return parseNotification({
      ...props,
      version: 1,
      content,
      ...(actions.length && { expanded: [{ kind: 'actions', items: actions }] }),
    });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    // The application wrote icon and actions, and not the blocks that they become.
    throw new TypeError(
      error.message
        .replace(/^(notification\.)content\[(\d)\](?:\.text)?/, (_, start, i) => start + content[i]?.kind)
        .replace(/^(notification\.)expanded\[0\]\.items/, '$1actions'),
    );
  }
}
export type Variables = Record<string, string | number | boolean>;
export type Templates = Record<string, unknown>;
export function resolveTemplate(templates: Templates, name: string, variables: Variables = {}) {
  if (!Object.hasOwn(templates, name)) {
    const names = Object.keys(templates).join(', ');
    fail('template', `unknown name ${name}. This server has${names ? ': ' + names : ' no templates'}`);
  }
  const json = JSON.stringify(templates[name], (key, value) => {
    if (typeof value !== 'string' || !['text', 'url', 'label', 'value', 'alt'].includes(key)) return value;
    return value.replace(/\{\{([\w.-]+)\}\}/g, (_, k) => {
      if (!Object.hasOwn(variables, k) || !['string', 'number', 'boolean'].includes(typeof variables[k]))
        fail('variables.' + k);
      return key === 'url' ? encodeURIComponent(String(variables[k])) : String(variables[k]);
    });
  });
  return parseNotification(json);
}
function firstText(blocks: Block[], kinds: string[]): string | undefined {
  for (const block of blocks) {
    if (kinds.includes(block.kind) && 'text' in block && block.text.trim()) return block.text;
    const text = 'children' in block && firstText(block.children, kinds);
    if (text) return text;
  }
}
export function notificationTitle(doc: NotificationJSON) {
  return shorten(firstText(doc.content, ['title']) || doc.id || doc.type, titleLength);
}
/** @internal */
export const notificationDescription = (doc: NotificationJSON) =>
  shorten(firstText(doc.content, ['description', 'text']) ?? '', descriptionLength) || undefined;
export function encodeNotification(input: unknown): Metadata {
  const data = JSON.stringify(input);
  if (data.length > 1760)
    throw new RangeError('Design too large for a cookie. Register it as a template and use toast.template().');
  const metadata: Record<string, string> = { jsonFormat: 'v1' };
  let i = 0;
  for (let pos = 0; pos < data.length; pos += 160) metadata['json' + i++] = data.slice(pos, pos + 160);
  return metadata;
}
export function decodeNotification(event: Flash, templates: Templates = {}) {
  const data = documentText(event);
  if (data === undefined) return;
  const input = JSON.parse(data);
  if (!input || typeof input !== 'object') fail('notification');
  return input.template ? resolveTemplate(templates, input.template, input.variables) : parseNotification(input);
}
