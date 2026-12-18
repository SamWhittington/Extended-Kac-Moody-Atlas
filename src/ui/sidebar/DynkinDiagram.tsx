import type { AlgebraInfo } from '../../engine/api';
import { orbitColour } from '../../theme';
import { alpha, normLabel } from '../format';
import { dynkinLayout } from './dynkinLayout';
import styles from './sidebar.module.css';

const R = 7;
const PAD = 18;

export function DynkinDiagram({ info }: { info: AlgebraInfo }) {
  const { cartan, labels, orbits, norms } = info;
  const rank = info.kind === 'finite' ? labels.length : labels.indexOf('0');
  const { x, y } = dynkinLayout(cartan, rank);
  const step = cartan.length > 14 ? 30 : 36;
  const [minY, maxY] = [Math.min(...y), Math.max(...y)];
  const top = PAD + (minY < 0 ? 10 : 0);
  const px = x.map((v) => PAD + v * step);
  const py = y.map((v) => top + (v - minY) * step);
  const width = 2 * PAD + Math.max(...x) * step;
  const height = top + PAD + (maxY - minY) * step + 8;
  // Labels go below a node, unless a bond leaves downwards (then to its right), or above it
  // for the upper row.
  const below = (i: number) =>
    labels.some((_, j) => cartan[i][j] !== 0 && x[j] === x[i] && y[j] === y[i] + 1);

  const bonds = [];
  for (let i = 0; i < cartan.length; i++) {
    for (let j = i + 1; j < cartan.length; j++) {
      if (cartan[i][j] !== 0)
        bonds.push(
          <Bond
            key={`${i}-${j}`}
            a={[px[i], py[i]]}
            b={[px[j], py[j]]}
            aij={cartan[i][j]}
            aji={cartan[j][i]}
          />,
        );
    }
  }
  return (
    <div className={styles.dynkin}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Dynkin diagram of ${info.name}`}
      >
        <g stroke="var(--muted)" strokeWidth={1.3} fill="none" strokeLinecap="round">
          {bonds}
        </g>
        {labels.map((label, i) => (
          <g key={label}>
            <title>{`${alpha(label)} · (α, α) = ${normLabel(norms[i])}`}</title>
            {label === '0' && (
              <circle
                cx={px[i]}
                cy={py[i]}
                r={R + 3.5}
                fill="none"
                stroke={orbitColour(orbits[i])}
                strokeWidth={1}
                opacity={0.6}
              />
            )}
            <circle
              cx={px[i]}
              cy={py[i]}
              r={R}
              fill={orbitColour(orbits[i])}
              stroke="var(--panel-solid)"
              strokeWidth={2}
            />
            <text
              x={below(i) ? px[i] + R + 4 : px[i]}
              y={below(i) ? py[i] + 14 : py[i] + (y[i] < 0 ? -R - 7 : R + 14)}
              className={styles.nodeLabel}
              textAnchor={below(i) ? 'start' : 'middle'}
            >
              {label.replace('-', '−')}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * Single to quadruple bond (A₂⁽²⁾); arrows point to the shorter root (both ways for A₁⁽¹⁾,
 * drawn double as in Kac).
 */
function Bond({ a, b, aij, aji }: { a: number[]; b: number[]; aij: number; aji: number }) {
  const product = aij * aji;
  const lines = product === 4 && aij === aji ? 2 : product;
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const [ux, uy] = [dx / len, dy / len];
  const [nx, ny] = [-uy, ux];
  const gap = 3;
  const out = [];
  for (let k = 0; k < lines; k++) {
    const o = (k - (lines - 1) / 2) * gap;
    const trim = lines > 1 ? R - 1 : R;
    out.push(
      <line
        key={k}
        x1={a[0] + ux * trim + nx * o}
        y1={a[1] + uy * trim + ny * o}
        x2={b[0] - ux * trim + nx * o}
        y2={b[1] - uy * trim + ny * o}
      />,
    );
  }
  const chevron = (towards: 1 | -1, at: number) => {
    const [cx, cy] = [a[0] + dx * at, a[1] + dy * at];
    const [tx, ty] = [ux * towards, uy * towards];
    const s = 4.5;
    return `M${cx - tx * s + nx * s} ${cy - ty * s + ny * s} L${cx + tx * 1.5} ${cy + ty * 1.5} L${cx - tx * s - nx * s} ${cy - ty * s - ny * s}`;
  };
  if (product === 4 && aij === aji) {
    out.push(<path key="l" d={chevron(-1, 0.3)} />, <path key="r" d={chevron(1, 0.7)} />);
  } else if (product > 1) {
    // |a_ij| > 1 when α_i is the shorter root.
    out.push(<path key="c" d={chevron(Math.abs(aij) > 1 ? -1 : 1, 0.5)} />);
  }
  return <g>{out}</g>;
}
