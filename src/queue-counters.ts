import { queueCounters } from './disconnect.js';
import { uid } from './uid.js';

type Total = { count: number; critical: boolean; startedAt: number };
type Part = Total & { first?: string };

// A hint for identical first pushes received independently in several tabs.
// Keep only a compact tag, never a second copy of a notification or its title.
function tag(doc: unknown) {
  const text = JSON.stringify(doc);
  let a = 0x811c9dc5,
    b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return a + '/' + b;
}

// localStorage has no atomic read-modify-write. Give each queue its own
// contribution per pending group. The shared row still owns the latest card.
// Group keys include a JSON delimiter so arbitrary IDs cannot alias one another.
export function counters(scope: string) {
  const prefix = queueCounters + JSON.stringify(scope) + ':';
  const group = (id: string) => prefix + JSON.stringify(id) + ':';
  let writer: string | undefined;
  function read(key: string): Part | undefined {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    let part: Part;
    try {
      part = JSON.parse(raw);
    } catch {
      return;
    }
    if (
      Number.isSafeInteger(part?.count) &&
      part.count >= 0 &&
      typeof part.critical === 'boolean' &&
      Number.isSafeInteger(part.startedAt) &&
      part.startedAt >= 0 &&
      part.startedAt <= Date.now() &&
      (part.first === undefined || typeof part.first === 'string')
    )
      return part;
  }
  function add(id: string, entry: Total & { doc: unknown }, delta: number) {
    writer ??= uid();
    const key = group(id) + writer;
    const part = read(key) ?? { count: 0, critical: false, startedAt: entry.startedAt };
    if (!part.count && delta === 1 && entry.count === 1) part.first = tag(entry.doc);
    part.count += delta;
    part.critical ||= entry.critical;
    localStorage.setItem(key, JSON.stringify(part));
  }
  function merge(pending: Map<string, Total>) {
    if (!pending.size) return;
    const groups = new Map([...pending.keys()].map((id) => [group(id), id]));
    const totals = new Map<string, { count: number; seen: Set<string> }>();
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      const id = groups.get(key.slice(0, key.lastIndexOf(':') + 1));
      if (id === undefined) continue;
      const entry = pending.get(id);
      const part = read(key);
      if (!entry || !part) continue;
      const sum = totals.get(id) ?? { count: 0, seen: new Set<string>() };
      const duplicate = part.first && sum.seen.has(part.first);
      if (part.first) sum.seen.add(part.first);
      sum.count += part.count - (duplicate ? 1 : 0);
      totals.set(id, sum);
      if (Number.isSafeInteger(sum.count)) entry.count = Math.max(entry.count, sum.count);
      entry.critical ||= part.critical;
      entry.startedAt = Math.min(entry.startedAt, part.startedAt);
    }
  }
  function clear(id: string) {
    const start = group(id);
    for (const key of Object.keys(localStorage)) if (key.startsWith(start)) localStorage.removeItem(key);
  }
  return { add, merge, clear };
}
