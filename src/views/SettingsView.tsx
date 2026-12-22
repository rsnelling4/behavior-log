import { useEffect, useState } from 'react';
import { useApp } from '../lib/context';
import { CATEGORY_LABELS, DEFAULT_TAGS, type TagCategory } from '../lib/taxonomy';
import { DEFAULT_ROUTINES, type Entry, type FamilyInfo, type NutrientKey, type Routine, type Settings, type Supplement } from '../lib/types';
import { ageFrom, nutrientDef, searchUsda, SUPPLEMENT_KEYS } from '../lib/nutrition';
import { makeSampleData } from '../lib/sample';
import { Field } from '../components/ui';
import { isNaturalVoice, listVoices, pref, resetVoice, say } from '../lib/kid';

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
        <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <Field label="Birth month" hint="For growth percentiles and nutrient targets. Only month and year are kept.">
            <input type="month" value={s.childBirth ?? ''} onChange={(e) => setS({ ...s, childBirth: e.target.value || undefined })} style={{ maxWidth: 200 }} />
          </Field>
          <Field label="Growth chart">
            <select value={s.childSex ?? ''} onChange={(e) => setS({ ...s, childSex: (e.target.value || undefined) as Settings['childSex'] })} style={{ maxWidth: 160 }}>
              <option value="">Choose…</option>
              <option value="boy">Boys’ chart</option>
              <option value="girl">Girls’ chart</option>
            </select>
          </Field>
          <Field label="Units">
            <select value={s.units ?? 'us'} onChange={(e) => setS({ ...s, units: e.target.value as Settings['units'] })} style={{ maxWidth: 160 }}>
              <option value="us">inches & pounds</option>
              <option value="metric">cm & kg</option>
            </select>
          </Field>
        </div>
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
            <input type="time" aria-label="Usual time" title="Usual time" value={m.usualTime ?? ''} onChange={(e) => setS({ ...s, meds: s.meds.map((x, j) => (j === i ? { ...x, usualTime: e.target.value || undefined } : x)) })} style={{ maxWidth: 120 }} />
            <button className="btn small ghost" onClick={() => setS({ ...s, meds: s.meds.filter((_, j) => j !== i) })} aria-label="Remove">
              ✕
            </button>
          </div>
        ))}
        <button className="btn small" onClick={() => setS({ ...s, meds: [...s.meds, { name: '', dose: '' }] })}>
          + Add medication
        </button>
      </div>

      <NutritionSettings s={s} setS={setS} />

      <div className="card">
        <h2>Kid mode & stars</h2>
        <p className="tiny">Kid mode turns a tablet into his own space: a feelings check-in, a calm corner with guided tools, and his star chart. Open it from More → Kid mode.</p>
        {(
          [
            ['starsForCheckin', 'He earns a star for telling us how he feels'],
            ['starsForCalm', 'He earns a star for using a calm tool'],
            ['starsForWins', 'Wins we log give a star by default'],
            ['starsForRoutines', 'He earns a star for finishing a routine (once per routine per day)'],
            ['askToSpeak', 'End his check-in with “Want to tell me more?” and a microphone (speech becomes text in his log)'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="row" style={{ marginBottom: 10 }}>
            <input type="checkbox" checked={s.kid[k] !== false} onChange={(e) => setS({ ...s, kid: { ...s.kid, [k]: e.target.checked } })} style={{ width: 22, height: 22 }} />
            <span>{label}</span>
          </label>
        ))}
        <p className="tiny" style={{ marginTop: -4 }}>
          🎙️ Speech is turned into text by the tablet’s browser (Google in Chrome/Android, Apple on iPad, Microsoft in Edge). No audio is kept; only the words are saved to your private log. The first time, the tablet will ask to allow the microphone.
        </p>
        <Field label="Most stars he can earn himself per day" hint="Stops him from checking in 20 times for stars. Stars you give aren't limited.">
          <input type="number" min={0} max={20} value={s.kid.maxSelfStarsPerDay} onChange={(e) => setS({ ...s, kid: { ...s.kid, maxSelfStarsPerDay: Number(e.target.value) || 0 } })} style={{ maxWidth: 120 }} />
        </Field>
        <VoicePicker name={s.childName} />
        <RoutineEditor s={s} setS={setS} />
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

/** Per-device voice choice for Kid mode (each tablet/phone has its own voices). */
function VoicePicker({ name }: { name: string }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => listVoices());
  const [sel, setSel] = useState(pref.voiceName);
  const [rate, setRate] = useState(pref.rate);
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const load = () => setVoices(listVoices());
    speechSynthesis.addEventListener('voiceschanged', load);
    const t = setTimeout(load, 500);
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', load);
      clearTimeout(t);
    };
  }, []);
  if (typeof speechSynthesis === 'undefined') return <p className="tiny">This browser can’t read aloud.</p>;
  const best = voices[0];
  const current = voices.find((v) => v.name === sel) ?? best;
  const anyNatural = voices.some(isNaturalVoice);
  const preview = () => say(`Hi ${name || 'buddy'}! Let’s take a big, slow breath together. Breathe in… and breathe out. You’re doing great.`, { force: true });
  const choose = (v: string) => {
    setSel(v);
    pref.voiceName = v;
    resetVoice();
  };
  return (
    <div style={{ borderTop: '1px dashed var(--line-2)', paddingTop: 14, marginTop: 4 }}>
      <h3>Read-aloud voice (this device)</h3>
      <p className="tiny">Voices come from the device, so set this on his tablet. ✨ marks natural, human-sounding voices.</p>
      <Field label="Voice">
        <select value={sel} onChange={(e) => choose(e.target.value)}>
          <option value="">Automatic: most natural{best ? ` (${best.name})` : ''}</option>
          {voices.map((v) => (
            <option key={v.voiceURI + v.name} value={v.name}>
              {isNaturalVoice(v) ? '✨ ' : ''}
              {v.name} {v.lang ? `· ${v.lang}` : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label={`Speed: ${rate < 0.85 ? 'slow' : rate > 0.97 ? 'normal' : 'gentle'}`}>
        <input
          type="range"
          min={0.7}
          max={1.1}
          step={0.05}
          value={rate}
          onChange={(e) => {
            const r = Number(e.target.value);
            setRate(r);
            pref.rate = r;
          }}
          style={{ width: '100%', accentColor: 'var(--accent)' }}
        />
      </Field>
      <div className="row" style={{ marginBottom: 10 }}>
        <button className="btn small" onClick={preview}>
          ▶ Play sample
        </button>
        {current && <span className="tiny">Now: {current.name}</span>}
      </div>
      {!anyNatural && (
        <div className="callout">
          <b>Only robotic voices on this device.</b> To get a natural one:
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            <li>
              <b>iPad/iPhone:</b> Settings → Accessibility → Spoken Content → Voices → English → download a <b>Premium</b> or <b>Enhanced</b> voice (e.g. Ava or Zoe), then reload this page.
            </li>
            <li>
              <b>Android:</b> open the app in Chrome (Google voices), or Settings → Text-to-speech → Google → install voice data.
            </li>
            <li>
              <b>Windows / Amazon Fire:</b> open the app in Microsoft Edge or Chrome. Edge has very natural “Online (Natural)” voices (needs internet).
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

/** Birth month (for age-based targets), the USDA key, and saved supplements. */
function NutritionSettings({ s, setS }: { s: Settings; setS: (s: Settings) => void }) {
  const [test, setTest] = useState('');
  const [edit, setEdit] = useState<number | null>(null);
  const supps = s.supplements ?? [];
  const age = ageFrom(s.childBirth);
  const setSupp = (i: number, p: Partial<Supplement>) => setS({ ...s, supplements: supps.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const setAmt = (i: number, k: NutrientKey, v: string) => {
    const n = { ...supps[i].n };
    const num = Number(v);
    if (v === '' || !Number.isFinite(num)) delete n[k];
    else n[k] = num;
    setSupp(i, { n });
  };
  async function testKey() {
    setTest('Testing…');
    try {
      const r = await searchUsda('apple', 'common', s);
      setTest(r.length ? '✓ The key works.' : 'The key works, but the test search found nothing.');
    } catch (e: any) {
      setTest(`✗ ${e.message ?? e}`);
    }
  }
  return (
    <div className="card">
      <h2>Food & nutrition</h2>
      <p className="tiny">Used to look up foods and compare what he ate with what a child his age needs.</p>
      <Field label="His birth month" hint={age != null ? `Age ${age}: using the ${age < 9 ? '4–8' : '9–13'} year targets.` : 'Sets the age-based daily targets. Only the month and year are kept.'}>
        <input type="month" value={s.childBirth ?? ''} onChange={(e) => setS({ ...s, childBirth: e.target.value || undefined })} style={{ maxWidth: 220 }} />
      </Field>
      <Field
        label="USDA food database key"
        hint="Free, takes a minute: sign up at the link below, paste the key from the email here, and Save. Without it the app uses a shared demo key that only allows a few searches per hour. The key is stored in your private family settings, not in the app’s public code."
      >
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input type="text" autoComplete="off" spellCheck={false} value={s.usdaKey ?? ''} onChange={(e) => setS({ ...s, usdaKey: e.target.value.trim() || undefined })} placeholder="Paste your api.data.gov key" />
          <button className="btn small" onClick={testKey}>
            Test
          </button>
        </div>
        <div className="row" style={{ marginTop: 6 }}>
          <a href="https://fdc.nal.usda.gov/api-key-signup" target="_blank" rel="noreferrer" className="tiny">
            Get a free key ↗
          </a>
          {test && <span className="tiny">{test}</span>}
        </div>
      </Field>

      <h3 style={{ marginTop: 6 }}>Supplements he takes</h3>
      <p className="tiny">Enter the amounts per dose from the label (the “Supplement Facts” box). They’re counted in his daily totals, and you’ll be warned if a day goes over a safe upper limit. Vitamin D labels show mcg (µg); if only IU is listed, divide by 40.</p>
      {supps.map((sp, i) => (
        <div key={i} className="supp">
          <div className="spread">
            <b>💊 {sp.name || 'New supplement'}</b>
            <div className="row" style={{ gap: 4 }}>
              <button className="btn small ghost" onClick={() => setEdit(edit === i ? null : i)}>
                {edit === i ? 'Done' : 'Edit'}
              </button>
              <button className="btn small ghost" aria-label="Remove" onClick={() => confirm(`Remove ${sp.name || 'this supplement'}?`) && setS({ ...s, supplements: supps.filter((_, j) => j !== i) })}>
                ✕
              </button>
            </div>
          </div>
          {edit !== i ? (
            <div className="tiny">
              {sp.dose} ·{' '}
              {Object.entries(sp.n)
                .map(([k, v]) => `${nutrientDef(k as NutrientKey).label} ${v} ${nutrientDef(k as NutrientKey).unit}`)
                .join(', ') || 'no amounts yet'}
            </div>
          ) : (
            <>
              <div className="row" style={{ flexWrap: 'nowrap', margin: '8px 0' }}>
                <input type="text" placeholder="Name, e.g. Kids multivitamin" value={sp.name} onChange={(e) => setSupp(i, { name: e.target.value })} />
                <input type="text" placeholder="Dose, e.g. 1 gummy" value={sp.dose} onChange={(e) => setSupp(i, { dose: e.target.value })} style={{ maxWidth: 150 }} />
              </div>
              <div className="supp-grid">
                {SUPPLEMENT_KEYS.map((k) => (
                  <label key={k}>
                    <span>
                      {nutrientDef(k).label} <span className="tiny">({nutrientDef(k).unit})</span>
                    </span>
                    <input type="number" inputMode="decimal" min={0} step="any" value={sp.n[k] ?? ''} onChange={(e) => setAmt(i, k, e.target.value)} />
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
      ))}
      <button
        className="btn small"
        onClick={() => {
          setS({ ...s, supplements: [...supps, { name: '', dose: '1 dose', n: {} }] });
          setEdit(supps.length);
        }}
      >
        + Add supplement
      </button>
    </div>
  );
}

/** Edit the picture routines in Kid mode. */
function RoutineEditor({ s, setS }: { s: Settings; setS: (s: Settings) => void }) {
  const list = s.routines?.length ? s.routines : DEFAULT_ROUTINES;
  const put = (rs: Routine[]) => setS({ ...s, routines: rs });
  const setR = (i: number, p: Partial<Routine>) => put(list.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <>
      <h3 style={{ marginTop: 18 }}>His routines</h3>
      <p className="tiny">Picture checklists he works through in Kid mode (“My routines”). Keep each to 4–7 steps, in the order he does them.</p>
      {list.map((r, i) => (
        <details key={r.id} className="routine-edit">
          <summary>
            {r.emoji} <b>{r.name}</b> <span className="tiny">· {r.steps.length} steps</span>
          </summary>
          <div className="row" style={{ flexWrap: 'nowrap', margin: '8px 0' }}>
            <input type="text" aria-label="Emoji" value={r.emoji} onChange={(e) => setR(i, { emoji: e.target.value })} style={{ maxWidth: 64 }} />
            <input type="text" aria-label="Routine name" value={r.name} onChange={(e) => setR(i, { name: e.target.value })} />
          </div>
          {r.steps.map((st, k) => (
            <div key={k} className="row" style={{ flexWrap: 'nowrap', marginBottom: 6 }}>
              <input type="text" aria-label="Step emoji" value={st.emoji} onChange={(e) => setR(i, { steps: r.steps.map((x, j) => (j === k ? { ...x, emoji: e.target.value } : x)) })} style={{ maxWidth: 64 }} />
              <input type="text" aria-label="Step" value={st.text} onChange={(e) => setR(i, { steps: r.steps.map((x, j) => (j === k ? { ...x, text: e.target.value } : x)) })} />
              <button className="btn small ghost" aria-label="Move up" disabled={k === 0} onClick={() => { const a = [...r.steps]; [a[k - 1], a[k]] = [a[k], a[k - 1]]; setR(i, { steps: a }); }}>
                ↑
              </button>
              <button className="btn small ghost" aria-label="Remove step" onClick={() => setR(i, { steps: r.steps.filter((_, j) => j !== k) })}>
                ✕
              </button>
            </div>
          ))}
          <div className="row">
            <button className="btn small" onClick={() => setR(i, { steps: [...r.steps, { emoji: '⭐', text: '' }] })}>
              + Add step
            </button>
            <button className="btn small ghost" onClick={() => confirm(`Remove the ${r.name} routine?`) && put(list.filter((_, j) => j !== i))}>
              Remove routine
            </button>
          </div>
        </details>
      ))}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn small" onClick={() => put([...list, { id: `r${Date.now().toString(36)}`, emoji: '✨', name: 'New routine', steps: [{ emoji: '⭐', text: 'First step' }] }])}>
          + Add a routine
        </button>
        {s.routines && (
          <button className="btn small ghost" onClick={() => setS({ ...s, routines: undefined })}>
            Reset to the defaults
          </button>
        )}
      </div>
    </>
  );
}
