import type { BehaviorData, CheckinData, CoachData, ContextData, Entry, FoodData, MedicationData, Settings, SleepData } from './types';
import { addDays, dayKey, startOfDay } from './dates';
import { RESPONSE_FUNCTION } from './taxonomy';
import { gutDays, isHardDay, isLooseDay, type GutDay } from './gut';

// ---------------------------------------------------------------- Daily summaries

export interface DaySummary {
  key: string;
  date: Date;
  dow: number;
  /** A day counts toward behavior stats only if something behavior-related was logged (an incident, a win, or a check-in). */
  tracked: boolean;
  challenging: number;
  positive: number;
  load: number; // sum of intensities (counts big incidents more)
  maxIntensity: number;
  dysregMin: number;
  sleepHours?: number;
  sleepQuality?: number;
  bedtimeStruggle?: boolean;
  wakings?: number;
  foodLogged: boolean;
  foodTags: Set<string>;
  contextTags: Set<string>;
  screenMin?: number;
  outdoorMin?: number;
  activeMin?: number;
  medLogged: boolean;
  medMissed: boolean;
  firstMedAt?: Date;
  dayRating?: number;
  mood?: number;
  school?: string;
  gut?: GutDay;
  specialMin?: number; // parent-coach special time that day
  snored?: boolean; // snoring logged for the night before
}

function blankDay(d: Date): DaySummary {
  return {
    key: dayKey(d),
    date: d,
    dow: d.getDay(),
    tracked: false,
    challenging: 0,
    positive: 0,
    load: 0,
    maxIntensity: 0,
    dysregMin: 0,
    foodLogged: false,
    foodTags: new Set(),
    contextTags: new Set(),
    medLogged: false,
    medMissed: false,
  };
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

export function buildDays(entries: Entry[], from: Date, to: Date): DaySummary[] {
  const days = new Map<string, DaySummary>();
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) days.set(dayKey(d), blankDay(d));
  const moods = new Map<string, number[]>();
  const ratings = new Map<string, number[]>();

  for (const e of entries) {
    const day = days.get(dayKey(e.occurred_at));
    if (!day) continue;
    switch (e.type) {
      case 'behavior': {
        const b = e.data as BehaviorData;
        day.tracked = true;
        if (b.kind === 'positive') day.positive++;
        else {
          day.challenging++;
          const i = b.intensity ?? 2;
          day.load += i;
          day.maxIntensity = Math.max(day.maxIntensity, i);
          day.dysregMin += b.durationMin ?? 0;
        }
        break;
      }
      case 'sleep': {
        const s = e.data as SleepData;
        if (s.hours != null) day.sleepHours = s.hours;
        if (s.quality != null) day.sleepQuality = s.quality;
        if (s.bedtimeStruggle != null) day.bedtimeStruggle = s.bedtimeStruggle;
        if (s.wakings != null) day.wakings = s.wakings;
        if (s.snoring) day.snored = s.snoring !== 'none' || !!s.gasping;
        break;
      }
      case 'food': {
        const f = e.data as FoodData;
        day.foodLogged = true;
        f.tags?.forEach((t) => day.foodTags.add(t));
        break;
      }
      case 'medication': {
        const m = e.data as MedicationData;
        day.medLogged = true;
        if (!m.taken) day.medMissed = true;
        else {
          const t = new Date(e.occurred_at);
          if (!day.firstMedAt || t < day.firstMedAt) day.firstMedAt = t;
        }
        break;
      }
      case 'context': {
        const c = e.data as ContextData;
        c.tags?.forEach((t) => day.contextTags.add(t));
        if (c.screenMin != null) day.screenMin = (day.screenMin ?? 0) + c.screenMin;
        if (c.outdoorMin != null) day.outdoorMin = (day.outdoorMin ?? 0) + c.outdoorMin;
        if (c.activeMin != null) day.activeMin = (day.activeMin ?? 0) + c.activeMin;
        break;
      }
      case 'coach': {
        const c = e.data as CoachData;
        if (c.kind === 'special') day.specialMin = (day.specialMin ?? 0) + (c.minutes ?? 5);
        break;
      }
      case 'checkin': {
        const c = e.data as CheckinData;
        day.tracked = true;
        if (c.mood != null) (moods.get(day.key) ?? moods.set(day.key, []).get(day.key)!).push(c.mood);
        if (c.dayRating != null) (ratings.get(day.key) ?? ratings.set(day.key, []).get(day.key)!).push(c.dayRating);
        if (c.school && c.school !== 'none') day.school = c.school;
        break;
      }
    }
  }
  for (const [k, xs] of moods) days.get(k)!.mood = avg(xs);
  for (const [k, xs] of ratings) days.get(k)!.dayRating = avg(xs);
  for (const g of gutDays(entries, from, to)) {
    const day = days.get(g.key);
    if (day) day.gut = g;
  }
  return [...days.values()];
}

// ---------------------------------------------------------------- Factor comparisons

export type OutcomeId = 'challenging' | 'load' | 'positive' | 'dayRating';

export const OUTCOMES: Record<OutcomeId, { label: string; short: string; higherIsWorse: boolean; get: (d: DaySummary) => number | undefined }> = {
  challenging: { label: 'Tough moments per day', short: 'tough moments', higherIsWorse: true, get: (d) => d.challenging },
  load: { label: 'Tough-moment load (count × intensity)', short: 'load', higherIsWorse: true, get: (d) => d.load },
  positive: { label: 'Wins per day', short: 'wins', higherIsWorse: false, get: (d) => d.positive },
  dayRating: { label: 'Overall day rating (1–5)', short: 'day rating', higherIsWorse: false, get: (d) => d.dayRating },
};

export interface Factor {
  id: string;
  label: string;
  group: 'Sleep' | 'Food' | 'Gut' | 'Parenting' | 'Events' | 'Activity' | 'Medication' | 'Calendar' | 'Pattern';
  /** true = factor present, false = absent, null = unknown that day (excluded) */
  test: (d: DaySummary, prev: DaySummary | undefined) => boolean | null;
}

export function buildFactors(days: DaySummary[], s: Settings): Factor[] {
  const firstSpecial = days.find((d) => (d.specialMin ?? 0) > 0)?.key;
  const f: Factor[] = [
    {
      id: 'shortSleep',
      label: `Slept under ${s.sleepTargetHours} h the night before`,
      group: 'Sleep',
      test: (d) => (d.sleepHours == null ? null : d.sleepHours < s.sleepTargetHours),
    },
    { id: 'poorSleep', label: 'Poor sleep quality (1–2 of 5)', group: 'Sleep', test: (d) => (d.sleepQuality == null ? null : d.sleepQuality <= 2) },
    { id: 'bedtimeStruggle', label: 'Bedtime struggle the night before', group: 'Sleep', test: (d) => (d.bedtimeStruggle == null ? null : d.bedtimeStruggle) },
    { id: 'wakings', label: 'Woke 2+ times in the night', group: 'Sleep', test: (d) => (d.wakings == null ? null : d.wakings >= 2) },
    { id: 'snored', label: 'Snored the night before', group: 'Sleep', test: (d) => (d.snored == null ? null : d.snored) },
    { id: 'screens', label: 'More than 2 h of screens', group: 'Activity', test: (d) => (d.screenMin == null ? null : d.screenMin > 120) },
    { id: 'outdoor', label: '30+ min outside', group: 'Activity', test: (d) => (d.outdoorMin == null ? null : d.outdoorMin >= 30) },
    { id: 'active', label: '60+ min of active play / exercise', group: 'Activity', test: (d) => (d.activeMin == null ? null : d.activeMin >= 60) },
    { id: 'medMissed', label: 'A medication dose was missed', group: 'Medication', test: (d) => (d.medLogged ? d.medMissed : null) },
    { id: 'gutHard', label: 'Hard or painful poop that day', group: 'Gut', test: (d) => (d.gut?.logged ? isHardDay(d.gut) : null) },
    { id: 'gutGap', label: 'No poop for 2+ days', group: 'Gut', test: (d) => (d.gut?.daysSinceBm == null ? null : d.gut.daysSinceBm >= 2) },
    { id: 'gutLoose', label: 'Loose or watery poop (type 6–7)', group: 'Gut', test: (d) => (d.gut?.logged ? isLooseDay(d.gut) : null) },
    { id: 'gutAccident', label: 'Poop accident or soiling', group: 'Gut', test: (d) => (d.gut?.logged ? d.gut.accidents + d.gut.streaks > 0 : null) },
    ...(firstSpecial
      ? [{ id: 'special', label: 'Had special time (parent coach)', group: 'Parenting' as const, test: (d: DaySummary) => (d.key < firstSpecial ? null : (d.specialMin ?? 0) > 0) }]
      : []),
    { id: 'weekend', label: 'Weekend', group: 'Calendar', test: (d) => d.dow === 0 || d.dow === 6 },
    {
      id: 'afterRough',
      label: 'Day after a rough day',
      group: 'Pattern',
      test: (d, p) => (p && p.tracked ? p.load >= 8 || p.maxIntensity >= 4 : null),
    },
  ];
  const foodTags = new Set<string>();
  const ctxTags = new Set<string>();
  days.forEach((d) => {
    d.foodTags.forEach((t) => foodTags.add(t));
    d.contextTags.forEach((t) => ctxTags.add(t));
  });
  foodTags.forEach((t) =>
    f.push({ id: `food:${t}`, label: `Food: ${t}`, group: 'Food', test: (d) => (d.foodLogged ? d.foodTags.has(t) : null) }),
  );
  ctxTags.forEach((t) => {
    f.push({ id: `ctx:${t}`, label: t, group: 'Events', test: (d) => d.contextTags.has(t) });
    f.push({ id: `ctxPrev:${t}`, label: `Day after: ${t}`, group: 'Events', test: (_d, p) => (p ? p.contextTags.has(t) : null) });
  });
  return f;
}

// small deterministic RNG so results don't jitter between renders
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two-sided permutation test on the difference of means. */
export function permutationP(a: number[], b: number[], iters = 2000): number {
  const all = [...a, ...b];
  const obs = Math.abs(avg(a) - avg(b));
  const r = rng(all.length * 7919 + a.length);
  let hits = 0;
  const arr = all.slice();
  for (let i = 0; i < iters; i++) {
    for (let j = arr.length - 1; j > 0; j--) {
      const k = Math.floor(r() * (j + 1));
      [arr[j], arr[k]] = [arr[k], arr[j]];
    }
    const d = Math.abs(avg(arr.slice(0, a.length)) - avg(arr.slice(a.length)));
    if (d >= obs - 1e-9) hits++;
  }
  return (hits + 1) / (iters + 1);
}

export type Strength = 'strong' | 'possible' | 'none' | 'insufficient';

export interface Comparison {
  factor: Factor;
  withMean: number;
  withoutMean: number;
  nWith: number;
  nWithout: number;
  diff: number;
  p: number;
  /** p-value adjusted for testing many factors (Benjamini–Hochberg) */
  q: number;
  strength: Strength;
  worse: boolean; // true if the factor goes with harder days
}

export const MIN_N = 4;

export function compareFactors(days: DaySummary[], factors: Factor[], outcome: OutcomeId): Comparison[] {
  const o = OUTCOMES[outcome];
  const out: Comparison[] = [];
  for (const factor of factors) {
    const w: number[] = [];
    const wo: number[] = [];
    days.forEach((d, i) => {
      if (!d.tracked) return;
      const v = o.get(d);
      if (v == null || Number.isNaN(v)) return;
      const t = factor.test(d, days[i - 1]);
      if (t == null) return;
      (t ? w : wo).push(v);
    });
    if (w.length === 0 || wo.length === 0) continue;
    const withMean = avg(w);
    const withoutMean = avg(wo);
    const diff = withMean - withoutMean;
    let p = 1;
    let strength: Strength = 'insufficient';
    if (w.length >= MIN_N && wo.length >= MIN_N) {
      p = permutationP(w, wo);
      strength = 'none';
    }
    out.push({ factor, withMean, withoutMean, nWith: w.length, nWithout: wo.length, diff, p, q: 1, strength, worse: o.higherIsWorse ? diff > 0 : diff < 0 });
  }
  // Many factors are tested at once, so some will look linked by pure chance. Benjamini–Hochberg
  // false-discovery-rate adjustment: "strong" requires the adjusted q-value to be small.
  const tested = out.filter((c) => c.strength !== 'insufficient').sort((a, b) => a.p - b.p);
  let minQ = 1;
  for (let i = tested.length - 1; i >= 0; i--) {
    minQ = Math.min(minQ, (tested[i].p * tested.length) / (i + 1));
    tested[i].q = minQ;
  }
  for (const c of tested) c.strength = c.q < 0.1 && Math.min(c.nWith, c.nWithout) >= 6 ? 'strong' : c.p < 0.1 ? 'possible' : 'none';
  const rank: Record<Strength, number> = { strong: 0, possible: 1, none: 2, insufficient: 3 };
  return out.sort((a, b) => rank[a.strength] - rank[b.strength] || a.p - b.p || Math.abs(b.diff) - Math.abs(a.diff));
}

// ---------------------------------------------------------------- Behavior-level stats

export interface TagStat {
  tag: string;
  count: number;
  share: number; // of incidents
  avgIntensity: number;
}

function tagStats(list: BehaviorData[], pick: (b: BehaviorData) => string[] | undefined): TagStat[] {
  const m = new Map<string, { c: number; i: number[] }>();
  for (const b of list)
    for (const t of pick(b) ?? []) {
      const x = m.get(t) ?? { c: 0, i: [] };
      x.c++;
      if (b.intensity) x.i.push(b.intensity);
      m.set(t, x);
    }
  return [...m.entries()]
    .map(([tag, x]) => ({ tag, count: x.c, share: list.length ? x.c / list.length : 0, avgIntensity: avg(x.i) }))
    .sort((a, b) => b.count - a.count);
}

export interface CalmStat {
  tag: string;
  uses: number;
  rated: number;
  success: number; // 0..1 (yes=1, partly=0.5, no=0)
  avgRecovery: number;
}

export interface FunctionHint {
  fn: string;
  response: string;
  explain: string;
  share: number;
  count: number;
}

export interface BehaviorInsights {
  incidents: number;
  wins: number;
  behaviors: TagStat[];
  wins_: TagStat[];
  triggers: TagStat[];
  warningSigns: TagStat[];
  responses: TagStat[];
  settings: TagStat[];
  calming: CalmStat[];
  functions: FunctionHint[];
  /** [dow 0-6][hour 0-23] incident counts */
  heat: number[][];
  byHour: number[];
  /** incidents bucketed by whole hours after the day's first medication dose (0..14) */
  afterMed: number[];
  afterMedTotal: number;
}

export function behaviorInsights(entries: Entry[]): BehaviorInsights {
  const beh = entries.filter((e) => e.type === 'behavior');
  const ch = beh.filter((e) => (e.data as BehaviorData).kind !== 'positive');
  const pos = beh.filter((e) => (e.data as BehaviorData).kind === 'positive');
  const chData = ch.map((e) => e.data as BehaviorData);

  const calmMap = new Map<string, { uses: number; scores: number[]; rec: number[] }>();
  for (const b of chData)
    for (const t of b.calming ?? []) {
      const x = calmMap.get(t) ?? { uses: 0, scores: [], rec: [] };
      x.uses++;
      if (b.worked) x.scores.push(b.worked === 'yes' ? 1 : b.worked === 'partly' ? 0.5 : 0);
      if (b.recoveryMin != null) x.rec.push(b.recoveryMin);
      calmMap.set(t, x);
    }
  const calming = [...calmMap.entries()]
    .map(([tag, x]) => ({ tag, uses: x.uses, rated: x.scores.length, success: avg(x.scores), avgRecovery: avg(x.rec) }))
    .sort((a, b) => (Number.isNaN(b.success) ? -1 : b.success) - (Number.isNaN(a.success) ? -1 : a.success) || b.uses - a.uses);

  const responses = tagStats(chData, (b) => b.responses);
  const functions: FunctionHint[] = responses
    .filter((r) => RESPONSE_FUNCTION[r.tag] && r.count >= 3 && r.share >= 0.15)
    .map((r) => ({ fn: RESPONSE_FUNCTION[r.tag].fn, explain: RESPONSE_FUNCTION[r.tag].explain, response: r.tag, share: r.share, count: r.count }));

  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  const byHour = Array(24).fill(0);
  for (const e of ch) {
    const d = new Date(e.occurred_at);
    heat[d.getDay()][d.getHours()]++;
    byHour[d.getHours()]++;
  }

  // hours after first medication dose of the same day
  const firstMed = new Map<string, Date>();
  for (const e of entries)
    if (e.type === 'medication' && (e.data as MedicationData).taken) {
      const k = dayKey(e.occurred_at);
      const t = new Date(e.occurred_at);
      if (!firstMed.has(k) || t < firstMed.get(k)!) firstMed.set(k, t);
    }
  const afterMed = Array(15).fill(0);
  let afterMedTotal = 0;
  for (const e of ch) {
    const m = firstMed.get(dayKey(e.occurred_at));
    if (!m) continue;
    const h = Math.floor((new Date(e.occurred_at).getTime() - m.getTime()) / 3.6e6);
    if (h >= 0 && h < 15) {
      afterMed[h]++;
      afterMedTotal++;
    }
  }

  return {
    incidents: ch.length,
    wins: pos.length,
    behaviors: tagStats(chData, (b) => b.behaviors),
    wins_: tagStats(pos.map((e) => e.data as BehaviorData), (b) => b.behaviors),
    triggers: tagStats(chData, (b) => b.triggers),
    warningSigns: tagStats(chData, (b) => b.warningSigns),
    responses,
    settings: tagStats(chData, (b) => (b.setting ? [b.setting] : [])),
    calming,
    functions,
    heat,
    byHour,
    afterMed,
    afterMedTotal,
  };
}

// ---------------------------------------------------------------- Trends & before/after

export interface WeekPoint {
  start: Date;
  trackedDays: number;
  challengingPerDay: number;
  positivePerDay: number;
  loadPerDay: number;
  rating: number;
}

export function weeklyTrend(days: DaySummary[]): WeekPoint[] {
  const weeks = new Map<string, DaySummary[]>();
  for (const d of days) {
    const monday = addDays(d.date, -((d.dow + 6) % 7));
    const k = dayKey(monday);
    (weeks.get(k) ?? weeks.set(k, []).get(k)!).push(d);
  }
  return [...weeks.entries()]
    .map(([, ds]) => {
      const t = ds.filter((d) => d.tracked);
      const ratings = t.map((d) => d.dayRating).filter((x): x is number => x != null);
      return {
        start: addDays(ds[0].date, -((ds[0].dow + 6) % 7)),
        trackedDays: t.length,
        challengingPerDay: avg(t.map((d) => d.challenging)),
        positivePerDay: avg(t.map((d) => d.positive)),
        loadPerDay: avg(t.map((d) => d.load)),
        rating: avg(ratings),
      };
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface BeforeAfter {
  outcome: OutcomeId;
  before: number;
  after: number;
  nBefore: number;
  nAfter: number;
  p: number;
}

export function beforeAfter(days: DaySummary[], pivot: Date, windowDays: number): BeforeAfter[] {
  const p0 = startOfDay(pivot).getTime();
  const lo = p0 - windowDays * 864e5;
  const hi = p0 + windowDays * 864e5;
  return (Object.keys(OUTCOMES) as OutcomeId[]).map((id) => {
    const o = OUTCOMES[id];
    const b: number[] = [];
    const a: number[] = [];
    for (const d of days) {
      if (!d.tracked) continue;
      const v = o.get(d);
      if (v == null || Number.isNaN(v)) continue;
      const t = d.date.getTime();
      if (t >= lo && t < p0) b.push(v);
      else if (t >= p0 && t < hi) a.push(v);
    }
    return {
      outcome: id,
      before: avg(b),
      after: avg(a),
      nBefore: b.length,
      nAfter: a.length,
      p: b.length >= MIN_N && a.length >= MIN_N ? permutationP(b, a) : 1,
    };
  });
}

export function summaryNumbers(days: DaySummary[]) {
  const t = days.filter((d) => d.tracked);
  const sleeps = days.map((d) => d.sleepHours).filter((x): x is number => x != null);
  const ratings = t.map((d) => d.dayRating).filter((x): x is number => x != null);
  const totalCh = t.reduce((a, d) => a + d.challenging, 0);
  const totalPos = t.reduce((a, d) => a + d.positive, 0);
  return {
    trackedDays: t.length,
    challengingPerDay: avg(t.map((d) => d.challenging)),
    positivePerDay: avg(t.map((d) => d.positive)),
    calmDays: t.filter((d) => d.challenging === 0).length,
    avgSleep: avg(sleeps),
    avgRating: avg(ratings),
    winRatio: totalCh ? totalPos / totalCh : NaN,
  };
}

export function fmtNum(x: number, digits = 1): string {
  return Number.isFinite(x) ? x.toFixed(digits) : '–';
}

// ---------------------------------------------------------------- Kid mode (his own reports)

export interface KidInsights {
  checkins: number;
  calmUses: number;
  feelings: { id: string; count: number; share: number; avgSize: number }[];
  reasons: { tag: string; count: number }[];
  body: { tag: string; count: number }[];
  tools: { id: string; uses: number; helped: number; avgSec: number }[]; // helped: 0..1
  upsetShare: number;
  /** What he said in his own words, newest first. */
  quotes: { at: string; feeling?: string; size?: number; text: string }[];
}

export function kidInsights(entries: Entry[], upsetIds: Set<string>): KidInsights {
  const ks = entries.filter((e) => e.type === 'kid').map((e) => e.data as import('./types').KidData);
  const ch = ks.filter((k) => k.kind === 'checkin' && k.feeling);
  const calm = ks.filter((k) => k.kind === 'calm' && k.tool);
  const fm = new Map<string, number[]>();
  ch.forEach((k) => (fm.get(k.feeling!) ?? fm.set(k.feeling!, []).get(k.feeling!)!).push(k.size ?? 0));
  const count = (pick: (k: (typeof ks)[number]) => string[] | undefined) => {
    const m = new Map<string, number>();
    ch.forEach((k) => pick(k)?.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
  };
  const tm = new Map<string, { s: number[]; d: number[] }>();
  calm.forEach((k) => {
    const x = tm.get(k.tool!) ?? { s: [], d: [] };
    if (k.after) x.s.push(k.after === 'better' ? 1 : k.after === 'little' ? 0.5 : 0);
    if (k.durationSec) x.d.push(k.durationSec);
    tm.set(k.tool!, x);
  });
  return {
    checkins: ch.length,
    calmUses: calm.length,
    feelings: [...fm.entries()]
      .map(([id, sizes]) => ({ id, count: sizes.length, share: sizes.length / ch.length, avgSize: avg(sizes.filter(Boolean)) }))
      .sort((a, b) => b.count - a.count),
    reasons: count((k) => k.reasons),
    body: count((k) => k.body),
    tools: [...tm.entries()].map(([id, x]) => ({ id, uses: Math.max(x.s.length, x.d.length), helped: avg(x.s), avgSec: avg(x.d) })).sort((a, b) => b.uses - a.uses),
    upsetShare: ch.length ? ch.filter((k) => upsetIds.has(k.feeling!)).length / ch.length : NaN,
    quotes: entries
      .filter((e) => e.type === 'kid' && (e.data as import('./types').KidData).words)
      .map((e) => {
        const k = e.data as import('./types').KidData;
        return { at: e.occurred_at, feeling: k.feeling, size: k.size, text: k.words! };
      })
      .sort((a, b) => b.at.localeCompare(a.at)),
  };
}
