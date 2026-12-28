// A restarted task can reuse its id and begin at sequence one. The old run may still have
// messages in flight. Break timestamp ties by sequence, also for sources with no timestamps.
export function stale(previous: { seq?: number; sentAt?: number }, seq: number, sentAt?: number) {
  if (sentAt !== undefined && previous.sentAt !== undefined && sentAt !== previous.sentAt)
    return sentAt < previous.sentAt;
  return seq <= (previous.seq ?? 0);
}
