import type { Entry, GrowthData, ScaleData, Settings, SideFxData, SleepData } from './types';
import { addDays, dayKey, parseDayKey, startOfDay } from './dates';
import { BMI_LMS, HEIGHT_LMS, WEIGHT_LMS } from './growthData';

// ---------------------------------------------------------------- Symptom checklists

export interface ScaleItem {
  id: string;
  text: string;
}
export interface ScaleSection {
  id: 'ia' | 'hi' | 'od' | 'am' | 'pf' | 'ir';
  title: string;
  intro?: string;
  items: ScaleItem[];
}

/**
 * Parent symptom checklist in the style of the NICHQ Vanderbilt Assessment Scale (the form most US pediatricians use).
 * Items are plain-language versions of the DSM-5 ADHD and ODD symptoms, plus an anxiety/mood screen and how he is doing.
 * It is for tracking change over time, not a diagnosis, and does not replace the official form from his doctor.
 */
export const ADHD_SECTIONS: ScaleSection[] = [
  {
    id: 'ia',
    title: 'Attention',
    items: [
      'Misses details or makes careless mistakes (for example in homework)',
      'Has trouble keeping his attention on tasks or play',
      'Doesn’t seem to listen when spoken to directly',
      'Doesn’t follow through on instructions or finish tasks (not because he’s refusing or didn’t understand)',
      'Has trouble organizing tasks and activities',
      'Avoids or dislikes tasks that take steady mental effort',
      'Loses things he needs (toys, school things, pencils, books)',
      'Is easily distracted by noises or things around him',
      'Is forgetful in daily activities',
    ].map((text, i) => ({ id: `ia${i + 1}`, text })),
  },
  {
    id: 'hi',
    title: 'Activity & impulse control',
    items: [
      'Fidgets, taps hands or feet, or squirms in his seat',
      'Leaves his seat when he’s expected to stay seated',
      'Runs about or climbs when he shouldn’t',
      'Has trouble playing or doing activities quietly',
      'Is “on the go”, as if “driven by a motor”',
      'Talks too much',
      'Blurts out answers before questions are finished',
      'Has trouble waiting his turn',
      'Interrupts or barges in on others’ conversations or games',
    ].map((text, i) => ({ id: `hi${i + 1}`, text })),
  },
  {
    id: 'od',
    title: 'Defiance & temper',
    items: [
      'Argues with adults',
      'Loses his temper',
      'Refuses or defies adults’ requests or rules',
      'Annoys people on purpose',
      'Blames others for his mistakes or misbehavior',
      'Is touchy or easily annoyed by others',
      'Is angry or resentful',
      'Is spiteful or wants to get even',
    ].map((text, i) => ({ id: `od${i + 1}`, text })),
  },
  {
    id: 'am',
    title: 'Worry & mood',
    intro: 'Anxiety and low mood often come along with ADHD and can look like defiance.',
    items: [
      'Is fearful, anxious or worried',
      'Is afraid to try new things in case he makes mistakes',
      'Says he’s no good, or feels worse than other kids',
      'Blames himself when things go wrong, or feels guilty',
      'Feels lonely or unloved, or says nobody likes him',
      'Is sad or unhappy',
      'Is self-conscious or easily embarrassed',
    ].map((text, i) => ({ id: `am${i + 1}`, text })),
  },
  {
    id: 'pf',
    title: 'How he is doing',
    intro: 'Symptoms only matter if they get in the way. Rate how each area is going.',
    items: [
      'Schoolwork overall',
      'Reading',
      'Writing',
      'Math',
      'Getting along with parents',
      'Getting along with brothers or sisters',
      'Getting along with other kids',
      'Taking part in activities (teams, clubs, lessons)',
    ].map((text, i) => ({ id: `pf${i + 1}`, text })),
  },
];

export const SYMPTOM_OPTIONS = ['Never', 'Sometimes', 'Often', 'Very often'];
export const PERF_OPTIONS = ['Excellent', 'Above average', 'Average', 'Somewhat a problem', 'A problem'];

/** Irritability items, in the style of the Affective Reactivity Index (Stringaris et al., 2012). Rated for the past week. */
export const IRRITABILITY: ScaleSection = {
  id: 'ir',
  title: 'Irritability (past week)',
  items: [
    'Is easily annoyed by others',
    'Often loses his temper',
    'Stays angry for a long time',
    'Is angry most of the time',
    'Gets angry often',
    'Loses his temper easily',
  ].map((text, i) => ({ id: `ir${i + 1}`, text })),
};
export const IRR_OPTIONS = ['Not true', 'Somewhat true', 'Certainly true'];
export const IRR_IMPACT = { id: 'ir7', text: 'Overall, his irritability causes him problems' };

export interface AdhdScore {
  ia: number; // symptoms rated often/very often (of 9)
  hi: number; // (of 9)
  od: number; // (of 8)
  am: number; // (of 7)
  total: number; // sum of the 18 ADHD items, 0-54
  perfAvg?: number; // 1-5
  impaired: boolean; // a 4 on two or more, or a 5 on any, performance item
  answered: number;
  pattern: string[];
}

const count = (a: Record<string, number>, prefix: string) => Object.entries(a).filter(([k, v]) => k.startsWith(prefix) && v >= 2).length;

export function scoreAdhd(a: Record<string, number>): AdhdScore {
  const ia = count(a, 'ia');
  const hi = count(a, 'hi');
  const od = count(a, 'od');
  const am = count(a, 'am');
  let total = 0;
  for (const [k, v] of Object.entries(a)) if (k.startsWith('ia') || k.startsWith('hi')) total += v;
  const perf = Object.entries(a).filter(([k, v]) => k.startsWith('pf') && v >= 1).map(([, v]) => v);
  const impaired = perf.filter((v) => v === 4).length >= 2 || perf.some((v) => v === 5);
  const pattern: string[] = [];
  if (ia >= 6 && hi >= 6) pattern.push('Combined attention + hyperactivity pattern');
  else if (ia >= 6) pattern.push('Inattentive pattern');
  else if (hi >= 6) pattern.push('Hyperactive-impulsive pattern');
  if (od >= 4) pattern.push('Oppositional (ODD) pattern');
  if (am >= 3) pattern.push('Anxiety / low-mood screen positive');
  return {
    ia,
    hi,
    od,
    am,
    total,
    perfAvg: perf.length ? perf.reduce((x, y) => x + y, 0) / perf.length : undefined,
    impaired,
    answered: Object.keys(a).length,
    pattern,
  };
}

export function scoreIrritability(a: Record<string, number>): number {
  return IRRITABILITY.items.reduce((s, i) => s + (a[i.id] ?? 0), 0);
}

export interface ScaleHistory {
  adhd: { e: Entry<ScaleData>; s: AdhdScore }[];
  irr: { e: Entry<ScaleData>; score: number }[];
  /** Days since the last ADHD checklist (undefined if never). */
  sinceAdhd?: number;
  due: boolean;
}

export function scaleHistory(entries: Entry[], now = new Date()): ScaleHistory {
  const sc = entries.filter((e) => e.type === 'scale').sort((a, b) => a.occurred_at.localeCompare(b.occurred_at)) as Entry<ScaleData>[];
  const adhd = sc.filter((e) => e.data.kind === 'adhd').map((e) => ({ e, s: scoreAdhd(e.data.answers) }));
  const irr = sc.filter((e) => e.data.kind === 'irritability').map((e) => ({ e, score: scoreIrritability(e.data.answers) }));
  const last = adhd[adhd.length - 1];
  const sinceAdhd = last ? Math.floor((startOfDay(now).getTime() - startOfDay(new Date(last.e.occurred_at)).getTime()) / 864e5) : undefined;
  return { adhd, irr, sinceAdhd, due: sinceAdhd == null || sinceAdhd >= 42 };
}

// ---------------------------------------------------------------- Side effects

export interface SideFxItem {
  id: string;
  label: string;
  group: 'Eating & sleep' | 'Mood' | 'Body';
  /** 'call' items need a call to the doctor whenever they happen. */
  level?: 'call';
  tip?: string;
}

/** Common stimulant and non-stimulant side effects, adapted from the Barkley Side Effects Rating Scale and prescribing information. */
export const SIDE_FX: SideFxItem[] = [
  { id: 'appetite', label: 'Poor appetite / not hungry', group: 'Eating & sleep', tip: 'Very common on stimulants. A big breakfast before the dose and a snack in the evening help.' },
  { id: 'sleep', label: 'Trouble falling asleep', group: 'Eating & sleep', tip: 'Common with stimulants, and also very common in ADHD without medicine. Log a few days off medicine too, to compare.' },
  { id: 'tired', label: 'Tired or drowsy in the day', group: 'Eating & sleep', tip: 'More common with guanfacine or clonidine, especially in the first weeks.' },
  { id: 'irritable', label: 'Irritable or cranky', group: 'Mood' },
  { id: 'rebound', label: 'Crash or meltdown as the medicine wore off', group: 'Mood', tip: 'Called “rebound”. Note the time it happened. Doctors can adjust the timing, the type, or add a small afternoon dose.' },
  { id: 'sad', label: 'Sad or teary', group: 'Mood' },
  { id: 'anxious', label: 'Worried or anxious', group: 'Mood' },
  { id: 'flat', label: '“Zombie”, flat, or not himself', group: 'Mood', tip: 'Often a sign the dose is too high. Tell the prescriber.' },
  { id: 'stomach', label: 'Stomach ache', group: 'Body', tip: 'Often better when the dose is taken with food.' },
  { id: 'headache', label: 'Headache', group: 'Body' },
  { id: 'dizzy', label: 'Dizzy or light-headed', group: 'Body', tip: 'With guanfacine or clonidine this can mean low blood pressure. Tell the prescriber.' },
  { id: 'tics', label: 'Tics or nervous habits (blinking, throat-clearing, picking)', group: 'Body', tip: 'Tics are common in kids with ADHD anyway and often come and go. Tell the prescriber if new or worse.' },
  { id: 'heart', label: 'Chest pain, racing heart, or fainting', group: 'Body', level: 'call', tip: 'Call his doctor the same day. Call 911 if he faints or has chest pain with exercise.' },
];
export const SEVERITY = ['None', 'Mild', 'Moderate', 'Severe'];

export interface SideFxSummary {
  checks: number;
  days: number;
  rows: { item: SideFxItem; days: number; avg: number; max: number }[];
  wearOff: string[]; // HH:MM
  calls: { item: SideFxItem; date: string }[];
}

export function sideFxSummary(entries: Entry[], from: Date, to: Date): SideFxSummary {
  const fx = entries.filter((e) => e.type === 'sidefx' && new Date(e.occurred_at) >= from && new Date(e.occurred_at) < addDays(to, 1)) as Entry<SideFxData>[];
  const days = new Set(fx.map((e) => dayKey(e.occurred_at)));
  const rows = SIDE_FX.map((item) => {
    const vals = fx.map((e) => e.data.items?.[item.id] ?? 0);
    const on = vals.filter((v) => v > 0);
    return { item, days: new Set(fx.filter((e) => (e.data.items?.[item.id] ?? 0) > 0).map((e) => dayKey(e.occurred_at))).size, avg: on.length ? on.reduce((a, b) => a + b, 0) / on.length : 0, max: Math.max(0, ...vals) };
  })
    .filter((r) => r.days > 0)
    .sort((a, b) => b.days - a.days || b.avg - a.avg);
  const calls = fx.flatMap((e) => SIDE_FX.filter((i) => i.level === 'call' && (e.data.items?.[i.id] ?? 0) > 0).map((item) => ({ item, date: dayKey(e.occurred_at) })));
  return { checks: fx.length, days: days.size, rows, wearOff: fx.map((e) => e.data.wearOff).filter((x): x is string => !!x), calls };
}

// ---------------------------------------------------------------- Growth

/** Standard normal CDF (Abramowitz-Stegun 7.1.26). */
export function normCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Age in months on a date, from a "YYYY-MM" birth month (assumes mid-month). */
export function ageMonths(birth: string | undefined, at: Date): number | undefined {
  if (!birth || !/^\d{4}-\d{2}/.test(birth)) return undefined;
  const [y, m] = birth.split('-').map(Number);
  const mo = (at.getFullYear() - y) * 12 + (at.getMonth() + 1 - m) + (at.getDate() - 15) / 30.44;
  return mo >= 0 ? mo : undefined;
}

function lms(table: Record<1 | 2, number[][]>, sex: 1 | 2, months: number): [number, number, number] | undefined {
  const rows = table[sex];
  if (months < rows[0][0] || months > rows[rows.length - 1][0]) return undefined;
  let i = rows.findIndex((r) => r[0] >= months);
  if (i <= 0) i = 1;
  const [a0, l0, m0, s0] = rows[i - 1];
  const [a1, l1, m1, s1] = rows[i];
  const f = a1 === a0 ? 0 : (months - a0) / (a1 - a0);
  return [l0 + f * (l1 - l0), m0 + f * (m1 - m0), s0 + f * (s1 - s0)];
}

export function zScore(kind: 'height' | 'weight' | 'bmi', sex: 1 | 2, months: number, x: number): number | undefined {
  const p = lms(kind === 'height' ? HEIGHT_LMS : kind === 'weight' ? WEIGHT_LMS : BMI_LMS, sex, months);
  if (!p || !(x > 0)) return undefined;
  const [L, M, S] = p;
  return Math.abs(L) < 1e-6 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S);
}
export const pctl = (z?: number) => (z == null ? undefined : Math.min(99.9, Math.max(0.1, normCdf(z) * 100)));
export function fmtPctl(p?: number): string {
  if (p == null) return '–';
  const n = p < 1 ? '<1' : p > 99 ? '>99' : String(Math.round(p));
  const k = Number(n);
  const suf = !Number.isFinite(k) ? '' : k % 100 >= 11 && k % 100 <= 13 ? 'th' : k % 10 === 1 ? 'st' : k % 10 === 2 ? 'nd' : k % 10 === 3 ? 'rd' : 'th';
  return `${n}${suf}`;
}

/**
 * Blood pressure needing a recheck, by age: the simplified screening table in the AAP 2017 guideline (Flynn et al., Pediatrics 2017).
 * At or above these values, his doctor should confirm with a proper cuff and the full height-based tables.
 */
const BP_SCREEN: Record<'boy' | 'girl', [number, number][]> = {
  boy: [[98, 52], [100, 55], [101, 58], [102, 60], [103, 63], [105, 66], [106, 68], [107, 69], [107, 70], [108, 72], [110, 74], [113, 75], [120, 80]],
  girl: [[98, 54], [101, 58], [102, 60], [103, 62], [104, 64], [105, 67], [106, 68], [107, 69], [108, 71], [109, 72], [111, 74], [114, 75], [120, 80]],
};
export function bpScreen(sex: 'boy' | 'girl' | undefined, years: number): [number, number] {
  const row = Math.min(13, Math.max(1, Math.floor(years))) - 1;
  return BP_SCREEN[sex ?? 'boy'][row];
}
/** Awake resting heart rate range for school-age children (AHA PALS). */
export const HR_RANGE: [number, number] = [75, 118];

export interface GrowthPoint {
  e: Entry<GrowthData>;
  date: Date;
  months?: number;
  hZ?: number;
  wZ?: number;
  bmi?: number;
  bmiZ?: number;
}

export interface GrowthSummary {
  points: GrowthPoint[];
  latestH?: GrowthPoint;
  latestW?: GrowthPoint;
  flags: string[];
  bp: { e: Entry<GrowthData>; high: boolean; limit: [number, number] }[];
  hr: { e: Entry<GrowthData>; high: boolean }[];
}

export function growthSummary(entries: Entry[], s: Settings): GrowthSummary {
  const sex: 1 | 2 | undefined = s.childSex === 'girl' ? 2 : s.childSex === 'boy' ? 1 : undefined;
  const gs = entries.filter((e) => e.type === 'growth').sort((a, b) => a.occurred_at.localeCompare(b.occurred_at)) as Entry<GrowthData>[];
  const points: GrowthPoint[] = gs.map((e) => {
    const date = new Date(e.occurred_at);
    const months = ageMonths(s.childBirth, date);
    const d = e.data;
    const bmi = d.heightCm && d.weightKg ? d.weightKg / (d.heightCm / 100) ** 2 : undefined;
    const z = (k: 'height' | 'weight' | 'bmi', x?: number) => (sex && months != null && x ? zScore(k, sex, months, x) : undefined);
    return { e, date, months, hZ: z('height', d.heightCm), wZ: z('weight', d.weightKg), bmi, bmiZ: z('bmi', bmi) };
  });
  const hs = points.filter((p) => p.e.data.heightCm);
  const ws = points.filter((p) => p.e.data.weightKg);
  const flags: string[] = [];
  /** Compare the latest measurement with one at least 3 months earlier: a fall of 1 z (about two percentile lines) is worth a doctor’s look. */
  const drop = (list: GrowthPoint[], key: 'hZ' | 'wZ', what: string) => {
    const last = list[list.length - 1];
    if (!last || last[key] == null) return;
    const base = [...list].reverse().find((p) => p[key] != null && last.date.getTime() - p.date.getTime() >= 90 * 864e5);
    if (base && base[key]! - last[key]! >= 1)
      flags.push(`His ${what} has dropped from the ${fmtPctl(pctl(base[key]))} to the ${fmtPctl(pctl(last[key]))} percentile since ${dayKey(base.date)}. Crossing two percentile lines is something his doctor will want to see.`);
  };
  drop(hs, 'hZ', 'height');
  drop(ws, 'wZ', 'weight');
  const lastB = points.filter((p) => p.bmiZ != null).pop();
  if (lastB && pctl(lastB.bmiZ)! < 5) flags.push(`His BMI is below the 5th percentile (underweight range) on ${dayKey(lastB.date)}. Worth raising, especially if his appetite is low on medicine.`);
  const lastW = ws[ws.length - 1];
  const prevW = [...ws].reverse().find((p) => lastW && lastW.date.getTime() - p.date.getTime() >= 28 * 864e5);
  if (lastW && prevW && lastW.e.data.weightKg! < prevW.e.data.weightKg! * 0.97)
    flags.push(`He weighs less than he did on ${dayKey(prevW.date)} (${fmtW(prevW.e.data.weightKg!, s)} → ${fmtW(lastW.e.data.weightKg!, s)}). Children should be gaining, so weight loss is worth a call.`);
  const years = (d: Date) => (ageMonths(s.childBirth, d) ?? 84) / 12;
  const bp = gs.filter((e) => e.data.sys && e.data.dia).map((e) => {
    const limit = bpScreen(s.childSex, years(new Date(e.occurred_at)));
    return { e, limit, high: e.data.sys! >= limit[0] || e.data.dia! >= limit[1] };
  });
  const hr = gs.filter((e) => e.data.hr).map((e) => ({ e, high: e.data.hr! > HR_RANGE[1] }));
  const recentHigh = bp.slice(-3).filter((b) => b.high).length;
  if (recentHigh >= 2) flags.push('Two or more of his last three blood pressure readings were at or above the recheck level for his age. Ask his doctor to check it with a child-size cuff.');
  if (hr.slice(-3).filter((h) => h.high).length >= 2) flags.push(`Two or more of his last three resting heart rates were above ${HR_RANGE[1]}. Mention it to his prescriber.`);
  return { points, latestH: hs[hs.length - 1], latestW: lastW, flags, bp, hr };
}

export const fmtH = (cm: number, s: Settings) => (s.units === 'metric' ? `${cm.toFixed(1)} cm` : `${(cm / 2.54).toFixed(1)} in`);
export const fmtW = (kg: number, s: Settings) => (s.units === 'metric' ? `${kg.toFixed(1)} kg` : `${(kg * 2.20462).toFixed(1)} lb`);

// ---------------------------------------------------------------- Sleep breathing

export interface SleepScreen {
  nights: number;
  snoring: number;
  loud: number;
  gasping: number;
  mouth: number;
  legs: number;
  melatonin: number;
  flag?: string;
  legsFlag?: string;
}

/** AAP 2012 guideline: every child who snores regularly should be checked for sleep apnea; ADHD-like behavior is one of its signs. */
export function sleepScreen(entries: Entry[], days = 14, now = new Date()): SleepScreen {
  const from = addDays(startOfDay(now), -(days - 1));
  const sl = entries.filter((e) => e.type === 'sleep' && new Date(e.occurred_at) >= from).map((e) => e.data as SleepData);
  const r: SleepScreen = {
    nights: sl.length,
    snoring: sl.filter((s) => s.snoring === 'some' || s.snoring === 'loud').length,
    loud: sl.filter((s) => s.snoring === 'loud').length,
    gasping: sl.filter((s) => s.gasping).length,
    mouth: sl.filter((s) => s.mouthBreathing).length,
    legs: sl.filter((s) => s.restlessLegs).length,
    melatonin: sl.filter((s) => (s.melatoninMg ?? 0) > 0).length,
  };
  const perWeek = sl.length ? (r.snoring / sl.length) * 7 : 0;
  if (r.gasping > 0) r.flag = `Breathing pauses or gasping logged on ${r.gasping} night${r.gasping > 1 ? 's' : ''}. That is a sign of sleep apnea: tell his pediatrician soon.`;
  else if (r.snoring >= 3 && perWeek >= 3)
    r.flag = `He snored on ${r.snoring} of ${sl.length} logged nights. Regular snoring (3+ nights a week) should be checked for sleep apnea, which can cause ADHD-like daytime behavior and often improves with treatment.`;
  if (r.legs >= 3) r.legsFlag = `Restless legs on ${r.legs} nights. Restless legs in kids are linked with low iron stores. Ask whether a ferritin (iron) blood test makes sense.`;
  return r;
}

/** Days from a YYYY-MM-DD key to today (positive = in the past). */
export const daysAgo = (k: string, now = new Date()) => Math.round((startOfDay(now).getTime() - parseDayKey(k).getTime()) / 864e5);
