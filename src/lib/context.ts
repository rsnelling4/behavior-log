import { createContext, useContext, useEffect, useState } from 'react';
import type { Store } from '../store/store';
import type { Entry, EntryType, Settings } from './types';

export interface FormRequest {
  type: EntryType;
  entry?: Entry;
  preset?: any;
  /** Log for this past day (YYYY-MM-DD) instead of now. */
  day?: string;
}

export interface AppCtx {
  store: Store;
  settings: Settings;
  saveSettings: (s: Settings) => Promise<void>;
  addTag: (cat: string, tag: string) => void;
  version: number;
  bump: () => void;
  openForm: (r: FormRequest) => void;
  childName: string;
}

export const Ctx = createContext<AppCtx>(null as any);
export const useApp = () => useContext(Ctx);

/** Load entries for a range and reload whenever data changes. */
export function useEntries(fromISO: string, toISO: string) {
  const { store, version } = useApp();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    store
      .listEntries(fromISO, toISO)
      .then((e) => live && (setEntries(e), setError(null)))
      .catch((e) => live && setError(String(e.message ?? e)));
    return () => {
      live = false;
    };
  }, [store, version, fromISO, toISO]);
  return { entries, error };
}
