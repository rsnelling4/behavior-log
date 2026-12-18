// Cloud store backed by Supabase. Access control lives in the database (see supabase/schema.sql).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_SETTINGS, type Entry, type FamilyInfo, type NewEntry } from '../lib/types';
import { uid } from '../lib/dates';
import type { Store } from './store';

/** Tolerate common copy/paste slips: surrounding spaces, quotes, or the whole "NAME=value" line. */
function clean(v: string | undefined): string | undefined {
  if (!v) return undefined;
  let x = v.trim();
  x = x.replace(/^VITE_SUPABASE_[A-Z_]+\s*=\s*/, '').trim();
  x = x.replace(/^["']|["']$/g, '').trim();
  return x || undefined;
}

const url = clean(import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
const key = clean(import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

export const cloudConfigured = Boolean(url && key);
export let cloudConfigError = '';
function makeClient(): SupabaseClient | null {
  if (!cloudConfigured) return null;
  try {
    return createClient(url!, key!);
  } catch (e: any) {
    cloudConfigError = `The Supabase settings this site was built with don't work (${e?.message ?? e}). Check the VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values.`;
    return null;
  }
}
export const supabase: SupabaseClient | null = makeClient();

function check<T>(r: { data: T; error: any }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** Returns the family the signed-in user belongs to, or null if they have not created/joined one yet. */
export async function myFamilyId(): Promise<string | null> {
  const sb = supabase!;
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const rows = check(await sb.from('family_members').select('family_id').eq('user_id', u.user.id).limit(1));
  return rows?.[0]?.family_id ?? null;
}

export async function createFamily(name: string, myName: string): Promise<string> {
  return check(await supabase!.rpc('create_family', { family_name: name, my_name: myName })) as string;
}

export async function joinFamily(code: string, myName: string): Promise<string> {
  return check(await supabase!.rpc('join_family', { code, my_name: myName })) as string;
}

export function createCloudStore(familyId: string): Store {
  const sb = supabase!;
  return {
    mode: 'cloud',
    async listEntries(fromISO, toISO) {
      const out: Entry[] = [];
      // page through results (Supabase returns at most 1000 rows per request)
      for (let page = 0; ; page++) {
        const rows = check(
          await sb
            .from('entries')
            .select('*')
            .eq('family_id', familyId)
            .gte('occurred_at', fromISO)
            .lte('occurred_at', toISO)
            .order('occurred_at', { ascending: false })
            .range(page * 1000, page * 1000 + 999),
        ) as Entry[];
        out.push(...rows);
        if (rows.length < 1000) break;
      }
      return out;
    },
    async saveEntry(e: NewEntry) {
      const row = {
        id: e.id ?? uid(),
        family_id: familyId,
        type: e.type,
        occurred_at: e.occurred_at,
        data: e.data,
        updated_at: new Date().toISOString(),
      };
      return check(await sb.from('entries').upsert(row).select().single()) as Entry;
    },
    async saveMany(list) {
      const rows = list.map((e) => ({ id: e.id ?? uid(), family_id: familyId, type: e.type, occurred_at: e.occurred_at, data: e.data }));
      for (let i = 0; i < rows.length; i += 500) check(await sb.from('entries').upsert(rows.slice(i, i + 500)));
    },
    async deleteEntry(id) {
      check(await sb.from('entries').delete().eq('id', id));
    },
    async deleteSample() {
      const rows = check(await sb.from('entries').delete().eq('family_id', familyId).eq('data->>sample', 'true').select('id')) as any[];
      return rows?.length ?? 0;
    },
    async getSettings() {
      const row = check(await sb.from('families').select('settings').eq('id', familyId).single()) as any;
      return { ...DEFAULT_SETTINGS, ...(row?.settings ?? {}) };
    },
    async saveSettings(s) {
      check(await sb.from('families').update({ settings: s }).eq('id', familyId));
    },
    async uploadImage(file, filename) {
      const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${familyId}/${uid()}-${safe}`;
      const { error } = await sb.storage.from('qeeg').upload(path, file, { contentType: file.type || undefined });
      if (error) throw new Error(error.message);
      return path;
    },
    async imageUrl(path) {
      const { data, error } = await sb.storage.from('qeeg').createSignedUrl(path, 60 * 60);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
    async deleteImage(path) {
      await sb.storage.from('qeeg').remove([path]);
    },
    async family(): Promise<FamilyInfo | null> {
      const fam = check(await sb.from('families').select('id,name,invite_code').eq('id', familyId).single()) as any;
      const members = check(await sb.from('family_members').select('user_id,display_name').eq('family_id', familyId)) as any[];
      return { ...fam, members };
    },
    async rotateInvite() {
      return check(await sb.rpc('rotate_invite_code', { fid: familyId })) as string;
    },
    async signOut() {
      await sb.auth.signOut();
    },
  };
}
