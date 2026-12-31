import type { KeyboardEvent } from 'react';
import type { AlgebraInfo, ClusterFan, Subgroup } from '../../../engine/api';
import { plural } from '../../format';
import shared from '../views.module.css';
import styles from './cluster.module.css';
import { variableName } from './variables';

const [W, H] = [196, 118];
const NODES = [
  [W / 2, 20],
  [34, 96],
  [W - 34, 96],
] as const;
const R = 13;

/**
 * The seed picked out: its quiver, whose nodes mutate it, and its three cluster variables, named
 * by their denominators. Node k is exchanged by crossing the edge opposite ray k.
 */
export function SeedCard({
  fan,
  seed,
  info,
  group,
  onMutate,
  onPoint,
}: {
  fan: ClusterFan;
  seed: number;
  info: AlgebraInfo;
  group: Subgroup;
  onMutate: (cone: number) => void;
  /** The pointer is on the node that leads to this cone, or on none (−1). */
  onPoint: (cone: number) => void;
}) {
  const b = (i: number, j: number) => fan.exchange[9 * seed + 3 * i + j];
  const steps = fan.steps[seed];
  return (
    <figure
      className={`${shared.card} ${styles.seed}`}
      aria-label="The seed picked out"
      title="The exchange matrix of the seed as a quiver, and its cluster variables"
    >
      <h2>{steps === 0 ? 'The first seed' : `${plural(steps, 'mutation')} away`}</h2>
      <p>Click a node to mutate there</p>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <marker
            id="quiver-arrow"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0.5L8 4L0 7.5z" fill="var(--muted)" />
          </marker>
        </defs>
        {[
          [0, 1],
          [0, 2],
          [1, 2],
        ].map(([i, j]) => {
          if (b(i, j) === 0) return null;
          const [s, t] = b(i, j) > 0 ? [i, j] : [j, i];
          return (
            <Arrow
              key={`${i}${j}`}
              from={NODES[s]}
              to={NODES[t]}
              label={weight(b(s, t), b(t, s))}
            />
          );
        })}
        {NODES.map(([x, y], k) => {
          const to = fan.neighbours[3 * seed + k];
          const mutate = () => to >= 0 && onMutate(to);
          const key = (e: KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            mutate();
          };
          return (
            <g
              key={k}
              className={styles.node}
              role="button"
              tabIndex={0}
              aria-label={`mutate at ${k + 1}`}
              aria-disabled={to < 0}
              onClick={mutate}
              onKeyDown={key}
              onPointerEnter={() => onPoint(to)}
              onPointerLeave={() => onPoint(-1)}
            >
              <title>
                {to < 0
                  ? 'The cluster beyond is too small to have been computed'
                  : `Exchange variable ${k + 1}: cross the edge opposite it`}
              </title>
              <circle cx={x} cy={y} r={R} />
              <text x={x} y={y + 4}>
                {k + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <dl className={styles.variables}>
        {[0, 1, 2].map((k) => {
          const name = variableName(fan, seed, k, info, group);
          return (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k + 1}</dt>
              <dd title={name}>{name}</dd>
            </div>
          );
        })}
      </dl>
    </figure>
  );
}

/** The entries of the exchange matrix on an arrow; nothing when both are 1. */
function weight(bij: number, bji: number): string {
  const [a, b] = [Math.abs(bij), Math.abs(bji)];
  return a === b ? (a === 1 ? '' : String(a)) : `${a}, ${b}`;
}

function Arrow({
  from,
  to,
  label,
}: {
  from: readonly [number, number];
  to: readonly [number, number];
  label: string;
}) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  const [ux, uy] = [dx / length, dy / length];
  const gap = R + 4;
  const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  // Beside the middle of the arrow, on the outer side of the triangle.
  const out = [mx - W / 2, my - H * 0.6];
  const side = out[0] * -uy + out[1] * ux >= 0 ? 1 : -1;
  return (
    <>
      <line
        className={styles.arrow}
        x1={from[0] + ux * gap}
        y1={from[1] + uy * gap}
        x2={to[0] - ux * gap}
        y2={to[1] - uy * gap}
        markerEnd="url(#quiver-arrow)"
      />
      {label && (
        <text className={styles.weight} x={mx - uy * side * 15} y={my + ux * side * 11 + 4}>
          {label}
        </text>
      )}
    </>
  );
}
