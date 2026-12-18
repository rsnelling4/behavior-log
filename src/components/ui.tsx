import { useEffect, useState, type ReactNode } from 'react';

export function Chips({
  options,
  value,
  onChange,
  multi = true,
  tone,
  onAdd,
}: {
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  multi?: boolean;
  tone?: 'tough';
  onAdd?: (tag: string) => void;
}) {
  const all = [...options, ...value.filter((v) => !options.includes(v))];
  const toggle = (o: string) => {
    if (multi) onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
    else onChange(value.includes(o) ? [] : [o]);
  };
  return (
    <div className="chips">
      {all.map((o) => (
        <button type="button" key={o} className={`chip ${tone ?? ''} ${value.includes(o) ? 'on' : ''}`} onClick={() => toggle(o)} aria-pressed={value.includes(o)}>
          {o}
        </button>
      ))}
      {onAdd && (
        <button
          type="button"
          className="chip add"
          onClick={() => {
            const t = prompt('Add your own option:')?.trim();
            if (t) {
              onAdd(t);
              onChange(multi ? [...value, t] : [t]);
            }
          }}
        >
          + Add
        </button>
      )}
    </div>
  );
}

export function Scale({ value, onChange, labels, tone, max = 5 }: { value?: number; onChange: (v?: number) => void; labels?: Record<number, string>; tone?: 'tough'; max?: number }) {
  return (
    <div>
      <div className={`scale ${tone ?? ''}`}>
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <button type="button" key={n} className={value === n ? 'on' : ''} onClick={() => onChange(value === n ? undefined : n)} aria-pressed={value === n}>
            {n}
          </button>
        ))}
      </div>
      {labels && value != null && <div className="tiny" style={{ marginTop: 6 }}>{labels[value]}</div>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <div className="label">{label}</div>
      {hint && <div className="hint">{hint}</div>}
      {children}
    </div>
  );
}

export function NumberInput({ value, onChange, placeholder, step = 1 }: { value?: number; onChange: (v?: number) => void; placeholder?: string; step?: number }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min={0}
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
    />
  );
}

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-head">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="btn ghost small" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Stat({ v, l }: { v: ReactNode; l: string }) {
  return (
    <div className="stat">
      <div className="v">{v}</div>
      <div className="l">{l}</div>
    </div>
  );
}

/** Lightweight hover/tap tooltip shared by all charts. */
let setTipGlobal: ((t: { x: number; y: number; text: ReactNode } | null) => void) | null = null;
export function TooltipHost() {
  const [tip, setTip] = useState<{ x: number; y: number; text: ReactNode } | null>(null);
  useEffect(() => {
    setTipGlobal = setTip;
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    return () => {
      setTipGlobal = null;
      window.removeEventListener('scroll', hide, true);
    };
  }, []);
  if (!tip) return null;
  const left = Math.min(tip.x + 12, window.innerWidth - 270);
  return (
    <div className="tip" style={{ left, top: tip.y + 14 }}>
      {tip.text}
    </div>
  );
}
export function tipProps(text: ReactNode) {
  return {
    onMouseMove: (e: React.MouseEvent) => setTipGlobal?.({ x: e.clientX, y: e.clientY, text }),
    onMouseLeave: () => setTipGlobal?.(null),
    onClick: (e: React.MouseEvent) => setTipGlobal?.({ x: e.clientX, y: e.clientY, text }),
  };
}
