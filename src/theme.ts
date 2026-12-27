import { composeNotification, parseNotification, type NotificationJSON } from './json.js';
import { parseFlow } from './flow.js';

type Appearance = NonNullable<NotificationJSON['appearance']>;
export type ThemeTokens = Pick<Appearance, 'accent' | 'background' | 'foreground' | 'radius' | 'font'>;
export type ThemeSource = Element | string | Record<string, string | number>;
const aliases = {
  accent: ['--sonner-accent', '--primary', '--color-primary', '--brand', '--accent'],
  background: ['--sonner-background', '--card', '--background', '--color-background', '--surface', '--bg'],
  foreground: ['--sonner-foreground', '--card-foreground', '--foreground', '--color-foreground', '--text', '--ink'],
  radius: ['--sonner-radius', '--radius', '--radius-lg', '--border-radius'],
  font: ['--sonner-font', '--font-sans', '--font-family', '--font-body'],
};

/** Whether a rule is of the dark theme alone. `:root, .dark` is of both. */
function onlyDark(rule: string) {
  const text = rule.replace(/:not\([^)]*\)/g, '');
  const parts = text.trimStart().startsWith('@')
    ? [text]
    : text.replace(/\([^()]*\)/g, (group) => group.replaceAll(',', ' ')).split(',');
  return parts.every((part) => /\bdark\b/i.test(part));
}
// A whole stylesheet has a dark theme too. It only counts when there is no other.
function variables(css: string) {
  const light: Record<string, string> = {},
    dark: Record<string, string> = {};
  const rules: boolean[] = [];
  // Split first. One expression over the whole text takes minutes with some of what people can paste.
  const parts = css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, '').split(/([;{}])/);
  for (let i = 0; i < parts.length; i += 2) {
    const text = parts[i] ?? '',
      end = parts[i + 1];
    if (end === '{') rules.push(!!rules.at(-1) || onlyDark(text));
    else {
      const [, name, value] = /^\s*(--[\w-]+)\s*:([\s\S]*)$/.exec(text) ?? [];
      if (name && value !== undefined) (rules.at(-1) ? dark : light)[name] = value;
      if (end === '}') rules.pop();
    }
  }
  return Object.keys(light).length ? light : dark;
}
// Parse declarations as data. Never attach pasted stylesheets or evaluate arbitrary CSS.
function declarations(source: ThemeSource) {
  if (typeof Element !== 'undefined' && source instanceof Element) {
    const styles = getComputedStyle(source);
    return (name: string) => (name.startsWith('--') ? styles.getPropertyValue(name).trim() : '');
  }
  if (typeof source === 'string') {
    if (source.length > 65536) throw Error('Use at most 64 KiB of design tokens');
    source = source.trimStart().startsWith('{') ? JSON.parse(source) : variables(source);
  }
  if (!source || typeof source !== 'object' || Array.isArray(source))
    throw Error('Expected CSS variables or a JSON object');
  const values = new Map(Object.entries(source));
  return (name: string) => {
    const v = values.get(name);
    const text = typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
    const mark = text.lastIndexOf('!');
    return /^!\s*important$/i.test(text.slice(mark)) ? text.slice(0, mark).trim() : text;
  };
}
function color(input: string) {
  if (/^#[a-f\d]{6}$/i.test(input)) return input.toLowerCase();
  if (/^#[a-f\d]{3}$/i.test(input))
    return (
      '#' +
      input
        .slice(1)
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()
    );
  if (typeof document === 'undefined') return;
  const value = /^-?[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%$/.test(input) ? 'hsl(' + input + ')' : input;
  if (
    !/^(?:#[a-f\d]+|(?!currentcolor)[a-z]+|(?:(?:rgb|hsl)a?|hwb|oklch|oklab|lab|lch|color)\((?!from)[\w.,%+/\s-]+\))$/i.test(
      value,
    ) ||
    !CSS.supports('color', value)
  )
    return;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = 'transparent';
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const bytes = ctx.getImageData(0, 0, 1, 1).data;
  if (bytes[3] === 255) return '#' + Array.from(bytes.slice(0, 3), (n) => n.toString(16).padStart(2, '0')).join('');
}

export function readTheme(
  source: ThemeSource = typeof document === 'undefined' ? {} : document.documentElement,
): ThemeTokens {
  const get = declarations(source);
  function token<T>(key: keyof ThemeTokens, parse: (value: string) => T | undefined): T | undefined {
    for (const name of [key, ...aliases[key]]) {
      let value = get(name);
      for (let i = 0; i < 8; i++) {
        const ref = /^var\(\s*(--[\w-]+)\s*(?:,(.*))?\)$/s.exec(value);
        if (!ref) break;
        value = get(ref[1] as string) || ref[2]?.trim() || '';
      }
      if (value && !value.includes('var(')) {
        const parsed = parse(value);
        if (parsed !== undefined) return parsed;
      }
    }
  }
  const result: ThemeTokens = {};
  for (const key of ['accent', 'background', 'foreground'] as const) {
    const parsed = token(key, color);
    if (parsed) result[key] = parsed;
  }
  const radius = token('radius', (value) => {
    const match = /^(\d*\.?\d+)(px|rem)?$/.exec(value);
    if (!match) return;
    const unit =
      match[2] === 'rem'
        ? typeof document === 'undefined'
          ? 16
          : parseFloat(getComputedStyle(document.documentElement).fontSize)
        : 1;
    const px = Math.round(Number(match[1]) * unit);
    if (px >= 0 && px <= 64) return px;
  });
  if (radius !== undefined) result.radius = radius;
  const font = token<ThemeTokens['font']>('font', (value) => {
    if (/[(){};]/.test(value)) return;
    const family = value.toLowerCase();
    if (/mono|courier/.test(family)) return 'mono';
    if (/rounded/.test(family)) return 'rounded';
    return /\b(georgia|times|serif)\b/.test(family.replaceAll('sans-serif', '')) ? 'serif' : 'system';
  });
  if (font) result.font = font;
  return result;
}

// Resolve once for a complete flow. Re-read the current tokens on the next show.
export function themeNotification(input: unknown, source?: ThemeSource) {
  const doc = composeNotification(input);
  const tokens = readTheme(source);
  if (!Object.keys(tokens).length) return doc;
  return parseNotification({ ...doc, appearance: { ...doc.appearance, ...tokens } });
}
export function themeFlow(input: unknown, source?: ThemeSource) {
  const flow = parseFlow(input);
  const tokens = readTheme(source);
  if (!Object.keys(tokens).length) return flow;
  for (const { notification } of Object.values(flow.states))
    notification.appearance = { ...notification.appearance, ...tokens };
  return parseFlow(flow);
}
