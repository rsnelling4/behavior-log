import { useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, startOfDay } from '../lib/dates';
import {
  behaviorInsights,
  beforeAfter,
  buildDays,
  buildFactors,
  compareFactors,
  kidInsights,
  fmtNum,
  MIN_N,
  OUTCOMES,
  summaryNumbers,
  weeklyTrend,
  type Comparison,
  type OutcomeId,
} from '../lib/analysis';
import { Columns, Dumbbell, HBars, Heatmap, TrendChart, hourLabel } from '../components/charts';
import { Stat } from '../components/ui';
import type { NoteData } from '../lib/types';
import { FEELINGS, feelingById, toolById } from '../lib/kid';

const RANGES = [30, 60, 90, 180, 365];

export function Insights() {
  const { settings, childName } = useApp();
  const [rangeDays, setRangeDays] = useState(60);
  const [outcome, setOutcome] = useState<OutcomeId>('challenging');
  const [showAll, setShowAll] = useState(false);
  const range = useMemo(() => {
    const end = addDays(startOfDay(new Date()), 1);
    return { from: addDays(end, -rangeDays), to: end };
  }, [rangeDays]);
  const { entries, error } = useEntries(range.from.toISOString(), range.to.toISOString());

  const a = useMemo(() => {
    if (!entries) return null;
    const days = buildDays(entries, range.from, addDays(range.to, -1));
    const factors = buildFactors(days, settings);
    const milestones = entries
      .filter((e) => e.type === 'note' && (e.data as NoteData).milestone)
      .map((e) => ({ date: new Date(e.occurred_at), text: (e.data as NoteData).text }))
      .sort((x, y) => x.date.getTime() - y.date.getTime());
    const kid = kidInsights(entries, new Set(FEELINGS.filter((f) => f.upset).map((f) => f.id)));
    return { days, factors, sum: summaryNumbers(days), beh: behaviorInsights(entries), weeks: weeklyTrend(days), milestones, kid };
  }, [entries, settings, range]);

  const comps = useMemo(() => (a ? compareFactors(a.days, a.factors, outcome) : []), [a, outcome]);

  if (error) return <div className="callout warn">{error}</div>;
  if (!a) return <p className="muted">Crunching the numbers…</p>;
  const { sum, beh } = a;
  const enough = sum.trackedDays >= 14;

  const shown = showAll ? comps : comps.filter((c) => c.strength === 'strong' || c.strength === 'possible');
  const maxScale = Math.max(1, ...comps.map((c) => Math.max(c.withMean, c.withoutMean)));
  const medPeak = beh.afterMedTotal >= 5 ? beh.afterMed.indexOf(Math.max(...beh.afterMed)) : -1;
  const hourPeak = beh.incidents >= 5 ? beh.byHour.indexOf(Math.max(...beh.byHour)) : -1;

  return (
    <>
      <h1>Insights</h1>
      <p className="muted">Patterns across sleep, food, meds and events: what sets things off, and what helps.</p>
      <div className="tabs">
        {RANGES.map((r) => (
          <button key={r} className={rangeDays === r ? 'on' : ''} onClick={() => setRangeDays(r)}>
            Last {r} days
          </button>
        ))}
      </div>

      {!enough && (
        <div className="callout">
          <b>Keep logging. Patterns need data.</b> You have {sum.trackedDays} tracked day{sum.trackedDays === 1 ? '' : 's'} in this range. Links become meaningful after
          about 3–4 weeks of consistent logging. A “tracked day” is any day with a logged behavior or a check-in.
        </div>
      )}

      <div className="stats">
        <Stat v={fmtNum(sum.challengingPerDay)} l="Tough moments / tracked day" />
        <Stat v={fmtNum(sum.positivePerDay)} l="Wins / tracked day" />
        <Stat v={`${sum.calmDays}/${sum.trackedDays}`} l="Days with no tough moments" />
        <Stat v={Number.isFinite(sum.avgSleep) ? `${fmtNum(sum.avgSleep)}h` : '–'} l={`Avg sleep (target ${settings.sleepTargetHours}h+)`} />
      </div>

      <div className="card">
        <h2>Trend by week</h2>
        <TrendChart weeks={a.weeks} milestones={a.milestones} />
      </div>

      <div className="card">
        <h2>What’s linked to harder or easier days?</h2>
        <p className="muted">
          Compares days <b>with</b> each factor against days <b>without</b> it. “Strong” means the gap is unlikely to be chance even after allowing for testing
          many factors at once (permutation test with false-discovery-rate correction, 6+ days each side). Expect some “possible” links to be flukes, so watch
          whether they hold up over more weeks. These are links, not proof of cause, and factors that travel together (like weekends and screens) can look alike.
        </p>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="tiny">Measure:</span>
          <select value={outcome} onChange={(e) => setOutcome(e.target.value as OutcomeId)} style={{ width: 'auto' }}>
            {(Object.keys(OUTCOMES) as OutcomeId[]).map((k) => (
              <option key={k} value={k}>
                {OUTCOMES[k].label}
              </option>
            ))}
          </select>
        </div>
        <div className="legend">
          <span>
            <i style={{ background: 'var(--series-2)' }} />
            days with the factor
          </span>
          <span>
            <i style={{ background: 'var(--ink-3)' }} />
            days without
          </span>
        </div>
        {shown.length === 0 && (
          <p className="muted">
            {comps.length === 0 ? 'Not enough overlapping data yet.' : 'No clear links yet. That can change as you log more. Tap “show all” to see every comparison.'}
          </p>
        )}
        {shown.map((c) => (
          <ComparisonRow key={c.factor.id} c={c} outcome={outcome} max={maxScale} childName={childName} />
        ))}
        {comps.length > 0 && (
          <button className="btn small" style={{ marginTop: 10 }} onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show only likely links' : `Show all ${comps.length} comparisons`}
          </button>
        )}
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Top triggers</h2>
          <p className="tiny">Share of tough moments where each trigger was logged ({beh.incidents} total).</p>
          <HBars
            tone="tough"
            rows={beh.triggers.slice(0, 10).map((t) => ({ label: t.tag, value: Math.round(t.share * 100), extra: `${t.count}×, avg intensity ${fmtNum(t.avgIntensity)}` }))}
            fmt={(v) => `${v}%`}
          />
        </div>
        <div className="card">
          <h2>What helps him calm down</h2>
          <p className="tiny">Success rate when you rated whether it worked (yes = 100%, partly = 50%).</p>
          <HBars
            rows={beh.calming
              .filter((c) => c.rated > 0)
              .slice(0, 10)
              .map((c) => ({ label: c.tag, value: Math.round(c.success * 100), extra: `used ${c.uses}×${Number.isFinite(c.avgRecovery) ? `, ~${Math.round(c.avgRecovery)} min to recover` : ''}` }))}
            max={100}
            fmt={(v) => `${v}%`}
          />
          {beh.calming.some((c) => c.rated > 0 && c.rated < 3) && <p className="tiny" style={{ marginTop: 8 }}>Rates based on fewer than 3 uses are shaky.</p>}
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>When tough moments happen</h2>
        {beh.incidents === 0 ? (
          <p className="muted">No tough moments logged in this range.</p>
        ) : (
          <>
            <Heatmap heat={beh.heat} />
            {hourPeak >= 0 && (
              <p style={{ marginTop: 10 }}>
                Busiest hour: <b>{hourLabel(hourPeak)}–{hourLabel(hourPeak + 1)}</b> ({beh.byHour[hourPeak]} of {beh.incidents} tough moments).
              </p>
            )}
          </>
        )}
      </div>

      {beh.afterMedTotal > 0 && (
        <div className="card">
          <h2>Hours after the morning medication</h2>
          <p className="tiny">
            Tough moments by how long after the day’s first dose they happened. A cluster when the dose wears off (often mid-to-late afternoon for stimulants) is a
            common pattern called <b>rebound</b>. Worth showing the prescriber.
          </p>
          <Columns
            values={beh.afterMed}
            labels={beh.afterMed.map((_, i) => (i % 2 === 0 ? `${i}h` : ''))}
            tipFor={(i) => `${i}–${i + 1} h after dose: ${beh.afterMed[i]} tough moments`}
            highlight={(i) => i === medPeak}
          />
          {medPeak >= 0 && (
            <p style={{ marginTop: 10 }}>
              Peak: <b>{medPeak}–{medPeak + 1} hours</b> after the first dose ({beh.afterMed[medPeak]} of {beh.afterMedTotal}).
            </p>
          )}
        </div>
      )}

      <div className="grid2">
        <div className="card">
          <h2>How we respond</h2>
          <HBars rows={beh.responses.slice(0, 10).map((r) => ({ label: r.tag, value: Math.round(r.share * 100), extra: `${r.count}×` }))} fmt={(v) => `${v}%`} />
          {beh.functions.length > 0 && (
            <div className="callout warn" style={{ marginTop: 12 }}>
              <b>Something to look at:</b>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {beh.functions.map((f) => (
                  <li key={f.response}>
                    “{f.response}” followed {Math.round(f.share * 100)}% of tough moments. <i>Possible function: {f.fn}.</i> {f.explain}
                  </li>
                ))}
              </ul>
              <p className="tiny" style={{ marginTop: 6 }}>
                Not a judgment: everyone does this sometimes. A therapist or BCBA can help turn this into a plan.
              </p>
            </div>
          )}
        </div>
        <div className="card">
          <h2>Most common tough behaviors</h2>
          <HBars tone="tough" rows={beh.behaviors.slice(0, 8).map((b) => ({ label: b.tag, value: b.count, extra: `avg intensity ${fmtNum(b.avgIntensity)}` }))} />
          <h3 style={{ marginTop: 16 }}>Most common wins</h3>
          <HBars rows={beh.wins_.slice(0, 6).map((b) => ({ label: b.tag, value: b.count }))} />
          {Number.isFinite(sum.winRatio) && (
            <p className="tiny" style={{ marginTop: 10 }}>
              Logged wins per tough moment: <b>{fmtNum(sum.winRatio)}</b>. Many parent-training programs aim to notice and praise far more good moments than they correct.
            </p>
          )}
        </div>
      </div>

      {beh.warningSigns.length > 0 && (
        <div className="card" style={{ marginTop: 14 }}>
          <h2>Early warning signs</h2>
          <p className="tiny">Spotting these early gives you a window to step in before things escalate.</p>
          <HBars rows={beh.warningSigns.slice(0, 8).map((w) => ({ label: w.tag, value: Math.round(w.share * 100) }))} fmt={(v) => `${v}%`} />
        </div>
      )}

      {(a.kid.checkins > 0 || a.kid.calmUses > 0) && (
        <div className="card" style={{ marginTop: 14 }}>
          <h2>In his own words (Kid mode)</h2>
          <p className="tiny">
            {a.kid.checkins} feelings check-ins and {a.kid.calmUses} calm-tool uses he logged himself.
          </p>
          <div className="grid2">
            <div>
              <h3>How he says he feels</h3>
              <HBars
                rows={a.kid.feelings.map((f) => ({ label: `${feelingById(f.id)?.emoji ?? ''} ${feelingById(f.id)?.label ?? f.id}`, value: f.count, extra: `avg size ${fmtNum(f.avgSize)}/5` }))}
              />
              {a.kid.reasons.length > 0 && (
                <>
                  <h3 style={{ marginTop: 14 }}>What he says caused it</h3>
                  <HBars tone="tough" rows={a.kid.reasons.slice(0, 8).map((r) => ({ label: r.tag, value: r.count }))} />
                </>
              )}
            </div>
            <div>
              <h3>Calm tools he chose</h3>
              <p className="tiny">How often he said he felt better afterward (better = 100%, a little better = 50%).</p>
              <HBars
                max={100}
                fmt={(v) => `${v}%`}
                rows={a.kid.tools
                  .filter((t) => Number.isFinite(t.helped))
                  .map((t) => ({ label: `${toolById(t.id)?.emoji ?? ''} ${toolById(t.id)?.name ?? t.id}`, value: Math.round(t.helped * 100), extra: `used ${t.uses}×, ~${Math.round(t.avgSec / 60)} min` }))}
              />
              {a.kid.body.length > 0 && (
                <>
                  <h3 style={{ marginTop: 14 }}>Where he feels it</h3>
                  <HBars rows={a.kid.body.slice(0, 6).map((r) => ({ label: r.tag, value: r.count }))} />
                </>
              )}
            </div>
          </div>
          {a.kid.quotes.length > 0 && (
            <>
              <h3 style={{ marginTop: 16 }}>🎙️ What he said</h3>
              <div className="quotes">
                {a.kid.quotes.slice(0, 12).map((q) => (
                  <blockquote key={q.at} className="quote">
                    “{q.text}”
                    <span className="tiny">
                      {feelingById(q.feeling)?.emoji} {feelingById(q.feeling)?.label ?? ''}
                      {q.size ? ` (${q.size}/5)` : ''} · {new Date(q.at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </blockquote>
                ))}
              </div>
            </>
          )}
          <p className="tiny" style={{ marginTop: 10 }}>
            Compare his view with yours: if he often says “Something was unfair” where you logged “Told no”, that’s a great opener for a calm problem-solving talk.
          </p>
        </div>
      )}

      <BeforeAfterCard days={a.days} milestones={a.milestones} />
    </>
  );
}

function ComparisonRow({ c, outcome, max, childName }: { c: Comparison; outcome: OutcomeId; max: number; childName: string }) {
  const o = OUTCOMES[outcome];
  const label =
    c.strength === 'strong' ? (c.worse ? 'Strong link: harder' : 'Strong link: easier') : c.strength === 'possible' ? 'Possible link' : c.strength === 'insufficient' ? `Need ${MIN_N}+ days each` : 'No clear link';
  return (
    <div className="cmp">
      <div className="spread">
        <span className="name">{c.factor.label}</span>
        <span className={`strength ${c.strength} ${c.worse ? '' : 'better'}`}>{label}</span>
      </div>
      <Dumbbell withV={c.withMean} withoutV={c.withoutMean} max={outcome === 'dayRating' ? 5 : max} />
      <div className="tiny">
        With: <b>{fmtNum(c.withMean)}</b> {o.short} ({c.nWith} days) · Without: <b>{fmtNum(c.withoutMean)}</b> ({c.nWithout} days)
        {c.strength !== 'insufficient' && ` · p≈${c.p < 0.001 ? '<0.001' : c.p.toFixed(3)}`}
        {c.strength === 'strong' && c.worse && o.higherIsWorse && c.withoutMean > 0 && ` · ${fmtNum(c.withMean / c.withoutMean)}× as many for ${childName}`}
      </div>
    </div>
  );
}

function BeforeAfterCard({ days, milestones }: { days: ReturnType<typeof buildDays>; milestones: { date: Date; text: string }[] }) {
  const [idx, setIdx] = useState(milestones.length - 1);
  const [win, setWin] = useState(21);
  if (!milestones.length)
    return (
      <div className="card" style={{ marginTop: 14 }}>
        <h2>Before / after a change</h2>
        <p className="muted">Add a <b>Note → Milestone</b> (e.g. “started neurofeedback”, “new dose”, “new bedtime routine”) to compare the weeks before and after it.</p>
      </div>
    );
  const m = milestones[Math.max(0, Math.min(idx, milestones.length - 1))];
  const res = beforeAfter(days, m.date, win);
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <h2>Before / after a change</h2>
      <div className="row" style={{ marginBottom: 10 }}>
        <select value={idx} onChange={(e) => setIdx(Number(e.target.value))} style={{ width: 'auto', maxWidth: '100%' }}>
          {milestones.map((x, i) => (
            <option key={i} value={i}>
              {x.date.toLocaleDateString()}: {x.text}
            </option>
          ))}
        </select>
        <select value={win} onChange={(e) => setWin(Number(e.target.value))} style={{ width: 'auto' }}>
          {[7, 14, 21, 28, 42].map((w) => (
            <option key={w} value={w}>
              {w} days each side
            </option>
          ))}
        </select>
      </div>
      <table className="data">
        <thead>
          <tr>
            <th>Measure</th>
            <th className="n">Before</th>
            <th className="n">After</th>
            <th className="n">Days</th>
            <th>Read</th>
          </tr>
        </thead>
        <tbody>
          {res.map((r) => {
            const o = OUTCOMES[r.outcome];
            const better = o.higherIsWorse ? r.after < r.before : r.after > r.before;
            const ok = r.nBefore >= MIN_N && r.nAfter >= MIN_N;
            return (
              <tr key={r.outcome}>
                <td>{o.label}</td>
                <td className="n">{fmtNum(r.before)}</td>
                <td className="n">{fmtNum(r.after)}</td>
                <td className="n">
                  {r.nBefore}/{r.nAfter}
                </td>
                <td>{!ok ? 'need more days' : r.p < 0.05 ? (better ? '✅ better (likely real)' : '⚠️ worse (likely real)') : r.p < 0.2 ? (better ? 'maybe better' : 'maybe worse') : 'no clear change'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="tiny" style={{ marginTop: 8 }}>Other things change at the same time (seasons, school, growth), so treat this as a clue to discuss with his care team, not a verdict.</p>
    </div>
  );
}
