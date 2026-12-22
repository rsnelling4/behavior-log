import { useMemo, useState } from 'react';
import { useEntries } from '../lib/context';
import { addDays, dayKey, fmtDay, startOfDay } from '../lib/dates';
import type { EntryType } from '../lib/types';
import { EntryRow } from './Forms';

const FILTERS: { id: EntryType | 'all' | 'tough' | 'win'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tough', label: '😣 Tough' },
  { id: 'win', label: '⭐ Wins' },
  { id: 'sleep', label: '😴 Sleep' },
  { id: 'food', label: '🍎 Food' },
  { id: 'bowel', label: '💩 Poop' },
  { id: 'medication', label: '💊 Meds' },
  { id: 'context', label: '📅 Events' },
  { id: 'checkin', label: '📝 Check-ins' },
  { id: 'note', label: '🗒️ Notes' },
  { id: 'kid', label: '💭 His check-ins' },
  { id: 'star', label: '⭐ Stars' },
];

/** Open the Log page on a past day so everything logged there is saved to it. */
function fillIn(k: string) {
  sessionStorage.setItem('logDay', k);
  location.hash = 'log';
}

export function History() {
  const [days, setDays] = useState(14);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [q, setQ] = useState('');
  const range = useMemo(() => {
    const end = addDays(startOfDay(new Date()), 1);
    return { from: addDays(end, -days).toISOString(), to: end.toISOString() };
  }, [days]);
  const { entries, error } = useEntries(range.from, range.to);

  const groups = useMemo(() => {
    const m = new Map<string, NonNullable<typeof entries>>();
    for (const e of entries ?? []) {
      if (e.type === 'qeeg') continue;
      if (filter === 'tough' && !(e.type === 'behavior' && e.data.kind !== 'positive')) continue;
      if (filter === 'win' && !(e.type === 'behavior' && e.data.kind === 'positive')) continue;
      if (filter !== 'all' && filter !== 'tough' && filter !== 'win' && e.type !== filter) continue;
      if (q && !JSON.stringify(e.data).toLowerCase().includes(q.toLowerCase())) continue;
      const k = dayKey(e.occurred_at);
      (m.get(k) ?? m.set(k, []).get(k)!).push(e);
    }
    return [...m.entries()];
  }, [entries, filter, q]);

  return (
    <>
      <h1>History</h1>
      <p className="muted">Everything you’ve logged, newest first. Tap an entry to edit it, or <b>+ Add</b> to fill in something you missed that day.</p>
      <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="tiny">Missed a whole day?</span>
        <input type="date" aria-label="Fill in a day" max={dayKey(new Date())} value="" onChange={(e) => e.target.value && fillIn(e.target.value)} style={{ width: 'auto' }} />
      </div>
      <div className="tabs">
        {FILTERS.map((f) => (
          <button key={f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <input type="text" placeholder="Search notes, tags…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      {error && <div className="callout warn">{error}</div>}
      {entries == null && <p className="muted">Loading…</p>}
      {entries && groups.length === 0 && <p className="muted">No entries in the last {days} days.</p>}
      {groups.map(([k, list]) => (
        <div key={k}>
          <div className="dayhead">
            {fmtDay(k, { weekday: 'long', month: 'short', day: 'numeric' })}
            <button className="btn small" onClick={() => fillIn(k)}>
              + Add
            </button>
          </div>
          <div className="card" style={{ padding: '4px 16px' }}>
            {list.map((e) => (
              <EntryRow key={e.id} e={e} />
            ))}
          </div>
        </div>
      ))}
      {entries && (
        <button className="btn block" onClick={() => setDays(days + 30)}>
          Show older
        </button>
      )}
    </>
  );
}
