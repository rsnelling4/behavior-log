import { useRef, useState, type ReactNode } from 'react';
import { tipProps } from './ui';
import { fmtNum, type WeekPoint } from '../lib/analysis';

/** Horizontal ranked bars. Values carry their own labels, so color only reinforces. */
export function HBars({ rows, tone, max, fmt, tip }: { rows: { label: string; value: number; extra?: string }[]; tone?: 'tough'; max?: number; fmt?: (v: number) => string; tip?: (r: { label: string; value: number; extra?: string }) => ReactNode }) {
  if (!rows.length) return <p className="muted">No data yet.</p>;
  const m = max ?? Math.max(...rows.map((r) => r.value), 1e-9);
  return (
    <div className="hbar">
      {rows.map((r) => (
        <div key={r.label} style={{ display: 'contents' }} {...tipProps(tip ? tip(r) : `${r.label}: ${fmt ? fmt(r.value) : r.value}${r.extra ? ` · ${r.extra}` : ''}`)}>
          <div className="lab" title={r.label}>
            {r.label}
          </div>
          <div className="track">
            <div className={`fill ${tone ?? ''}`} style={{ width: `${Math.max(0, (r.value / m) * 100)}%` }} />
          </div>
          <div className="num">{fmt ? fmt(r.value) : r.value}</div>
        </div>
      ))}
    </div>
  );
}

/** Vertical columns with labeled x axis (used for hour-of-day and hours-after-medication). */
export function Columns({ values, labels, tipFor, highlight }: { values: number[]; labels: string[]; tipFor: (i: number) => string; highlight?: (i: number) => boolean }) {
  const max = Math.max(...values, 1);
  const H = 120;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: H, borderBottom: '1px solid var(--line)' }}>
        {values.map((v, i) => (
          <div key={i} style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end', cursor: 'default' }} {...tipProps(tipFor(i))}>
            <div
              style={{
                width: '100%',
                height: `${(v / max) * 100}%`,
                minHeight: v ? 2 : 0,
                background: highlight?.(i) ? 'var(--series-2)' : 'var(--series-1)',
                borderRadius: '4px 4px 0 0',
              }}
            />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 2 }}>
        {labels.map((l, i) => (
          <div key={i} className="tiny" style={{ flex: 1, textAlign: 'center', fontSize: '0.66rem' }}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6am..10pm
export const hourLabel = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);

/** Day-of-week × hour heatmap (sequential single-hue ramp). */
export function Heatmap({ heat }: { heat: number[][] }) {
  const max = Math.max(1, ...heat.flat());
  const step = (v: number) => (v === 0 ? 0 : Math.min(5, 1 + Math.floor((v / max) * 4.999)));
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div>
      <div className="heat">
        <div />
        {HOURS.map((h) => (
          <div key={h} className="hl">
            {h % 3 === 0 ? hourLabel(h) : ''}
          </div>
        ))}
        {order.map((d) => (
          <Row key={d} d={d} />
        ))}
      </div>
      <div className="row tiny" style={{ marginTop: 8 }}>
        fewer
        {[0, 1, 2, 3, 4, 5].map((s) => (
          <span key={s} style={{ width: 14, height: 14, borderRadius: 3, background: `var(--seq-${s})`, display: 'inline-block' }} />
        ))}
        more tough moments
      </div>
    </div>
  );
  function Row({ d }: { d: number }) {
    return (
      <>
        <div style={{ alignSelf: 'center' }}>{DOW[d]}</div>
        {HOURS.map((h) => (
          <div key={h} className="c" style={{ background: `var(--seq-${step(heat[d][h])})` }} {...tipProps(`${DOW[d]} ${hourLabel(h)}–${hourLabel(h + 1)}: ${heat[d][h]} tough moment${heat[d][h] === 1 ? '' : 's'}`)} />
        ))}
      </>
    );
  }
}

/** Weekly trend: two series (tough moments/day, wins/day) on ONE shared axis, with milestone markers. */
export function TrendChart({ weeks, milestones }: { weeks: WeekPoint[]; milestones: { date: Date; text: string }[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const pts = weeks.filter((w) => w.trackedDays > 0);
  if (pts.length < 2) return <p className="muted">Log for at least two weeks to see a trend.</p>;
  const W = 640, H = 220, L = 34, R = 74, T = 12, B = 26;
  const t0 = pts[0].start.getTime();
  const t1 = pts[pts.length - 1].start.getTime();
  const x = (t: number) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const ymax = Math.max(1, ...pts.map((p) => Math.max(p.challengingPerDay, p.positivePerDay))) * 1.15;
  const y = (v: number) => T + (1 - v / ymax) * (H - T - B);
  const ticks = niceTicks(ymax);
  const path = (get: (p: WeekPoint) => number) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.start.getTime()).toFixed(1)},${y(get(p)).toFixed(1)}`).join('');
  const last = pts[pts.length - 1];

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(x(p.start.getTime()) - px) < Math.abs(x(pts[best].start.getTime()) - px)) best = i;
    });
    setHover(best);
  }
  const hp = hover != null ? pts[hover] : null;

  return (
    <div style={{ position: 'relative' }}>
      <div className="legend">
        <span>
          <i style={{ background: 'var(--series-2)' }} />
          Tough moments / day
        </span>
        <span>
          <i style={{ background: 'var(--series-1)' }} />
          Wins / day
        </span>
        {milestones.length > 0 && <span>🚩 milestone</span>}
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" onMouseMove={onMove} onMouseLeave={() => setHover(null)} onTouchStart={(e) => onMove(e.touches[0] as any)} style={{ display: 'block', touchAction: 'pan-y' }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={L - 6} y={y(t) + 4} fontSize="11" textAnchor="end" fill="var(--ink-3)">
              {t}
            </text>
          </g>
        ))}
        {milestones
          .filter((m) => m.date.getTime() >= t0 - 7 * 864e5 && m.date.getTime() <= t1 + 7 * 864e5)
          .map((m, i) => {
            const mx = Math.min(W - R, Math.max(L, x(m.date.getTime())));
            return (
              <g key={i}>
                <line x1={mx} x2={mx} y1={T} y2={H - B} stroke="var(--ink-3)" strokeDasharray="3 3" />
                <text x={mx + 3} y={T + 10} fontSize="11" fill="var(--ink-2)">
                  🚩
                </text>
              </g>
            );
          })}
        <path d={path((p) => p.challengingPerDay)} fill="none" stroke="var(--series-2)" strokeWidth={2} />
        <path d={path((p) => p.positivePerDay)} fill="none" stroke="var(--series-1)" strokeWidth={2} />
        <text x={W - R + 6} y={y(last.challengingPerDay) + 4} fontSize="11" fill="var(--ink-2)">
          Tough
        </text>
        <text x={W - R + 6} y={y(last.positivePerDay) + 4} fontSize="11" fill="var(--ink-2)">
          Wins
        </text>
        {[pts[0], pts[Math.floor(pts.length / 2)], last].map((p, i) => (
          <text key={i} x={x(p.start.getTime())} y={H - 8} fontSize="11" textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill="var(--ink-3)">
            {p.start.toLocaleDateString([], { month: 'short', day: 'numeric' })}
          </text>
        ))}
        {hp && (
          <g>
            <line x1={x(hp.start.getTime())} x2={x(hp.start.getTime())} y1={T} y2={H - B} stroke="var(--ink-3)" />
            <circle cx={x(hp.start.getTime())} cy={y(hp.challengingPerDay)} r={5} fill="var(--series-2)" stroke="var(--card)" strokeWidth={2} />
            <circle cx={x(hp.start.getTime())} cy={y(hp.positivePerDay)} r={5} fill="var(--series-1)" stroke="var(--card)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hp && (
        <div className="tiny" style={{ marginTop: 4 }}>
          Week of {hp.start.toLocaleDateString([], { month: 'short', day: 'numeric' })}: <b>{fmtNum(hp.challengingPerDay)}</b> tough / day, <b>{fmtNum(hp.positivePerDay)}</b> wins / day
          {Number.isFinite(hp.rating) ? `, day rating ${fmtNum(hp.rating)}` : ''} ({hp.trackedDays} days tracked)
        </div>
      )}
    </div>
  );
}

function niceTicks(max: number): number[] {
  const step = max <= 2 ? 0.5 : max <= 5 ? 1 : max <= 10 ? 2 : 5;
  const out: number[] = [];
  for (let v = 0; v <= max; v += step) out.push(+v.toFixed(1));
  return out;
}

/** "With vs without" dumbbell on a shared scale. */
export function Dumbbell({ withV, withoutV, max }: { withV: number; withoutV: number; max: number }) {
  const p = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  const lo = Math.min(withV, withoutV), hi = Math.max(withV, withoutV);
  return (
    <div className="dumb">
      <div className="axis" />
      <div className="seg" style={{ left: p(lo), width: `calc(${p(hi)} - ${p(lo)})` }} />
      <div className="pt without" style={{ left: p(withoutV) }} />
      <div className="pt with" style={{ left: p(withV) }} />
    </div>
  );
}
