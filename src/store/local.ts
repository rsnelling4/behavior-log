// "This device only" store, kept in the browser's IndexedDB.
import { DEFAULT_SETTINGS, type Entry, type NewEntry, type Settings } from '../lib/types';
import { uid } from '../lib/dates';
import type { Store } from './store';

const DB = 'behavior-log';

/** One shared connection (opening a new one for every read and write piles up unclosed connections). */
let conn: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (!conn)
    conn = openDb().then(
      (db) => {
        db.onclose = () => (conn = null);
        db.onversionchange = () => (db.close(), (conn = null));
        return db;
      },
      (e) => {
        conn = null;
        throw e;
      },
    );
  return conn;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore('entries', { keyPath: 'id' });
      db.createObjectStore('kv');
      db.createObjectStore('images');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req ? (req as IDBRequest<T>).result : (undefined as T));
    t.onerror = () => rej(t.error);
  });
}

export function createLocalStore(): Store {
  return {
    mode: 'local',
    async listEntries(fromISO, toISO) {
      const all = await tx<Entry[]>('entries', 'readonly', (s) => s.getAll());
      return all
        .filter((e) => e.occurred_at >= fromISO && e.occurred_at <= toISO)
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
    },
    async saveEntry(e: NewEntry) {
      const now = new Date().toISOString();
      const full: Entry = { ...e, id: e.id ?? uid(), created_at: e.created_at ?? now, updated_at: now } as Entry;
      await tx('entries', 'readwrite', (s) => s.put(full));
      return full;
    },
    async saveMany(list) {
      const now = new Date().toISOString();
      await tx('entries', 'readwrite', (s) => {
        for (const e of list) s.put({ ...e, id: e.id ?? uid(), created_at: now, updated_at: now });
      });
    },
    async deleteEntry(id) {
      await tx('entries', 'readwrite', (s) => s.delete(id));
    },
    async deleteSample() {
      const all = await tx<Entry[]>('entries', 'readonly', (s) => s.getAll());
      const ids = all.filter((e) => e.data?.sample).map((e) => e.id);
      await tx('entries', 'readwrite', (s) => {
        for (const id of ids) s.delete(id);
      });
      return ids.length;
    },
    async getSettings() {
      const s = await tx<Settings | undefined>('kv', 'readonly', (st) => st.get('settings'));
      return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
    },
    async saveSettings(s) {
      await tx('kv', 'readwrite', (st) => st.put(s, 'settings'));
    },
    async uploadImage(file, filename) {
      const path = `local/${uid()}-${filename}`;
      await tx('images', 'readwrite', (s) => s.put(file, path));
      return path;
    },
    async imageUrl(path) {
      const blob = await tx<Blob | undefined>('images', 'readonly', (s) => s.get(path));
      return blob ? URL.createObjectURL(blob) : '';
    },
    async deleteImage(path) {
      await tx('images', 'readwrite', (s) => s.delete(path));
    },
  };
}
