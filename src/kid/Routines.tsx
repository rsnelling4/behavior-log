import { useEffect, useState } from 'react';
import { useApp } from '../lib/context';
import { dayKey } from '../lib/dates';
import { chime, say, tick } from '../lib/kid';
import { routineStarToday } from '../lib/stars';
import { DEFAULT_ROUTINES, type Entry, type Routine } from '../lib/types';

export const routinesOf = (s: { routines?: Routine[] }) =>
  (s.routines?.length ? s.routines : DEFAULT_ROUTINES).map((r) => ({ ...r, steps: r.steps.filter((x, i, a) => x.text.trim() && a.findIndex((y) => y.text === x.text) === i) })).filter((r) => r.steps.length > 0);

/** Pick which routine to do. Suggests the one for this time of day. */
export function RoutineMenu({ onPick }: { onPick: (id: string) => void }) {
  const { settings } = useApp();
  const list = routinesOf(settings);
  const h = new Date().getHours();
  const suggested = h < 11 ? 'morning' : h < 17 ? 'afterschool' : 'bedtime';
  useEffect(() => {
    const t = setTimeout(() => say('Which routine are you doing?'), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="kid-panel">
      <h2 className="kid-h">Which routine?</h2>
      <div className="kid-tiles">
        {list.map((r) => (
          <button key={r.id} className={`ktile ${r.id === suggested ? 'suggest' : ''}`} style={{ background: r.id === 'morning' ? '#ffe9a8' : r.id === 'bedtime' ? '#d9d2ff' : '#c9f0dc' }} onClick={() => onPick(r.id)}>
            <span className="e">{r.emoji}</span>
            {r.name}
            <span className="ktile-sub">{progressOf(r).length} of {r.steps.length} done</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const keyFor = (id: string) => `routine:${dayKey(new Date())}:${id}`;
function progressOf(r: Routine): string[] {
  try {
    return JSON.parse(localStorage.getItem(keyFor(r.id)) ?? '[]');
  } catch {
    return [];
  }
}

/** Big picture checklist. Tapping a step ticks it; finishing the last one celebrates and saves. */
export function RoutineRun({ id, entries, onDone }: { id: string; entries: Entry[]; onDone: (msg: string | null) => void }) {
  const { settings, store, bump } = useApp();
  const r = routinesOf(settings).find((x) => x.id === id) ?? routinesOf(settings)[0];
  const [done, setDone] = useState<string[]>(() => progressOf(r));
  const next = r.steps.find((s) => !done.includes(s.text));
  useEffect(() => {
    const t = setTimeout(() => say(next ? `${r.name} routine. First: ${next.text}.` : `You already finished your ${r.name} routine today!`), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggle(text: string) {
    const on = done.includes(text);
    const nd = on ? done.filter((x) => x !== text) : [...done, text];
    setDone(nd);
    localStorage.setItem(keyFor(r.id), JSON.stringify(nd));
    if (on) return;
    const left = r.steps.filter((s) => !nd.includes(s.text));
    if (left.length) {
      tick(true);
      say(`Great! Next: ${left[0].text}.`);
      return;
    }
    chime();
    const star = settings.kid.starsForRoutines !== false && !routineStarToday(entries, r.id);
    await store.saveEntry({ type: 'routine', occurred_at: new Date().toISOString(), data: { routine: r.id, name: r.name, done: nd, total: r.steps.length, complete: true, star } });
    bump();
    onDone(star ? `You finished your ${r.name.toLowerCase()} routine! You earned a star!` : `You finished your ${r.name.toLowerCase()} routine! Awesome job!`);
  }

  const pct = (done.length / r.steps.length) * 100;
  return (
    <div className="kid-panel">
      <h2 className="kid-h">
        {r.emoji} {r.name}
      </h2>
      <div className="kprogress" aria-label={`${done.length} of ${r.steps.length} done`}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="rsteps">
        {r.steps.map((s, i) => {
          const isOn = done.includes(s.text);
          return (
            <button key={i} className={`rstep ${isOn ? 'on' : ''} ${next?.text === s.text ? 'next' : ''}`} onClick={() => toggle(s.text)} aria-pressed={isOn}>
              <span className="e">{s.emoji}</span>
              <span className="t">{s.text}</span>
              <span className="ck">{isOn ? '✓' : ''}</span>
            </button>
          );
        })}
      </div>
      {done.length === r.steps.length && <p className="kid-p">All done! 🎉</p>}
    </div>
  );
}
