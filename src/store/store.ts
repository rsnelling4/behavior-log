import type { Entry, FamilyInfo, NewEntry, Settings } from '../lib/types';

export interface Store {
  mode: 'local' | 'cloud';
  listEntries(fromISO: string, toISO: string): Promise<Entry[]>;
  saveEntry(e: NewEntry): Promise<Entry>;
  saveMany(e: NewEntry[]): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  deleteSample(): Promise<number>;
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
  uploadImage(file: Blob, filename: string): Promise<string>;
  imageUrl(path: string): Promise<string>;
  deleteImage(path: string): Promise<void>;
  family?(): Promise<FamilyInfo | null>;
  rotateInvite?(): Promise<string>;
  signOut?(): Promise<void>;
}

/** Shrink very large images before storing (keeps brain-map detail; limits to 2400px on the long edge). */
export async function shrinkImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const max = 2400;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 3_000_000) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), type, 0.9));
}
