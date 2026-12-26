import { descriptionLength, titleLength } from './shorten.js';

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
/** The longest wait of a timer in a browser, 24 days. */
export const longest = 2 ** 31 - 1;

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

const optional = (valid: (v: unknown) => boolean) => (v: unknown) => v === undefined || valid(v);
const checks: Record<keyof Flash, (v: unknown) => boolean> = {
  id: (v) => typeof v === 'string' && /^[^\s\p{C}]{1,64}$/u.test(v),
  type: (v) => v === 'success' || v === 'info' || v === 'warning' || v === 'error',
  title: (v) => text(v, titleLength),
  description: optional((v) => text(v, descriptionLength)),
  toasterId: optional(identifier),
  duration: optional((v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= longest),
  metadata: optional(validMetadata),
  issuedAt: Number.isSafeInteger,
  expiresAt: Number.isSafeInteger,
};
/** The first field of a message that is not valid, or that no message has. */
export function invalidField(value: Record<string, unknown>) {
  return [...new Set([...Object.keys(checks), ...Object.keys(value)])].find(
    (key) => !Object.hasOwn(checks, key) || !checks[key as keyof Flash](value[key]),
  );
}
export function isFlash(value: unknown, now = Date.now()): value is Flash {
  if (!record(value) || invalidField(value)) return false;
  const { issuedAt, expiresAt } = value as unknown as Flash;
  return expiresAt > issuedAt && expiresAt - issuedAt <= 300000 && expiresAt > now;
}

/** The JSON of the document that a message carries, or undefined for a plain message. */
export function documentText({ metadata }: Flash): string | undefined {
  if (metadata?.jsonFormat !== 'v1') return;
  let text = '';
  for (let i = 0; i < 11 && typeof metadata['json' + i] === 'string'; i++) text += metadata['json' + i];
  return text;
}
