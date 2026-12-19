import { useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, startOfDay } from '../lib/dates';
import { behaviorInsights, buildDays, buildFactors, compareFactors, fmtNum, summaryNumbers } from '../lib/analysis';
import { hourLabel } from '../components/charts';
import type { MedicationData, NoteData } from '../lib/types';
import { gutDays, gutSummary } from '../lib/gut';

/** One-page printable summary to bring to the pediatrician, psychiatrist, therapist, or school. */
export function Report() {
  const { settings, childName } = useApp();
  const [from, setFrom] = useState(dayKey(addDays(new Date(), -30)));
  const [to, setTo] = useState(dayKey(new Date()));
  const range = useMemo(() => {
    const f = startOfDay(new Date(from + 'T00:00'));
    const t = startOfDay(new Date(to + 'T00:00'));
    return { f, t, fromISO: f.toISOString(), toISO: addDays(t, 1).toISOString() };
  }, [from, to]);
  const { entries } = useEntries(range.fromISO, range.toISO);

  const r = useMemo(() => {
    if (!entries) return null;
    const days = buildDays(entries, range.f, range.t);
    const comps = compareFactors(days, buildFactors(days, settings), 'challenging').filter((c) => c.strength === 'strong' || c.strength === 'possible');
    const meds = entries.filter((e) => e.type === 'medication').map((e) => e.data as MedicationData);
    const beh = behaviorInsights(entries);
    const peakHour = beh.incidents ? beh.byHour.indexOf(Math.max(...beh.byHour)) : -1;
    const peakMed = beh.afterMedTotal >= 5 ? beh.afterMed.indexOf(Math.max(...beh.afterMed)) : -1;
    const notes = entries.filter((e) => e.type === 'note').map((e) => ({ when: dayKey(e.occurred_at), ...(e.data as NoteData) }));
    const gut = gutSummary(entries, gutDays(entries, range.f, range.t));
    return { days, sum: summaryNumbers(days), comps, beh, meds, peakHour, peakMed, notes, gut };
  }, [entries, settings, range]);

  return (
    <>
      <div className="spread noprint">
        <h1>Report</h1>
        <button className="btn primary" onClick={() => window.print()}>
          Print / save PDF
        </button>
      </div>
      <div className="row noprint" style={{ marginBottom: 14 }}>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 'auto' }} />
        <span>to</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: 'auto' }} />
      </div>
      {!r ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="card">
          <h2>
            Behavior summary: {childName} · {new Date(from + 'T00:00').toLocaleDateString()} – {new Date(to + 'T00:00').toLocaleDateString()}
          </h2>
          <p className="tiny">Parent-logged data. {r.sum.trackedDays} tracked days in this period. Links are correlations from home observation, not diagnoses.</p>
          <table className="data">
            <tbody>
              <tr><td>Tough moments per tracked day</td><td className="n">{fmtNum(r.sum.challengingPerDay)}</td></tr>
              <tr><td>Days with no tough moments</td><td className="n">{r.sum.calmDays} of {r.sum.trackedDays}</td></tr>
              <tr><td>Wins logged per tracked day</td><td className="n">{fmtNum(r.sum.positivePerDay)}</td></tr>
              <tr><td>Average overall day rating (1–5)</td><td className="n">{fmtNum(r.sum.avgRating)}</td></tr>
              <tr><td>Average sleep</td><td className="n">{Number.isFinite(r.sum.avgSleep) ? `${fmtNum(r.sum.avgSleep)} h` : '–'}</td></tr>
              <tr><td>Medication doses logged / missed</td><td className="n">{r.meds.filter((m) => m.taken).length} / {r.meds.filter((m) => !m.taken).length}</td></tr>
              {r.peakHour >= 0 && <tr><td>Most common time for tough moments</td><td className="n">{hourLabel(r.peakHour)}–{hourLabel(r.peakHour + 1)}</td></tr>}
              {r.peakMed >= 0 && <tr><td>Peak relative to first medication dose</td><td className="n">{r.peakMed}–{r.peakMed + 1} h after</td></tr>}
            </tbody>
          </table>

          <h3 style={{ marginTop: 16 }}>Most common challenging behaviors</h3>
          <p>{r.beh.behaviors.slice(0, 6).map((b) => `${b.tag} (${b.count})`).join(' · ') || '–'}</p>
          <h3>Most common triggers</h3>
          <p>{r.beh.triggers.slice(0, 6).map((b) => `${b.tag} (${Math.round(b.share * 100)}%)`).join(' · ') || '–'}</p>
          <h3>What helps him calm down</h3>
          <p>
            {r.beh.calming
              .filter((c) => c.rated >= 2)
              .slice(0, 5)
              .map((c) => `${c.tag} (${Math.round(c.success * 100)}% success, n=${c.rated})`)
              .join(' · ') || '–'}
          </p>
          <h3>Factors linked with more or fewer tough moments</h3>
          {r.comps.length === 0 ? (
            <p>No clear links yet.</p>
          ) : (
            <ul style={{ paddingLeft: 18 }}>
              {r.comps.slice(0, 8).map((c) => (
                <li key={c.factor.id}>
                  {c.factor.label}: {fmtNum(c.withMean)} vs {fmtNum(c.withoutMean)} per day ({c.nWith} vs {c.nWithout} days, p≈{c.p.toFixed(3)}
                  {c.strength === 'strong' ? ', strong' : ', possible'})
                </li>
              ))}
            </ul>
          )}
          {r.beh.functions.length > 0 && (
            <>
              <h3>Response patterns to discuss</h3>
              <ul style={{ paddingLeft: 18 }}>
                {r.beh.functions.map((f) => (
                  <li key={f.response}>
                    “{f.response}” followed {Math.round(f.share * 100)}% of incidents (possible function: {f.fn}).
                  </li>
                ))}
              </ul>
            </>
          )}
          {r.gut.loggedDays > 0 && (
            <>
              <h3>Bowel habits</h3>
              <table className="data">
                <tbody>
                  <tr><td>Days logged</td><td className="n">{r.gut.loggedDays}</td></tr>
                  <tr><td>Bowel movements per week</td><td className="n">{fmtNum(r.gut.perWeek)}</td></tr>
                  {r.gut.typed > 0 && (
                    <tr>
                      <td>Bristol types: hard (1–2) / normal (3–5) / loose (6–7)</td>
                      <td className="n">
                        {Math.round(r.gut.share.hard * 100)}% / {Math.round((r.gut.share.normal + r.gut.share.soft) * 100)}% / {Math.round(r.gut.share.loose * 100)}%
                      </td>
                    </tr>
                  )}
                  <tr><td>Accidents / soiling</td><td className="n">{r.gut.accidents} / {r.gut.streaks}</td></tr>
                  <tr><td>Longest stretch without a bowel movement</td><td className="n">{r.gut.longestGap} days</td></tr>
                  <tr><td>Rome IV constipation features noted (of 5 parent-observable)</td><td className="n">{r.gut.romeMet}</td></tr>
                </tbody>
              </table>
              {r.gut.romeMet > 0 && <p className="tiny">Features noted: {r.gut.rome.filter((x) => x.met).map((x) => `${x.label} (${x.detail})`).join('; ')}.</p>}
              {r.gut.flags.length > 0 && (
                <ul style={{ paddingLeft: 18 }}>
                  {r.gut.flags.map((f, i) => (
                    <li key={i}>
                      {f.text.split('.')[0]}: {f.dates.join(', ')}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {r.notes.length > 0 && (
            <>
              <h3>Notes & milestones</h3>
              <ul style={{ paddingLeft: 18 }}>
                {r.notes.map((n, i) => (
                  <li key={i}>
                    {n.when}: {n.milestone ? '🚩 ' : ''}
                    {n.text}
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3>Questions for this visit</h3>
          <div style={{ minHeight: 80, borderBottom: '1px solid var(--line)' }} />
        </div>
      )}
    </>
  );
}
