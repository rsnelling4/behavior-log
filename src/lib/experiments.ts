import type { CoachData, Entry, ExperimentData, Settings } from './types';
import { addDays, dayKey, parseDayKey, startOfDay } from './dates';
import { buildDays, OUTCOMES, permutationP, type DaySummary, type OutcomeId } from './analysis';

export interface Template {
  id: string;
  emoji: string;
  name: string;
  change: string;
  baselineDays: number;
  trialDays: number;
  reintroDays?: number;
  evidence: string;
  tips: string[];
  /** How well the change was kept up on a trial day: true kept, false not, null unknown. */
  adherence?: (d: DaySummary, entries: Entry[]) => boolean | null;
  adherenceLabel?: string;
  doctor?: boolean;
}

const dyeFree = (d: DaySummary) => (d.foodLogged ? !d.foodTags.has('Artificial dyes') : null);

export const TEMPLATES: Template[] = [
  {
    id: 'dyes',
    emoji: '🌈',
    name: 'No artificial food dyes',
    change: 'Cut out artificial colors (Red 40, Yellow 5 & 6, Blue 1 and others) completely.',
    baselineDays: 14,
    trialDays: 21,
    reintroDays: 7,
    evidence:
      'A large UK trial (McCann et al., Lancet 2007) found a small average rise in hyperactivity from dyes, and some children react much more than others. A personal trial is the only way to know about him. The reintroduction week is what makes the result believable.',
    tips: ['Read labels: candy, cereals, sports drinks, yogurt tubes, medicine syrups and frosting are the usual sources.', 'Tag foods “Artificial dyes” (scanned foods are tagged automatically) so the app can check how well the trial was kept.', 'If you can, don’t tell his teacher which weeks are dye-free, and ask her how each week went.'],
    adherence: dyeFree,
    adherenceLabel: 'dye-free days (of days with food logged)',
  },
  {
    id: 'omega3',
    emoji: '🐟',
    name: 'Omega-3 fish oil',
    change: 'A daily omega-3 supplement, ideally higher in EPA.',
    baselineDays: 14,
    trialDays: 84,
    evidence:
      'Meta-analyses (Bloch & Qawasmi, JAACAP 2011; Chang et al., 2018) show a small benefit for ADHD symptoms, mostly with EPA-rich doses, and it takes about 3 months to show. It is low risk, but check the dose with his doctor.',
    tips: ['Add it under Settings → Supplements so it counts in his nutrition.', 'Give it with a meal to avoid fishy burps.', 'Judge it at 12 weeks, not 2.'],
    doctor: true,
  },
  {
    id: 'bedtime',
    emoji: '🌙',
    name: 'Earlier bedtime',
    change: 'Move bedtime 30–45 minutes earlier and keep it the same every night.',
    baselineDays: 14,
    trialDays: 14,
    evidence: 'Even small amounts of extra sleep improved attention and emotional control in school-age children in controlled trials (Gruber et al., Pediatrics 2012). Kids his age need 9–12 hours.',
    tips: ['Screens off 1 hour before bed.', 'Keep the bedtime routine the same every night (Kid mode → My routines).', 'Log sleep every morning so the app can check the change happened.'],
    adherence: (d) => (d.sleepHours == null ? null : d.sleepHours >= 9.5),
    adherenceLabel: 'nights with 9½+ hours of sleep',
  },
  {
    id: 'special',
    emoji: '🧸',
    name: 'Daily special time',
    change: '5–15 minutes of child-led play every day (Parent coach, step 1).',
    baselineDays: 14,
    trialDays: 21,
    evidence: 'Child-led play with lots of praise is the first step of Parent-Child Interaction Therapy, one of the best-supported treatments for defiance in young children.',
    tips: ['Use the guided timer in Parent coach: it logs the session for you.', 'Same time each day makes it stick.'],
    adherence: (d, entries) => entries.some((e) => e.type === 'coach' && (e.data as CoachData).kind === 'special' && dayKey(e.occurred_at) === d.key),
    adherenceLabel: 'days with special time',
  },
  {
    id: 'screens',
    emoji: '📵',
    name: 'Less screen time',
    change: 'Keep recreational screens under 1 hour on school days, none in the hour before bed.',
    baselineDays: 14,
    trialDays: 14,
    evidence: 'Higher screen time is linked to more ADHD symptoms and worse sleep in children. Linked is not the same as caused, which is exactly why a trial helps.',
    tips: ['Log screen minutes in “Day & events” every day, during the baseline too.', 'Plan replacement activities, especially outdoor play.'],
    adherence: (d) => (d.screenMin == null ? null : d.screenMin <= 60),
    adherenceLabel: 'days at 1 hour or less of screens',
  },
  {
    id: 'dose',
    emoji: '💊',
    name: 'Medication change',
    change: 'A new medicine, dose or timing that his prescriber has started.',
    baselineDays: 7,
    trialDays: 14,
    evidence: 'Doctors adjust ADHD medicine step by step, judging each dose after about a week. Your log, a fresh symptom checklist and a side-effect check give them the evidence.',
    tips: ['Only change medicine with his prescriber.', 'Fill in the symptom checklist and side-effect check near the end of each step.', 'Ask his teacher for a rating too.'],
    doctor: true,
  },
  {
    id: 'custom',
    emoji: '🧪',
    name: 'Something else',
    change: 'Anything you want to test: a new snack routine, more outdoor time, a new calm-down plan…',
    baselineDays: 14,
    trialDays: 14,
    evidence: 'Change one thing at a time, keep everything else as steady as you can, and give it at least two weeks.',
    tips: ['Write down exactly what you are changing.', 'Avoid starting during holidays, school breaks or other big changes.'],
  },
];
export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[TEMPLATES.length - 1];

export type Phase = 'baseline' | 'trial' | 'reintro';
export const PHASE_LABEL: Record<Phase, string> = { baseline: 'Before', trial: 'During', reintro: 'Brought back' };

export function phases(x: ExperimentData): { phase: Phase; from: Date; to: Date }[] {
  const start = parseDayKey(x.start);
  const stop = x.stopped ? parseDayKey(x.stopped) : null;
  const clip = (d: Date) => (stop && d > stop ? stop : d);
  const out: { phase: Phase; from: Date; to: Date }[] = [{ phase: 'baseline', from: addDays(start, -x.baselineDays), to: addDays(start, -1) }];
  const tEnd = addDays(start, x.trialDays - 1);
  out.push({ phase: 'trial', from: start, to: clip(tEnd) });
  if (x.reintroDays && (!stop || stop > tEnd)) out.push({ phase: 'reintro', from: addDays(tEnd, 1), to: clip(addDays(tEnd, x.reintroDays)) });
  return out;
}

export interface PhaseStat {
  phase: Phase;
  from: Date;
  to: Date;
  days: DaySummary[]; // tracked days up to today
  means: Partial<Record<OutcomeId, number>>;
  n: Partial<Record<OutcomeId, number>>;
}

export interface ExperimentResult {
  x: ExperimentData;
  t: Template;
  status: 'baseline' | 'running' | 'reintro' | 'done';
  dayOfTrial: number;
  phases: PhaseStat[];
  rows: { outcome: OutcomeId; before?: number; during?: number; after?: number; change?: number; p?: number; verdict: 'better' | 'worse' | 'same' | 'few' }[];
  adherence?: { kept: number; known: number };
  headline: string;
}

const OUT: OutcomeId[] = ['challenging', 'load', 'positive', 'dayRating'];
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

export function analyzeExperiment(x: ExperimentData, entries: Entry[], _s: Settings, now = new Date()): ExperimentResult {
  const t = templateById(x.template);
  const today = startOfDay(now);
  const ph = phases(x);
  const all = buildDays(entries, ph[0].from, ph[ph.length - 1].to < today ? ph[ph.length - 1].to : today);
  const stats: PhaseStat[] = ph.map((p) => {
    const days = all.filter((d) => d.date >= p.from && d.date <= p.to && d.date <= today);
    const tracked = days.filter((d) => d.tracked);
    const means: Partial<Record<OutcomeId, number>> = {};
    const n: Partial<Record<OutcomeId, number>> = {};
    for (const o of OUT) {
      const vals = tracked.map((d) => OUTCOMES[o].get(d)).filter((v): v is number => v != null && Number.isFinite(v));
      means[o] = mean(vals);
      n[o] = vals.length;
    }
    return { ...p, days, means, n };
  });
  const start = parseDayKey(x.start);
  const lastPhase = ph[ph.length - 1];
  const status: ExperimentResult['status'] = today < start ? 'baseline' : today > lastPhase.to || x.stopped ? 'done' : ph.find((p) => p.phase === 'reintro' && today >= p.from) ? 'reintro' : 'running';
  const dayOfTrial = Math.max(0, Math.min(x.trialDays, Math.round((today.getTime() - start.getTime()) / 864e5) + 1));
  const base = stats[0];
  const trial = stats[1];
  const re = stats[2];
  const vals = (p: PhaseStat, o: OutcomeId) => p.days.filter((d) => d.tracked).map((d) => OUTCOMES[o].get(d)).filter((v): v is number => v != null && Number.isFinite(v));
  const rows = OUT.map((o) => {
    const a = vals(base, o);
    const b = vals(trial, o);
    const before = base.means[o];
    const during = trial.means[o];
    const after = re?.means[o];
    if (a.length < 5 || b.length < 5) return { outcome: o, before, during, after, verdict: 'few' as const };
    const p = permutationP(a, b);
    const change = before && Number.isFinite(before) && before !== 0 ? (during! - before) / Math.abs(before) : undefined;
    const better = OUTCOMES[o].higherIsWorse ? during! < before! : during! > before!;
    const big = change == null ? Math.abs(during! - before!) >= 0.5 : Math.abs(change) >= 0.2;
    return { outcome: o, before, during, after, change, p, verdict: p < 0.1 && big ? (better ? ('better' as const) : ('worse' as const)) : ('same' as const) };
  });
  let adherence: ExperimentResult['adherence'];
  if (t.adherence) {
    let kept = 0;
    let known = 0;
    for (const d of trial.days) {
      const v = t.adherence(d, entries);
      if (v == null) continue;
      known++;
      if (v) kept++;
    }
    adherence = { kept, known };
  }
  const main = rows[0];
  const headline =
    status === 'baseline'
      ? `Collecting the “before” days. The change starts ${x.start}.`
      : main.verdict === 'few'
        ? `Not enough tracked days yet to compare (needs 5+ in each phase; ${base.n.challenging ?? 0} before, ${trial.n.challenging ?? 0} during).`
        : main.verdict === 'better'
          ? `Tough moments went from ${fmt(main.before)} to ${fmt(main.during)} a day. That looks like a real improvement.`
          : main.verdict === 'worse'
            ? `Tough moments went up, from ${fmt(main.before)} to ${fmt(main.during)} a day.`
            : `No clear change in tough moments (${fmt(main.before)} vs ${fmt(main.during)} a day). That is a useful answer too.`;
  return { x, t, status, dayOfTrial, phases: stats, rows, adherence, headline };
}

const fmt = (v?: number) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(1));
export const expFmt = fmt;
