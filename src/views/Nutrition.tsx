import { useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, startOfDay } from '../lib/dates';
import { ageFrom, addNutrients, dayTotals, targetsFor } from '../lib/nutrition';
import type { Entry, FoodData, NutrientKey, Nutrients } from '../lib/types';
import { NutrientBars } from '../components/NutrientBars';
import { EntryRow } from './Forms';

const GROUPS: { title: string; keys: NutrientKey[]; hint?: string }[] = [
  { title: 'Building blocks', keys: ['protein', 'fiber', 'omega3'] },
  { title: 'Minerals', keys: ['iron', 'zinc', 'magnesium', 'calcium', 'potassium'], hint: 'Iron, zinc and magnesium are the ones most often low in kids with ADHD.' },
  { title: 'Vitamins', keys: ['vitD', 'b6', 'b12', 'folate', 'thiamin', 'vitC', 'vitA'] },
  { title: 'Keep low', keys: ['addedSugar', 'sodium', 'caffeine'] },
];

/** Totals for one day's food entries. */
export function totalsFor(entries: Entry[], day: string) {
  const meals = entries.filter((e) => e.type === 'food' && dayKey(e.occurred_at) === day).map((e) => e.data as FoodData);
  return { ...dayTotals(meals), meals: meals.length };
}

export function Nutrition() {
  const { settings, openForm, childName } = useApp();
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [range] = useState(() => ({ from: addDays(startOfDay(new Date()), -60).toISOString(), to: addDays(startOfDay(new Date()), 2).toISOString() }));
  const { entries } = useEntries(range.from, range.to);
  const age = ageFrom(settings.childBirth);
  const targets = targetsFor(age ?? 7);
  const day = dayKey(addDays(startOfDay(new Date()), offset));

  const view = useMemo(() => {
    if (!entries) return null;
    if (mode === 'day') {
      const t = totalsFor(entries, day);
      return { ...t, label: offset === 0 ? 'Today' : offset === -1 ? 'Yesterday' : new Date(day + 'T12:00').toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }), days: t.items > 0 ? 1 : 0 };
    }
    // average over the last 7 days that have foods logged with nutrients
    let sum: Nutrients = {};
    let supp: Nutrients = {};
    let days = 0;
    let items = 0;
    for (let i = 0; i < 7; i++) {
      const t = totalsFor(entries, dayKey(addDays(startOfDay(new Date()), -i)));
      if (t.items === 0) continue;
      days++;
      items += t.items;
      sum = addNutrients(sum, t.all);
      supp = addNutrients(supp, t.supp);
    }
    const avg = (n: Nutrients) => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / Math.max(1, days)])) as Nutrients;
    return { all: avg(sum), supp: avg(supp), items, meals: 0, label: `Average of ${days} logged day${days === 1 ? '' : 's'} (last 7)`, days };
  }, [entries, mode, day, offset]);

  const dayEntries = (entries ?? []).filter((e) => e.type === 'food' && dayKey(e.occurred_at) === day);
  const typedOnly = dayEntries.filter((e) => !(e.data as FoodData).foods?.length).length;

  return (
    <>
      <h1>Nutrition</h1>
      <p className="muted">What {childName} got from the foods you logged, compared with what a child his age needs each day.</p>

      {age == null && (
        <div className="callout">
          Targets are for ages 4–8 until you add his birth month in <a href="#settings">Settings → Food & nutrition</a>.
        </div>
      )}

      <div className="spread" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <div className="tabs" style={{ margin: 0 }}>
          <button className={mode === 'day' ? 'on' : ''} onClick={() => setMode('day')}>
            One day
          </button>
          <button className={mode === 'week' ? 'on' : ''} onClick={() => setMode('week')}>
            7-day average
          </button>
        </div>
        {mode === 'day' && (
          <div className="row" style={{ gap: 4 }}>
            <button className="btn small" onClick={() => setOffset(offset - 1)} aria-label="Previous day">
              ‹
            </button>
            <b style={{ minWidth: 150, textAlign: 'center' }}>{view?.label}</b>
            <button className="btn small" onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset >= 0} aria-label="Next day">
              ›
            </button>
          </div>
        )}
      </div>

      {view == null && <p className="muted">Loading…</p>}
      {view && view.items === 0 && (
        <div className="card empty">
          <span className="e">🥕</span>
          {mode === 'day' ? 'No foods with nutrition info logged for this day.' : 'No foods with nutrition info logged in the last 7 days.'}
          <div style={{ marginTop: 12 }}>
            <button className="btn primary" onClick={() => openForm({ type: 'food', day: mode === 'day' ? day : undefined })}>
              + Log food
            </button>
          </div>
          <p className="tiny" style={{ marginTop: 12 }}>
            Use <b>Search foods</b>, <b>Scan barcode</b> or <b>Recent</b> in the food form. Foods only typed as text can’t be counted.
          </p>
        </div>
      )}

      {view && view.items > 0 && (
        <>
          <div className="stats">
            <div className="stat">
              <div className="v">{Math.round(view.all.kcal ?? 0)}</div>
              <div className="l">Calories{targets.kcal.note ? ` · ${targets.kcal.note.toLowerCase().replace('about', '~')}` : ''}</div>
            </div>
            <div className="stat">
              <div className="v">{view.items}</div>
              <div className="l">{mode === 'day' ? 'Foods & supplements logged' : 'Foods logged (7 days)'}</div>
            </div>
            <div className="stat">
              <div className="v">{countMet(view.all, targets)}</div>
              <div className="l">Vitamin & mineral goals met</div>
            </div>
            <div className="stat">
              <div className="v">{age ?? '4–8'}</div>
              <div className="l">Age used for targets</div>
            </div>
          </div>
          <div className="grid2">
            {GROUPS.map((g) => (
              <div className="card" key={g.title}>
                <h3>{g.title}</h3>
                {g.hint && <p className="tiny">{g.hint}</p>}
                <NutrientBars keys={g.keys} all={view.all} supp={view.supp} targets={targets} />
              </div>
            ))}
          </div>
          <p className="tiny" style={{ marginTop: 12 }}>
            Tap a bar for details. The line on each bar marks 100% of the daily goal. Totals are only as good as the portions entered, and food logs usually come out a bit low, so look at trends over a week rather than one day. Blood tests (ferritin, vitamin D, zinc, magnesium) are the real check of what his body has.
            {typedOnly > 0 && mode === 'day' && ` ${typedOnly} meal${typedOnly > 1 ? 's were' : ' was'} typed as text only and isn’t counted.`}
          </p>
        </>
      )}

      {mode === 'day' && dayEntries.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-head">
            <h3>Meals</h3>
            <button className="btn small" onClick={() => openForm({ type: 'food', day })}>
              + Log food
            </button>
          </div>
          {dayEntries.map((e) => (
            <EntryRow key={e.id} e={e} />
          ))}
        </div>
      )}
    </>
  );
}

const GOAL_KEYS: NutrientKey[] = ['iron', 'zinc', 'magnesium', 'calcium', 'potassium', 'vitD', 'b6', 'b12', 'folate', 'thiamin', 'vitC', 'vitA'];
function countMet(n: Nutrients, t: ReturnType<typeof targetsFor>) {
  const met = GOAL_KEYS.filter((k) => t[k].goal && (n[k] ?? 0) >= t[k].goal!).length;
  return `${met}/${GOAL_KEYS.length}`;
}
