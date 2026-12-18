import type { AlgebraInfo, Subgroup } from '../../engine/api';
import { orbitColour } from '../../theme';
import { bondLabel, rootString } from '../format';
import { coxeterSymbol } from './coxeterSymbol';
import styles from './SubgroupList.module.css';

const GEOMETRY = { hyperbolic: 'hyperbolic', euclidean: 'Euclidean', spherical: 'spherical' };

/** Compact, cusped or infinite, of area for triangles and of volume for tetrahedra. */
const volumeLabel = (g: Subgroup) =>
  g.volume === 'infinite' ? `infinite ${g.roots.length === 3 ? 'area' : 'volume'}` : g.volume;

const FAR_TITLE = '‖d: two mirrors that never meet, at hyperbolic distance d';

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
            <span
              className={styles.name}
              title={
                g.cartan.some((row, i) => row.some((a, j) => a * g.cartan[j][i] > 4))
                  ? FAR_TITLE
                  : undefined
              }
            >
              {coxeterSymbol(g.cartan)}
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
              {g.volume && ` · ${volumeLabel(g)}`}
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

/**
 * The Coxeter diagram: nodes coloured by Weyl orbit, an edge for m ≥ 3, labelled when m ≥ 4;
 * dashed for parallel mirrors and dotted for mirrors that never meet.
 */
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
      const p = group.cartan[i][j] * group.cartan[j][i];
      if (p === 0) continue;
      const [a, b] = [pts[i], pts[j]];
      edges.push(
        <g key={`${i}${j}`}>
          <line
            x1={a[0]}
            y1={a[1]}
            x2={b[0]}
            y2={b[1]}
            strokeDasharray={p === 4 ? '2 2' : p > 4 ? '0.8 2.2' : undefined}
          />
          {p !== 1 && (
            <text x={(a[0] + b[0]) / 2} y={(a[1] + b[1]) / 2 + 3}>
              {p > 4 ? '‖' : bondLabel(p)}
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
