import { useState } from 'react';
import { useApp, type FormRequest } from '../lib/context';
import { tagsFor, INTENSITY_LABELS, MOOD_LABELS, type TagCategory } from '../lib/taxonomy';
import type { BehaviorData, BowelData, CheckinData, CoachData, ContextData, Entry, EntryType, ExperimentData, FoodData, GrowthData, KidData, MedicationData, NoteData, QuestionData, RoutineData, ScaleData, SideFxData, SleepData, StarData, VisitData } from '../lib/types';
import { scoreAdhd, scoreIrritability, SEVERITY, SIDE_FX } from '../lib/health';
import { feelingById, toolById } from '../lib/kid';
import { addDays, dayKey, fmtDay, fmtTime, fromLocalInput, pad, sleepHours, toLocalInput } from '../lib/dates';
import { FoodItems } from './FoodPicker';
import { BristolPicker } from '../components/Bristol';
import { BM_SIGNS, BRISTOL, GROUP_LABEL, NONE_SIGNS, SIGN, STOOL_COLORS } from '../lib/gut';
import { Chips, Field, NumberInput, Scale, Sheet } from '../components/ui';

const TITLES: Record<EntryType, string> = {
  behavior: 'Behavior',
  sleep: 'Sleep',
  food: 'Food & drink',
  medication: 'Medication',
  context: 'Day & events',
  checkin: 'Check-in',
  note: 'Note',
  qeeg: 'Brain map',
  kid: 'His check-in',
  star: 'Star',
  bowel: 'Poop',
  scale: 'Symptom checklist',
  sidefx: 'Side-effect check',
  growth: 'Height, weight & vitals',
  coach: 'Parent coach',
  visit: 'Doctor visit',
  question: 'Question for the doctor',
  experiment: 'Experiment',
  routine: 'Routine',
};

export function EntryForm({ req, onClose }: { req: FormRequest; onClose: () => void }) {
  const { store, bump, settings } = useApp();
  const existing = req.entry;
  const [data, setData] = useState<any>(existing?.data ?? defaults(req));
  const [when, setWhenRaw] = useState(() =>
    existing ? toLocalInput(existing.occurred_at) : req.day && req.day !== dayKey(new Date()) ? `${req.day}T${pastTime(req.type, data, settings)}` : toLocalInput(new Date()),
  );
  const [timeTouched, setTimeTouched] = useState(false);
  const setWhen = (v: string, byHand = true) => {
    setWhenRaw(v);
    if (byHand && v.slice(11) !== when.slice(11)) setTimeTouched(true);
  };
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (patch: any) => {
    // On a past day, picking a meal moves the time to that meal's usual hour (until the time is set by hand).
    if (req.type === 'food' && patch.meal && !existing && !timeTouched && when.slice(0, 10) !== dayKey(new Date())) setWhenRaw(`${when.slice(0, 10)}T${MEAL_TIME[patch.meal as FoodData['meal']]}`);
    setData((d: any) => ({ ...d, ...patch }));
  };

  let title = TITLES[req.type];
  if (req.type === 'behavior') title = data.kind === 'positive' ? 'A win' : 'A tough moment';

  const valid = validate(req.type, data);

  async function save() {
    setBusy(true);
    setErr('');
    try {
      let occurred = fromLocalInput(when);
      let d = data;
      if (req.type === 'sleep') {
        const s = data as SleepData;
        const date = when.slice(0, 10);
        occurred = fromLocalInput(`${date}T${s.wake || '07:00'}`);
        d = { ...s, hours: s.hours ?? sleepHours(s.asleepBy || s.bedtime, s.wake) };
      }
      if (req.type === 'behavior' && data.kind === 'positive' && data.star === undefined) d = { ...data, star: settings.kid.starsForWins };
      if (req.type === 'behavior' && data.kind !== 'positive') d = { ...data, star: undefined };
      await store.saveEntry({ id: existing?.id, type: req.type, occurred_at: occurred, data: d, created_at: existing?.created_at });
      bump();
      onClose();
    } catch (e: any) {
      setErr(e.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing || !confirm('Delete this entry?')) return;
    await store.deleteEntry(existing.id);
    bump();
    onClose();
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          {existing && (
            <button className="btn danger" style={{ flex: '0 0 auto' }} onClick={remove}>
              Delete
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!valid || busy} onClick={save}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      {err && <div className="callout warn">{err}</div>}
      <WhenPicker value={when} onChange={setWhen} dateOnly={req.type === 'sleep'} label={req.type === 'sleep' ? 'Morning of' : 'When'} hint={req.type === 'behavior' ? 'Set the time if you remember it: it feeds the time-of-day charts.' : undefined} />
      {req.type === 'behavior' && <BehaviorFields d={data} set={set} />}
      {req.type === 'sleep' && <SleepFields d={data} set={set} />}
      {req.type === 'food' && <FoodFields d={data} set={set} />}
      {req.type === 'medication' && <MedFields d={data} set={set} />}
      {req.type === 'context' && <ContextFields d={data} set={set} />}
      {req.type === 'checkin' && <CheckinFields d={data} set={set} />}
      {req.type === 'note' && <NoteFields d={data} set={set} />}
      {req.type === 'bowel' && <BowelFields d={data} set={set} />}
      {req.type === 'sidefx' && <SideFxFields d={data} set={set} />}
      {req.type === 'growth' && <GrowthFields d={data} set={set} />}
      {req.type === 'visit' && <VisitFields d={data} set={set} />}
      {req.type === 'question' && <QuestionFields d={data} set={set} />}

    </Sheet>
  );
}

function defaults(req: FormRequest): any {
  const base: Record<EntryType, any> = {
    behavior: { kind: 'challenging', behaviors: [], triggers: [], responses: [], calming: [], people: [], warningSigns: [] },
    sleep: { asleepBy: '20:30', wake: '07:00' },
    food: { meal: guessMeal(), tags: [] },
    medication: { name: '', taken: true },
    context: { tags: [] },
    checkin: { part: new Date().getHours() >= 17 ? 'day' : new Date().getHours() >= 12 ? 'afternoon' : 'morning' },
    note: { text: '' },
    qeeg: { title: '', images: [], metrics: [] },
    kid: { kind: 'checkin' },
    star: { amount: 1, reason: '' },
    bowel: { kind: 'bm', signs: [] },
    scale: { kind: 'adhd', answers: {} },
    sidefx: { items: {} },
    growth: { where: 'home' },
    coach: { kind: 'special' },
    visit: { provider: '' },
    question: { text: '' },
    experiment: { name: '', template: 'custom', start: dayKey(new Date()), baselineDays: 14, trialDays: 14 },
    routine: { routine: '', name: '', done: [], total: 0, complete: false },
  };
  return { ...base[req.type], ...(req.preset ?? {}) };
}

const MEAL_TIME: Record<FoodData['meal'], string> = { breakfast: '08:00', lunch: '12:00', snack: '15:30', dinner: '18:00', drink: '12:00' };

/** A sensible starting time when logging something for a past day. */
function pastTime(t: EntryType, d: any, s: { meds: { name: string; usualTime?: string }[] }): string {
  if (t === 'food') return MEAL_TIME[(d as FoodData).meal] ?? '12:00';
  if (t === 'medication') return s.meds.find((m) => m.name === d.name)?.usualTime || s.meds[0]?.usualTime || '08:00';
  if (t === 'checkin') return '20:00';
  if (t === 'context' || t === 'bowel' || t === 'sidefx') return '19:00';
  const n = new Date();
  return `${pad(n.getHours())}:${pad(n.getMinutes())}`;
}

/** Date + time at the top of every form, with one-tap Today / Yesterday / 2 days ago. */
function WhenPicker({ value, onChange, dateOnly, label, hint }: { value: string; onChange: (v: string) => void; dateOnly?: boolean; label: string; hint?: string }) {
  const date = value.slice(0, 10);
  const time = value.slice(11, 16) || '12:00';
  const today = dayKey(new Date());
  const quick = [0, 1, 2].map((i) => {
    const k = dayKey(addDays(new Date(), -i));
    return { k, label: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : fmtDay(k, { weekday: 'long' }) };
  });
  return (
    <div className={`whenpick ${date !== today ? 'past' : ''}`}>
      <div className="when-top">
        <span className="when-label">{label}</span>
        <div className="chips">
          {quick.map((q) => (
            <button type="button" key={q.k} className={`chip ${date === q.k ? 'on' : ''}`} onClick={() => onChange(`${q.k}T${time}`)}>
              {q.label}
            </button>
          ))}
        </div>
      </div>
      <div className="row">
        <input type="date" aria-label="Date" value={date} max={today} onChange={(e) => e.target.value && onChange(`${e.target.value}T${time}`)} />
        {!dateOnly && <input type="time" aria-label="Time" value={time} onChange={(e) => e.target.value && onChange(`${date}T${e.target.value}`)} />}
      </div>
      {date !== today && (
        <div className="when-note">
          📅 Logging for <b>{fmtDay(date, { weekday: 'long', month: 'long', day: 'numeric' })}</b>
          {hint ? <span className="tiny"> · {hint}</span> : null}
        </div>
      )}
    </div>
  );
}

function guessMeal(): FoodData['meal'] {
  const h = new Date().getHours();
  return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h < 17 ? 'snack' : 'dinner';
}

function validate(t: EntryType, d: any): boolean {
  if (t === 'behavior') return d.behaviors?.length > 0;
  if (t === 'medication') return !!d.name;
  if (t === 'note') return !!d.text?.trim();
  if (t === 'bowel') return d.kind !== 'bm' || !!d.bristol || !!d.told || d.signs?.length > 0;
  if (t === 'food') return d.tags?.length > 0 || !!d.items || d.foods?.length > 0;
  if (t === 'growth') return !!(d.heightCm || d.weightKg || (d.sys && d.dia) || d.hr);
  if (t === 'visit') return !!d.provider?.trim();
  if (t === 'question') return !!d.text?.trim();
  return true;
}

type FP<T> = { d: T; set: (p: Partial<T>) => void };

function useTags(cat: TagCategory) {
  const { settings, addTag } = useApp();
  return { options: tagsFor(cat, settings), onAdd: (t: string) => addTag(cat, t) };
}

function BehaviorFields({ d, set }: FP<BehaviorData>) {
  const { settings, childName } = useApp();
  const tough = d.kind !== 'positive';
  const beh = useTags(tough ? 'challenging' : 'positive');
  const trig = useTags('triggers');
  const warn = useTags('warningSigns');
  const resp = useTags('responses');
  const calm = useTags('calming');
  const places = useTags('settings');
  return (
    <>
      <div className="tabs">
        <button className={tough ? 'on' : ''} onClick={() => set({ kind: 'challenging', behaviors: [] })}>
          😣 Tough moment
        </button>
        <button className={!tough ? 'on' : ''} onClick={() => set({ kind: 'positive', behaviors: [] })}>
          ⭐ Win
        </button>
      </div>
      <Field label={tough ? 'What happened?' : 'What went well?'}>
        <Chips {...beh} value={d.behaviors} onChange={(v) => set({ behaviors: v })} tone={tough ? 'tough' : undefined} />
      </Field>
      {tough && (
        <Field label="How intense?">
          <Scale value={d.intensity} onChange={(v) => set({ intensity: v })} labels={INTENSITY_LABELS} tone="tough" />
        </Field>
      )}
      {!tough && (
        <div className="chips" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`chip ${(d as any).star ?? settings.kid.starsForWins ? 'on' : ''}`}
            onClick={() => set({ star: !((d as any).star ?? settings.kid.starsForWins) } as any)}
          >
            ⭐ Give {childName} a star for this
          </button>
        </div>
      )}
      <Field label={tough ? 'What happened right before? (trigger)' : 'What set him up to succeed?'} hint={tough ? 'The most useful thing to log. Pick all that fit.' : 'Optional: what was going on right before?'}>
        <Chips {...trig} value={d.triggers ?? []} onChange={(v) => set({ triggers: v })} />
      </Field>
      {tough && (
        <Field label={`What helped ${childName} calm down?`}>
          <Chips {...calm} value={d.calming ?? []} onChange={(v) => set({ calming: v })} />
          {(d.calming?.length ?? 0) > 0 && (
            <div className="row" style={{ marginTop: 10 }}>
              <span className="tiny">Did it work?</span>
              <Chips multi={false} options={['yes', 'partly', 'no']} value={d.worked ? [d.worked] : []} onChange={(v) => set({ worked: (v[0] as any) || undefined })} />
            </div>
          )}
        </Field>
      )}
      <details className="more" open={!!(d.responses?.length || d.setting || d.notes)}>
        <summary>More details (where, who, how you responded) ›</summary>
        <Field label="How did we respond?" hint={tough ? 'Be honest, it’s just for you. This shows whether a response might be rewarding the behavior.' : undefined}>
          <Chips {...resp} value={d.responses ?? []} onChange={(v) => set({ responses: v })} />
        </Field>
        {tough && (
          <Field label="Early warning signs you noticed">
            <Chips {...warn} value={d.warningSigns ?? []} onChange={(v) => set({ warningSigns: v })} />
          </Field>
        )}
        <Field label="Where?">
          <Chips {...places} multi={false} value={d.setting ? [d.setting] : []} onChange={(v) => set({ setting: v[0] })} />
        </Field>
        <Field label="Who was there?">
          <Chips options={settings.people} value={d.people ?? []} onChange={(v) => set({ people: v })} />
        </Field>
        {tough && (
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}>
              <Field label="How long did it last? (min)">
                <NumberInput value={d.durationMin} onChange={(v) => set({ durationMin: v })} />
              </Field>
            </div>
            <div style={{ flex: 1 }}>
              <Field label="Minutes until back to normal">
                <NumberInput value={d.recoveryMin} onChange={(v) => set({ recoveryMin: v })} />
              </Field>
            </div>
          </div>
        )}
        <Field label="Notes">
          <textarea value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Anything else: what he said, what you'd try next time…" />
        </Field>
      </details>
    </>
  );
}

function SleepFields({ d, set }: FP<SleepData>) {
  const hrs = sleepHours(d.asleepBy || d.bedtime, d.wake);
  return (
    <>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <Field label="Asleep by (night before)">
            <input type="time" value={d.asleepBy ?? ''} onChange={(e) => set({ asleepBy: e.target.value, hours: undefined })} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Woke up">
            <input type="time" value={d.wake ?? ''} onChange={(e) => set({ wake: e.target.value, hours: undefined })} />
          </Field>
        </div>
      </div>
      {hrs != null && <p className="muted" style={{ marginTop: -8 }}>≈ {hrs} hours of sleep</p>}
      <Field label="Sleep quality">
        <Scale value={d.quality} onChange={(v) => set({ quality: v })} labels={{ 1: 'Very restless', 2: 'Restless', 3: 'Okay', 4: 'Good', 5: 'Great' }} />
      </Field>
      <Field label="Times he woke in the night">
        <NumberInput value={d.wakings} onChange={(v) => set({ wakings: v })} />
      </Field>
      <div className="chips" style={{ marginBottom: 16 }}>
        <button type="button" className={`chip ${d.bedtimeStruggle ? 'on' : ''}`} onClick={() => set({ bedtimeStruggle: !d.bedtimeStruggle })}>
          Bedtime struggle
        </button>
        <button type="button" className={`chip ${d.nightmares ? 'on' : ''}`} onClick={() => set({ nightmares: !d.nightmares })}>
          Nightmares / night fears
        </button>
      </div>
      <details className="more" open={!!(d.snoring || d.gasping || d.mouthBreathing || d.restlessLegs || d.melatoninMg)}>
        <summary>Breathing, restless legs, melatonin ›</summary>
        <Field label="Snoring" hint="Regular snoring can mean sleep apnea, which causes ADHD-like daytime behavior. Worth noting even if you only heard it once.">
          <Chips
            multi={false}
            options={['No snoring', 'Some snoring', 'Loud snoring']}
            value={d.snoring ? [{ none: 'No snoring', some: 'Some snoring', loud: 'Loud snoring' }[d.snoring]] : []}
            onChange={(v) => set({ snoring: v[0] === 'Loud snoring' ? 'loud' : v[0] === 'Some snoring' ? 'some' : v[0] ? 'none' : undefined })}
          />
        </Field>
        <div className="chips" style={{ marginBottom: 16 }}>
          <button type="button" className={`chip tough ${d.gasping ? 'on' : ''}`} onClick={() => set({ gasping: !d.gasping })}>
            Pauses in breathing / gasping
          </button>
          <button type="button" className={`chip ${d.mouthBreathing ? 'on' : ''}`} onClick={() => set({ mouthBreathing: !d.mouthBreathing })}>
            Mouth breathing
          </button>
          <button type="button" className={`chip ${d.restlessLegs ? 'on' : ''}`} onClick={() => set({ restlessLegs: !d.restlessLegs })}>
            Restless legs / kicking
          </button>
        </div>
        {d.gasping && <div className="callout warn">Pauses in breathing, gasping or choking in sleep are a sign of sleep apnea. Tell his pediatrician soon.</div>}
        <Field label="Melatonin (mg)" hint="Gummies can contain much more or less than the label says (one study found 74–347%). Ask his doctor about dose and timing.">
          <NumberInput value={d.melatoninMg} onChange={(v) => set({ melatoninMg: v })} step={0.5} />
        </Field>
      </details>
      <Field label="Notes">
        <textarea value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </>
  );
}

function FoodFields({ d, set }: FP<FoodData>) {
  const food = useTags('food');
  return (
    <>
      <Field label="Meal">
        <Chips multi={false} options={['breakfast', 'lunch', 'dinner', 'snack', 'drink']} value={[d.meal]} onChange={(v) => v[0] && set({ meal: v[0] as any })} />
      </Field>
      <FoodItems
        d={d}
        set={set}
        onFlags={(flags) => {
          const add = [flags.includes('dyes') && 'Artificial dyes', flags.includes('caffeine') && 'Caffeine'].filter((t): t is string => !!t && !d.tags.includes(t));
          if (add.length) set({ tags: [...d.tags, ...add] });
        }}
      />
      <Field label="Tags" hint="Quick tags are what Insights compares, e.g. days with dyes vs. without. Dyes and caffeine are tagged automatically from scanned foods.">
        <Chips {...food} value={d.tags} onChange={(v) => set({ tags: v })} />
      </Field>
      <Field label={d.foods?.length ? 'Anything else (optional)' : 'Or just type what he ate (optional)'}>
        <input type="text" value={d.items ?? ''} onChange={(e) => set({ items: e.target.value })} placeholder="e.g. eggs, toast, orange juice" />
      </Field>
      <Field label="How much did he eat?" hint={d.foods?.length ? 'Nutrient totals count “some” as half and “a little” as a quarter (not supplements).' : undefined}>
        <Chips multi={false} options={['all', 'some', 'little']} value={d.amount ? [d.amount] : []} onChange={(v) => set({ amount: v[0] as any })} />
      </Field>
    </>
  );
}

function MedFields({ d, set }: FP<MedicationData>) {
  const { settings } = useApp();
  return (
    <>
      {settings.meds.length > 0 && (
        <Field label="Medication">
          <Chips
            multi={false}
            options={settings.meds.map((m) => m.name)}
            value={d.name ? [d.name] : []}
            onChange={(v) => {
              const m = settings.meds.find((x) => x.name === v[0]);
              set({ name: v[0] ?? '', dose: m?.dose ?? d.dose });
            }}
          />
        </Field>
      )}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 2 }}>
          <Field label={settings.meds.length ? 'Name' : 'Name (add regular meds in Settings for one-tap logging)'}>
            <input type="text" value={d.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Dose">
            <input type="text" value={d.dose ?? ''} onChange={(e) => set({ dose: e.target.value })} />
          </Field>
        </div>
      </div>
      <Field label="Taken?">
        <Chips multi={false} options={['Taken', 'Missed / skipped']} value={[d.taken ? 'Taken' : 'Missed / skipped']} onChange={(v) => set({ taken: v[0] !== 'Missed / skipped' })} />
      </Field>
      <Field label="Notes">
        <input type="text" value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. dose change, side effects, appetite" />
      </Field>
    </>
  );
}

function ContextFields({ d, set }: FP<ContextData>) {
  const ctx = useTags('context');
  return (
    <>
      <Field label="What was today like?">
        <Chips {...ctx} value={d.tags} onChange={(v) => set({ tags: v })} />
      </Field>
      <Field label="Activity (minutes, rough totals are fine)" hint="Outdoor ‘green time’ and exercise are both linked to milder ADHD symptoms in research.">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <div className="tiny">📱 Screens</div>
            <NumberInput value={d.screenMin} onChange={(v) => set({ screenMin: v })} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="tiny">🌳 Outside</div>
            <NumberInput value={d.outdoorMin} onChange={(v) => set({ outdoorMin: v })} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="tiny">🏃 Active play</div>
            <NumberInput value={d.activeMin} onChange={(v) => set({ activeMin: v })} />
          </div>
        </div>
      </Field>
      <Field label="Notes">
        <textarea value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </>
  );
}

function CheckinFields({ d, set }: FP<CheckinData>) {
  return (
    <>
      <div className="callout">A daily check-in tells the Insights page this day was tracked, so a calm day counts as “0 tough moments” and isn’t treated as a gap.</div>
      <Field label="Which part of the day?">
        <Chips
          multi={false}
          options={['morning', 'afternoon', 'evening', 'day']}
          value={[d.part]}
          onChange={(v) => v[0] && set({ part: v[0] as any })}
        />
      </Field>
      <Field label="His mood">
        <Scale value={d.mood} onChange={(v) => set({ mood: v })} labels={MOOD_LABELS} />
      </Field>
      <Field label="Overall, how was the day?">
        <Scale value={d.dayRating} onChange={(v) => set({ dayRating: v })} labels={MOOD_LABELS} />
      </Field>
      <Field label="School report">
        <Chips
          multi={false}
          options={['great', 'ok', 'rough', 'none']}
          value={d.school ? [d.school] : []}
          onChange={(v) => set({ school: v[0] as any })}
        />
      </Field>
      <Field label="Wins worth remembering">
        <textarea value={d.wins ?? ''} onChange={(e) => set({ wins: e.target.value })} placeholder="Even small ones count." />
      </Field>
      <Field label="Notes">
        <textarea value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </>
  );
}

function BowelFields({ d, set }: FP<BowelData>) {
  const signs = d.signs ?? [];
  const color = STOOL_COLORS.find((c) => c.id === d.color);
  return (
    <>
      <div className="tabs">
        <button className={d.kind === 'bm' ? 'on' : ''} onClick={() => set({ kind: 'bm' })}>
          💩 Poop
        </button>
        <button className={d.kind === 'accident' ? 'on' : ''} onClick={() => set({ kind: 'accident', accident: d.accident ?? 'streaks' })}>
          🩲 Accident
        </button>
        <button className={d.kind === 'none' ? 'on' : ''} onClick={() => set({ kind: 'none', bristol: undefined, color: undefined, signs: signs.filter((s) => NONE_SIGNS.includes(s as any)) })}>
          🚫 None today
        </button>
      </div>

      {d.kind === 'none' && (
        <div className="callout">Logging the days with <b>no</b> poop keeps the count honest, so a missing day isn’t mistaken for a day nobody logged.</div>
      )}

      {d.kind === 'accident' && (
        <>
          <Field label="What happened?">
            <Chips
              multi={false}
              options={['Streaks / smears in underwear', 'Full accident']}
              value={[d.accident === 'full' ? 'Full accident' : 'Streaks / smears in underwear']}
              onChange={(v) => v[0] && set({ accident: v[0] === 'Full accident' ? 'full' : 'streaks' })}
            />
          </Field>
          <div className="callout">
            In kids who are toilet trained, accidents and smears are most often a sign of <b>constipation</b>: hard poop backs up and softer poop leaks around it, often without the child feeling it. It is
            very rarely on purpose, so a calm response works best.
          </div>
        </>
      )}

      {(d.kind === 'bm' || (d.kind === 'accident' && d.accident === 'full')) && (
        <>
          <Field label="What did it look like?" hint="The Bristol Stool Scale doctors use. Types 3–4 are ideal.">
            <BristolPicker value={d.bristol} onChange={(v) => set({ bristol: v })} />
          </Field>
          {d.kind === 'bm' && (
            <div className="chips" style={{ marginTop: -6, marginBottom: 16 }}>
              <button type="button" className={`chip ${d.told ? 'on' : ''}`} onClick={() => set({ told: !d.told })}>
                He told us (we didn’t see it)
              </button>
            </div>
          )}
          <Field label="Color (optional)">
            <div className="chips">
              {STOOL_COLORS.map((c) => (
                <button type="button" key={c.id} className={`chip ${d.color === c.id ? 'on' : ''}`} aria-pressed={d.color === c.id} onClick={() => set({ color: d.color === c.id ? undefined : c.id })}>
                  <span className="swatch" style={{ background: c.swatch }} />
                  {c.label}
                </button>
              ))}
            </div>
            {color && color.id !== 'brown' && <p className={`tiny ${color.level ? 'warn-text' : ''}`} style={{ margin: '8px 0 0' }}>{color.level ? '⚠️ ' : ''}{color.note}</p>}
          </Field>
        </>
      )}

      <Field label={d.kind === 'none' ? 'Anything you noticed?' : 'Anything else?'}>
        <Chips options={d.kind === 'none' ? NONE_SIGNS : BM_SIGNS} value={signs} onChange={(v) => set({ signs: v })} tone="tough" />
      </Field>
      {signs.includes(SIGN.blood) && (
        <div className="callout warn">
          A little bright red on the toilet paper after a hard poop is usually a small tear and heals as poop softens. Call his doctor if there is more than a streak, blood is mixed into the poop, or it keeps happening.
        </div>
      )}
      <Field label="Notes">
        <input type="text" value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. at school, took a long time, after a big snack" />
      </Field>
    </>
  );
}

function SideFxFields({ d, set }: FP<SideFxData>) {
  const items = d.items ?? {};
  const groups = [...new Set(SIDE_FX.map((x) => x.group))];
  const setItem = (id: string, v: number) => set({ items: { ...items, [id]: v } });
  const calls = SIDE_FX.filter((x) => x.level === 'call' && (items[x.id] ?? 0) > 0);
  return (
    <>
      <p className="tiny" style={{ marginTop: 0 }}>
        Rate today. Leave anything he didn’t have at <b>None</b>. A few checks a week while a dose is new, then weekly, is plenty. Logging some days off medicine too shows what is the medicine and what is just him.
      </p>
      {groups.map((g) => (
        <div key={g} className="fx-group">
          <div className="label">{g}</div>
          {SIDE_FX.filter((x) => x.group === g).map((x) => {
            const v = items[x.id] ?? 0;
            return (
              <div key={x.id} className={`fx-row ${v ? 'on' : ''} ${x.level === 'call' ? 'call' : ''}`}>
                <span className="fx-l">{x.label}</span>
                <div className="seg" role="group" aria-label={x.label}>
                  {SEVERITY.map((lab, i) => (
                    <button type="button" key={lab} className={v === i ? 'on' : ''} onClick={() => setItem(x.id, i)} aria-pressed={v === i} title={lab}>
                      {i === 0 ? '–' : lab}
                    </button>
                  ))}
                </div>
                {v > 0 && x.tip && <div className="tiny fx-tip">{x.tip}</div>}
              </div>
            );
          })}
        </div>
      ))}
      {calls.length > 0 && <div className="callout warn">{calls[0].tip}</div>}
      <Field label="Around what time did the medicine seem to wear off? (optional)">
        <input type="time" value={d.wearOff ?? ''} onChange={(e) => set({ wearOff: e.target.value || undefined })} style={{ maxWidth: 160 }} />
      </Field>
      <Field label="Notes">
        <input type="text" value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. skipped lunch, fine after a snack" />
      </Field>
    </>
  );
}

function GrowthFields({ d, set }: FP<GrowthData>) {
  const { settings } = useApp();
  const us = settings.units !== 'metric';
  const [h, setH] = useState(d.heightCm ? String(+(us ? d.heightCm / 2.54 : d.heightCm).toFixed(1)) : '');
  const [w, setW] = useState(d.weightKg ? String(+(us ? d.weightKg * 2.20462 : d.weightKg).toFixed(1)) : '');
  const num = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
  return (
    <>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <Field label={`Height (${us ? 'inches' : 'cm'})`}>
            <input type="number" inputMode="decimal" step={0.1} value={h} onChange={(e) => { setH(e.target.value); const n = num(e.target.value); set({ heightCm: n == null ? undefined : us ? n * 2.54 : n }); }} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label={`Weight (${us ? 'lb' : 'kg'})`}>
            <input type="number" inputMode="decimal" step={0.1} value={w} onChange={(e) => { setW(e.target.value); const n = num(e.target.value); set({ weightKg: n == null ? undefined : us ? n / 2.20462 : n }); }} />
          </Field>
        </div>
      </div>
      <p className="tiny" style={{ marginTop: -8 }}>Measure height without shoes, back against a wall, at the same time of day. Home heights can be off by half an inch, so the trend over months matters more than one reading.</p>
      <Field label="Blood pressure & resting heart rate (optional)" hint="After 5 minutes sitting quietly. Use a child-size cuff: an adult cuff often reads wrong on kids.">
        <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <input type="number" inputMode="numeric" placeholder="Top (sys)" aria-label="Systolic" value={d.sys ?? ''} onChange={(e) => set({ sys: num(e.target.value) })} />
          <span style={{ alignSelf: 'center' }}>/</span>
          <input type="number" inputMode="numeric" placeholder="Bottom (dia)" aria-label="Diastolic" value={d.dia ?? ''} onChange={(e) => set({ dia: num(e.target.value) })} />
          <input type="number" inputMode="numeric" placeholder="Pulse" aria-label="Heart rate" value={d.hr ?? ''} onChange={(e) => set({ hr: num(e.target.value) })} />
        </div>
      </Field>
      <Field label="Measured">
        <Chips multi={false} options={['At home', 'At the doctor']} value={[d.where === 'clinic' ? 'At the doctor' : 'At home']} onChange={(v) => v[0] && set({ where: v[0] === 'At the doctor' ? 'clinic' : 'home' })} />
      </Field>
      <Field label="Notes">
        <input type="text" value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </>
  );
}

function VisitFields({ d, set }: FP<VisitData>) {
  return (
    <>
      <Field label="Who did you see?">
        <Chips multi={false} options={['Pediatrician', 'Psychiatrist', 'Therapist', 'Neurologist', 'School meeting']} value={d.provider ? [d.provider] : []} onChange={(v) => set({ provider: v[0] ?? '' })} />
        <input type="text" value={d.provider} onChange={(e) => set({ provider: e.target.value })} placeholder="or type a name" style={{ marginTop: 8 }} />
      </Field>
      <Field label="Reason">
        <input type="text" value={d.reason ?? ''} onChange={(e) => set({ reason: e.target.value })} placeholder="e.g. 4-week medication check" />
      </Field>
      <Field label="Medication change (if any)" hint="Shows on the Report’s medication timeline.">
        <input type="text" value={d.medChange ?? ''} onChange={(e) => set({ medChange: e.target.value })} placeholder="e.g. Focalin XR 5 mg → 10 mg" />
      </Field>
      <Field label="What was decided">
        <textarea value={d.decisions ?? ''} onChange={(e) => set({ decisions: e.target.value })} placeholder="Plan, referrals, tests ordered, things to try" />
      </Field>
      <Field label="Next appointment">
        <input type="date" value={d.next ?? ''} onChange={(e) => set({ next: e.target.value || undefined })} style={{ maxWidth: 200 }} />
      </Field>
      <Field label="Notes">
        <textarea value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </>
  );
}

function QuestionFields({ d, set }: FP<QuestionData>) {
  return (
    <>
      <Field label="Question">
        <textarea value={d.text} onChange={(e) => set({ text: e.target.value })} placeholder="e.g. Could the afternoon meltdowns be the medicine wearing off?" autoFocus />
      </Field>
      <Field label="Who to ask (optional)">
        <Chips multi={false} options={['Pediatrician', 'Psychiatrist', 'Therapist', 'Teacher']} value={d.for ? [d.for] : []} onChange={(v) => set({ for: v[0] })} />
      </Field>
      {d.asked && (
        <Field label="Answer">
          <textarea value={d.answer ?? ''} onChange={(e) => set({ answer: e.target.value })} />
        </Field>
      )}
    </>
  );
}

function NoteFields({ d, set }: FP<NoteData>) {
  return (
    <>
      <Field label="Note">
        <textarea value={d.text} onChange={(e) => set({ text: e.target.value })} placeholder="e.g. Started new dose, new school routine, started neurofeedback…" />
      </Field>
      <label className="row" style={{ marginBottom: 16 }}>
        <input type="checkbox" checked={!!d.milestone} onChange={(e) => set({ milestone: e.target.checked })} style={{ width: 22, height: 22 }} />
        <span>
          <b>Milestone</b>{' '}
          <span className="tiny">(a change you want to measure: shows on trend charts and in before/after comparisons)</span>
        </span>
      </label>
    </>
  );
}

// ---------------------------------------------------------------- Display helpers

export function describe(e: Entry): { icon: string; title: string; sub: string; tone?: 'tough' | 'win' } {
  const d = e.data ?? {};
  switch (e.type) {
    case 'behavior': {
      const b = d as BehaviorData;
      const tough = b.kind !== 'positive';
      const bits = [
        tough && b.intensity ? `intensity ${b.intensity}/5` : '',
        b.triggers?.length ? `after: ${b.triggers.join(', ')}` : '',
        b.calming?.length ? `calmed by: ${b.calming.join(', ')}${b.worked ? ` (${b.worked})` : ''}` : '',
      ].filter(Boolean);
      return { icon: tough ? '😣' : '⭐', title: b.behaviors.join(', '), sub: bits.join(' · '), tone: tough ? 'tough' : 'win' };
    }
    case 'sleep': {
      const s = d as SleepData;
      return {
        icon: '😴',
        title: `Slept ${s.hours ?? '?'} h`,
        sub: [s.asleepBy && `${s.asleepBy}–${s.wake}`, s.quality && `quality ${s.quality}/5`, s.wakings ? `woke ${s.wakings}×` : '', s.bedtimeStruggle ? 'bedtime struggle' : '']
          .filter(Boolean)
          .join(' · '),
      };
    }
    case 'food': {
      const f = d as FoodData;
      const kcal = (f.foods ?? []).reduce((a, x) => a + (x.n.kcal ?? 0), 0);
      return {
        icon: '🍎',
        title: f.meal[0].toUpperCase() + f.meal.slice(1),
        sub: [(f.foods ?? []).map((x) => x.name).join(', '), f.items, f.tags.join(', '), kcal > 0 && `${Math.round(kcal)} kcal`].filter(Boolean).join(' · '),
      };
    }
    case 'medication': {
      const m = d as MedicationData;
      return { icon: '💊', title: `${m.name}${m.dose ? ` ${m.dose}` : ''}`, sub: m.taken ? 'taken' : 'MISSED', tone: m.taken ? undefined : 'tough' };
    }
    case 'context': {
      const c = d as ContextData;
      const mins = [c.screenMin != null && `📱 ${c.screenMin}m`, c.outdoorMin != null && `🌳 ${c.outdoorMin}m`, c.activeMin != null && `🏃 ${c.activeMin}m`].filter(Boolean);
      return { icon: '📅', title: c.tags.join(', ') || 'Day details', sub: [mins.join(' '), c.notes].filter(Boolean).join(' · ') };
    }
    case 'checkin': {
      const c = d as CheckinData;
      return {
        icon: '📝',
        title: `Check-in (${c.part})`,
        sub: [c.mood && `mood ${c.mood}/5`, c.dayRating && `day ${c.dayRating}/5`, c.school && c.school !== 'none' && `school: ${c.school}`, c.wins].filter(Boolean).join(' · '),
      };
    }
    case 'note':
      return { icon: d.milestone ? '🚩' : '🗒️', title: d.milestone ? 'Milestone' : 'Note', sub: d.text };
    case 'qeeg':
      return { icon: '🧠', title: d.title || 'Brain map', sub: d.findings ?? '' };
    case 'kid': {
      const k = d as KidData;
      const f = feelingById(k.feeling);
      if (k.kind === 'calm') {
        const t = toolById(k.tool);
        const after = { better: 'felt better', little: 'felt a little better', same: 'felt the same', worse: 'felt worse' }[k.after ?? 'same'];
        return { icon: t?.emoji ?? '🧘', title: `He used: ${t?.name ?? k.tool}`, sub: [after, f && `was ${f.label.toLowerCase()}`, k.star && '⭐'].filter(Boolean).join(' · '), tone: 'win' };
      }
      return {
        icon: f?.emoji ?? '💭',
        title: `He felt ${f?.label.toLowerCase() ?? k.feeling}${k.size ? ` (${k.size}/5)` : ''}`,
        sub: [k.words && `🎙️ “${k.words}”`, k.reasons?.length && `because: ${k.reasons.join(', ')}`, k.body?.length && `in his ${k.body.join(', ').toLowerCase()}`, k.star && '⭐'].filter(Boolean).join(' · '),
      };
    }
    case 'bowel': {
      const b = d as BowelData;
      const signs = b.signs ?? [];
      const color = b.color && b.color !== 'brown' ? `${STOOL_COLORS.find((c) => c.id === b.color)?.label.toLowerCase()} color` : '';
      const shape = b.bristol ? `type ${b.bristol}, ${BRISTOL[b.bristol].name.toLowerCase()} (${GROUP_LABEL[BRISTOL[b.bristol].group].toLowerCase()})` : '';
      const alarm = signs.includes(SIGN.blood) || (b.color != null && STOOL_COLORS.find((c) => c.id === b.color)?.level != null);
      if (b.kind === 'none') return { icon: '🚫', title: 'No poop today', sub: signs.join(', ') };
      if (b.kind === 'accident')
        return { icon: '🩲', title: b.accident === 'full' ? 'Poop accident' : 'Streaks / soiling', sub: [shape, color, signs.join(', '), b.notes].filter(Boolean).join(' · '), tone: 'tough' };
      return {
        icon: '💩',
        title: b.bristol ? `Poop · Type ${b.bristol}` : b.told ? 'Poop (he told us)' : 'Poop',
        sub: [b.bristol && BRISTOL[b.bristol].name, color, signs.join(', '), b.notes].filter(Boolean).join(' · '),
        tone: alarm ? 'tough' : undefined,
      };
    }
    case 'scale': {
      const sc = d as ScaleData;
      if (sc.kind === 'irritability') return { icon: '🌡️', title: `Irritability check: ${scoreIrritability(sc.answers)}/12`, sub: sc.rater ?? '' };
      const r = scoreAdhd(sc.answers);
      return { icon: '📋', title: `ADHD/ODD checklist: score ${r.total}/54`, sub: [`attention ${r.ia}/9`, `hyperactivity ${r.hi}/9`, `defiance ${r.od}/8`, sc.rater].filter(Boolean).join(' · ') };
    }
    case 'sidefx': {
      const fx = d as SideFxData;
      const on = SIDE_FX.filter((x) => (fx.items?.[x.id] ?? 0) > 0);
      return {
        icon: '🩺',
        title: on.length ? `Side effects: ${on.length}` : 'Side-effect check: none',
        sub: [on.map((x) => `${x.label.split(/[ /(]/)[0].toLowerCase()} (${SEVERITY[fx.items[x.id]].toLowerCase()})`).join(', '), fx.wearOff && `wore off ~${fx.wearOff}`, fx.notes].filter(Boolean).join(' · '),
        tone: on.some((x) => x.level === 'call') ? 'tough' : undefined,
      };
    }
    case 'growth': {
      const g = d as GrowthData;
      const parts = [
        g.heightCm && `${(g.heightCm / 2.54).toFixed(1)} in (${g.heightCm.toFixed(1)} cm)`,
        g.weightKg && `${(g.weightKg * 2.20462).toFixed(1)} lb (${g.weightKg.toFixed(1)} kg)`,
        g.sys && g.dia && `BP ${g.sys}/${g.dia}`,
        g.hr && `pulse ${g.hr}`,
      ].filter(Boolean);
      return { icon: '📏', title: g.heightCm || g.weightKg ? 'Height & weight' : 'Vitals', sub: [parts.join(' · '), g.where === 'clinic' ? 'at the doctor' : ''].filter(Boolean).join(' · ') };
    }
    case 'coach': {
      const c = d as CoachData;
      if (c.kind === 'special') return { icon: '🧸', title: `Special time · ${c.minutes ?? 5} min`, sub: [c.counts?.praise != null && `${c.counts.praise} praises`, c.notes].filter(Boolean).join(' · '), tone: 'win' };
      if (c.kind === 'planb') return { icon: '🤝', title: `Plan B: ${c.problem ?? ''}`, sub: c.plan ?? '' };
      return { icon: '👏', title: 'Praise tally', sub: `${c.counts?.praise ?? 0} praises · ${(c.counts?.command ?? 0) + (c.counts?.criticism ?? 0)} corrections` };
    }
    case 'visit': {
      const v = d as VisitData;
      return { icon: '🏥', title: `Visit: ${v.provider}`, sub: [v.reason, v.medChange && `💊 ${v.medChange}`, v.decisions].filter(Boolean).join(' · ') };
    }
    case 'question': {
      const q = d as QuestionData;
      return { icon: q.asked ? '✅' : '❓', title: q.text, sub: q.asked ? `asked ${q.asked}${q.answer ? `: ${q.answer}` : ''}` : `to ask${q.for ? ` the ${q.for.toLowerCase()}` : ''}` };
    }
    case 'experiment': {
      const x = d as ExperimentData;
      return { icon: '🧪', title: `Experiment: ${x.name}`, sub: `starts ${x.start} · ${x.trialDays} days` };
    }
    case 'routine': {
      const r = d as RoutineData;
      return { icon: '✅', title: `${r.name} routine ${r.complete ? 'done' : `${r.done.length}/${r.total}`}`, sub: r.star ? '⭐' : '', tone: 'win' };
    }
    case 'star': {
      const st = d as StarData;
      return { icon: st.amount > 0 ? '⭐' : '🎁', title: st.amount > 0 ? `+${st.amount} star${st.amount > 1 ? 's' : ''}` : `Cashed in ${-st.amount} stars`, sub: st.reason, tone: 'win' };
    }
  }
}

export function EntryRow({ e, showDay }: { e: Entry; showDay?: boolean }) {
  const { openForm } = useApp();
  const x = describe(e);
  return (
    <div className="entry" onClick={() => !['qeeg', 'kid', 'star', 'scale', 'coach', 'experiment', 'routine'].includes(e.type) && openForm({ type: e.type, entry: e })}>
      <div className={`dot ${x.tone ?? ''}`}>{x.icon}</div>
      <div className="main">
        <div className="t">
          {x.title} {e.data?.sample && <span className="badge warn">sample</span>}
        </div>
        {x.sub && <div className="s">{x.sub}</div>}
      </div>
      <div className="when">{showDay ? `${dayKey(e.occurred_at).slice(5)} ` : ''}{fmtTime(e.occurred_at)}</div>
    </div>
  );
}
