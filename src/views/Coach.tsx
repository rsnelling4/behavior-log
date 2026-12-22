import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, startOfDay } from '../lib/dates';
import { behaviorInsights } from '../lib/analysis';
import { coachSummary, LESSONS, MASTERY, SESSION_PROMPTS, type Lesson } from '../lib/coach';
import { softBell } from '../lib/kid';
import type { CoachCounts, CoachData, Entry } from '../lib/types';
import { Field, Scale, Sheet } from '../components/ui';
import { EntryRow } from './Forms';

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

const COUNTERS: { k: keyof CoachCounts; ic: string; label: string; good: boolean }[] = [
  { k: 'praise', ic: '👏', label: 'Labeled praise', good: true },
  { k: 'reflect', ic: '🔁', label: 'Reflect', good: true },
  { k: 'describe', ic: '🗣️', label: 'Describe', good: true },
  { k: 'question', ic: '❓', label: 'Question', good: false },
  { k: 'command', ic: '👉', label: 'Command', good: false },
  { k: 'criticism', ic: '🚫', label: 'Criticism', good: false },
];

/** Guided parent training: an 8-step program, a special-time coach, a praise tally and a Plan B worksheet. */
export function Coach() {
  const { childName, settings, saveSettings } = useApp();
  const [range] = useState(() => ({ from: addDays(startOfDay(new Date()), -120).toISOString(), to: addDays(startOfDay(new Date()), 1).toISOString() }));
  const { entries } = useEntries(range.from, range.to);
  const [session, setSession] = useState(false);
  const [planb, setPlanb] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const done = new Set(settings.coachDone ?? []);
  const current = LESSONS.find((l) => !done.has(l.id)) ?? LESSONS[LESSONS.length - 1];
  const sum = useMemo(() => coachSummary(entries ?? []), [entries]);
  const triggers = useMemo(() => behaviorInsights((entries ?? []).filter((e) => new Date(e.occurred_at) >= addDays(new Date(), -30))).triggers.slice(0, 3), [entries]);
  const toggleDone = (id: string) => {
    const s = new Set(done);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    saveSettings({ ...settings, coachDone: LESSONS.map((l) => l.id).filter((x) => s.has(x)) });
  };
  const nm = (t: string) => t.replace(/\{name\}/g, childName === 'him' ? 'Sam' : childName);

  return (
    <>
      <h1>Parent coach</h1>
      <p className="muted">
        Step-by-step parent training, built from the programs with the strongest research for ADHD and defiance. One step a week. The AAP recommends parent training for every child with ADHD this age, alongside any medicine.
      </p>

      <div className="coach-hero card">
        <div>
          <div className="tiny">This week</div>
          <h2 style={{ margin: '2px 0 6px' }}>
            {current.emoji} Step {current.week}: {current.title}
          </h2>
          <p style={{ margin: 0 }}>{current.goal}</p>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn primary" onClick={() => setSession(true)}>
            ▶ Start special time
          </button>
          <button className="btn" onClick={() => setOpen(current.id)}>
            Read step {current.week}
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="v">{sum.specialDays}/14</div>
          <div className="l">Days with special time (last 2 weeks) · aim for 10+</div>
        </div>
        <div className="stat">
          <div className="v">{sum.specialStreak}</div>
          <div className="l">Day streak</div>
        </div>
        <div className="stat">
          <div className="v">{sum.praiseRatio == null ? '–' : sum.praiseRatio === Infinity ? 'all ✓' : `${sum.praiseRatio.toFixed(1)} : 1`}</div>
          <div className="l">Praise to corrections, last 7 days · aim for 3 : 1 or more</div>
        </div>
        <div className="stat">
          <div className="v">
            {done.size}/{LESSONS.length}
          </div>
          <div className="l">Steps done</div>
        </div>
      </div>

      <PraiseTally today={sum.todayTally} />

      <div className="card">
        <h3>The 8 steps</h3>
        <p className="tiny">Each step builds on the one before. Keep doing special time and praise all the way through. Tap a step to read it.</p>
        <div className="lessons">
          {LESSONS.map((l) => (
            <LessonCard key={l.id} l={l} done={done.has(l.id)} current={l.id === current.id} open={open === l.id} onOpen={() => setOpen(open === l.id ? null : l.id)} onDone={() => toggleDone(l.id)} nm={nm} triggers={l.id === 'plan' ? triggers.map((t) => t.tag) : undefined} onSession={() => setSession(true)} onPlanB={() => setPlanb(true)} />
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>🤝 Plan B worksheet</h3>
          <button className="btn small" onClick={() => setPlanb(true)}>
            + New
          </button>
        </div>
        <p className="tiny">Solve a recurring problem together at a calm time (step 8). Write down what you agreed and check back in a week.</p>
        {sum.planbs.length === 0 ? <p className="muted">No Plan B talks yet.</p> : sum.planbs.slice(0, 5).map((e) => <PlanBRow key={e.id} e={e} />)}
      </div>

      {sum.sessions.length > 0 && (
        <div className="card">
          <h3>Recent special time</h3>
          {sum.sessions.slice(0, 7).map((e) => (
            <EntryRow key={e.id} e={e} showDay />
          ))}
        </div>
      )}

      <div className="card">
        <h3>When to get extra help</h3>
        <ul className="tiny" style={{ paddingLeft: 18, margin: 0 }}>
          <li>These steps follow programs that are normally coached by a therapist. If things aren’t improving after 6–8 weeks, or time-outs turn into battles, ask his doctor for a referral to a PCIT or behavioral parent training therapist. Many work online.</li>
          <li>If anyone is getting hurt, or he talks about hurting himself, call his doctor the same day. In a crisis in the US, call or text 988.</li>
          <li>
            Sources: <A href="https://www.pcit.org/">PCIT International</A> · Barkley, <i>Defiant Children</i> · Kazdin, <i>The Kazdin Method</i> · <A href="https://www.incredibleyears.com/">Incredible Years</A> · Greene,{' '}
            <A href="https://livesinthebalance.org/">Lives in the Balance</A> · <A href="https://www.cdc.gov/adhd/treatment/behavior-therapy.html">CDC: behavior therapy for young children with ADHD</A> ·{' '}
            <A href="https://doi.org/10.1542/peds.2018-3112">AAP: Effective discipline (2018)</A>.
          </li>
        </ul>
      </div>

      {session && <SpecialTime onClose={() => setSession(false)} />}
      {planb && <PlanBSheet onClose={() => setPlanb(false)} triggers={triggers.map((t) => t.tag)} />}
    </>
  );
}

function LessonCard({
  l,
  done,
  current,
  open,
  onOpen,
  onDone,
  nm,
  triggers,
  onSession,
  onPlanB,
}: {
  l: Lesson;
  done: boolean;
  current: boolean;
  open: boolean;
  onOpen: () => void;
  onDone: () => void;
  nm: (t: string) => string;
  triggers?: string[];
  onSession: () => void;
  onPlanB: () => void;
}) {
  return (
    <div className={`lesson ${done ? 'done' : ''} ${current ? 'current' : ''} ${open ? 'open' : ''}`}>
      <button className="lesson-head" onClick={onOpen} aria-expanded={open}>
        <span className="lesson-ic">{done ? '✓' : l.emoji}</span>
        <span className="lesson-t">
          <span className="tiny">Step {l.week}</span>
          <b>{l.title}</b>
        </span>
        {current && <span className="badge">this week</span>}
        <span className="go">{open ? '▾' : '›'}</span>
      </button>
      {open && (
        <div className="lesson-body">
          <p>
            <b>Goal:</b> {l.goal}
          </p>
          <h4>Why it works</h4>
          <p>{l.why}</p>
          <h4>How to do it</h4>
          <ol>
            {l.how.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
          <h4>What to say</h4>
          <div className="saythis">
            {l.say.map((s, i) => (
              <div key={i} className="say-row">
                <div className="say-do">
                  <span className="tiny">Try</span>
                  {nm(s.do)}
                </div>
                <div className="say-not">
                  <span className="tiny">Instead of</span>
                  {nm(s.not)}
                </div>
              </div>
            ))}
          </div>
          {triggers && triggers.length > 0 && (
            <div className="callout">
              His most common triggers in the last 30 days: <b>{triggers.join(', ')}</b>. Start with the first one.
            </div>
          )}
          <h4>Practice this week</h4>
          <p>{l.practice}</p>
          {l.watch.length > 0 && (
            <>
              <h4>Watch out for</h4>
              <ul>
                {l.watch.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </>
          )}
          <p className="tiny">Based on: {l.source}</p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            {l.id === 'special' && (
              <button className="btn primary small" onClick={onSession}>
                ▶ Start special time
              </button>
            )}
            {l.id === 'planb' && (
              <button className="btn primary small" onClick={onPlanB}>
                Open the Plan B worksheet
              </button>
            )}
            {l.id === 'whenthen' && (
              <a className="btn small" href="#rewards">
                Open the star chart
              </a>
            )}
            {l.id === 'ignore' && (
              <a className="btn small" href="#insights">
                See how we respond
              </a>
            )}
            <button className={`btn small ${done ? '' : 'primary'}`} onClick={onDone}>
              {done ? 'Mark as not done' : '✓ We’ve practiced this'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Praise tally (one entry per day)

function PraiseTally({ today }: { today?: Entry<CoachData> }) {
  const { store, bump } = useApp();
  const [c, setC] = useState<CoachCounts>(today?.data.counts ?? {});
  const idRef = useRef<string | undefined>(today?.id);
  useEffect(() => {
    if (today) {
      idRef.current = today.id;
      setC(today.data.counts ?? {});
    }
  }, [today?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const timer = useRef<number>();
  function add(k: keyof CoachCounts, n: number) {
    const nc = { ...c, [k]: Math.max(0, (c[k] ?? 0) + n) };
    setC(nc);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const saved = await store.saveEntry({ id: idRef.current, type: 'coach', occurred_at: today?.occurred_at ?? new Date().toISOString(), data: { kind: 'tally', counts: nc } });
      idRef.current = saved.id;
      bump();
    }, 700);
  }
  const praise = c.praise ?? 0;
  const corr = (c.command ?? 0) + (c.criticism ?? 0);
  return (
    <div className="card">
      <div className="card-head">
        <h3>👏 Today’s praise tally</h3>
        <span className={`badge ${praise >= corr * 3 && praise > 0 ? 'good' : ''}`}>
          {praise} : {corr}
        </span>
      </div>
      <p className="tiny" style={{ marginTop: 0 }}>Tap every time you praise something specific, and every time you give an order or correct him. Just a few days of counting changes how you talk (step 2).</p>
      <div className="tally">
        <TallyBtn ic="👏" label="Praise" v={praise} onAdd={() => add('praise', 1)} onSub={() => add('praise', -1)} good />
        <TallyBtn ic="👉" label="Order / instruction" v={c.command ?? 0} onAdd={() => add('command', 1)} onSub={() => add('command', -1)} />
        <TallyBtn ic="🚫" label="Correction / “no”" v={c.criticism ?? 0} onAdd={() => add('criticism', 1)} onSub={() => add('criticism', -1)} />
      </div>
    </div>
  );
}

function TallyBtn({ ic, label, v, onAdd, onSub, good }: { ic: string; label: string; v: number; onAdd: () => void; onSub: () => void; good?: boolean }) {
  return (
    <div className={`tally-btn ${good ? 'good' : ''}`}>
      <button className="tally-main" onClick={onAdd} aria-label={`Add ${label}`}>
        <span className="e">{ic}</span>
        <b>{v}</b>
        <span className="tiny">{label}</span>
      </button>
      <button className="tally-sub" onClick={onSub} aria-label={`Remove one ${label}`} disabled={v === 0}>
        −
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Guided special-time session

function SpecialTime({ onClose }: { onClose: () => void }) {
  const { store, bump, childName } = useApp();
  const [phase, setPhase] = useState<'setup' | 'play' | 'done'>('setup');
  const [mins, setMins] = useState(10);
  const [left, setLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [counts, setCounts] = useState<CoachCounts>({});
  const [tip, setTip] = useState(0);
  const [enjoyed, setEnjoyed] = useState<number>();
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(0);
  const name = childName === 'him' ? 'him' : childName;

  useEffect(() => {
    if (phase !== 'play' || paused) return;
    const t = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          softBell();
          setPhase('done');
          return 0;
        }
        if (l === 121) softBell();
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, paused]);
  useEffect(() => {
    if (phase !== 'play' || paused) return;
    const t = setInterval(() => setTip((i) => (i + 1) % SESSION_PROMPTS.length), 40000);
    return () => clearInterval(t);
  }, [phase, paused]);

  const playedMin = Math.max(1, Math.round((mins * 60 - left) / 60));
  const good = (counts.praise ?? 0) + (counts.reflect ?? 0) + (counts.describe ?? 0);
  const avoid = (counts.question ?? 0) + (counts.command ?? 0) + (counts.criticism ?? 0);
  const counted = good + avoid > 0;
  // PCIT mastery is set for 5 minutes; scale to the session length.
  const scale = playedMin / 5;

  async function save() {
    setBusy(true);
    await store.saveEntry({ type: 'coach', occurred_at: new Date(started.current || Date.now()).toISOString(), data: { kind: 'special', minutes: playedMin, counts: counted ? counts : undefined, enjoyed, notes: notes || undefined } });
    bump();
    setBusy(false);
    onClose();
  }

  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const p = SESSION_PROMPTS[tip];

  return (
    <Sheet
      title="🧸 Special time"
      onClose={() => (phase === 'play' && !confirm('Stop special time without saving?') ? null : onClose())}
      footer={
        phase === 'setup' ? (
          <button
            className="btn primary"
            onClick={() => {
              started.current = Date.now();
              setLeft(mins * 60);
              setPhase('play');
            }}
          >
            ▶ Start {mins}-minute timer
          </button>
        ) : phase === 'play' ? (
          <>
            <button className="btn" onClick={() => setPaused(!paused)}>
              {paused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button className="btn primary" onClick={() => setPhase('done')}>
              Finish
            </button>
          </>
        ) : (
          <button className="btn primary" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save session'}
          </button>
        )
      }
    >
      {phase === 'setup' && (
        <>
          <Field label="How long?">
            <div className="chips">
              {[5, 10, 15].map((m) => (
                <button key={m} type="button" className={`chip ${mins === m ? 'on' : ''}`} onClick={() => setMins(m)}>
                  {m} minutes
                </button>
              ))}
            </div>
          </Field>
          <h4>Before you start</h4>
          <ul className="prep">
            <li>📵 Phone on silent and out of reach (keep this screen open, face up).</li>
            <li>🧱 Put out 2–3 building or drawing toys. No screens, no board games with rules.</li>
            <li>💬 Tell {name}: “It’s special time! You get to choose what we play.”</li>
            <li>👀 Follow his lead. Your job is to watch, copy, describe and praise.</li>
          </ul>
          <div className="pride">
            <div>
              <b>P</b>raise: “You’re building so carefully.”
            </div>
            <div>
              <b>R</b>eflect: He says “It’s a rocket.” You: “It’s a rocket!”
            </div>
            <div>
              <b>I</b>mitate: do what he does.
            </div>
            <div>
              <b>D</b>escribe: “You’re putting the blue one on top.”
            </div>
            <div>
              <b>E</b>njoy: smile, laugh, be into it.
            </div>
            <div className="avoid">
              <b>Avoid</b> questions, commands and criticism.
            </div>
          </div>
        </>
      )}

      {phase === 'play' && (
        <>
          <div className={`timer ${paused ? 'paused' : ''}`} aria-live="off">
            {mm}
          </div>
          <div className="prompt-card" key={tip}>
            <span className="badge">{p.k}</span>
            <p>{p.t}</p>
            <button className="btn small ghost" onClick={() => setTip((tip + 1) % SESSION_PROMPTS.length)}>
              Next tip ›
            </button>
          </div>
          <p className="tiny" style={{ textAlign: 'center' }}>
            Optional: tap to count what you say. If counting gets in the way of playing, just play.
          </p>
          <div className="counters">
            {COUNTERS.map((x) => (
              <button key={x.k} className={`counter ${x.good ? 'good' : 'avoid'}`} onClick={() => setCounts((c) => ({ ...c, [x.k]: (c[x.k] ?? 0) + 1 }))}>
                <span className="e">{x.ic}</span>
                <b>{counts[x.k] ?? 0}</b>
                <span className="tiny">{x.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {phase === 'done' && (
        <>
          <div className="big-done">🎉 {playedMin} minute{playedMin === 1 ? '' : 's'} of special time</div>
          {counted && (
            <div className="card" style={{ boxShadow: 'none' }}>
              <h4 style={{ marginTop: 0 }}>How you did</h4>
              <table className="data">
                <tbody>
                  {(['praise', 'reflect', 'describe'] as const).map((k) => {
                    const target = Math.round(MASTERY[k] * scale);
                    return (
                      <tr key={k}>
                        <td>{COUNTERS.find((x) => x.k === k)!.label}</td>
                        <td className="n">
                          {counts[k] ?? 0} {(counts[k] ?? 0) >= target ? '✓' : <span className="tiny">(goal {target})</span>}
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td>Questions + commands + criticism</td>
                    <td className="n">
                      {avoid} {avoid <= Math.round(MASTERY.avoidMax * scale) ? '✓' : <span className="tiny">(goal {Math.round(MASTERY.avoidMax * scale)} or fewer)</span>}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="tiny" style={{ marginBottom: 0 }}>
                {avoid > good
                  ? 'Lots of questions or commands is the most common pattern at first. Next time, try turning each question into a description: “What are you making?” → “You’re making something with wheels.”'
                  : good >= 10 * scale
                    ? 'That’s PCIT-level coaching. Brilliant.'
                    : 'Good start. Try to add a few more descriptions and labeled praises next time.'}{' '}
                Goals are the PCIT standard for a coached session (per 5 minutes: 10 praises, 10 reflections, 10 descriptions, 3 or fewer questions/commands/criticisms). Most parents take weeks to get there.
              </p>
            </div>
          )}
          <Field label={`How did ${name} seem?`}>
            <Scale value={enjoyed} onChange={setEnjoyed} labels={{ 1: 'Didn’t want to', 2: 'So-so', 3: 'Okay', 4: 'Enjoyed it', 5: 'Loved it' }} />
          </Field>
          <Field label="Notes (optional)">
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did he choose? Anything that stood out?" />
          </Field>
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- Plan B worksheet

function PlanBSheet({ onClose, triggers, entry }: { onClose: () => void; triggers: string[]; entry?: Entry<CoachData> }) {
  const { store, bump, childName } = useApp();
  const [d, setD] = useState<CoachData>(entry?.data ?? { kind: 'planb', checkBack: dayKey(addDays(new Date(), 7)) });
  const set = (p: Partial<CoachData>) => setD({ ...d, ...p });
  const name = childName === 'him' ? 'him' : childName;
  async function save() {
    await store.saveEntry({ id: entry?.id, type: 'coach', occurred_at: entry?.occurred_at ?? new Date().toISOString(), data: d });
    bump();
    onClose();
  }
  return (
    <Sheet
      title="🤝 Plan B"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!d.problem?.trim()} onClick={save}>
            Save
          </button>
        </>
      }
    >
      <Field label="1. The problem" hint="One specific, recurring problem. Not “behavior”, but “getting dressed for school” or “stopping iPad time”.">
        {triggers.length > 0 && (
          <div className="chips" style={{ marginBottom: 8 }}>
            {triggers.map((t) => (
              <button key={t} type="button" className={`chip ${d.problem === t ? 'on' : ''}`} onClick={() => set({ problem: t })}>
                {t}
              </button>
            ))}
          </div>
        )}
        <input type="text" value={d.problem ?? ''} onChange={(e) => set({ problem: e.target.value })} placeholder="e.g. Turning off the iPad" />
      </Field>
      <Field label={`2. Empathy: ${name}’s concern`} hint={`At a calm time: “I’ve noticed that ${d.problem?.toLowerCase() || '…'} has been hard. What’s up?” Then listen and dig: “How so?”, “What else?” No solutions yet.`}>
        <textarea value={d.hisConcern ?? ''} onChange={(e) => set({ hisConcern: e.target.value })} placeholder="What he said, in his words" />
      </Field>
      <Field label="3. Your concern" hint="“My concern is…” Keep it about why it matters, not about the rule.">
        <textarea value={d.ourConcern ?? ''} onChange={(e) => set({ ourConcern: e.target.value })} placeholder="e.g. My concern is that we’re late and you miss recess" />
      </Field>
      <Field label="4. Invitation: ideas" hint="“I wonder if there’s a way you can … and I can … Do you have any ideas?” Let him go first. Write down every idea.">
        <textarea value={d.ideas ?? ''} onChange={(e) => set({ ideas: e.target.value })} />
      </Field>
      <Field label="The plan we agreed on" hint="It has to be realistic and work for both of you. If it doesn’t work, that’s fine: go back to step 1.">
        <textarea value={d.plan ?? ''} onChange={(e) => set({ plan: e.target.value })} />
      </Field>
      <Field label="Check back on">
        <input type="date" value={d.checkBack ?? ''} onChange={(e) => set({ checkBack: e.target.value || undefined })} style={{ maxWidth: 200 }} />
      </Field>
    </Sheet>
  );
}

function PlanBRow({ e }: { e: Entry<CoachData> }) {
  const [open, setOpen] = useState(false);
  const due = e.data.checkBack && e.data.checkBack <= dayKey(new Date());
  return (
    <>
      <div className="entry" onClick={() => setOpen(true)}>
        <div className="dot">🤝</div>
        <div className="main">
          <div className="t">{e.data.problem}</div>
          <div className="s">{e.data.plan || 'No plan yet'}</div>
        </div>
        <div className="when">{due ? <span className="badge warn">check back</span> : dayKey(e.occurred_at).slice(5)}</div>
      </div>
      {open && <PlanBSheet entry={e} triggers={[]} onClose={() => setOpen(false)} />}
    </>
  );
}
