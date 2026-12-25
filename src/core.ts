import { uid } from './uid.js';
export type Kind = 'success' | 'info' | 'warning' | 'error';
export type Metadata = Readonly<Record<string, string | boolean | number | null>>;
export interface Options {
  id?: string;
  description?: string;
  duration?: number;
  metadata?: Metadata;
  toasterId?: string;
}
export interface Flash extends Options {
  id: string;
  type: Kind;
  title: string;
  issuedAt: number;
  expiresAt: number;
}
export type Adapter = (event: Flash) => void;
export type Durations = Partial<Record<Kind, number>>;

const text = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && v.trim().length > 0;
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype;
const identifier = (v: unknown) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const fields = ['id', 'title', 'description', 'type', 'duration', 'metadata', 'issuedAt', 'expiresAt', 'toasterId'];

function validMetadata(value: unknown) {
  return (
    record(value) &&
    Object.keys(value).length <= 12 &&
    Object.entries(value).every(
      ([key, v]) =>
        identifier(key) &&
        !['__proto__', 'constructor', 'prototype'].includes(key) &&
        (v === null || typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && v.length <= 160)),
    )
  );
}

export function isFlash(value: unknown, now = Date.now()): value is Flash {
  if (!record(value) || !Object.keys(value).every((k) => fields.includes(k))) return false;
  const { id, type, title, description, duration, expiresAt, metadata, toasterId } = value;
  return (
    identifier(id) &&
    (type === 'success' || type === 'info' || type === 'warning' || type === 'error') &&
    text(title, 240) &&
    (description === undefined || text(description, 480)) &&
    (toasterId === undefined || identifier(toasterId)) &&
    (duration === undefined ||
      (typeof duration === 'number' && Number.isInteger(duration) && duration >= 1 && duration <= 120000)) &&
    typeof value.issuedAt === 'number' &&
    Number.isSafeInteger(value.issuedAt) &&
    typeof expiresAt === 'number' &&
    expiresAt > value.issuedAt &&
    expiresAt - value.issuedAt <= 300000 &&
    Number.isSafeInteger(expiresAt) &&
    expiresAt > now &&
    (metadata === undefined || validMetadata(metadata))
  );
}

/** The JSON of the document that a message carries, or undefined for a plain message. */
export function documentText({ metadata }: Flash): string | undefined {
  if (metadata?.jsonFormat !== 'v1') return;
  let text = '';
  for (let i = 0; i < 11 && typeof metadata['json' + i] === 'string'; i++) text += metadata['json' + i];
  return text;
}

/** Return this as action state for forms that stay on the current page. */
export function createFlash(type: Kind, title: string, options: Options = {}, ttl = 30): Flash {
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > 300) throw new RangeError('TTL must be 1–300 seconds');
  const issuedAt = Date.now();
  const event = {
    ...options,
    type,
    title,
    id: options.id ?? uid(),
    issuedAt,
    expiresAt: issuedAt + ttl * 1000,
  };
  if (!isFlash(event)) throw new TypeError('Invalid notification');
  return event;
}
