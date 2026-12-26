/** What `promise` tells the person when nothing was thrown but the work failed: a returned error, or the answer of a server. */
export function failed(value: unknown) {
  if (value instanceof Error) return value;
  const { ok, status } = (value ?? {}) as { ok?: unknown; status?: unknown };
  if (ok === false && typeof status === 'number') return 'HTTP error! status: ' + status;
}
