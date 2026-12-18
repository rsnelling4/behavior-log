import { fmtAmount, nutrientDef, type Target } from '../lib/nutrition';
import type { NutrientKey, Nutrients } from '../lib/types';
import { tipProps } from './ui';

/**
 * One row per nutrient: amount vs. the daily goal (or limit), on a 0–150% scale with a tick at 100%.
 * Status is always spelled out in text (✓ / ⚠️), never colour alone.
 */
export function NutrientBars({ keys, all, supp, targets }: { keys: NutrientKey[]; all: Nutrients; supp?: Nutrients; targets: Record<NutrientKey, Target> }) {
  return (
    <div className="nbars">
      {keys.map((k) => {
        const def = nutrientDef(k);
        const t = targets[k];
        const v = all[k] ?? 0;
        const has = all[k] != null;
        const checkUl = t.ul != null ? (t.ulFrom === 'supplements' ? supp?.[k] ?? 0 : v) : 0;
        const overUl = t.ul != null && checkUl > t.ul;
        const goal = t.goal;
        const pct = goal ? v / goal : NaN;
        let status = '';
        let cls = '';
        if (t.kind === 'limit') {
          if (goal === 0) {
            status = v > 0 ? `⚠️ ${fmtAmount(v, def.unit)}` : '✓ none';
            cls = v > 0 ? 'over' : 'ok';
          } else if (pct > 1) {
            status = `⚠️ over the ${fmtAmount(goal, def.unit)} limit`;
            cls = 'over';
          } else {
            status = `${Math.round(pct * 100)}% of limit`;
          }
        } else if (overUl) {
          status = `⚠️ over the upper limit (${fmtAmount(t.ul, def.unit)}${t.ulFrom === 'supplements' ? ' from supplements' : ''})`;
          cls = 'over';
        } else if (goal) {
          status = pct >= 1 ? '✓ met' : `${Math.round(pct * 100)}%`;
          cls = pct >= 1 ? 'ok' : pct < 0.5 ? 'low' : '';
        }
        const width = goal ? Math.min(1.5, pct) / 1.5 : 0;
        const tipText = [
          `${def.label}: ${fmtAmount(v, def.unit)}`,
          goal != null && t.kind !== 'info' ? `${t.kind === 'limit' ? 'Limit' : 'Daily goal'}: ${fmtAmount(goal, def.unit)}` : t.goal ? `Rough guide: ${fmtAmount(t.goal, def.unit)}` : '',
          t.ul != null ? `Upper limit: ${fmtAmount(t.ul, def.unit)}${t.ulFrom === 'supplements' ? ' (supplements only)' : ''}` : '',
          supp?.[k] ? `From supplements: ${fmtAmount(supp[k], def.unit)}` : '',
          t.note ?? '',
          def.why ?? '',
        ]
          .filter(Boolean)
          .join('\n');
        return (
          <div key={k} className={`nbar ${cls}`} {...tipProps(<span style={{ whiteSpace: 'pre-line' }}>{tipText}</span>)}>
            <div className="nb-top">
              <span className="nb-label">{def.label}</span>
              <span className="nb-val">
                {has ? fmtAmount(v, def.unit) : '–'}
                {goal != null && t.kind !== 'info' && goal > 0 && <span className="tiny"> / {fmtAmount(goal, def.unit)}</span>}
              </span>
            </div>
            {goal ? (
              <div className={`nb-track ${t.kind === 'limit' ? 'limit' : ''}`}>
                <i style={{ width: `${width * 100}%` }} />
                <b style={{ left: `${(1 / 1.5) * 100}%` }} />
              </div>
            ) : null}
            {status && <div className="nb-status">{status}</div>}
          </div>
        );
      })}
    </div>
  );
}
