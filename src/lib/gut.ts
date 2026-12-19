// Gut health: Bristol Stool Scale, constipation (Rome IV) pattern checks, and red flags.
// Not a diagnosis tool: it organizes what parents saw so it is easy to bring to his doctor.
import type { BowelData, Entry, Medication, Supplement } from './types';
import { addDays, dayKey, startOfDay } from './dates';

export type StoolGroup = 'hard' | 'normal' | 'soft' | 'loose';

export const BRISTOL: Record<number, { name: string; desc: string; group: StoolGroup }> = {
  1: { name: 'Hard lumps', desc: 'Separate hard lumps, like nuts or pebbles', group: 'hard' },
  2: { name: 'Lumpy sausage', desc: 'Sausage-shaped but lumpy and hard', group: 'hard' },
  3: { name: 'Cracked sausage', desc: 'Sausage-shaped with cracks on the surface', group: 'normal' },
  4: { name: 'Smooth snake', desc: 'Smooth and soft, like a sausage or snake', group: 'normal' },
  5: { name: 'Soft blobs', desc: 'Soft blobs with clear-cut edges', group: 'soft' },
  6: { name: 'Mushy', desc: 'Fluffy, mushy pieces with ragged edges', group: 'loose' },
  7: { name: 'Watery', desc: 'Watery, no solid pieces', group: 'loose' },
};

export const GROUP_LABEL: Record<StoolGroup, string> = {
  hard: 'Hard (constipated)',
  normal: 'Ideal',
  soft: 'Soft (OK)',
  loose: 'Loose (diarrhea)',
};

export const STOOL_COLORS: { id: NonNullable<BowelData['color']>; label: string; swatch: string; note: string; level?: 'watch' | 'call' }[] = [
  { id: 'brown', label: 'Brown', swatch: '#7a4b26', note: 'Normal.' },
  { id: 'green', label: 'Green', swatch: '#4e7d32', note: 'Usually normal: green vegetables, food coloring, iron, or food moving through quickly.' },
  { id: 'yellow', label: 'Yellow', swatch: '#c9a227', note: 'Usually normal. If it is greasy, floats and smells very bad again and again, mention it to his doctor.' },
  { id: 'red', label: 'Red', swatch: '#b83227', note: 'Think about red foods first: beets, red dye, tomato, red drinks, some medicines. If it is not food, or you see blood, call his doctor.', level: 'watch' },
  { id: 'black', label: 'Black', swatch: '#1f1f1f', note: 'Iron supplements, blueberries and Pepto-Bismol often make poop very dark. Otherwise, black, tarry poop needs a call to the doctor that day.', level: 'watch' },
  { id: 'pale', label: 'White / gray', swatch: '#d8d2c2', note: 'White, gray or clay-colored poop can mean a bile or liver problem. Call his doctor.', level: 'call' },
];

export const SIGN = {
  pain: 'Hurt to go',
  strain: 'Strained / pushed hard',
  large: 'Very large (clogged the toilet)',
  blood: 'Blood seen',
  urgent: 'Couldn’t wait / rushed',
  ache: 'Tummy ache',
  hold: 'Held it in / avoided going',
} as const;
export const BM_SIGNS = [SIGN.pain, SIGN.strain, SIGN.large, SIGN.blood, SIGN.urgent, SIGN.ache, SIGN.hold];
export const NONE_SIGNS = [SIGN.hold, SIGN.ache];

export function groupOf(n?: number): StoolGroup | undefined {
  return n ? BRISTOL[n]?.group : undefined;
}

// ---------------------------------------------------------------- Per-day rollup

export interface GutDay {
  key: string;
  date: Date;
  logged: boolean; // any poop entry that day, including "no poop today"
  bms: number; // bowel movements (full accidents count)
  types: number[];
  accidents: number; // full accidents
  streaks: number; // smears / soiling
  signs: Set<string>;
  colors: Set<string>;
  /** Days since the last poop; only known while logging is ongoing (an entry in the last 3 days). */
  daysSinceBm?: number;
}

export function gutDays(entries: Entry[], from: Date, to: Date): GutDay[] {
  const list: GutDay[] = [];
  const map = new Map<string, GutDay>();
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) {
    const g: GutDay = { key: dayKey(d), date: d, logged: false, bms: 0, types: [], accidents: 0, streaks: 0, signs: new Set(), colors: new Set() };
    list.push(g);
    map.set(g.key, g);
  }
  for (const e of entries) {
    if (e.type !== 'bowel') continue;
    const g = map.get(dayKey(e.occurred_at));
    if (!g) continue;
    const b = e.data as BowelData;
    g.logged = true;
    const isBm = b.kind === 'bm' || (b.kind === 'accident' && b.accident === 'full');
    if (isBm) {
      g.bms++;
      if (b.bristol) g.types.push(b.bristol);
    }
    if (b.kind === 'accident') b.accident === 'full' ? g.accidents++ : g.streaks++;
    b.signs?.forEach((s) => g.signs.add(s));
    if (b.color) g.colors.add(b.color);
  }
  let last = -1;
  let lastLogged = -99;
  list.forEach((g, i) => {
    if (g.logged) lastLogged = i;
    if (g.bms > 0) last = i;
    if (last >= 0 && i - lastLogged <= 2) g.daysSinceBm = i - last;
  });
  return list;
}

export const isHardDay = (g: GutDay) => g.types.some((t) => t <= 2) || g.signs.has(SIGN.pain);
export const isLooseDay = (g: GutDay) => g.types.some((t) => t >= 6);

// ---------------------------------------------------------------- Period summary

export interface RomeItem {
  label: string;
  met: boolean;
  detail: string;
}

export interface GutFlag {
  level: 'watch' | 'call';
  text: string;
  dates: string[];
}

export interface GutSummary {
  loggedDays: number;
  spanDays: number; // from the first logged day to the end of the period
  bms: number;
  perWeek: number;
  typeCounts: number[]; // index 1..7
  typed: number;
  share: Record<StoolGroup, number>;
  accidents: number;
  streaks: number;
  signCounts: Record<string, number>;
  longestGap: number;
  lastBm?: string; // ISO
  rome: RomeItem[];
  romeMet: number;
  flags: GutFlag[];
}

export function gutSummary(entries: Entry[], days: GutDay[]): GutSummary {
  const first = days.findIndex((d) => d.logged);
  const spanDays = first < 0 ? 0 : days.length - first;
  const weeks = Math.max(1, spanDays / 7);
  const inRange = new Set(days.map((d) => d.key));
  const list = entries.filter((e) => e.type === 'bowel' && inRange.has(dayKey(e.occurred_at))).sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  const data = list.map((e) => e.data as BowelData);

  const typeCounts = Array(8).fill(0);
  const signCounts: Record<string, number> = {};
  let hardOrPainful = 0;
  for (const b of data) {
    if (b.bristol) typeCounts[b.bristol]++;
    b.signs?.forEach((s) => (signCounts[s] = (signCounts[s] ?? 0) + 1));
    if ((b.kind !== 'none' && b.bristol != null && b.bristol <= 2) || b.signs?.includes(SIGN.pain)) hardOrPainful++;
  }
  const typed = typeCounts.reduce((a, b) => a + b, 0);
  const share = { hard: 0, normal: 0, soft: 0, loose: 0 } as Record<StoolGroup, number>;
  for (let t = 1; t <= 7; t++) share[BRISTOL[t].group] += typed ? typeCounts[t] / typed : 0;

  const bms = days.reduce((a, d) => a + d.bms, 0);
  const accidents = days.reduce((a, d) => a + d.accidents, 0);
  const streaks = days.reduce((a, d) => a + d.streaks, 0);
  const longestGap = Math.max(0, ...days.map((d) => d.daysSinceBm ?? 0));
  const lastBmEntry = [...list].reverse().find((e) => (e.data as BowelData).kind === 'bm' || (e.data as BowelData).accident === 'full');
  const perWeek = spanDays ? bms / weeks : NaN;
  // Rome IV asks about a pattern (weekly, for a month), so nothing counts until 2 weeks are logged.
  const enough = spanDays >= 14;
  const weekly = (n: number) => enough && n / weeks >= 1;
  const per = (n: number) => `${n} time${n === 1 ? '' : 's'} in ${spanDays} day${spanDays === 1 ? '' : 's'}`;

  const rome: RomeItem[] = [
    { label: '2 or fewer poops a week', met: enough && perWeek <= 2, detail: Number.isFinite(perWeek) ? `${perWeek.toFixed(1)} a week` : 'not enough data' },
    { label: 'Hard or painful poops, about weekly', met: weekly(hardOrPainful), detail: per(hardOrPainful) },
    { label: 'Holding it in / avoiding the toilet, about weekly', met: weekly(signCounts[SIGN.hold] ?? 0), detail: per(signCounts[SIGN.hold] ?? 0) },
    { label: 'Very large poops that clog the toilet, about weekly', met: weekly(signCounts[SIGN.large] ?? 0), detail: per(signCounts[SIGN.large] ?? 0) },
    { label: 'Accidents or soiling, about weekly', met: weekly(accidents + streaks), detail: per(accidents + streaks) },
  ];

  const flags: GutFlag[] = [];
  const when = (pred: (b: BowelData) => boolean) => list.filter((e) => pred(e.data as BowelData)).map((e) => dayKey(e.occurred_at));
  const add = (level: GutFlag['level'], text: string, dates: string[]) => dates.length && flags.push({ level, text, dates });
  add('call', 'Blood seen. A streak of bright red on the paper after a hard poop is usually a small tear (fissure); more than that, or blood mixed in, needs his doctor.', when((b) => !!b.signs?.includes(SIGN.blood)));
  for (const c of STOOL_COLORS) if (c.level) add(c.level, `${c.label} poop. ${c.note}`, when((b) => b.color === c.id));
  // loose poop 3+ days in a row
  let run: string[] = [];
  let worst: string[] = [];
  for (const d of days) {
    if (isLooseDay(d)) run.push(d.key);
    else run = [];
    if (run.length > worst.length) worst = [...run];
  }
  if (worst.length >= 3) add('call', `Loose or watery poop ${worst.length} days in a row. Watch for dehydration (dry mouth, peeing much less, no tears) and call his doctor.`, worst);
  if (longestGap >= 4) add('watch', `Went ${longestGap} days without a poop.`, days.filter((d) => d.daysSinceBm === longestGap).map((d) => d.key));
  if ((signCounts[SIGN.pain] ?? 0) >= 3) add('watch', `Pain when going, ${signCounts[SIGN.pain]} times. Pain makes kids hold it in, which makes the next one harder: worth raising early.`, when((b) => !!b.signs?.includes(SIGN.pain)));

  return {
    loggedDays: days.filter((d) => d.logged).length,
    spanDays,
    bms,
    perWeek,
    typeCounts,
    typed,
    share,
    accidents,
    streaks,
    signCounts,
    longestGap,
    lastBm: lastBmEntry?.occurred_at,
    rome,
    romeMet: rome.filter((r) => r.met).length,
    flags,
  };
}

// ---------------------------------------------------------------- Medicines & supplements

const STIMULANT = /methylphen|ritalin|concerta|focalin|dexmethyl|quillichew|quillivant|jornay|azstarys|metadate|aptensio|relexxii|cotempla|daytrana|amphet|adderall|vyvanse|lisdex|dexedrine|zenzedi|mydayis|adzenys|evekeo|dyanavel|xelstrym/i;

/** Gut-related notes for his current medicines and supplements. */
export function medGutNotes(meds: Medication[], supps: Supplement[] = []): string[] {
  const names = meds.map((m) => m.name).join(' ');
  const out: string[] = [];
  if (STIMULANT.test(names))
    out.push('Stimulant medicines often cause stomach aches and a smaller appetite. Eating less, especially at lunch, means less fiber and fluid, which can make poop harder.');
  if (/clonidine|kapvay|guanfacine|intuniv|tenex/i.test(names)) out.push('Clonidine and guanfacine can cause stomach pain, and constipation is a listed side effect of clonidine.');
  if (/atomoxetine|strattera|viloxazine|qelbree/i.test(names)) out.push('Atomoxetine and viloxazine commonly cause stomach upset and nausea, especially in the first weeks.');
  if (/risperid|risperdal|aripipraz|abilify/i.test(names)) out.push('Risperidone and aripiprazole can cause constipation.');
  if (supps.some((s) => (s.n.iron ?? 0) > 0)) out.push('His supplement has iron, which can turn poop dark green or black and sometimes makes it harder.');
  if (supps.some((s) => (s.n.magnesium ?? 0) >= 100)) out.push('Magnesium softens poop (large doses work as a laxative), so it can help with hard poop but cause loose poop.');
  return out;
}
