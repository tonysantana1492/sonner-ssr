// Server only. One writer per job. Use a database outside the public directory.
import { DatabaseSync } from 'node:sqlite';
export function sqliteTasks(filename, owner) {
  if (!owner) throw TypeError('Expected authenticated owner');
  const db = new DatabaseSync(filename);
  db.exec(
    'CREATE TABLE IF NOT EXISTS checkpoints(owner TEXT, id TEXT, seq INTEGER, frame TEXT, PRIMARY KEY(owner,id))',
  );
  const get = db.prepare('SELECT frame FROM checkpoints WHERE owner=? AND id=?');
  const insert = db.prepare('INSERT INTO checkpoints(owner,id,seq,frame) VALUES(?,?,?,?)');
  const update = db.prepare('UPDATE checkpoints SET seq=?, frame=? WHERE owner=? AND id=? AND seq=?');
  return {
    load(id) {
      const row = get.get(owner, id);
      return row ? JSON.parse(row.frame) : undefined;
    },
    save(frame, previous) {
      const json = JSON.stringify(frame);
      const result =
        previous === 0
          ? insert.run(owner, frame.id, frame.seq, json)
          : update.run(frame.seq, json, owner, frame.id, previous);
      if (result.changes !== 1) throw Error('Stale writer');
    },
    close() {
      db.close();
    },
  };
}
