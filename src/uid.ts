// Browsers expose randomUUID only on HTTPS and localhost. A plain HTTP page still needs an id.
export const uid = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
