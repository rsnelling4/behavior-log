import { useMemo, useRef, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, startOfDay } from '../lib/dates';
import { fmtAmount, lookupBarcode, nutrientDef, rescale, searchUsda, toItem, type FoundFood, type Portion } from '../lib/nutrition';
import type { FoodData, FoodItem, NutrientKey } from '../lib/types';
import { Scanner } from '../components/Scanner';

type Mode = null | 'search' | 'scan' | 'supp' | 'recent';

/** The "what he ate" part of the food form: search, scan, supplements, recent foods, and the item list. */
export function FoodItems({ d, set, onFlags }: { d: FoodData; set: (p: Partial<FoodData>) => void; onFlags: (flags: string[]) => void }) {
  const { settings } = useApp();
  const [mode, setMode] = useState<Mode>(null);
  const foods = d.foods ?? [];
  const add = (it: FoodItem) => {
    set({ foods: [...foods, it] });
    if (it.flags?.length) onFlags(it.flags);
    setMode(null);
  };
  const update = (i: number, it: FoodItem | null) => set({ foods: it ? foods.map((x, j) => (j === i ? it : x)) : foods.filter((_, j) => j !== i) });

  return (
    <div className="field">
      <div className="label">What he ate</div>
      {foods.length > 0 && (
        <div className="food-list">
          {foods.map((it, i) => (
            <ItemRow key={i} it={it} onChange={(x) => update(i, x)} />
          ))}
          <TotalsLine foods={foods} />
        </div>
      )}
      <div className="food-add">
        <button type="button" className={`chip ${mode === 'search' ? 'on' : ''}`} onClick={() => setMode(mode === 'search' ? null : 'search')}>
          🔍 Search foods
        </button>
        <button type="button" className={`chip ${mode === 'scan' ? 'on' : ''}`} onClick={() => setMode(mode === 'scan' ? null : 'scan')}>
          📷 Scan barcode
        </button>
        <button type="button" className={`chip ${mode === 'recent' ? 'on' : ''}`} onClick={() => setMode(mode === 'recent' ? null : 'recent')}>
          🕘 Recent
        </button>
        <button type="button" className={`chip ${mode === 'supp' ? 'on' : ''}`} onClick={() => setMode(mode === 'supp' ? null : 'supp')}>
          💊 Supplement
        </button>
      </div>
      {mode === 'search' && <SearchPanel onAdd={add} />}
      {mode === 'scan' && <ScanPanel onAdd={add} onClose={() => setMode(null)} />}
      {mode === 'recent' && <RecentPanel onAdd={add} />}
      {mode === 'supp' && (
        <div className="food-panel">
          {(settings.supplements ?? []).length === 0 ? (
            <p className="tiny" style={{ margin: 0 }}>
              No supplements saved yet. Add them (with the amounts from the label) in <a href="#settings">Settings → Food & nutrition</a>.
            </p>
          ) : (
            <div className="chips">
              {settings.supplements!.map((s) => (
                <button type="button" key={s.name} className="chip" onClick={() => add({ name: s.name, source: 'supplement', portion: s.dose || '1 dose', qty: 1, n: s.n })}>
                  + {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const KEY_SHOW: NutrientKey[] = ['protein', 'iron', 'zinc', 'magnesium', 'calcium', 'vitD', 'omega3', 'addedSugar'];

function ItemRow({ it, onChange }: { it: FoodItem; onChange: (x: FoodItem | null) => void }) {
  const steps = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const less = [...steps].reverse().find((x) => x < it.qty) ?? steps[0];
  const more = steps.find((x) => x > it.qty) ?? steps[steps.length - 1];
  const bits = KEY_SHOW.filter((k) => (it.n[k] ?? 0) > 0)
    .slice(0, 4)
    .map((k) => `${nutrientDef(k).label.split(' (')[0]} ${fmtAmount(it.n[k], nutrientDef(k).unit)}`);
  return (
    <div className="food-item">
      <div className="fi-main">
        <div className="fi-name">
          {it.source === 'supplement' ? '💊 ' : ''}
          {it.name}
          {it.brand && <span className="tiny"> · {it.brand}</span>}
          {it.flags?.includes('dyes') && <span className="badge warn" style={{ marginLeft: 6 }}>🎨 dyes</span>}
          {it.flags?.includes('caffeine') && <span className="badge warn" style={{ marginLeft: 6 }}>☕ caffeine</span>}
        </div>
        <div className="tiny">
          {fmtQty(it.qty)} × {it.portion}
          {it.n.kcal != null && ` · ${Math.round(it.n.kcal)} kcal`}
          {bits.length > 0 && ` · ${bits.join(' · ')}`}
        </div>
      </div>
      <div className="qty">
        <button type="button" aria-label="Less" onClick={() => onChange(rescale(it, less))}>
          −
        </button>
        <span>{fmtQty(it.qty)}</span>
        <button type="button" aria-label="More" onClick={() => onChange(rescale(it, more))}>
          +
        </button>
        <button type="button" className="x" aria-label="Remove" onClick={() => onChange(null)}>
          ✕
        </button>
      </div>
    </div>
  );
}

function TotalsLine({ foods }: { foods: FoodItem[] }) {
  const sum = (k: NutrientKey) => foods.reduce((a, f) => a + (f.n[k] ?? 0), 0);
  return (
    <div className="tiny" style={{ padding: '8px 2px 0', fontWeight: 600 }}>
      This meal: {Math.round(sum('kcal'))} kcal · protein {fmtAmount(sum('protein'), 'g')} · iron {fmtAmount(sum('iron'), 'mg')} · added sugar {fmtAmount(sum('addedSugar'), 'g')}
    </div>
  );
}

export const fmtQty = (q: number) => (q === 0.25 ? '¼' : q === 0.5 ? '½' : q === 0.75 ? '¾' : q === 1.5 ? '1½' : q === 2.5 ? '2½' : String(q));

// ---------------------------------------------------------------- Search

function SearchPanel({ onAdd }: { onAdd: (it: FoodItem) => void }) {
  const { settings } = useApp();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'common' | 'branded'>('common');
  const [res, setRes] = useState<FoundFood[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<FoundFood | null>(null);
  const ctl = useRef<AbortController>();

  async function go(k = kind) {
    if (!q.trim()) return;
    ctl.current?.abort();
    ctl.current = new AbortController();
    setBusy(true);
    setErr('');
    setPick(null);
    try {
      setRes(await searchUsda(q.trim(), k, settings, ctl.current.signal));
    } catch (e: any) {
      if (e.name !== 'AbortError') setErr(e.message ?? String(e));
    }
    setBusy(false);
  }

  if (pick) return <PortionPicker f={pick} onAdd={onAdd} onBack={() => setPick(null)} />;
  return (
    <div className="food-panel">
      <form
        className="row"
        style={{ flexWrap: 'nowrap' }}
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === 'common' ? 'e.g. scrambled eggs, apple, mac and cheese' : 'e.g. Cheerios, Goldfish, Kraft'} autoFocus enterKeyHint="search" />
        <button className="btn primary" disabled={busy || !q.trim()}>
          {busy ? '…' : 'Search'}
        </button>
      </form>
      <div className="tabs" style={{ margin: '10px 0 6px' }}>
        <button type="button" className={kind === 'common' ? 'on' : ''} onClick={() => (setKind('common'), res && go('common'))}>
          Everyday foods
        </button>
        <button type="button" className={kind === 'branded' ? 'on' : ''} onClick={() => (setKind('branded'), res && go('branded'))}>
          Brand names
        </button>
      </div>
      {!settings.usdaKey && <p className="tiny">Using the shared demo key (a few searches per hour). Add your free key in Settings → Food & nutrition.</p>}
      {err && <div className="callout warn">{err}</div>}
      {res && res.length === 0 && <p className="muted">No matches. Try simpler words (“chicken nuggets” instead of a brand).</p>}
      {res && res.length > 0 && (
        <div className="results">
          {res.map((f) => (
            <button type="button" key={f.ref} className="result" onClick={() => setPick(f)}>
              <span className="r-name">
                {f.name}
                {f.brand && <span className="tiny"> · {f.brand}</span>}
              </span>
              <span className="tiny">
                {f.per100.kcal != null ? `${Math.round(f.per100.kcal)} kcal / 100 g` : ''}
                {f.dyes ? ' · 🎨 dyes' : ''}
              </span>
            </button>
          ))}
        </div>
      )}
      {kind === 'common' && !res && <p className="tiny">Everyday foods have the full vitamin & mineral breakdown. Brand names show what’s on the package label.</p>}
    </div>
  );
}

function PortionPicker({ f, onAdd, onBack }: { f: FoundFood; onAdd: (it: FoodItem) => void; onBack: () => void }) {
  const [pi, setPi] = useState(0);
  const [qty, setQty] = useState(1);
  const [grams, setGrams] = useState<number>();
  const portion: Portion = grams ? { label: `${grams} g`, grams } : f.portions[pi];
  const it = toItem(f, grams ? { label: 'g', grams: 1 } : portion, grams ? grams : qty);
  const show: NutrientKey[] = ['kcal', 'protein', 'iron', 'zinc', 'magnesium', 'calcium', 'vitD', 'b6', 'addedSugar', 'sodium'];
  return (
    <div className="food-panel">
      <button type="button" className="btn small ghost" onClick={onBack} style={{ marginBottom: 6 }}>
        ‹ Back to results
      </button>
      <h3 style={{ margin: '0 0 2px' }}>{f.name}</h3>
      {f.brand && <div className="tiny">{f.brand}</div>}
      {f.dyes && <div className="callout warn" style={{ marginTop: 8 }}>🎨 Contains artificial food dyes. The “Artificial dyes” tag will be added.</div>}
      <div className="field" style={{ marginTop: 12 }}>
        <div className="label">Portion</div>
        <select value={grams ? 'g' : String(pi)} onChange={(e) => (e.target.value === 'g' ? setGrams(100) : (setGrams(undefined), setPi(Number(e.target.value))))}>
          {f.portions.map((p, i) => (
            <option key={i} value={i}>
              {p.label}
            </option>
          ))}
          <option value="g">Enter grams…</option>
        </select>
      </div>
      {grams ? (
        <div className="field">
          <div className="label">Grams</div>
          <input type="number" inputMode="decimal" min={1} value={grams} onChange={(e) => setGrams(Math.max(1, Number(e.target.value) || 1))} />
        </div>
      ) : (
        <div className="field">
          <div className="label">How many?</div>
          <div className="chips">
            {[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].map((q) => (
              <button type="button" key={q} className={`chip ${qty === q ? 'on' : ''}`} onClick={() => setQty(q)}>
                {fmtQty(q)}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mini-nutr">
        {show.map((k) => (
          <div key={k}>
            <b>{it.n[k] != null ? fmtAmount(it.n[k], nutrientDef(k).unit) : '–'}</b>
            <span>{nutrientDef(k).label.replace('Vitamin ', 'Vit ').replace(' (B1)', '')}</span>
          </div>
        ))}
      </div>
      <button type="button" className="btn primary block" style={{ marginTop: 12 }} onClick={() => onAdd(grams ? { ...it, portion: `${grams} g`, qty: 1, grams } : it)}>
        + Add to meal
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Barcode

function ScanPanel({ onAdd, onClose }: { onAdd: (it: FoodItem) => void; onClose: () => void }) {
  const { settings } = useApp();
  const [code, setCode] = useState<string | null>(null);
  const [found, setFound] = useState<FoundFood | null | undefined>(undefined);
  const onCode = useMemo(
    () => async (c: string) => {
      setCode(c);
      setFound(undefined);
      setFound(await lookupBarcode(c, settings).catch(() => null));
    },
    [settings],
  );
  if (!code) return <div className="food-panel"><Scanner onCode={onCode} onClose={onClose} /></div>;
  if (found === undefined) return <div className="food-panel"><p className="muted">Looking up {code}…</p></div>;
  if (found === null)
    return (
      <div className="food-panel">
        <p>
          Couldn’t find barcode <b>{code}</b>. Try <b>Search foods → Brand names</b>, or scan again.
        </p>
        <button type="button" className="btn small" onClick={() => setCode(null)}>
          Scan again
        </button>
      </div>
    );
  return <PortionPicker f={found} onAdd={onAdd} onBack={() => setCode(null)} />;
}

// ---------------------------------------------------------------- Recent

function RecentPanel({ onAdd }: { onAdd: (it: FoodItem) => void }) {
  const [range] = useState(() => ({ from: addDays(startOfDay(new Date()), -60).toISOString(), to: addDays(startOfDay(new Date()), 2).toISOString() }));
  const { entries } = useEntries(range.from, range.to);
  const list = useMemo(() => {
    const m = new Map<string, { it: FoodItem; n: number }>();
    for (const e of entries ?? []) {
      if (e.type !== 'food') continue;
      for (const it of (e.data as FoodData).foods ?? []) {
        const k = `${it.name}|${it.portion}|${it.qty}`;
        const cur = m.get(k);
        m.set(k, { it: cur?.it ?? it, n: (cur?.n ?? 0) + 1 });
      }
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 24);
  }, [entries]);
  return (
    <div className="food-panel">
      {entries == null && <p className="muted">Loading…</p>}
      {entries && list.length === 0 && <p className="tiny" style={{ margin: 0 }}>Foods you add will show up here for one-tap logging next time.</p>}
      <div className="chips">
        {list.map(({ it }) => (
          <button type="button" key={`${it.name}|${it.portion}|${it.qty}`} className="chip" onClick={() => onAdd(it)} title={`${fmtQty(it.qty)} × ${it.portion}`}>
            + {it.name.length > 34 ? it.name.slice(0, 32) + '…' : it.name} <span className="tiny">({fmtQty(it.qty)})</span>
          </button>
        ))}
      </div>
    </div>
  );
}
