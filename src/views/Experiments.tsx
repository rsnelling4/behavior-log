import { useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, fmtDay, parseDayKey, startOfDay } from '../lib/dates';
import { OUTCOMES } from '../lib/analysis';
import { analyzeExperiment, expFmt, PHASE_LABEL, TEMPLATES, templateById, type ExperimentResult } from '../lib/experiments';
import type { Entry, ExperimentData } from '../lib/types';
import { Field, Sheet } from '../components/ui';

const FAR_PAST = new Date(2000, 0, 1).toISOString();

/** "Try one thing": a before / during / (brought back) comparison of one change at a time. */
export function Experiments() {
  const { settings, childName } = useApp();
  const [range] = useState(() => ({ from: FAR_PAST, to: addDays(startOfDay(new Date()), 1).toISOString() }));
  const { entries } = useEntries(range.from, range.to);
  const [create, setCreate] = useState<string | null>(null);
  const list = useMemo(() => {
    if (!entries) return [];
    return (entries.filter((e) => e.type === 'experiment') as Entry<ExperimentData>[])
      .map((e) => ({ e, r: analyzeExperiment(e.data, entries, settings) }))
      .sort((a, b) => b.e.data.start.localeCompare(a.e.data.start));
  }, [entries, settings]);
  const active = list.filter((x) => x.r.status !== 'done');
  const done = list.filter((x) => x.r.status === 'done');

  return (
    <>
      <h1>Try something</h1>
      <p className="muted">
        Parent groups are full of “we cut X and he’s a new kid” stories. Some are true for that child, some are coincidence. Testing one change at a time, with “before” days to compare, tells you what really helps {childName}.
      </p>

      {!entries && <p className="muted">Loading…</p>}

      {active.map(({ e, r }) => (
        <ExperimentCard key={e.id} e={e} r={r} />
      ))}

      <div className="card">
        <h3>{active.length ? 'Start another' : 'Start an experiment'}</h3>
        <p className="tiny">Run one at a time if you can: two changes at once make it impossible to tell which one worked.</p>
        <div className="templates">
          {TEMPLATES.map((t) => (
            <button key={t.id} className="template" onClick={() => setCreate(t.id)}>
              <span className="e">{t.emoji}</span>
              <span>
                <b>{t.name}</b>
                <span className="tiny">
                  {t.baselineDays} days before · {t.trialDays} days trying{t.reintroDays ? ` · ${t.reintroDays} days brought back` : ''}
                  {t.doctor ? ' · check with his doctor' : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {done.length > 0 && (
        <>
          <h3>Finished</h3>
          {done.map(({ e, r }) => (
            <ExperimentCard key={e.id} e={e} r={r} />
          ))}
        </>
      )}

      <div className="card">
        <h3>How to get a trustworthy answer</h3>
        <ul className="tiny" style={{ paddingLeft: 18, margin: 0 }}>
          <li>
            <b>Log every day</b> during the experiment, including calm days (the end-of-day check-in counts a calm day as zero tough moments). The “before” days use what you already logged.
          </li>
          <li>
            <b>Keep everything else steady.</b> Avoid starting during holidays, school breaks, illness or a medication change.
          </li>
          <li>
            <b>Expect to see what you hope for.</b> Everyone does. A teacher or grandparent who doesn’t know about the change is the best judge: ask them how each week went.
          </li>
          <li>
            <b>Bringing it back</b> (for example dyes for a week after the trial) is the strongest test. If things get worse again, the effect is probably real.
          </li>
          <li>The comparison uses a permutation test on tracked days. “Looks real” means a change of 20% or more that would rarely happen by chance (p &lt; 0.1). With 2–3 weeks of data, only fairly big effects can show up.</li>
        </ul>
      </div>

      {create && <NewExperiment template={create} onClose={() => setCreate(null)} />}
    </>
  );
}

function ExperimentCard({ e, r }: { e: Entry<ExperimentData>; r: ExperimentResult }) {
  const { store, bump } = useApp();
  const x = e.data;
  const trial = r.phases[1];
  const pct = r.status === 'baseline' ? 0 : r.status === 'done' ? 100 : (r.dayOfTrial / x.trialDays) * 100;
  async function stop() {
    if (!confirm('End this experiment today? The results so far are kept.')) return;
    await store.saveEntry({ ...e, data: { ...x, stopped: dayKey(new Date()) } });
    bump();
  }
  async function remove() {
    if (!confirm('Delete this experiment? Your logs are not affected.')) return;
    await store.deleteEntry(e.id);
    bump();
  }
  return (
    <div className="card exp">
      <div className="card-head">
        <h3>
          {r.t.emoji} {x.name}
        </h3>
        <span className={`badge ${r.status === 'done' ? 'good' : ''}`}>{r.status === 'baseline' ? 'starts soon' : r.status === 'running' ? `day ${r.dayOfTrial} of ${x.trialDays}` : r.status === 'reintro' ? 'bringing it back' : 'finished'}</span>
      </div>
      {x.notes && <p className="tiny" style={{ marginTop: 0 }}>{x.notes}</p>}
      <div className="phases">
        {r.phases.map((p) => (
          <div key={p.phase} className={`ph ${p.phase}`}>
            <b>{PHASE_LABEL[p.phase]}</b>
            <span className="tiny">
              {fmtDay(p.from, { month: 'short', day: 'numeric' })} – {fmtDay(p.to, { month: 'short', day: 'numeric' })} · {p.days.filter((d) => d.tracked).length} tracked days
            </span>
          </div>
        ))}
      </div>
      {r.status !== 'done' && (
        <div className="progress" style={{ margin: '10px 0' }}>
          <i style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className={r.rows[0].verdict === 'better' ? 'good-text' : ''}>
        <b>{r.headline}</b>
      </p>
      <table className="data">
        <thead>
          <tr>
            <th>Per tracked day</th>
            <th className="n">Before</th>
            <th className="n">During</th>
            {r.phases[2] && <th className="n">Brought back</th>}
            <th className="n">Result</th>
          </tr>
        </thead>
        <tbody>
          {r.rows.map((row) => (
            <tr key={row.outcome}>
              <td>{OUTCOMES[row.outcome].label}</td>
              <td className="n">{expFmt(row.before)}</td>
              <td className="n">{expFmt(row.during)}</td>
              {r.phases[2] && <td className="n">{expFmt(row.after)}</td>}
              <td className="n">
                {row.verdict === 'few' ? <span className="tiny">need more days</span> : row.verdict === 'better' ? <span className="good-text">better ✓</span> : row.verdict === 'worse' ? <span className="warn-text">worse</span> : <span className="tiny">no clear change</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.adherence && r.adherence.known > 0 && (
        <p className="tiny">
          Sticking to it: <b>{r.adherence.kept}</b> of {r.adherence.known} {r.t.adherenceLabel}.
          {r.adherence.kept / r.adherence.known < 0.8 ? ' Under 80%, so a small effect could be hidden.' : ''}
        </p>
      )}
      {r.status !== 'done' && trial && (
        <details className="more">
          <summary>Tips for this experiment ›</summary>
          <p className="tiny">{r.t.evidence}</p>
          <ul className="tiny" style={{ paddingLeft: 18 }}>
            {r.t.tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="row" style={{ marginTop: 8 }}>
        {r.status !== 'done' && (
          <button className="btn small" onClick={stop}>
            End now
          </button>
        )}
        <button className="btn small ghost" onClick={remove}>
          Delete
        </button>
      </div>
    </div>
  );
}

function NewExperiment({ template, onClose }: { template: string; onClose: () => void }) {
  const { store, bump } = useApp();
  const t = templateById(template);
  const [d, setD] = useState<ExperimentData>({
    name: t.id === 'custom' ? '' : t.name,
    template: t.id,
    start: dayKey(new Date()),
    baselineDays: t.baselineDays,
    trialDays: t.trialDays,
    reintroDays: t.reintroDays,
    notes: t.id === 'custom' ? '' : t.change,
  });
  const set = (p: Partial<ExperimentData>) => setD({ ...d, ...p });
  const before = addDays(parseDayKey(d.start), -d.baselineDays);
  async function save() {
    await store.saveEntry({ type: 'experiment', occurred_at: parseDayKey(d.start).toISOString(), data: { ...d, name: d.name.trim() } });
    bump();
    onClose();
  }
  return (
    <Sheet
      title={`${t.emoji} ${t.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!d.name.trim() || d.trialDays < 1} onClick={save}>
            Start
          </button>
        </>
      }
    >
      <div className={`callout ${t.doctor ? 'warn' : ''}`}>{t.evidence}</div>
      <Field label="Name">
        <input type="text" value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Protein breakfast every day" />
      </Field>
      <Field label="What exactly changes?">
        <input type="text" value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <Field label="The change starts on" hint={`The ${d.baselineDays} “before” days are ${fmtDay(before, { month: 'short', day: 'numeric' })} to the day before. If you haven’t been logging, start in ${d.baselineDays} days and log normally until then.`}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <input type="date" value={d.start} onChange={(e) => e.target.value && set({ start: e.target.value })} style={{ maxWidth: 200 }} />
          <button type="button" className="chip" onClick={() => set({ start: dayKey(new Date()) })}>
            Today
          </button>
          <button type="button" className="chip" onClick={() => set({ start: dayKey(addDays(new Date(), d.baselineDays)) })}>
            In {d.baselineDays} days
          </button>
        </div>
      </Field>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <Field label="Days before">
            <input type="number" min={5} value={d.baselineDays} onChange={(e) => set({ baselineDays: Math.max(5, Number(e.target.value) || 14) })} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Days trying">
            <input type="number" min={5} value={d.trialDays} onChange={(e) => set({ trialDays: Math.max(5, Number(e.target.value) || 14) })} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Bring back (days)">
            <input type="number" min={0} value={d.reintroDays ?? 0} onChange={(e) => set({ reintroDays: Number(e.target.value) || undefined })} />
          </Field>
        </div>
      </div>
      <ul className="tiny" style={{ paddingLeft: 18 }}>
        {t.tips.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </Sheet>
  );
}
