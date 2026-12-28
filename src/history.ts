import type { Frame } from './flow.js';

// A restarted task can reuse its id and begin at sequence one. The old run may still have
// messages in flight. Break timestamp ties by sequence, also for sources with no timestamps.
export function stale(previous: { seq?: number; sentAt?: number }, seq: number, sentAt?: number) {
  // Missing timestamps give NaN, so those comparisons also fall back to sequence.
  const elapsed = Number(sentAt) - Number(previous.sentAt);
  return elapsed ? elapsed < 0 : seq <= (previous.seq ?? 0);
}

// Call after the timestamp check. Equal or lower sequence numbers then mean a restart.
export function advances(previous: number, next: number) {
  return next > previous;
}

// Both history views treat only changes to the digits of an active title as progress.
export function progressTick(before: number, after: number, title: string, nextTitle: string) {
  return before > 0 && advances(before, after) && title.replace(/\d+/g, '0') === nextTitle.replace(/\d+/g, '0');
}

type Position = { seq: number; sentAt: number; closed?: string };

// Never retain the document. Bursts of completed cards must not evict a live job.
// Keep a separate bounded history for each, including when the connection never closes.
export function frameHistory() {
  const active = new Map<string, Position>();
  const finished = new Map<string, Position>();

  function accept({ id, seq, sentAt, state, done }: Frame) {
    const last = active.get(id) ?? finished.get(id);
    if (last && stale(last, seq, sentAt)) return;
    const entry: Position = { seq, sentAt };
    // A dismissal suppresses ticks, but not a restart, state change or result.
    if (!done && last?.closed === state && advances(last.seq, seq)) entry.closed = state;
    active.delete(id);
    finished.delete(id);
    const history = done ? finished : active;
    history.set(id, entry);
    if (history.size > 256) history.delete(history.keys().next().value as string);
    return entry;
  }
  return { active, accept };
}
