import styles from './glass.module.css';

const WIDTH = 270;
const HEIGHT = 236;
const MARGIN = 12;

/**
 * The automaton as a graph: its states in the colours of their panes, an arrow for every letter
 * that leads on. The ring follows the pane under the pointer.
 */
export function AutomatonGraph({
  next,
  positions,
  colours,
  names,
  at,
  lit,
  onPick,
}: {
  /** nodes × 3: where each generator leads, −1 for nowhere. */
  next: Int16Array;
  /** nodes × 2, within the unit disk. */
  positions: Float32Array;
  colours: string[];
  /** The generators. */
  names: string[];
  /** The node of the pane under the pointer, or −1. */
  at: number;
  /** The node picked out, or −1. */
  lit: number;
  onPick: (node: number) => void;
}) {
  const count = colours.length;
  // The layout fills its box, each way at its own scale.
  const span = [0, 1].map((a) => {
    const xs = Array.from({ length: count }, (_, k) => positions[2 * k + a]);
    return [Math.min(...xs), Math.max(...xs)];
  });
  const fit = (x: number, [lo, hi]: number[], size: number) =>
    hi - lo < 1e-6 ? size / 2 : MARGIN + ((x - lo) / (hi - lo)) * (size - 2 * MARGIN);
  const place = (k: number) => [
    fit(positions[2 * k], span[0], WIDTH),
    HEIGHT - fit(positions[2 * k + 1], span[1], HEIGHT),
  ];
  const r = Math.min(6.5, 5.4 * Math.sqrt(24 / Math.max(count, 12)));
  const arrows = Array.from(next, (to, i) => ({ from: Math.floor(i / 3), s: i % 3, to })).filter(
    (a) => a.to >= 0,
  );
  const [x, y] = place(Math.max(at, 0));
  return (
    <svg
      className={styles.graph}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="group"
      aria-label="The automaton"
    >
      <defs>
        <marker
          id="glass-arrow"
          viewBox="0 0 6 6"
          refX="5.5"
          refY="3"
          markerWidth="4.5"
          markerHeight="4.5"
          orient="auto"
        >
          <path d="M0 0.6L6 3L0 5.4z" fill="var(--muted)" />
        </marker>
      </defs>
      <g className={styles.arrows} data-busy={at >= 0}>
        {arrows.map(({ from, to, s }) => {
          const [[ax, ay], [bx, by]] = [place(from), place(to)];
          const d = Math.hypot(bx - ax, by - ay) || 1;
          const [ux, uy] = [(bx - ax) / d, (by - ay) / d];
          return (
            <line
              key={`${from}/${s}`}
              data-on={from === at}
              x1={ax + ux * r}
              y1={ay + uy * r}
              x2={bx - ux * (r + 1)}
              y2={by - uy * (r + 1)}
              markerEnd="url(#glass-arrow)"
            />
          );
        })}
      </g>
      {colours.map((c, k) => {
        const [cx, cy] = place(k);
        const letters = names.filter((_, s) => next[3 * k + s] >= 0).join(', ');
        return (
          <circle
            key={k}
            className={styles.state}
            cx={cx}
            cy={cy}
            r={k === lit ? r + 1.6 : r}
            fill={c}
            opacity={lit < 0 || k === lit ? 1 : 0.3}
            role="button"
            tabIndex={0}
            aria-pressed={k === lit}
            aria-label={`State ${k + 1}, leads on by ${letters || 'no letter'}`}
            onClick={() => onPick(k)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onPick(k);
            }}
          />
        );
      })}
      <circle
        className={styles.ring}
        r={r + 3.6}
        style={{ transform: `translate(${x}px, ${y}px)`, opacity: at < 0 ? 0 : 1 }}
      />
    </svg>
  );
}
