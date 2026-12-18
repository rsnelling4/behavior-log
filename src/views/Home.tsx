import { useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, startOfDay } from '../lib/dates';
import type { BehaviorData, SleepData } from '../lib/types';
import { EntryRow } from './Forms';
import { Stat } from '../components/ui';

export function Home() {
  const { openForm, childName, settings, store, bump } = useApp();
  const [range] = useState(() => {
    const s = startOfDay(new Date());
    return { from: s.toISOString(), to: addDays(s, 1).toISOString() };
  });
  const { entries } = useEntries(range.from, range.to);
  const [flash, setFlash] = useState('');

  const today = useMemo(() => {
    const list = (entries ?? []).filter((e) => dayKey(e.occurred_at) === dayKey(new Date()));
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
  }, [entries]);

  async function quickMed(name: string, dose?: string) {
    await store.saveEntry({ type: 'medication', occurred_at: new Date().toISOString(), data: { name, dose, taken: true } });
    bump();
    setFlash(`Logged ${name} ✓`);
    setTimeout(() => setFlash(''), 2000);
  }

  const hour = new Date().getHours();
  const nudges: { text: string; act: () => void }[] = [];
  if (!today.sleep) nudges.push({ text: 'Log last night’s sleep', act: () => openForm({ type: 'sleep' }) });
  if (!today.hasContext && hour >= 15) nudges.push({ text: 'Add today’s events, screens & outside time', act: () => openForm({ type: 'context' }) });
  if (!today.checkedIn && hour >= 17) nudges.push({ text: 'End-of-day check-in', act: () => openForm({ type: 'checkin', preset: { part: 'day' } }) });

  return (
    <>
      <h1>Today with {childName}</h1>
      <p className="muted">{new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</p>

      <div className="quick" style={{ marginBottom: 14 }}>
        <button className="tough big" onClick={() => openForm({ type: 'behavior', preset: { kind: 'challenging' } })}>
          <span className="ic">😣</span>
          <b>Tough moment</b>
          <span className="d">What happened, what set it off, what helped</span>
        </button>
        <button className="win big" onClick={() => openForm({ type: 'behavior', preset: { kind: 'positive' } })}>
          <span className="ic">⭐</span>
          <b>A win</b>
          <span className="d">Catch him being good. It matters.</span>
        </button>
        <button onClick={() => openForm({ type: 'sleep' })}>
          <span className="ic">😴</span>
          <b>Sleep</b>
        </button>
        <button onClick={() => openForm({ type: 'food' })}>
          <span className="ic">🍎</span>
          <b>Food & drink</b>
        </button>
        <button onClick={() => openForm({ type: 'medication' })}>
          <span className="ic">💊</span>
          <b>Medication</b>
        </button>
        <button onClick={() => openForm({ type: 'context' })}>
          <span className="ic">📅</span>
          <b>Day & events</b>
          <span className="d">School, changes, screens, outside time</span>
        </button>
        <button onClick={() => openForm({ type: 'checkin' })}>
          <span className="ic">📝</span>
          <b>Check-in</b>
          <span className="d">Mood & how the day went</span>
        </button>
        <button onClick={() => openForm({ type: 'note' })}>
          <span className="ic">🗒️</span>
          <b>Note / milestone</b>
        </button>
        <button onClick={() => (location.hash = 'rewards')}>
          <span className="ic">🌟</span>
          <b>Give a star</b>
          <span className="d">Reward it right away</span>
        </button>
      </div>

      {settings.meds.length > 0 && (
        <div className="card">
          <div className="spread">
            <h3 style={{ margin: 0 }}>One-tap meds</h3>
            {flash && <span className="badge">{flash}</span>}
          </div>
          <div className="chips" style={{ marginTop: 10 }}>
            {settings.meds.map((m) => (
              <button key={m.name} className={`chip ${today.medsTaken.has(m.name) ? 'on' : ''}`} onClick={() => quickMed(m.name, m.dose)}>
                {today.medsTaken.has(m.name) ? '✓ ' : '+ '}
                {m.name} {m.dose}
              </button>
            ))}
          </div>
        </div>
      )}

      {nudges.length > 0 && (
        <div className="card">
          <h3>Still to log today</h3>
          <div className="chips">
            {nudges.map((n) => (
              <button key={n.text} className="chip add" onClick={n.act}>
                {n.text}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="stats">
        <Stat v={today.tough} l="Tough moments" />
        <Stat v={today.wins} l="Wins" />
        <Stat v={today.sleep?.hours != null ? `${today.sleep.hours}h` : '–'} l="Sleep last night" />
        <Stat v={today.medsTaken.size || '–'} l="Meds logged" />
      </div>

      <div className="card">
        <h3>Today’s log</h3>
        {entries == null && <p className="muted">Loading…</p>}
        {entries && today.list.length === 0 && <p className="muted">Nothing logged yet today.</p>}
        {today.list.map((e) => (
          <EntryRow key={e.id} e={e} />
        ))}
      </div>
    </>
  );
}
