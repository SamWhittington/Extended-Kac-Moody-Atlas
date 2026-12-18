import type { AlgebraInfo, Subgroup } from '../../engine/api';
import { orbitColour } from '../../theme';
import { mLabel, rootString } from '../format';
import { coxeterSymbol } from './coxeterSymbol';
import styles from './SubgroupList.module.css';

const GEOMETRY = { hyperbolic: 'hyperbolic', euclidean: 'Euclidean', spherical: 'spherical' };

export function SubgroupList({
  groups,
  info,
  selected,
  onSelect,
}: {
  groups: Subgroup[];
  info: AlgebraInfo;
  selected: number;
  onSelect: (index: number) => void;
}) {
  // From n = 2 on, a group using the newest tail root spans a plane that g^{+(n−1)} lacks.
  const newest =
    info.kind === 'lorentzian' && info.labels.at(-1) !== '-1' ? info.labels.length - 1 : -1;
  return (
    <div className={styles.list} role="listbox" aria-label="Reflection subgroups">
      {groups.map((g, k) => (
        <button
          key={k}
          ref={k === selected ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
          type="button"
          role="option"
          aria-selected={k === selected}
          className={styles.item}
          onClick={() => onSelect(k)}
        >
          <MiniDiagram group={g} />
          <span className={styles.text}>
            <span className={styles.name}>
              {coxeterSymbol(g.coxeter) ?? 'Coxeter simplex'}
              {g.standard && <span className={styles.tag}>parabolic</span>}
              {newest >= 0 && g.roots.some((r) => r[newest] !== 0) && (
                <span
                  className={styles.tag}
                  title="Uses the newest tail root: a plane the previous algebra lacks"
                >
                  new at n = {info.labels.at(-1)!.slice(1)}
                </span>
              )}
            </span>
            <span className={styles.meta}>
              {GEOMETRY[g.geometry]}
              {g.volume && ` · ${g.volume}`}
            </span>
            <span
              className={styles.roots}
              title={g.roots.map((r) => rootString(r, info.labels)).join('\n')}
            >
              {g.roots.map((r) => rootString(r, info.labels)).join(' · ')}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** The Coxeter diagram: nodes coloured by Weyl orbit, an edge for m ≥ 3, labelled when m ≥ 4. */
function MiniDiagram({ group }: { group: Subgroup }) {
  const n = group.roots.length;
  const pts =
    n === 3
      ? [
          [20, 8],
          [8, 30],
          [32, 30],
        ]
      : [
          [8, 8],
          [32, 8],
          [32, 32],
          [8, 32],
        ];
  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const m = group.coxeter[i][j];
      if (m === 2) continue;
      const [a, b] = [pts[i], pts[j]];
      edges.push(
        <g key={`${i}${j}`}>
          <line
            x1={a[0]}
            y1={a[1]}
            x2={b[0]}
            y2={b[1]}
            strokeDasharray={m === 0 ? '2 2' : undefined}
          />
          {m !== 3 && (
            <text x={(a[0] + b[0]) / 2} y={(a[1] + b[1]) / 2 + 3}>
              {mLabel(m)}
            </text>
          )}
        </g>,
      );
    }
  }
  return (
    <svg className={styles.diagram} viewBox="0 0 40 40" width="40" height="40" aria-hidden>
      <g stroke="var(--muted)" strokeWidth="1">
        {edges}
      </g>
      {pts.slice(0, n).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.6" fill={orbitColour(group.orbits[i])} />
      ))}
    </svg>
  );
}
