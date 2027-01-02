import { queueClaims } from './disconnect.js';

type Claims = Record<string, number>;

// A browser can hand the Web Lock to a tab with an older localStorage snapshot.
// Commit the same bounded digest list before unlocking. Use one connection per
// drain and no open transaction during the application's delivery callback.
export function deliveryReceipts(key: string) {
  let db: IDBDatabase | undefined;
  function close() {
    db?.close();
    db = undefined;
  }
  function connect(): Promise<IDBDatabase | undefined> {
    return new Promise((resolve) => {
      const request = indexedDB.open(queueClaims, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('receipts');
      request.onerror = () => resolve(undefined);
      request.onblocked = () => {
        request.onsuccess = () => request.result.close();
        resolve(undefined);
      };
      request.onsuccess = () => {
        db = request.result;
        db.onversionchange = db.onclose = close;
        resolve(db);
      };
    });
  }
  async function access(claims?: Claims): Promise<Claims | undefined> {
    try {
      const connection = db ?? (await connect());
      if (!connection) return;
      return await new Promise<Claims | undefined>((resolve) => {
        const tx = connection.transaction('receipts', claims ? 'readwrite' : 'readonly');
        const table = tx.objectStore('receipts');
        const read = claims ? undefined : table.get(key);
        if (claims) table.put(claims, key);
        tx.oncomplete = () => resolve(read?.result ?? claims);
        tx.onabort = () => resolve(undefined);
      });
    } catch {
      // Storage can be denied in embedded or private contexts.
      close();
      return;
    }
  }
  return { access, close };
}
