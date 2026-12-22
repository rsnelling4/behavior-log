import { useMemo, useState } from 'react';
import { useApp, useEntries, type FormRequest } from '../lib/context';
import { addDays, dayKey, fmtDay, parseDayKey } from '../lib/dates';
import type { BehaviorData, SleepData } from '../lib/types';
import { EntryRow } from './Forms';
import { NutrientBars } from '../components/NutrientBars';
import { ageFrom, dayTotals, targetsFor } from '../lib/nutrition';
import type { FoodData } from '../lib/types';

export function Home() {
  const { openForm: open, childName, settings, store, bump } = useApp();
  const todayKey = dayKey(new Date());
  // The day being filled in: today, or a past day (from the ‹ › switcher or History's "+ Add").
  const [day, setDay] = useState(() => {
    const k = sessionStorage.getItem('logDay');
    sessionStorage.removeItem('logDay');
    return k && k < todayKey ? k : todayKey;
  });
  const isToday = day === todayKey;
  const openForm = (r: FormRequest) => open(isToday ? r : { ...r, day });
  const range = useMemo(() => {
    const s = parseDayKey(day);
    return { from: s.toISOString(), to: addDays(s, 1).toISOString() };
  }, [day]);
  const { entries } = useEntries(range.from, range.to);
  const [flash, setFlash] = useState('');
  const shift = (n: number) => {
    const k = dayKey(addDays(parseDayKey(day), n));
    setDay(k > todayKey ? todayKey : k);
  };

  const today = useMemo(() => {
    const list = (entries ?? []).filter((e) => dayKey(e.occurred_at) === day);
    const beh = list.filter((e) => e.type === 'behavior').map((e) => e.data as BehaviorData);
    return {
      list,
      tough: beh.filter((b) => b.kind !== 'positive').length,
      wins: beh.filter((b) => b.kind === 'positive').length,
      sleep: list.find((e) => e.type === 'sleep')?.data as SleepData | undefined,
      medsTaken: new Set(list.filter((e) => e.type === 'medication').map((e) => e.data.name)),
      checkedIn: list.some((e) => e.type === 'checkin'),
      hasContext: list.some((e) => e.type === 'context'),
    };
  }, [entries, day]);

  async function quickMed(name: string, dose?: string, usualTime?: string) {
    const at = isToday ? new Date() : new Date(`${day}T${usualTime || '08:00'}`);
    await store.saveEntry({ type: 'medication', occurred_at: at.toISOString(), data: { name, dose, taken: true } });
    bump();
    setFlash(`Logged ${name} ✓`);
    setTimeout(() => setFlash(''), 2000);
  }

  const nutr = useMemo(() => dayTotals(today.list.filter((e) => e.type === 'food').map((e) => e.data as FoodData)), [today.list]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todo: { label: string; done: boolean; act: () => void }[] = [
    { label: 'Last night’s sleep', done: !!today.sleep, act: () => openForm({ type: 'sleep' }) },
    ...(settings.meds.length ? [{ label: 'Medication', done: today.medsTaken.size > 0, act: () => openForm({ type: 'medication' }) }] : []),
    { label: 'Day & events', done: today.hasContext, act: () => openForm({ type: 'context' }) },
    { label: 'End-of-day check-in', done: today.checkedIn, act: () => openForm({ type: 'checkin', preset: { part: 'day' } }) },
  ];
  const doneCount = todo.filter((t) => t.done).length;

  const minis: { ic: string; label: string; tint: string; act: () => void }[] = [
    { ic: '😴', label: 'Sleep', tint: 'var(--t-sleep)', act: () => openForm({ type: 'sleep' }) },
    { ic: '🍎', label: 'Food', tint: 'var(--t-food)', act: () => openForm({ type: 'food' }) },
    { ic: '💩', label: 'Poop', tint: 'var(--t-gut)', act: () => openForm({ type: 'bowel' }) },
    { ic: '💊', label: 'Meds', tint: 'var(--t-med)', act: () => openForm({ type: 'medication' }) },
    { ic: '📅', label: 'Day & events', tint: 'var(--t-day)', act: () => openForm({ type: 'context' }) },
    { ic: '📝', label: 'Check-in', tint: 'var(--t-check)', act: () => openForm({ type: 'checkin' }) },
    { ic: '🩺', label: 'Side effects', tint: 'var(--t-med)', act: () => openForm({ type: 'sidefx' }) },
    { ic: '🧸', label: 'Special time', tint: 'var(--t-star)', act: () => (location.hash = 'coach') },
    { ic: '📏', label: 'Height & weight', tint: 'var(--t-food)', act: () => openForm({ type: 'growth' }) },
    { ic: '❓', label: 'Ask the doctor', tint: 'var(--t-check)', act: () => openForm({ type: 'question' }) },
    { ic: '🗒️', label: 'Note', tint: 'var(--t-note)', act: () => openForm({ type: 'note' }) },
    { ic: '🌟', label: 'Give a star', tint: 'var(--t-star)', act: () => (location.hash = 'rewards') },
  ];

  return (
    <>
      <section className="hero">
        <div className="hello">{isToday ? `${greeting} 👋` : '📅 Filling in a past day'}</div>
        <h1>
          {isToday ? 'Today' : fmtDay(day, { weekday: 'long' })} with {childName}
        </h1>
        <div className="day-nav">
          <button onClick={() => shift(-1)} aria-label="Previous day">
            ‹
          </button>
          <label className="date">
            {fmtDay(day, { weekday: 'long', month: 'long', day: 'numeric' })}
            <input type="date" aria-label="Pick a day" onClick={(e) => (e.currentTarget as any).showPicker?.()} value={day} max={todayKey} onChange={(e) => e.target.value && setDay(e.target.value > todayKey ? todayKey : e.target.value)} />
          </label>
          <button onClick={() => shift(1)} disabled={isToday} aria-label="Next day">
            ›
          </button>
          {!isToday && (
            <button className="back" onClick={() => setDay(todayKey)}>
              Back to today
            </button>
          )}
        </div>
        <div className="hero-stats">
          <div>
            <b>{today.tough}</b>
            <span>Tough</span>
          </div>
          <div>
            <b>{today.wins}</b>
            <span>Wins</span>
          </div>
          <div>
            <b>{today.sleep?.hours != null ? `${today.sleep.hours}h` : '–'}</b>
            <span>Sleep</span>
          </div>
          <div>
            <b>{today.medsTaken.size || '–'}</b>
            <span>Meds</span>
          </div>
        </div>
      </section>

      {!isToday && (
        <div className="callout">
          Everything you log from this page is saved to <b>{fmtDay(day, { weekday: 'long', month: 'short', day: 'numeric' })}</b>. You can still change the date and time at the top of each form.
        </div>
      )}

      <div className="big-actions">
        <button className="big-action tough" onClick={() => openForm({ type: 'behavior', preset: { kind: 'challenging' } })}>
          <span className="plus">+</span>
          <span className="ic">😣</span>
          <b>Tough moment</b>
          <span className="d">What happened, what set it off, what helped</span>
        </button>
        <button className="big-action win" onClick={() => openForm({ type: 'behavior', preset: { kind: 'positive' } })}>
          <span className="plus">+</span>
          <span className="ic">⭐</span>
          <b>A win</b>
          <span className="d">Catch him being good. It matters.</span>
        </button>
      </div>

      <div className="section-title">Log something else</div>
      <div className="mini-grid">
        {minis.map((m) => (
          <button key={m.label} className="mini" onClick={m.act}>
            <span className="ic" style={{ background: m.tint }}>
              {m.ic}
            </span>
            {m.label}
          </button>
        ))}
      </div>

      <div className="home-cols" style={{ marginTop: 20 }}>
        <div>
          <div className="card">
            <div className="card-head">
              <h3>{isToday ? 'Today’s log' : 'Log for this day'}</h3>
              {today.list.length > 0 && <span className="badge">{today.list.length} entries</span>}
            </div>
            {entries == null && <p className="muted">Loading…</p>}
            {entries && today.list.length === 0 && (
              <div className="empty">
                <span className="e">🌱</span>
                {isToday ? 'Nothing logged yet today.' : 'Nothing logged for this day yet.'}
              </div>
            )}
            {today.list.map((e) => (
              <EntryRow key={e.id} e={e} />
            ))}
          </div>
        </div>
        <div>
          <div className="card">
            <div className="card-head">
              <h3>Daily checklist</h3>
              <span className={`badge ${doneCount === todo.length ? 'good' : ''}`}>
                {doneCount}/{todo.length}
              </span>
            </div>
            <div className="progress" style={{ marginBottom: 8 }}>
              <i style={{ width: `${(doneCount / todo.length) * 100}%` }} />
            </div>
            <div className="checklist">
              {todo.map((t) => (
                <button key={t.label} className={`check-item ${t.done ? 'done' : ''}`} onClick={t.act}>
                  <span className="box">{t.done ? '✓' : ''}</span>
                  <span className="lbl">{t.label}</span>
                  <span className="go">{t.done ? '' : '›'}</span>
                </button>
              ))}
            </div>
          </div>

          {nutr.items > 0 && (
            <div className="card">
              <div className="card-head">
                <h3>{isToday ? 'Today’s nutrients' : 'Nutrients that day'}</h3>
                <a className="btn small" href="#nutrition">
                  All ›
                </a>
              </div>
              <NutrientBars keys={['protein', 'iron', 'zinc', 'magnesium', 'vitD', 'addedSugar']} all={nutr.all} supp={nutr.supp} targets={targetsFor(ageFrom(settings.childBirth) ?? 7)} />
              <p className="tiny" style={{ margin: '8px 0 0' }}>
                {Math.round(nutr.all.kcal ?? 0)} kcal{isToday ? ' so far' : ''} from {nutr.items} logged item{nutr.items === 1 ? '' : 's'}.
              </p>
            </div>
          )}

          {settings.meds.length > 0 && (
            <div className="card">
              <div className="card-head">
                <h3>One-tap meds</h3>
                {flash && <span className="badge good">{flash}</span>}
              </div>
              <div className="chips">
                {settings.meds.map((m) => (
                  <button key={m.name} className={`chip ${today.medsTaken.has(m.name) ? 'on' : ''}`} onClick={() => quickMed(m.name, m.dose, m.usualTime)}>
                    {today.medsTaken.has(m.name) ? '✓ ' : '+ '}
                    {m.name} {m.dose}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
