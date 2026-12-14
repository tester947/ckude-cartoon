import { mediaIds, migrate, type Project } from './model.ts';

let dbp: Promise<IDBDatabase> | undefined;
function db() {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('cartoon-maker', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('projects', { keyPath: 'id' });
      req.result.createObjectStore('voices'); // holds all media: recordings, music and pictures
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

async function run<T>(name: string, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await db()).transaction(name, mode);
  const req = op(tx.objectStore(name));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const listProjects = async () =>
  (await run<any[]>('projects', 'readonly', (s) => s.getAll())).map(migrate).sort((a, b) => b.updated - a.updated);
export const saveProject = (p: Project) => run('projects', 'readwrite', (s) => s.put({ ...p, updated: Date.now() }));
export const saveMedia = (id: string, blob: Blob) => run('voices', 'readwrite', (s) => s.put(blob, id));
export const loadMedia = (id: string) => run<Blob | undefined>('voices', 'readonly', (s) => s.get(id));

/** Erases every project, recording and picture. */
export async function wipeStore() {
  (await db()).close();
  dbp = undefined;
  await new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase('cartoon-maker');
    req.onsuccess = resolve;
    req.onerror = () => reject(req.error);
  });
}

/** Media is shared between duplicated projects, so keep any still in use. */
export async function deleteProject(p: Project) {
  await run('projects', 'readwrite', (s) => s.delete(p.id));
  const used = new Set((await listProjects()).flatMap(mediaIds));
  for (const id of mediaIds(p)) if (!used.has(id)) await run('voices', 'readwrite', (s) => s.delete(id));
}
