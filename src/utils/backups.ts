import type { Character } from '../types/character';
import { isCharacter } from './characterValidation';

export type Backup = { id: string; at: number; boundary: 'start' | 'end'; character: Character };
function openBackups(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('cpr_sessions_v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('snapshots', { keyPath: 'id' }).createIndex('owner', 'character.id');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Database blocked'));
  });
}

export async function sessionBackups(id: string, save?: Backup): Promise<Backup[]> {
  const db = await openBackups();
  try {
    return await new Promise<Backup[]>((resolve, reject) => {
      const tx = db.transaction('snapshots', save ? 'readwrite' : 'readonly');
      const store = tx.objectStore('snapshots');
      if (save) store.add(save);
      const req = store.index('owner').getAll(id);
      let result: Backup[] = [];
      req.onsuccess = () => {
        const rows: Backup[] = req.result;
        rows.sort((a, b) => b.at - a.at);
        if (save) for (const old of rows.slice(10)) store.delete(old.id);
        result = rows.slice(0, 10);
      };
      tx.oncomplete = () => {
        if (result.some(row => !Number.isFinite(row.at) || !isCharacter(row.character))) reject(new Error('Invalid snapshot'));
        else resolve(result);
      };
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
