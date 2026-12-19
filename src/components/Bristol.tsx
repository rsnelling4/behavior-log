import { BRISTOL, GROUP_LABEL } from '../lib/gut';

const FILL = '#8a5a33';
const LINE = '#c79a6e';

/** Simple drawings of the 7 Bristol stool types. */
export function BristolIcon({ n, size = 56 }: { n: number; size?: number }) {
  return (
    <svg viewBox="0 0 48 28" width={size} height={(size * 28) / 48} aria-hidden="true">
      {n === 1 && [[8, 16, 4.5], [19, 11, 4.5], [29, 17, 4.5], [40, 12, 4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={FILL} />)}
      {n === 2 && [8, 15, 22, 29, 36, 41].map((x, i) => <circle key={i} cx={x} cy={14 + (i % 2 ? -1.5 : 1.5)} r={5.5} fill={FILL} />)}
      {n === 3 && (
        <>
          <rect x="3" y="8" width="42" height="12" rx="6" fill={FILL} />
          {[12, 20, 28, 36].map((x) => (
            <path key={x} d={`M${x} 9 l2 4 l-2 3`} stroke={LINE} strokeWidth="1.2" fill="none" strokeLinecap="round" />
          ))}
        </>
      )}
      {n === 4 && <path d="M6 18 C 15 6, 28 26, 42 11" stroke={FILL} strokeWidth="9" fill="none" strokeLinecap="round" />}
      {n === 5 && [[10, 15, 7, 5], [25, 16, 6, 4.5], [38, 13, 6, 5]].map(([x, y, rx, ry], i) => <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={FILL} />)}
      {n === 6 && (
        <g fill={FILL} opacity="0.8">
          {[[9, 16, 5], [15, 12, 4], [20, 17, 5], [27, 13, 4.5], [33, 17, 4], [38, 12, 4.5], [42, 17, 3]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>
      )}
      {n === 7 && (
        <>
          <ellipse cx="24" cy="17" rx="20" ry="7" fill={FILL} opacity="0.45" />
          <path d="M8 16 q4 -3 8 0 t8 0 t8 0 t8 0" stroke={FILL} strokeWidth="1.6" fill="none" />
        </>
      )}
    </svg>
  );
}

export function BristolPicker({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  return (
    <div className="bristol" role="radiogroup" aria-label="Bristol stool type">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => {
        const b = BRISTOL[n];
        return (
          <button type="button" key={n} role="radio" aria-checked={value === n} className={`bt ${b.group} ${value === n ? 'on' : ''}`} onClick={() => onChange(value === n ? undefined : n)}>
            <BristolIcon n={n} />
            <b>
              Type {n} · {b.name}
            </b>
            <span className="g">{GROUP_LABEL[b.group]}</span>
          </button>
        );
      })}
    </div>
  );
}
