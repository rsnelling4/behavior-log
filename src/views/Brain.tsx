import { useEffect, useMemo, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, fmtDay, fromLocalInput, toLocalInput } from '../lib/dates';
import type { Entry, QeegData, QeegMetric } from '../lib/types';
import { shrinkImage } from '../store/store';
import { Field, Sheet } from '../components/ui';
import { EntryRow } from './Forms';

const FAR_PAST = new Date(2000, 0, 1).toISOString();

export function Brain() {
  const { openForm } = useApp();
  const farFuture = useMemo(() => addDays(new Date(), 2).toISOString(), []);
  const { entries } = useEntries(FAR_PAST, farFuture);
  const [editing, setEditing] = useState<Entry<QeegData> | 'new' | null>(null);
  const [compare, setCompare] = useState<string[]>([]);

  const scans = (entries ?? []).filter((e) => e.type === 'qeeg') as Entry<QeegData>[];
  const sessions = (entries ?? []).filter((e) => e.type === 'context' && e.data.tags?.includes('Neurofeedback session'));
  const compared = compare.map((id) => scans.find((s) => s.id === id)).filter(Boolean) as Entry<QeegData>[];

  return (
    <>
      <h1>Brain map & neurofeedback</h1>
      <p className="muted">QEEG scans, what they show, and training sessions over time.</p>
      <div className="callout">
        <b>Keep these with the rest of his story.</b> Upload the QEEG screenshots, copy in what the clinician said, and log neurofeedback sessions. The Insights page can
        then compare <i>days after a session</i> with other days, and you can add a milestone note when training starts so you can check before/after.
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        <button className="btn primary" onClick={() => setEditing('new')}>
          + Add brain map / scan
        </button>
        <button className="btn" onClick={() => openForm({ type: 'context', preset: { tags: ['Neurofeedback session'] } })}>
          + Log neurofeedback session
        </button>
      </div>

      {entries == null && <p className="muted">Loading…</p>}
      {entries && scans.length === 0 && (
        <div className="card">
          <h3>No scans yet</h3>
          <p className="muted">Add the baseline QEEG images. Topographic maps, z-score tables and the report summary pages are the most useful to keep.</p>
        </div>
      )}

      {scans.map((s) => (
        <ScanCard
          key={s.id}
          scan={s}
          onEdit={() => setEditing(s)}
          selected={compare.includes(s.id)}
          onSelect={() => setCompare((c) => (c.includes(s.id) ? c.filter((x) => x !== s.id) : [...c, s.id].slice(-2)))}
          canCompare={scans.length > 1}
        />
      ))}

      {compared.length === 2 && <CompareView a={compared[0]} b={compared[1]} />}

      <div className="card">
        <div className="spread">
          <h2>Neurofeedback sessions</h2>
          <span className="badge">{sessions.length} logged</span>
        </div>
        {sessions.length === 0 ? (
          <p className="muted">Log each session (add notes on protocol and how he seemed after). Over time you can see whether session days look different.</p>
        ) : (
          sessions.slice(0, 15).map((e) => <EntryRow key={e.id} e={e} showDay />)
        )}
      </div>

      <div className="card">
        <h2>What the research says (honestly)</h2>
        <ul style={{ paddingLeft: 18, margin: 0 }}>
          <li>
            A QEEG map shows how his brainwave patterns compare with a reference group. A raised <b>theta/beta ratio</b> has been studied as an ADHD marker, but on
            its own it is not reliable enough to diagnose ADHD. It helps describe <i>his</i> pattern; it doesn’t diagnose.
          </li>
          <li>
            A 2025 JAMA Psychiatry meta-analysis of 38 randomized trials found neurofeedback <b>did not beat control conditions on blinded ratings</b> of ADHD symptoms.
            Parent ratings often do improve (a 2019 meta-analysis found effects on parent but not teacher ratings), and some kids clearly respond, which is exactly why your own day-by-day log is valuable here.
          </li>
          <li>Best practice: keep neurofeedback alongside, not instead of, behavioral parent training and any medication plan from his doctor.</li>
        </ul>
        <p className="src" style={{ marginTop: 8 }}>
          Sources:{' '}
          <a href="https://jamanetwork.com/journals/jamapsychiatry/article-abstract/2827733" target="_blank" rel="noreferrer">
            JAMA Psychiatry 2025
          </a>{' '}
          ·{' '}
          <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6388544" target="_blank" rel="noreferrer">
            Bussalb et al. 2019 meta-analysis
          </a>
        </p>
      </div>

      {editing && <ScanForm scan={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function StoredImage({ path, alt, onClick }: { path: string; alt: string; onClick?: (url: string) => void }) {
  const { store } = useApp();
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    store.imageUrl(path).then((u) => live && setUrl(u)).catch(() => {});
    return () => {
      live = false;
    };
  }, [path, store]);
  return url ? <img src={url} alt={alt} onClick={() => onClick?.(url)} /> : <div style={{ height: 130, display: 'grid', placeItems: 'center' }} className="tiny">loading…</div>;
}

function ScanCard({ scan, onEdit, selected, onSelect, canCompare }: { scan: Entry<QeegData>; onEdit: () => void; selected: boolean; onSelect: () => void; canCompare: boolean }) {
  const [big, setBig] = useState('');
  const d = scan.data;
  return (
    <div className="card">
      <div className="spread">
        <div>
          <h2 style={{ marginBottom: 2 }}>🧠 {d.title || 'Brain map'}</h2>
          <div className="tiny">
            {fmtDay(dayKey(scan.occurred_at), { year: 'numeric', month: 'long', day: 'numeric' })}
            {d.provider ? ` · ${d.provider}` : ''}
          </div>
        </div>
        <div className="row">
          {canCompare && (
            <button className={`btn small ${selected ? 'primary' : ''}`} onClick={onSelect}>
              {selected ? '✓ Comparing' : 'Compare'}
            </button>
          )}
          <button className="btn small" onClick={onEdit}>
            Edit
          </button>
        </div>
      </div>
      {d.images.length > 0 && (
        <div className="thumbs" style={{ marginTop: 12 }}>
          {d.images.map((im) => (
            <figure key={im.path}>
              <StoredImage path={im.path} alt={im.caption ?? ''} onClick={setBig} />
              {im.caption && <figcaption>{im.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      {d.findings && (
        <>
          <h3 style={{ marginTop: 14 }}>What the scan shows</h3>
          <TextBlock text={d.findings} />
        </>
      )}
      {d.protocol && (
        <>
          <h3>Training protocol</h3>
          <TextBlock text={d.protocol} />
        </>
      )}
      {d.metrics.length > 0 && <MetricsTable metrics={d.metrics} />}
      {d.notes && (
        <>
          <h3 style={{ marginTop: 14 }}>Plan & notes</h3>
          <TextBlock text={d.notes} />
        </>
      )}
      {big && (
        <div className="lightbox" onClick={() => setBig('')}>
          <img src={big} alt="" />
        </div>
      )}
    </div>
  );
}

function MetricsTable({ metrics }: { metrics: QeegMetric[] }) {
  return (
    <table className="data" style={{ marginTop: 10 }}>
      <thead>
        <tr>
          <th>Site</th>
          <th>Measure</th>
          <th className="n">Value</th>
          <th>Note</th>
        </tr>
      </thead>
      <tbody>
        {metrics.map((m, i) => (
          <tr key={i}>
            <td>{m.site}</td>
            <td>{m.measure}</td>
            <td className="n">{m.value}</td>
            <td>{m.note}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CompareView({ a, b }: { a: Entry<QeegData>; b: Entry<QeegData> }) {
  const [first, second] = [a, b].sort((x, y) => x.occurred_at.localeCompare(y.occurred_at));
  const n = Math.max(first.data.images.length, second.data.images.length);
  const metricKey = (m: QeegMetric) => `${m.site}|${m.measure}`.toLowerCase();
  const keys = [...new Set([...first.data.metrics, ...second.data.metrics].map(metricKey))];
  return (
    <div className="card">
      <h2>Side by side</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <b>{first.data.title} ({dayKey(first.occurred_at)})</b>
        <b>{second.data.title} ({dayKey(second.occurred_at)})</b>
      </div>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="thumbs" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 10 }}>
          {[first, second].map((s) => (
            <figure key={s.id}>
              {s.data.images[i] ? <StoredImage path={s.data.images[i].path} alt="" /> : <div style={{ height: 130 }} />}
              <figcaption>{s.data.images[i]?.caption ?? ''}</figcaption>
            </figure>
          ))}
        </div>
      ))}
      {keys.length > 0 && (
        <table className="data" style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th>Site · measure</th>
              <th className="n">{dayKey(first.occurred_at)}</th>
              <th className="n">{dayKey(second.occurred_at)}</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => {
              const m1 = first.data.metrics.find((m) => metricKey(m) === k);
              const m2 = second.data.metrics.find((m) => metricKey(m) === k);
              const lbl = m1 ?? m2!;
              return (
                <tr key={k}>
                  <td>
                    {lbl.site} · {lbl.measure}
                  </td>
                  <td className="n">{m1?.value ?? '–'}</td>
                  <td className="n">{m2?.value ?? '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ScanForm({ scan, onClose }: { scan?: Entry<QeegData>; onClose: () => void }) {
  const { store, bump } = useApp();
  const [when, setWhen] = useState(toLocalInput(scan?.occurred_at ?? new Date()).slice(0, 10));
  const [d, setD] = useState<QeegData>(scan?.data ?? { title: 'Baseline QEEG', images: [], metrics: [] });
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const set = (p: Partial<QeegData>) => setD((x) => ({ ...x, ...p }));
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [milestone, setMilestone] = useState('');
  const [imported, setImported] = useState('');

  /** Fill the form from a private .json file (kept on your computer, never in the app's code). */
  async function importFile(file?: File) {
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      set({
        title: j.title ?? d.title,
        provider: j.provider ?? d.provider,
        findings: j.findings ?? d.findings,
        protocol: j.protocol ?? d.protocol,
        notes: j.notes ?? d.notes,
        metrics: Array.isArray(j.metrics) ? j.metrics : d.metrics,
      });
      if (j.date) setWhen(String(j.date).slice(0, 10));
      if (j.captions) setCaptions(j.captions);
      if (j.milestone) setMilestone(j.milestone);
      setImported(`Loaded details from ${file.name}. Now add the images below, then Save.`);
    } catch (e: any) {
      setErr(`Couldn’t read ${file.name}: ${e.message ?? e}`);
    }
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setErr('');
    const added: QeegData['images'] = [];
    const list = [...files].sort((x, y) => x.name.localeCompare(y.name));
    for (const [i, f] of list.entries()) {
      setBusy(`Uploading ${i + 1} of ${files.length}…`);
      try {
        const blob = await shrinkImage(f);
        const path = await store.uploadImage(blob, f.name);
        added.push({ path, caption: captions[f.name] ?? f.name.replace(/\.[a-z0-9]+$/i, '') });
      } catch (e: any) {
        setErr(`Couldn’t upload ${f.name}: ${e.message ?? e}`);
      }
    }
    setD((x) => ({ ...x, images: [...x.images, ...added] }));
    setBusy('');
  }

  async function save() {
    setBusy('Saving…');
    try {
      await store.saveEntry({ id: scan?.id, type: 'qeeg', occurred_at: fromLocalInput(`${when}T12:00`), data: d, created_at: scan?.created_at });
      if (!scan && milestone) await store.saveEntry({ type: 'note', occurred_at: fromLocalInput(`${when}T12:00`), data: { text: milestone, milestone: true } });
      bump();
      onClose();
    } catch (e: any) {
      setErr(e.message ?? String(e));
      setBusy('');
    }
  }

  async function remove() {
    if (!scan || !confirm('Delete this scan and its images?')) return;
    for (const im of d.images) await store.deleteImage(im.path).catch(() => {});
    await store.deleteEntry(scan.id);
    bump();
    onClose();
  }

  const setMetric = (i: number, p: Partial<QeegMetric>) => set({ metrics: d.metrics.map((m, j) => (j === i ? { ...m, ...p } : m)) });

  return (
    <Sheet
      title={scan ? 'Edit brain map' : 'Add brain map'}
      onClose={onClose}
      footer={
        <>
          {scan && (
            <button className="btn danger" style={{ flex: '0 0 auto' }} onClick={remove}>
              Delete
            </button>
          )}
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!!busy} onClick={save}>
            {busy || 'Save'}
          </button>
        </>
      }
    >
      {err && <div className="callout warn">{err}</div>}
      {!scan && (
        <div className="callout">
          <div className="spread">
            <span>Have a prepared details file (.json)?</span>
            <label className="btn small" style={{ display: 'inline-flex', alignItems: 'center' }}>
              Import details
              <input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(e) => importFile(e.target.files?.[0])} />
            </label>
          </div>
          {imported && <div className="tiny" style={{ marginTop: 6 }}>{imported}</div>}
        </div>
      )}
      <Field label="Title">
        <input type="text" value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Baseline QEEG, 20-session follow-up" />
      </Field>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <Field label="Scan date">
            <input type="date" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Clinic / provider">
            <input type="text" value={d.provider ?? ''} onChange={(e) => set({ provider: e.target.value })} />
          </Field>
        </div>
      </div>

      <Field label="Images" hint="Screenshots or photos of the brain maps and report pages. Stored privately, only visible to your family.">
        <input type="file" accept="image/*" multiple onChange={(e) => addFiles(e.target.files)} />
        {d.images.length > 0 && (
          <div className="stack" style={{ marginTop: 10 }}>
            {d.images.map((im, i) => (
              <div key={im.path} className="row" style={{ flexWrap: 'nowrap' }}>
                <div style={{ width: 70, flex: 'none' }} className="thumbs">
                  <figure style={{ cursor: 'default' }}>
                    <StoredImage path={im.path} alt="" />
                  </figure>
                </div>
                <input
                  type="text"
                  value={im.caption ?? ''}
                  placeholder="Caption, e.g. Eyes-closed theta z-scores"
                  onChange={(e) => set({ images: d.images.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) })}
                />
                <button
                  className="btn small ghost"
                  onClick={() => {
                    store.deleteImage(im.path).catch(() => {});
                    set({ images: d.images.filter((_, j) => j !== i) });
                  }}
                  aria-label="Remove image"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </Field>

      <Field label="What the scan shows / clinician’s findings" hint="Copy the summary from the report: which areas/bands were high or low, and what they think it means.">
        <textarea value={d.findings ?? ''} onChange={(e) => set({ findings: e.target.value })} rows={4} />
      </Field>
      <Field label="Neurofeedback training protocol" hint="e.g. ‘Reward SMR 12–15 Hz at C4, inhibit theta 4–7 Hz, 2×/week’">
        <textarea value={d.protocol ?? ''} onChange={(e) => set({ protocol: e.target.value })} rows={2} />
      </Field>

      <Field label="Key numbers (optional)" hint="Add values you want to compare later, like theta/beta ratio at Cz or z-scores at key sites.">
        {d.metrics.map((m, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap', marginBottom: 6 }}>
            <input type="text" placeholder="Site (Cz)" value={m.site} onChange={(e) => setMetric(i, { site: e.target.value })} style={{ flex: 1 }} />
            <input type="text" placeholder="Measure (theta/beta)" value={m.measure} onChange={(e) => setMetric(i, { measure: e.target.value })} style={{ flex: 2 }} />
            <input type="text" placeholder="Value" value={m.value} onChange={(e) => setMetric(i, { value: e.target.value })} style={{ flex: 1 }} />
            <button className="btn small ghost" onClick={() => set({ metrics: d.metrics.filter((_, j) => j !== i) })} aria-label="Remove">
              ✕
            </button>
          </div>
        ))}
        <button className="btn small" onClick={() => set({ metrics: [...d.metrics, { site: '', measure: '', value: '' }] })}>
          + Add a number
        </button>
      </Field>
      <Field label="Plan & notes" hint="Lines starting with ## become headings; lines starting with - become bullets.">
        <textarea value={d.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </Sheet>
  );
}

/** Shows plain text with light formatting: "## " headings, "- " bullets, blank lines between paragraphs. */
function TextBlock({ text }: { text?: string }) {
  if (!text) return null;
  const blocks: JSX.Element[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) blocks.push(<ul key={blocks.length} style={{ paddingLeft: 20, margin: '0 0 10px' }}>{bullets.map((b, i) => <li key={i} style={{ marginBottom: 4 }}>{b}</li>)}</ul>);
    bullets = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    if (line.startsWith('- ')) bullets.push(line.slice(2));
    else {
      flush();
      if (line.startsWith('## ')) blocks.push(<h4 key={blocks.length} style={{ margin: '14px 0 6px' }}>{line.slice(3)}</h4>);
      else if (line.trim()) blocks.push(<p key={blocks.length} style={{ margin: '0 0 8px' }}>{line}</p>);
    }
  }
  flush();
  return <div>{blocks}</div>;
}
