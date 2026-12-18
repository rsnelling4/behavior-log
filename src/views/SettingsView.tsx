import { useEffect, useState } from 'react';
import { useApp } from '../lib/context';
import { CATEGORY_LABELS, DEFAULT_TAGS, type TagCategory } from '../lib/taxonomy';
import type { Entry, FamilyInfo, Settings } from '../lib/types';
import { makeSampleData } from '../lib/sample';
import { Field } from '../components/ui';

export function SettingsView() {
  const { settings, saveSettings, store, bump } = useApp();
  const [s, setS] = useState<Settings>(settings);
  const [msg, setMsg] = useState('');
  const [fam, setFam] = useState<FamilyInfo | null>(null);
  useEffect(() => setS(settings), [settings]);
  useEffect(() => {
    store.family?.().then(setFam).catch(() => {});
  }, [store]);

  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  async function save() {
    await saveSettings(s);
    flash('Saved ✓');
  }

  async function exportJson() {
    const all = await store.listEntries(new Date(2000, 0, 1).toISOString(), new Date(2100, 0, 1).toISOString());
    download(`behavior-log-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), settings, entries: all }, null, 2), 'application/json');
  }

  async function exportCsv() {
    const all = await store.listEntries(new Date(2000, 0, 1).toISOString(), new Date(2100, 0, 1).toISOString());
    const rows = [['date', 'time', 'type', 'kind', 'behaviors_or_tags', 'intensity', 'triggers', 'responses', 'calming', 'worked', 'notes', 'raw_json']];
    for (const e of [...all].reverse()) {
      const d = e.data ?? {};
      const t = new Date(e.occurred_at);
      rows.push([
        t.toLocaleDateString('en-CA'),
        t.toTimeString().slice(0, 5),
        e.type,
        d.kind ?? d.meal ?? d.part ?? '',
        (d.behaviors ?? d.tags ?? []).join('; '),
        d.intensity ?? '',
        (d.triggers ?? []).join('; '),
        (d.responses ?? []).join('; '),
        (d.calming ?? []).join('; '),
        d.worked ?? '',
        d.notes ?? d.text ?? '',
        JSON.stringify(d),
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    download(`behavior-log-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
  }

  async function importJson(file?: File) {
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      const list = (j.entries ?? []) as Entry[];
      if (!confirm(`Import ${list.length} entries? Entries with the same ID will be overwritten.`)) return;
      await store.saveMany(list.map(({ id, type, occurred_at, data }) => ({ id, type, occurred_at, data })));
      bump();
      flash(`Imported ${list.length} entries ✓`);
    } catch (e: any) {
      alert(`Import failed: ${e.message ?? e}`);
    }
  }

  async function loadSample() {
    if (!confirm('Add about 70 days of made-up SAMPLE data so you can explore the Insights page? You can remove it all with one tap later.')) return;
    await store.saveMany(makeSampleData(70));
    bump();
    flash('Sample data added. Check out Insights.');
  }

  async function removeSample() {
    const n = await store.deleteSample();
    bump();
    flash(`Removed ${n} sample entries ✓`);
  }

  return (
    <>
      <div className="spread">
        <h1>Settings</h1>
        {msg && <span className="badge">{msg}</span>}
      </div>
      <p className="muted" style={{ marginTop: -4, marginBottom: 18 }}>Meds, tags, family sharing, Kid mode and backups.</p>

      <div className="card">
        <h2>About him</h2>
        <Field label="Child’s first name or nickname">
          <input type="text" value={s.childName} onChange={(e) => setS({ ...s, childName: e.target.value })} />
        </Field>
        <Field label="Sleep target (hours)" hint="The American Academy of Sleep Medicine recommends 9–12 hours for ages 6–12.">
          <input type="number" step={0.5} value={s.sleepTargetHours} onChange={(e) => setS({ ...s, sleepTargetHours: Number(e.target.value) || 9 })} />
        </Field>
        <Field label="People around him" hint="Comma-separated. Used for “Who was there?”">
          <input type="text" value={s.people.join(', ')} onChange={(e) => setS({ ...s, people: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
        </Field>
      </div>

      <div className="card">
        <h2>Regular medications</h2>
        <p className="tiny">These get one-tap buttons on the Log page. Timing matters for spotting afternoon “rebound”.</p>
        {s.meds.map((m, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap', marginBottom: 6 }}>
            <input type="text" placeholder="Name" value={m.name} onChange={(e) => setS({ ...s, meds: s.meds.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
            <input type="text" placeholder="Dose" value={m.dose ?? ''} onChange={(e) => setS({ ...s, meds: s.meds.map((x, j) => (j === i ? { ...x, dose: e.target.value } : x)) })} style={{ maxWidth: 110 }} />
            <button className="btn small ghost" onClick={() => setS({ ...s, meds: s.meds.filter((_, j) => j !== i) })} aria-label="Remove">
              ✕
            </button>
          </div>
        ))}
        <button className="btn small" onClick={() => setS({ ...s, meds: [...s.meds, { name: '', dose: '' }] })}>
          + Add medication
        </button>
      </div>

      <div className="card">
        <h2>Kid mode & stars</h2>
        <p className="tiny">Kid mode turns a tablet into his own space: a feelings check-in, a calm corner with guided tools, and his star chart. Open it from More → Kid mode.</p>
        {(
          [
            ['starsForCheckin', 'He earns a star for telling us how he feels'],
            ['starsForCalm', 'He earns a star for using a calm tool'],
            ['starsForWins', 'Wins we log give a star by default'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="row" style={{ marginBottom: 10 }}>
            <input type="checkbox" checked={s.kid[k]} onChange={(e) => setS({ ...s, kid: { ...s.kid, [k]: e.target.checked } })} style={{ width: 22, height: 22 }} />
            <span>{label}</span>
          </label>
        ))}
        <Field label="Most stars he can earn himself per day" hint="Stops him from checking in 20 times for stars. Stars you give aren't limited.">
          <input type="number" min={0} max={20} value={s.kid.maxSelfStarsPerDay} onChange={(e) => setS({ ...s, kid: { ...s.kid, maxSelfStarsPerDay: Number(e.target.value) || 0 } })} style={{ maxWidth: 120 }} />
        </Field>
      </div>

      <div className="card">
        <h2>Tags</h2>
        <p className="tiny">Tap a default tag to hide it. Your own tags (added with “+ Add” while logging) appear with ✕ to remove.</p>
        {(Object.keys(DEFAULT_TAGS) as TagCategory[]).map((cat) => (
          <details key={cat} style={{ marginBottom: 8 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{CATEGORY_LABELS[cat]}</summary>
            <div className="chips" style={{ margin: '10px 0' }}>
              {DEFAULT_TAGS[cat].map((t) => {
                const hidden = s.hiddenTags[cat]?.includes(t);
                return (
                  <button
                    key={t}
                    className={`chip ${hidden ? '' : 'on'}`}
                    style={hidden ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}
                    onClick={() =>
                      setS({ ...s, hiddenTags: { ...s.hiddenTags, [cat]: hidden ? s.hiddenTags[cat].filter((x) => x !== t) : [...(s.hiddenTags[cat] ?? []), t] } })
                    }
                  >
                    {t}
                  </button>
                );
              })}
              {(s.customTags[cat] ?? []).map((t) => (
                <button key={t} className="chip on" onClick={() => setS({ ...s, customTags: { ...s.customTags, [cat]: s.customTags[cat].filter((x) => x !== t) } })}>
                  {t} ✕
                </button>
              ))}
            </div>
          </details>
        ))}
      </div>

      {dirty && (
        <div style={{ position: 'sticky', bottom: 80, zIndex: 5, marginBottom: 14 }}>
          <button className="btn primary block" onClick={save}>
            Save settings
          </button>
        </div>
      )}

      {fam && (
        <div className="card">
          <h2>Family sharing</h2>
          <p>
            Members: <b>{fam.members.map((m) => m.display_name || 'Parent').join(', ')}</b>
          </p>
          <Field label="Invite code" hint="Your partner signs up in the app, chooses “Join with a code”, and enters this. Make a new code afterward so the old one stops working.">
            <div className="row">
              <code style={{ fontSize: '1.1rem', padding: '8px 12px', background: 'var(--accent-soft)', borderRadius: 8 }}>{fam.invite_code}</code>
              <button className="btn small" onClick={() => navigator.clipboard?.writeText(fam.invite_code).then(() => flash('Copied ✓'))}>
                Copy
              </button>
              <button
                className="btn small"
                onClick={async () => {
                  if (!confirm('Make a new invite code? The old one will stop working.')) return;
                  const c = await store.rotateInvite!();
                  setFam({ ...fam, invite_code: c });
                }}
              >
                New code
              </button>
            </div>
          </Field>
        </div>
      )}

      <div className="card">
        <h2>Your data</h2>
        <p className="tiny">
          {store.mode === 'cloud'
            ? 'Stored in your private Supabase database. Only signed-in members of your family can read it.'
            : 'Stored only in this browser on this device. Export regularly as a backup. Clearing browser data erases it.'}
        </p>
        <div className="row">
          <button className="btn" onClick={exportJson}>
            Export backup (JSON)
          </button>
          <button className="btn" onClick={exportCsv}>
            Export spreadsheet (CSV)
          </button>
          <label className="btn" style={{ display: 'inline-flex', alignItems: 'center' }}>
            Import backup
            <input type="file" accept="application/json" style={{ display: 'none' }} onChange={(e) => importJson(e.target.files?.[0])} />
          </label>
        </div>
        <h3 style={{ marginTop: 16 }}>Sample data</h3>
        <div className="row">
          <button className="btn" onClick={loadSample}>
            Add sample data
          </button>
          <button className="btn danger" onClick={removeSample}>
            Remove all sample data
          </button>
        </div>
      </div>

      {store.signOut && (
        <button className="btn block" onClick={() => store.signOut!()}>
          Sign out
        </button>
      )}
    </>
  );
}

function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
