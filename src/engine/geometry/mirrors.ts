import type { DiskScene } from '../api';
import type { Vec } from '../../math/forms';
import { dot } from '../../math/potential';

/** The three rows of a covector or vector array of a DiskScene. */
export const rows = (a: Float64Array): Vec[] =>
  [0, 1, 2].map((i) => Array.from(a.subarray(3 * i, 3 * i + 3)));

/**
 * Every mirror n of a rank-3 group with n · x ≤ reach for a point x of the chamber, once, as a
 * unit covector with the chamber on its positive side, and the wall whose image it is. Each is
 * reached from the one before it on the way down to a wall, by the first reflection that leads
 * down.
 */
export function visitMirrors(
  d: DiskScene,
  x: Vec,
  reach: number,
  visit: (n: Vec, value: number, wall: number) => void,
): void {
  const [covectors, vectors] = [rows(d.covectors), rows(d.vectors)];
  const stack = covectors.map((n, wall) => ({ n, wall }));
  for (let top = stack.pop(); top; top = stack.pop()) {
    const { n, wall } = top;
    visit(n, dot(n, x), wall);
    for (let i = 0; i < 3; i++) {
      // Two mirrors of a crystallographic group are at right angles, or (n, n′)² ≥ ¼.
      const k = dot(n, vectors[i]);
      if (k > -0.25) continue;
      const up = n.map((c, a) => c - 2 * k * covectors[i][a]);
      if (dot(up, x) > reach) continue;
      if (vectors.slice(0, i).every((v) => dot(up, v) < 0.25)) stack.push({ n: up, wall });
    }
  }
}

/** The orbits of the walls, numbered from 0: two that meet at the angle π/3 are conjugate. */
export function wallOrbits(m: DiskScene['m']): number[] {
  const orbit = [0, 1, 2];
  for (const k of [0, 1, 2, 0, 1]) {
    const [i, j] = [0, 1, 2].filter((w) => w !== k);
    if (m[k] === 3) orbit[i] = orbit[j] = Math.min(orbit[i], orbit[j]);
  }
  const names = [...new Set(orbit)];
  return orbit.map((o) => names.indexOf(o));
}
