import type { Honeycomb, Subgroup } from '../../../engine/api';
import { orbitColour } from '../../../theme';
import { bondLabel } from '../../format';
import { pathOf } from './names';
import styles from './honeycomb.module.css';

const [WIDTH, HEIGHT] = [268, 92];

/** Where the four nodes of a diagram stand: along a line, about a branching node, or in a square. */
function places(cartan: number[][]): [number, number][] {
  const path = pathOf(cartan);
  const at: [number, number][] = [];
  if (path) {
    path.forEach((v, k) => (at[v] = [34 + (k * (WIDTH - 68)) / 3, HEIGHT / 2]));
    return at;
  }
  const degree = cartan.map((row, i) => row.filter((a, j) => i !== j && a !== 0).length);
  const bonds = degree.reduce((s, d) => s + d, 0) / 2;
  const centre = degree.indexOf(3);
  if (bonds === 3) {
    const arms: [number, number][] = [
      [54, HEIGHT / 2],
      [206, 18],
      [206, HEIGHT - 18],
    ];
    cartan.forEach((_, i) => (at[i] = i === centre ? [130, HEIGHT / 2] : arms.shift()!));
    return at;
  }
  // Round a cycle if there is one, so that its bonds do not cross.
  const cycle = [0];
  while (cycle.length < 4) {
    const last = cartan[cycle[cycle.length - 1]];
    const left = [0, 1, 2, 3].filter((j) => !cycle.includes(j));
    cycle.push(left.find((j) => last[j] !== 0) ?? left[0]);
  }
  const corners: [number, number][] = [
    [70, 18],
    [WIDTH - 70, 18],
    [WIDTH - 70, HEIGHT - 18],
    [70, HEIGHT - 18],
  ];
  cycle.forEach((v, k) => (at[v] = corners[k]));
  return at;
}

/** The Coxeter diagram of the group; a click on a node rings it or takes its ring away. */
export function RingPicker({
  group,
  names,
  uniform,
  ring,
  onChange,
}: {
  group: Subgroup;
  names: string[];
  uniform: Honeycomb['uniform'];
  ring: number;
  onChange: (ring: number) => void;
}) {
  const at = places(group.cartan);
  const bonds = group.cartan.flatMap((row, i) =>
    row.flatMap((a, j) => (j > i && a !== 0 ? [{ i, j, p: a * group.cartan[j][i] }] : [])),
  );
  return (
    <div className={styles.rings} role="group" aria-label="Ringed nodes">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
        {bonds.map(({ i, j, p }) => {
          const [[x1, y1], [x2, y2]] = [at[i], at[j]];
          // Labels stand a third of the way along, where the diagonals of a square do not meet.
          const diagonal = x1 !== x2 && y1 !== y2 && bonds.length > 3;
          const t = diagonal ? 0.3 : 0.5;
          return (
            <g key={`${i}${j}`}>
              <line
                {...{ x1, y1, x2, y2 }}
                strokeDasharray={p === 4 ? '4 4' : p > 4 ? '1 4' : undefined}
              />
              {p !== 1 && (
                <text x={x1 + t * (x2 - x1)} y={y1 + t * (y2 - y1) + 4}>
                  {p > 4 ? '‖' : bondLabel(p)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {at.map(([x, y], i) => {
        const on = (ring & (1 << i)) !== 0;
        const next = ring ^ (1 << i);
        const possible = uniform.some((u) => u.ring === next);
        return (
          <button
            key={i}
            type="button"
            aria-label={`${names[i]} ringed`}
            aria-pressed={on}
            disabled={!possible}
            title={
              possible
                ? on
                  ? `Take the ring from ${names[i]}: its beams go`
                  : `Ring ${names[i]}: add the beams that its mirror halves`
                : next === 0
                  ? 'A honeycomb needs at least one ringed node'
                  : 'The edges of this honeycomb would lie outside the space'
            }
            style={{
              left: `${(100 * x) / WIDTH}%`,
              top: `${(100 * y) / HEIGHT}%`,
              color: orbitColour(group.orbits[i]),
            }}
            onClick={() => onChange(next)}
          >
            <i />
          </button>
        );
      })}
    </div>
  );
}
