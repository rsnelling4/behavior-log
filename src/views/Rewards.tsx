import { useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, fmtTime } from '../lib/dates';
import { starLedger } from '../lib/stars';
import type { Reward } from '../lib/types';
import { Field } from '../components/ui';

const FAR_PAST = new Date(2000, 0, 1).toISOString();

export function Rewards() {
  const { store, bump, settings, saveSettings, childName } = useApp();
  const farFuture = useMemo(() => addDays(new Date(), 2).toISOString(), []);
  const { entries } = useEntries(FAR_PAST, farFuture);
  const ledger = useMemo(() => starLedger(entries ?? []), [entries]);
  const [reason, setReason] = useState('');
  const [flash, setFlash] = useState('');
  const [editing, setEditing] = useState(false);
  const [rewards, setRewards] = useState<Reward[]>(settings.rewards);
  const [goals, setGoals] = useState(settings.starGoals.join(', '));

  const note = (m: string) => {
    setFlash(m);
    setTimeout(() => setFlash(''), 2500);
  };

  async function award(r: string, amount = 1) {
    await store.saveEntry({ type: 'star', occurred_at: new Date().toISOString(), data: { amount, reason: r || 'Great job' } });
    bump();
    setReason('');
    note(`+${amount} ⭐ ${r}`);
  }

  async function redeem(r: Reward) {
    if (!confirm(`Cash in ${r.cost} stars for “${r.name}”?`)) return;
    await store.saveEntry({ type: 'star', occurred_at: new Date().toISOString(), data: { amount: -r.cost, reason: `${r.emoji} ${r.name}` } });
    bump();
    note(`Enjoy: ${r.name}!`);
  }

  async function undo(id: string) {
    const e = entries?.find((x) => x.id === id);
    if (!e || e.type !== 'star' || !confirm('Remove this star entry?')) return;
    await store.deleteEntry(id);
    bump();
  }

  return (
    <>
      <div className="spread">
        <h1>Star chart</h1>
        {flash && <span className="badge">{flash}</span>}
      </div>
      <p className="muted" style={{ marginTop: -4, marginBottom: 18 }}>Reward effort right away, then cash stars in for treats.</p>

      <div className="stats">
        <div className="stat">
          <div className="v">⭐ {ledger.balance}</div>
          <div className="l">{childName}’s stars to spend</div>
        </div>
        <div className="stat">
          <div className="v">{ledger.earned}</div>
          <div className="l">Earned all time</div>
        </div>
      </div>

      <div className="card">
        <h2>Give a star</h2>
        <p className="tiny">Give it right away, and say exactly what he did: “You turned off the tablet the first time. That earned a star!”</p>
        <div className="chips" style={{ marginBottom: 10 }}>
          {settings.starGoals.map((g) => (
            <button key={g} className="chip" onClick={() => award(g)}>
              + ⭐ {g}
            </button>
          ))}
        </div>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input type="text" placeholder="Something else he did…" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="btn primary" disabled={!reason.trim()} onClick={() => award(reason.trim())}>
            + ⭐
          </button>
        </div>
      </div>

      <div className="card">
        <div className="spread">
          <h2>Rewards</h2>
          <button className="btn small" onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        </div>
        {!editing ? (
          [...settings.rewards]
            .sort((a, b) => a.cost - b.cost)
            .map((r) => (
              <div key={r.name} className="entry" style={{ cursor: 'default', alignItems: 'center' }}>
                <div className="dot">{r.emoji}</div>
                <div className="main">
                  <div className="t">{r.name}</div>
                  <div className="s">{r.cost} stars</div>
                </div>
                <button className="btn small" disabled={ledger.balance < r.cost} onClick={() => redeem(r)}>
                  Cash in
                </button>
              </div>
            ))
        ) : (
          <>
            <p className="tiny">
              Mix small rewards (reachable in a day or two), medium ones, and a few big ones. Kids with ADHD get bored of the same reward, so rotate them now and then.
              Privileges and time together often work better than toys.
            </p>
            {rewards.map((r, i) => (
              <div key={i} className="row" style={{ flexWrap: 'nowrap', marginBottom: 6 }}>
                <input type="text" value={r.emoji} onChange={(e) => setRewards(rewards.map((x, j) => (j === i ? { ...x, emoji: e.target.value } : x)))} style={{ width: 56, flex: 'none' }} />
                <input type="text" value={r.name} onChange={(e) => setRewards(rewards.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <input type="number" value={r.cost} min={1} onChange={(e) => setRewards(rewards.map((x, j) => (j === i ? { ...x, cost: Number(e.target.value) || 1 } : x)))} style={{ width: 76, flex: 'none' }} />
                <button className="btn small ghost" onClick={() => setRewards(rewards.filter((_, j) => j !== i))} aria-label="Remove">
                  ✕
                </button>
              </div>
            ))}
            <button className="btn small" onClick={() => setRewards([...rewards, { emoji: '🎁', name: '', cost: 5 }])}>
              + Add reward
            </button>
            <Field label="Quick star buttons (comma-separated)">
              <input type="text" value={goals} onChange={(e) => setGoals(e.target.value)} />
            </Field>
            <button
              className="btn primary"
              onClick={async () => {
                await saveSettings({ ...settings, rewards: rewards.filter((r) => r.name.trim()), starGoals: goals.split(',').map((g) => g.trim()).filter(Boolean) });
                setEditing(false);
                note('Saved ✓');
              }}
            >
              Save rewards
            </button>
          </>
        )}
      </div>

      <div className="card">
        <h2>History</h2>
        {ledger.items.length === 0 && <p className="muted">No stars yet.</p>}
        {ledger.items.slice(0, 40).map((i) => (
          <div key={i.id + i.when} className="entry" style={{ cursor: 'default' }} onDoubleClick={() => undo(i.id)}>
            <div className={`dot ${i.amount > 0 ? 'win' : ''}`}>{i.amount > 0 ? '⭐' : '🎁'}</div>
            <div className="main">
              <div className="t">
                {i.amount > 0 ? `+${i.amount}` : i.amount} · {i.reason}
              </div>
            </div>
            <div className="when">
              {new Date(i.when).toLocaleDateString([], { month: 'short', day: 'numeric' })} {fmtTime(i.when)}
            </div>
          </div>
        ))}
        <p className="tiny">Double-tap a star you gave by mistake to remove it. Stars from wins and from Kid mode are removed by editing that entry.</p>
      </div>

      <div className="callout">
        <b>Tips that make star charts work:</b> give stars immediately, be specific about why, keep the first reward within easy reach so he wins early, and keep the
        chart positive. Many families handle misbehavior separately rather than taking stars away, so one rough moment doesn’t wipe out his progress.
      </div>
    </>
  );
}
