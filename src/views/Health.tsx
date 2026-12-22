import { useMemo, useState, type ReactNode } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, fmtDay, startOfDay } from '../lib/dates';
import { behaviorInsights, fmtNum } from '../lib/analysis';
import {
  ADHD_SECTIONS,
  ageMonths,
  bpScreen,
  daysAgo,
  fmtH,
  fmtPctl,
  fmtW,
  growthSummary,
  HR_RANGE,
  IRR_IMPACT,
  IRR_OPTIONS,
  IRRITABILITY,
  PERF_OPTIONS,
  pctl,
  scaleHistory,
  scoreAdhd,
  scoreIrritability,
  SEVERITY,
  sideFxSummary,
  sleepScreen,
  SYMPTOM_OPTIONS,
  type GrowthPoint,
  type ScaleSection,
} from '../lib/health';
import type { Entry, MedicationData, QuestionData, ScaleData, SideFxData, VisitData } from '../lib/types';
import { Columns, HBars } from '../components/charts';
import { Chips, Sheet, tipProps } from '../components/ui';
import { EntryRow } from './Forms';

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

type Tab = 'overview' | 'scales' | 'sidefx' | 'growth' | 'visits';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'scales', label: 'Checklists' },
  { id: 'sidefx', label: 'Side effects' },
  { id: 'growth', label: 'Growth' },
  { id: 'visits', label: 'Visits & questions' },
];
const FAR_PAST = new Date(2000, 0, 1).toISOString();

/** Doctor & meds: symptom checklists, side effects, growth and vitals, and appointment prep. */
export function Health() {
  const { childName } = useApp();
  const [tab, setTab] = useState<Tab>(() => {
    const t = sessionStorage.getItem('healthTab') as Tab | null;
    sessionStorage.removeItem('healthTab');
    return t && TABS.some((x) => x.id === t) ? t : 'overview';
  });
  const [scale, setScale] = useState<ScaleData['kind'] | null>(null);
  const [range] = useState(() => ({ from: FAR_PAST, to: addDays(startOfDay(new Date()), 1).toISOString() }));
  const { entries } = useEntries(range.from, range.to);

  return (
    <>
      <h1>Doctor & meds</h1>
      <p className="muted">What {childName}’s doctor uses to judge how treatment is going: symptom checklists, side effects, growth, and your questions.</p>
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {!entries ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          {tab === 'overview' && <Overview entries={entries} go={setTab} startScale={setScale} />}
          {tab === 'scales' && <Scales entries={entries} startScale={setScale} />}
          {tab === 'sidefx' && <SideFx entries={entries} />}
          {tab === 'growth' && <Growth entries={entries} />}
          {tab === 'visits' && <Visits entries={entries} />}
        </>
      )}
      {scale && <ScaleSheet kind={scale} onClose={() => setScale(null)} />}
    </>
  );
}

// ---------------------------------------------------------------- Overview

function Overview({ entries, go, startScale }: { entries: Entry[]; go: (t: Tab) => void; startScale: (k: 'adhd') => void }) {
  const { settings, openForm, childName } = useApp();
  const today = startOfDay(new Date());
  const sh = scaleHistory(entries);
  const fx = sideFxSummary(entries, addDays(today, -13), today);
  const gr = growthSummary(entries, settings);
  const sl = sleepScreen(entries);
  const qs = entries.filter((e) => e.type === 'question' && !(e.data as QuestionData).asked);
  const visits = entries.filter((e) => e.type === 'visit').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)) as Entry<VisitData>[];
  const next = visits.find((v) => v.data.next)?.data.next;
  const nextIn = next ? -daysAgo(next) : undefined;
  const recent = entries.filter((e) => new Date(e.occurred_at) >= addDays(today, -29));
  const beh = behaviorInsights(recent);
  const peak = beh.afterMedTotal >= 5 ? beh.afterMed.indexOf(Math.max(...beh.afterMed)) : -1;
  const lastGrowth = gr.points[gr.points.length - 1];

  const flags: { level: 'call' | 'watch'; text: string }[] = [
    ...fx.calls.map((c) => ({ level: 'call' as const, text: `${c.item.label} on ${c.date}. ${c.item.tip}` })),
    ...(sl.flag ? [{ level: (sl.gasping ? 'call' : 'watch') as 'call' | 'watch', text: sl.flag }] : []),
    ...(sl.legsFlag ? [{ level: 'watch' as const, text: sl.legsFlag }] : []),
    ...gr.flags.map((text) => ({ level: 'watch' as const, text })),
  ];

  const prep: { label: string; detail: string; done: boolean; act: () => void; btn: string }[] = [
    {
      label: 'Symptom checklist',
      detail: sh.sinceAdhd == null ? 'Not done yet. Takes about 5 minutes.' : sh.sinceAdhd === 0 ? 'Done today.' : `Last done ${sh.sinceAdhd} days ago${sh.due ? ', due again' : ''}.`,
      done: !sh.due && (nextIn == null || sh.sinceAdhd! <= 21),
      act: () => startScale('adhd'),
      btn: 'Fill in',
    },
    {
      label: 'Side-effect checks',
      detail: fx.checks ? `${fx.checks} in the last 2 weeks.` : settings.meds.length ? 'None in the last 2 weeks. A few a week while a dose is new.' : 'Only needed if he takes medicine.',
      done: fx.checks >= 3 || !settings.meds.length,
      act: () => openForm({ type: 'sidefx' }),
      btn: 'Log one',
    },
    {
      label: 'Height & weight',
      detail: lastGrowth ? `Last measured ${fmtDay(lastGrowth.date, { month: 'short', day: 'numeric', year: 'numeric' })}.` : 'Not measured yet.',
      done: !!lastGrowth && daysAgo(dayKey(lastGrowth.date)) <= 90,
      act: () => openForm({ type: 'growth' }),
      btn: 'Measure',
    },
    {
      label: 'Questions to ask',
      detail: qs.length ? `${qs.length} open question${qs.length === 1 ? '' : 's'}.` : 'Write them down as they come up.',
      done: qs.length > 0,
      act: () => openForm({ type: 'question' }),
      btn: 'Add',
    },
  ];

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h3>Getting ready for the next visit</h3>
          {next && <span className={`badge ${nextIn! <= 7 ? 'warn' : ''}`}>{nextIn! < 0 ? `was ${next}` : nextIn === 0 ? 'today' : `in ${nextIn} days`}</span>}
        </div>
        <div className="checklist">
          {prep.map((p) => (
            <div key={p.label} className={`check-item static ${p.done ? 'done' : ''}`}>
              <span className="box">{p.done ? '✓' : ''}</span>
              <span className="lbl">
                <b>{p.label}</b>
                <span className="tiny"> · {p.detail}</span>
              </span>
              <button className="btn small" onClick={p.act}>
                {p.btn}
              </button>
            </div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <a className="btn primary small" href="#report">
            🖨️ Print the report for the visit
          </a>
          <button className="btn small" onClick={() => openForm({ type: 'visit' })}>
            + Log a visit
          </button>
        </div>
      </div>

      {flags.length > 0 && (
        <div className="card">
          <h3>⚠️ Things to mention</h3>
          <ul className="flags">
            {flags.map((f, i) => (
              <li key={i} className={f.level}>
                <b>{f.level === 'call' ? 'Call his doctor' : 'Bring up'}:</b> {f.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid2">
        <div className="card">
          <div className="card-head">
            <h3>Symptom checklist</h3>
            <button className="btn small ghost" onClick={() => go('scales')}>
              All ›
            </button>
          </div>
          {sh.adhd.length === 0 ? (
            <p className="muted">
              No checklist yet. Doing one now gives his doctor a starting point, and repeating it every 4–8 weeks (and 1–2 weeks after any dose change) shows whether treatment is working.
            </p>
          ) : (
            <ScoreBlock list={sh.adhd} />
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Side effects, last 2 weeks</h3>
            <button className="btn small ghost" onClick={() => go('sidefx')}>
              All ›
            </button>
          </div>
          {fx.checks === 0 ? (
            <p className="muted">No side-effect checks yet.</p>
          ) : fx.rows.length === 0 ? (
            <p>None reported in {fx.checks} checks. 👍</p>
          ) : (
            <HBars rows={fx.rows.slice(0, 5).map((r) => ({ label: r.item.label, value: r.days, extra: SEVERITY[Math.round(r.avg)].toLowerCase() }))} fmt={(v) => `${v} day${v === 1 ? '' : 's'}`} />
          )}
        </div>
      </div>

      {beh.afterMedTotal > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3>When tough moments happen after the morning dose (last 30 days)</h3>
          <p className="tiny">Hours after the day’s first logged dose. A cluster when a stimulant wears off (often 6–10 hours after, or 3–5 hours for short-acting forms) is “rebound”, and his prescriber can often fix it.</p>
          <Columns values={beh.afterMed} labels={beh.afterMed.map((_, i) => (i % 2 === 0 ? `${i}h` : ''))} tipFor={(i) => `${i}–${i + 1} h after dose: ${beh.afterMed[i]} tough moments`} highlight={(i) => i === peak} />
          {peak >= 0 && (
            <p style={{ marginTop: 10, marginBottom: 0 }}>
              Peak: <b>{peak}–{peak + 1} hours</b> after the first dose ({beh.afterMed[peak]} of {beh.afterMedTotal}).
              {fx.wearOff.length > 0 && <> You noted it wearing off around <b>{medianTime(fx.wearOff)}</b>.</>}
            </p>
          )}
        </div>
      )}

      {sl.nights > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Sleep breathing, last 2 weeks</h3>
          <p style={{ margin: 0 }}>
            Snoring on <b>{sl.snoring}</b> of {sl.nights} nights{sl.loud ? ` (${sl.loud} loud)` : ''} · breathing pauses <b>{sl.gasping}</b> · mouth breathing <b>{sl.mouth}</b> · restless legs <b>{sl.legs}</b>
            {sl.melatonin ? ` · melatonin ${sl.melatonin} nights` : ''}
          </p>
          <p className="tiny" style={{ margin: '8px 0 0' }}>Fill in the “Breathing, restless legs, melatonin” part of the sleep log. Sleep apnea can look exactly like ADHD in the daytime, and treating it often helps behavior.</p>
        </div>
      )}

      <p className="tiny" style={{ marginTop: 16 }}>
        {childName === 'him' ? 'These' : `${childName}’s`} checklists and logs are for tracking and talking with his doctors. They don’t diagnose anything.
      </p>
    </>
  );
}

function medianTime(ts: string[]): string {
  const m = ts.map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))).sort((a, b) => a - b);
  const v = m[Math.floor(m.length / 2)];
  const h = Math.floor(v / 60);
  return `${h % 12 || 12}:${String(v % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// ---------------------------------------------------------------- Checklists

function ScoreBlock({ list }: { list: ReturnType<typeof scaleHistory>['adhd'] }) {
  const last = list[list.length - 1];
  const prev = list[list.length - 2];
  const d = (a: number, b?: number) => (b == null ? null : a - b);
  const Arrow = ({ v }: { v: number | null }) => (v == null || v === 0 ? null : <span className={`delta ${v < 0 ? 'good' : 'bad'}`}>{v < 0 ? `▼${-v}` : `▲${v}`}</span>);
  return (
    <>
      <div className="score-row">
        <div>
          <b>{last.s.total}</b>
          <span>of 54</span>
          <Arrow v={d(last.s.total, prev?.s.total)} />
          <small>ADHD score</small>
        </div>
        <div>
          <b>{last.s.ia}</b>
          <span>of 9</span>
          <Arrow v={d(last.s.ia, prev?.s.ia)} />
          <small>attention</small>
        </div>
        <div>
          <b>{last.s.hi}</b>
          <span>of 9</span>
          <Arrow v={d(last.s.hi, prev?.s.hi)} />
          <small>hyperactivity</small>
        </div>
        <div>
          <b>{last.s.od}</b>
          <span>of 8</span>
          <Arrow v={d(last.s.od, prev?.s.od)} />
          <small>defiance</small>
        </div>
      </div>
      <p className="tiny" style={{ margin: '8px 0 0' }}>
        {fmtDay(dayKey(last.e.occurred_at), { month: 'short', day: 'numeric', year: 'numeric' })}
        {last.e.data.rater ? ` · by ${last.e.data.rater}` : ''}. Counts are symptoms rated “often” or “very often”. {prev ? 'Arrows compare with the checklist before. Lower is better.' : ''}
      </p>
    </>
  );
}

function Scales({ entries, startScale }: { entries: Entry[]; startScale: (k: ScaleData['kind']) => void }) {
  const sh = scaleHistory(entries);
  const last = sh.adhd[sh.adhd.length - 1];
  return (
    <>
      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
        <button className="btn primary" onClick={() => startScale('adhd')}>
          📋 ADHD & behavior checklist (5 min)
        </button>
        <button className="btn" onClick={() => startScale('irritability')}>
          🌡️ Irritability check (1 min)
        </button>
      </div>
      {sh.due && (
        <div className="callout">
          {sh.sinceAdhd == null ? 'Start with one checklist now as his baseline.' : `It’s been ${sh.sinceAdhd} days since the last checklist.`} Pediatricians use the same kind of checklist (the Vanderbilt) to see whether treatment is working. Repeat
          it every 4–8 weeks, and 1–2 weeks after any medication change.
        </div>
      )}

      {last && (
        <div className="card">
          <h3>Latest result</h3>
          <ScoreBlock list={sh.adhd} />
          {last.s.pattern.length > 0 && (
            <ul style={{ paddingLeft: 18, marginBottom: 0 }}>
              {last.s.pattern.map((p) => (
                <li key={p}>{p}</li>
              ))}
              <li className="tiny">
                {last.s.impaired ? 'And it is getting in the way in at least one area (school, family or friends).' : 'No area marked as a problem in “How he is doing”, which matters: doctors look for both symptoms and impact.'}
              </li>
            </ul>
          )}
          <p className="tiny" style={{ marginBottom: 0 }}>
            A pattern here means the symptom count reaches the level doctors look for (6 of 9 for attention or hyperactivity, 4 of 8 for defiance, 3 of 7 for worry and mood). A diagnosis also needs symptoms for 6+ months, in more than one
            setting (home and school), and a doctor’s assessment.
          </p>
        </div>
      )}

      {sh.adhd.length > 1 && (
        <div className="card">
          <h3>Over time</h3>
          <ScoreChart list={sh.adhd} />
          <table className="data" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Date</th>
                <th className="n">Score</th>
                <th className="n">Attn</th>
                <th className="n">Hyper</th>
                <th className="n">Defiance</th>
                <th className="n">Worry</th>
              </tr>
            </thead>
            <tbody>
              {[...sh.adhd].reverse().map(({ e, s }) => (
                <tr key={e.id}>
                  <td>{dayKey(e.occurred_at)}</td>
                  <td className="n">{s.total}</td>
                  <td className="n">{s.ia}</td>
                  <td className="n">{s.hi}</td>
                  <td className="n">{s.od}</td>
                  <td className="n">{s.am}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sh.irr.length > 0 && (
        <div className="card">
          <h3>Irritability</h3>
          <HBars rows={[...sh.irr].reverse().slice(0, 8).map(({ e, score }) => ({ label: dayKey(e.occurred_at), value: score }))} max={12} fmt={(v) => `${v} / 12`} tone="tough" />
          <p className="tiny" style={{ marginBottom: 0 }}>
            Higher means more irritable. Irritability is the part of ODD most linked with later anxiety and low mood. Tell his doctor if he is angry or grumpy most of the day, most days, with big outbursts several times a week: that is a
            pattern doctors look at separately.
          </p>
        </div>
      )}

      <div className="card">
        <h3>About these checklists</h3>
        <p className="tiny" style={{ margin: 0 }}>
          The ADHD checklist uses plain-language versions of the official ADHD and ODD symptoms, rated the same way as the{' '}
          <A href="https://www.nichq.org/resource/nichq-vanderbilt-assessment-scales">NICHQ Vanderbilt Assessment Scales</A> most US pediatricians use, plus a short worry-and-mood screen. The irritability check follows the{' '}
          <A href="https://pubmed.ncbi.nlm.nih.gov/22574736/">Affective Reactivity Index</A>. They track change; they don’t replace the official forms. Ask his doctor for the Vanderbilt teacher form too: home and school often look
          different. See the <A href="https://doi.org/10.1542/peds.2019-2528">AAP ADHD guideline (2019)</A>.
        </p>
      </div>

      <h3>Past checklists</h3>
      {[...sh.adhd.map((x) => x.e), ...sh.irr.map((x) => x.e)]
        .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
        .map((e) => (
          <ScaleRow key={e.id} e={e} />
        ))}
    </>
  );
}

function ScaleRow({ e }: { e: Entry<ScaleData> }) {
  const { store, bump } = useApp();
  return (
    <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
      <div style={{ flex: 1 }}>
        <EntryRow e={e} showDay />
      </div>
      <button
        className="btn small ghost"
        aria-label="Delete"
        onClick={async () => {
          if (!confirm('Delete this checklist?')) return;
          await store.deleteEntry(e.id);
          bump();
        }}
      >
        ✕
      </button>
    </div>
  );
}

/** Total ADHD score over time: one series, 2px line, 8px markers, hover tooltips. */
function ScoreChart({ list }: { list: ReturnType<typeof scaleHistory>['adhd'] }) {
  const W = 520;
  const H = 170;
  const pad = { l: 30, r: 12, t: 10, b: 24 };
  const t0 = new Date(list[0].e.occurred_at).getTime();
  const t1 = Math.max(t0 + 864e5, new Date(list[list.length - 1].e.occurred_at).getTime());
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / 54) * (H - pad.t - pad.b);
  const pts = list.map(({ e, s }) => ({ x: x(new Date(e.occurred_at).getTime()), y: y(s.total), e, s }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="linechart" role="img" aria-label="ADHD score over time">
      {[0, 18, 36, 54].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" />
          <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="ax">
            {v}
          </text>
        </g>
      ))}
      <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />
      {pts.map((p) => (
        <g key={p.e.id} {...tipProps(`${dayKey(p.e.occurred_at)}: score ${p.s.total} (attention ${p.s.ia}, hyperactivity ${p.s.hi}, defiance ${p.s.od})`)}>
          <circle cx={p.x} cy={p.y} r={12} fill="transparent" />
          <circle cx={p.x} cy={p.y} r={4.5} fill="var(--series-1)" stroke="var(--card)" strokeWidth={2} />
        </g>
      ))}
      <text x={pad.l} y={H - 4} className="ax">
        {dayKey(list[0].e.occurred_at)}
      </text>
      <text x={W - pad.r} y={H - 4} textAnchor="end" className="ax">
        {dayKey(list[list.length - 1].e.occurred_at)}
      </text>
    </svg>
  );
}

/** Fill in a checklist, one section at a time. */
function ScaleSheet({ kind, onClose }: { kind: ScaleData['kind']; onClose: () => void }) {
  const { store, bump, settings } = useApp();
  const sections: ScaleSection[] = kind === 'adhd' ? ADHD_SECTIONS : [IRRITABILITY];
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [rater, setRater] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const sec = sections[step];
  const isPerf = sec.id === 'pf';
  const opts = kind === 'irritability' ? IRR_OPTIONS : isPerf ? PERF_OPTIONS : SYMPTOM_OPTIONS;
  const items = kind === 'irritability' ? [...sec.items, IRR_IMPACT] : sec.items;
  const answeredHere = items.filter((i) => answers[i.id] != null).length;
  const last = step === sections.length - 1;
  const required = sections.filter((s) => s.id !== 'pf').flatMap((s) => s.items);
  const missing = required.filter((i) => answers[i.id] == null).length;

  async function save() {
    setBusy(true);
    await store.saveEntry({ type: 'scale', occurred_at: new Date().toISOString(), data: { kind, answers, rater: rater || undefined } });
    bump();
    setBusy(false);
    onClose();
  }
  const preview = kind === 'adhd' ? scoreAdhd(answers) : null;

  return (
    <Sheet
      title={kind === 'adhd' ? 'ADHD & behavior checklist' : 'Irritability check'}
      onClose={onClose}
      footer={
        <>
          {step > 0 && (
            <button className="btn" onClick={() => setStep(step - 1)}>
              ‹ Back
            </button>
          )}
          {!last ? (
            <button className="btn primary" onClick={() => (setStep(step + 1), document.querySelector('.sheet-body')?.scrollTo?.(0, 0))}>
              Next › <span className="tiny">({answeredHere}/{items.length})</span>
            </button>
          ) : (
            <button className="btn primary" disabled={busy || missing > 0} onClick={save}>
              {busy ? 'Saving…' : missing > 0 ? `${missing} left to answer` : 'Save'}
            </button>
          )}
        </>
      }
    >
      {step === 0 && (
        <>
          <p className="tiny" style={{ marginTop: 0 }}>
            {kind === 'adhd'
              ? 'Think about the last 6 months for a first checklist, or the time since the last one (for example since a dose change). Rate what is typical for him, on medicine if he takes it.'
              : 'Think about the past week.'}
          </p>
          <div className="field">
            <div className="label">Who is filling this in?</div>
            <Chips multi={false} options={settings.people.slice(0, 3)} value={rater ? [rater] : []} onChange={(v) => setRater(v[0] ?? '')} />
          </div>
        </>
      )}
      <div className="scale-head">
        <h3 style={{ margin: 0 }}>{sec.title}</h3>
        {sections.length > 1 && (
          <span className="tiny">
            Part {step + 1} of {sections.length}
          </span>
        )}
      </div>
      {sec.intro && <p className="tiny">{sec.intro}</p>}
      {items.map((it, i) => (
        <div key={it.id} className="q">
          <div className="q-t">
            <span className="q-n">{i + 1}.</span> {it.text}
          </div>
          <div className={`seg ${opts.length > 4 ? 'five' : ''}`} role="group" aria-label={it.text}>
            {opts.map((o, j) => {
              const v = isPerf ? j + 1 : j;
              return (
                <button type="button" key={o} className={answers[it.id] === v ? 'on' : ''} aria-pressed={answers[it.id] === v} onClick={() => setAnswers({ ...answers, [it.id]: v })}>
                  {o}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {last && preview && missing === 0 && (
        <div className="callout">
          Score <b>{preview.total}</b> of 54 · attention {preview.ia}/9 · hyperactivity {preview.hi}/9 · defiance {preview.od}/8 · worry & mood {preview.am}/7
        </div>
      )}
      {last && kind === 'irritability' && missing === 0 && (
        <div className="callout">
          Irritability score <b>{scoreIrritability(answers)}</b> of 12
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- Side effects

function SideFx({ entries }: { entries: Entry[] }) {
  const { openForm, settings } = useApp();
  const [days, setDays] = useState(14);
  const today = startOfDay(new Date());
  const from = addDays(today, -(days - 1));
  const fx = sideFxSummary(entries, from, today);
  const checks = entries.filter((e) => e.type === 'sidefx').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  // on- vs off-medicine days
  const cmp = useMemo(() => {
    const medDay = new Map<string, boolean>();
    for (const e of entries) if (e.type === 'medication') medDay.set(dayKey(e.occurred_at), (medDay.get(dayKey(e.occurred_at)) ?? false) || (e.data as MedicationData).taken);
    const inRange = checks.filter((e) => new Date(e.occurred_at) >= from);
    const on = inRange.filter((e) => medDay.get(dayKey(e.occurred_at)) === true);
    const off = inRange.filter((e) => medDay.get(dayKey(e.occurred_at)) === false || (!medDay.has(dayKey(e.occurred_at)) && medDay.size > 0 && [0, 6].includes(new Date(e.occurred_at).getDay())));
    const n = (list: Entry[]) => (list.length ? list.reduce((a, e) => a + Object.values((e.data as SideFxData).items ?? {}).filter((v) => v > 0).length, 0) / list.length : NaN);
    return { on: on.length, off: off.length, onN: n(on), offN: n(off) };
  }, [entries, checks, from]);
  return (
    <>
      <div className="spread" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <button className="btn primary" onClick={() => openForm({ type: 'sidefx' })}>
          + Side-effect check
        </button>
        <div className="tabs" style={{ margin: 0 }}>
          {[14, 30, 90].map((d) => (
            <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>
              {d} days
            </button>
          ))}
        </div>
      </div>
      {!settings.meds.length && <div className="callout">Add his medicines under Settings → Regular medications so one-tap logging and the “hours after dose” chart work.</div>}
      {fx.checks === 0 ? (
        <div className="card empty">
          <span className="e">🩺</span>A quick check takes 30 seconds: tap anything he had today and how bad it was. Do a few a week when a medicine or dose is new, then once a week.
        </div>
      ) : (
        <>
          <div className="card">
            <h3>
              What he had ({fx.checks} checks on {fx.days} days)
            </h3>
            {fx.rows.length === 0 ? (
              <p>Nothing reported. 👍</p>
            ) : (
              <HBars
                rows={fx.rows.map((r) => ({ label: r.item.label, value: r.days, extra: `usually ${SEVERITY[Math.round(r.avg)].toLowerCase()}` }))}
                max={fx.days}
                fmt={(v) => `${v} of ${fx.days} days`}
                tip={(r) => `${r.label}: ${r.value} of ${fx.days} checked days, ${r.extra}`}
              />
            )}
            {fx.wearOff.length > 0 && (
              <p style={{ marginBottom: 0 }}>
                Medicine seemed to wear off around <b>{medianTime(fx.wearOff)}</b> (middle of {fx.wearOff.length} notes).
              </p>
            )}
            {cmp.on >= 3 && cmp.off >= 2 && (
              <p className="tiny" style={{ marginBottom: 0 }}>
                On medicine days: {fmtNum(cmp.onN)} side effects per check ({cmp.on} checks). Off medicine: {fmtNum(cmp.offN)} ({cmp.off} checks). If the numbers are close, the “side effects” may be part of ADHD itself.
              </p>
            )}
          </div>
          {fx.rows.some((r) => r.item.tip) && (
            <div className="card">
              <h3>What helps</h3>
              <ul style={{ paddingLeft: 18, margin: 0 }}>
                {fx.rows
                  .filter((r) => r.item.tip)
                  .map((r) => (
                    <li key={r.item.id} className={r.item.level === 'call' ? 'warn-text' : ''}>
                      <b>{r.item.label}:</b> {r.item.tip}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </>
      )}
      <div className="card">
        <h3>Good to know</h3>
        <ul className="tiny" style={{ paddingLeft: 18, margin: 0 }}>
          <li>Most stimulant side effects (appetite, sleep, stomach aches) are mild, show up in the first weeks, and often ease. Many can be fixed by changing timing or dose, so tell the prescriber rather than stopping on your own.</li>
          <li>Never stop guanfacine or clonidine suddenly: blood pressure can rebound. Ask how to taper.</li>
          <li>Kids with ADHD often have sleep and appetite problems before any medicine. Checks on a few weekend or off-medicine days make the picture clearer.</li>
          <li>
            Sources: <A href="https://doi.org/10.1542/peds.2019-2528">AAP ADHD guideline</A>; Barkley Side Effects Rating Scale; medicine prescribing information.
          </li>
        </ul>
      </div>
      <h3>Recent checks</h3>
      {checks.slice(0, 12).map((e) => (
        <EntryRow key={e.id} e={e} showDay />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- Growth

function Growth({ entries }: { entries: Entry[] }) {
  const { settings, openForm } = useApp();
  const g = growthSummary(entries, settings);
  const ready = !!settings.childBirth && !!settings.childSex;
  const lh = g.latestH;
  const lw = g.latestW;
  const lb = [...g.points].reverse().find((p) => p.bmi);
  const years = (ageMonths(settings.childBirth, new Date()) ?? 84) / 12;
  const lim = bpScreen(settings.childSex, years);
  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <button className="btn primary" onClick={() => openForm({ type: 'growth' })}>
          + Height, weight or BP
        </button>
      </div>
      {!ready && (
        <div className="callout">
          To show percentiles, add his <b>birth month</b> and <b>boy/girl</b> in <a href="#settings">Settings</a> (About him). Only the month and year are kept.
        </div>
      )}
      {g.points.length === 0 ? (
        <div className="card empty">
          <span className="e">📏</span>
          Measure about every 3 months at home, or copy the numbers from his doctor’s visits. Stimulants can slow growth a little in some kids, so doctors track height and weight at every medication check.
        </div>
      ) : (
        <>
          <div className="stats">
            <div className="stat">
              <div className="v">{lh ? fmtH(lh.e.data.heightCm!, settings) : '–'}</div>
              <div className="l">Height · {fmtPctl(pctl(lh?.hZ))} percentile</div>
            </div>
            <div className="stat">
              <div className="v">{lw ? fmtW(lw.e.data.weightKg!, settings) : '–'}</div>
              <div className="l">Weight · {fmtPctl(pctl(lw?.wZ))} percentile</div>
            </div>
            <div className="stat">
              <div className="v">{lb?.bmi ? lb.bmi.toFixed(1) : '–'}</div>
              <div className="l">BMI · {fmtPctl(pctl(lb?.bmiZ))} percentile</div>
            </div>
            <div className="stat">
              <div className="v">{g.bp.length ? `${g.bp[g.bp.length - 1].e.data.sys}/${g.bp[g.bp.length - 1].e.data.dia}` : '–'}</div>
              <div className="l">Last BP · recheck at {lim[0]}/{lim[1]}+</div>
            </div>
          </div>
          {g.flags.length > 0 && (
            <div className="card">
              <h3>⚠️ Worth a look</h3>
              <ul className="flags">
                {g.flags.map((f, i) => (
                  <li key={i} className="watch">
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {ready && g.points.filter((p) => p.hZ != null || p.wZ != null).length >= 2 && (
            <div className="card">
              <h3>Percentiles over time</h3>
              <PctlChart points={g.points} />
              <p className="tiny" style={{ marginBottom: 0 }}>
                Kids usually stay near the same percentile line as they grow. A steady drop across two lines (for example from the 50th to below the 25th, then the 10th) is what doctors watch for.
              </p>
            </div>
          )}
          {(g.bp.length > 0 || g.hr.length > 0) && (
            <div className="card">
              <h3>Blood pressure & heart rate</h3>
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="n">BP</th>
                    <th className="n">Pulse</th>
                  </tr>
                </thead>
                <tbody>
                  {[...g.points]
                    .reverse()
                    .filter((p) => p.e.data.sys || p.e.data.hr)
                    .slice(0, 10)
                    .map((p) => {
                      const b = g.bp.find((x) => x.e.id === p.e.id);
                      const h = g.hr.find((x) => x.e.id === p.e.id);
                      return (
                        <tr key={p.e.id}>
                          <td>{dayKey(p.date)}</td>
                          <td className={`n ${b?.high ? 'warn-text' : ''}`}>{b ? `${p.e.data.sys}/${p.e.data.dia}${b.high ? ' ⚠️' : ''}` : '–'}</td>
                          <td className={`n ${h?.high ? 'warn-text' : ''}`}>{h ? `${p.e.data.hr}${h.high ? ' ⚠️' : ''}` : '–'}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
              <p className="tiny" style={{ marginBottom: 0 }}>
                ⚠️ = at or above the recheck level for his age ({lim[0]}/{lim[1]}, from the simplified table in the <A href="https://doi.org/10.1542/peds.2017-1904">AAP 2017 blood pressure guideline</A>) or a resting
                pulse above {HR_RANGE[1]}. One high home reading means little; a pattern is worth a doctor’s check with a proper child-size cuff. Stimulants can raise pulse and BP slightly; guanfacine and clonidine lower them.
              </p>
            </div>
          )}
        </>
      )}
      <div className="card">
        <h3>Good to know</h3>
        <ul className="tiny" style={{ paddingLeft: 18, margin: 0 }}>
          <li>
            In the long-term MTA study, children who took stimulants steadily for years ended up about 2.5 cm (1 inch) shorter on average than those who didn’t (<A href="https://pubmed.ncbi.nlm.nih.gov/28295312/">Swanson et al., 2017</A>). Most kids
            are not affected much, which is why doctors track each child.
          </li>
          <li>If appetite is low on medicine: a big breakfast before the dose, a substantial after-school snack, and a later dinner or bedtime snack.</li>
          <li>
            Percentiles use the <A href="https://www.cdc.gov/growthcharts/cdc-growth-charts.htm">CDC growth charts</A> for ages 2–20.
          </li>
        </ul>
      </div>
      <h3>Measurements</h3>
      {[...g.points].reverse().map((p) => (
        <EntryRow key={p.e.id} e={p.e} showDay />
      ))}
    </>
  );
}

/** Height and weight percentile over time: two series, direct labels at the end plus a legend. */
function PctlChart({ points }: { points: GrowthPoint[] }) {
  const W = 520;
  const H = 230;
  const pad = { l: 34, r: 104, t: 12, b: 26 };
  const ts = points.map((p) => p.date.getTime());
  const t0 = Math.min(...ts);
  const t1 = Math.max(t0 + 864e5, ...ts);
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const series = [
    { key: 'hZ' as const, name: 'Height', color: 'var(--series-1)' },
    { key: 'wZ' as const, name: 'Weight', color: 'var(--series-2)' },
  ].map((s) => ({ ...s, pts: points.filter((p) => p[s.key] != null).map((p) => ({ p, v: pctl(p[s.key])!, x: x(p.date.getTime()) })) }));
  // End labels: nudge apart so they never overlap.
  const ends = series.filter((s) => s.pts.length).map((s) => ({ s, ly: y(s.pts[s.pts.length - 1].v) })).sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < ends.length; i++) if (ends[i].ly - ends[i - 1].ly < 18) ends[i].ly = ends[i - 1].ly + 18;
  return (
    <>
      <div className="legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="linechart big" role="img" aria-label="Height and weight percentiles over time">
        {[5, 25, 50, 75, 95].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="ax">
              {v}
            </text>
          </g>
        ))}
        {series.map((s) => (
          <g key={s.name}>
            {s.pts.length > 1 && <polyline points={s.pts.map((q) => `${q.x},${y(q.v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />}
            {s.pts.map((q) => (
              <g key={q.p.e.id} {...tipProps(`${dayKey(q.p.date)}: ${s.name.toLowerCase()} ${fmtPctl(q.v)} percentile`)}>
                <circle cx={q.x} cy={y(q.v)} r={12} fill="transparent" />
                <circle cx={q.x} cy={y(q.v)} r={4.5} fill={s.color} stroke="var(--card)" strokeWidth={2} />
              </g>
            ))}
          </g>
        ))}
        {ends.map(({ s, ly }) => (
          <text key={s.name} x={s.pts[s.pts.length - 1].x + 10} y={ly + 5} className="lbl">
            {s.name} {fmtPctl(s.pts[s.pts.length - 1].v)}
          </text>
        ))}
        <text x={pad.l} y={H - 6} className="ax">
          {dayKey(new Date(t0))}
        </text>
        <text x={W - pad.r} y={H - 6} textAnchor="end" className="ax">
          {dayKey(new Date(t1))}
        </text>
      </svg>
    </>
  );
}

// ---------------------------------------------------------------- Visits & questions

function Visits({ entries }: { entries: Entry[] }) {
  const { openForm, store, bump } = useApp();
  const qs = entries.filter((e) => e.type === 'question').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)) as Entry<QuestionData>[];
  const open = qs.filter((q) => !q.data.asked);
  const asked = qs.filter((q) => q.data.asked);
  const visits = entries.filter((e) => e.type === 'visit').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)) as Entry<VisitData>[];
  const changes = visits.filter((v) => v.data.medChange);

  async function markAsked(q: Entry<QuestionData>) {
    const answer = prompt('What did the doctor say? (optional)') ?? undefined;
    await store.saveEntry({ ...q, data: { ...q.data, asked: dayKey(new Date()), answer: answer || undefined } });
    bump();
  }

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h3>Questions for the next visit</h3>
          <button className="btn small primary" onClick={() => openForm({ type: 'question' })}>
            + Add
          </button>
        </div>
        {open.length === 0 ? (
          <p className="muted">
            Write questions down the moment you think of them. Ideas: “Could the afternoon meltdowns be the medicine wearing off?”, “Should we check his iron?”, “Would a therapist for parent training help?”, “Can we get the teacher
            form?”
          </p>
        ) : (
          <ul className="qlist">
            {open.map((q) => (
              <li key={q.id}>
                <span className="q-text" onClick={() => openForm({ type: 'question', entry: q })}>
                  {q.data.text}
                  {q.data.for && <span className="tiny"> · {q.data.for}</span>}
                </span>
                <button className="btn small" onClick={() => markAsked(q)}>
                  ✓ Asked
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="tiny" style={{ marginBottom: 0 }}>Open questions are printed on the Report.</p>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Visits</h3>
          <button className="btn small primary" onClick={() => openForm({ type: 'visit' })}>
            + Log a visit
          </button>
        </div>
        {visits.length === 0 ? <p className="muted">Log each appointment: who you saw, any medication change, and what was decided. It builds a timeline the next doctor can read in a minute.</p> : visits.map((v) => <EntryRow key={v.id} e={v} showDay />)}
      </div>

      {changes.length > 0 && (
        <div className="card">
          <h3>Medication timeline</h3>
          <ul className="timeline">
            {changes.map((v) => (
              <li key={v.id}>
                <b>{fmtDay(dayKey(v.occurred_at), { month: 'short', day: 'numeric', year: 'numeric' })}</b> · {v.data.medChange}
                {v.data.provider && <span className="tiny"> ({v.data.provider})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {asked.length > 0 && (
        <details className="card">
          <summary>
            <b>Answered questions ({asked.length})</b>
          </summary>
          {asked.map((q) => (
            <EntryRow key={q.id} e={q} />
          ))}
        </details>
      )}
    </>
  );
}
