/** Knots and links as closed polygons in space, seen along the third axis. */
import { determinant } from '../src/engine/linalg/exact';

interface Crossing {
  /** Where on either polygon, as edge + share of it, and which way the upper strand crosses. */
  over: number;
  under: number;
  sign: number;
}

/** Where polygon a passes over polygon b, seen along the third axis. */
function crossings(a: number[][], b: number[][]): Crossing[] {
  const found: Crossing[] = [];
  const next = (p: number[][], i: number) => p[(i + 1) % p.length];
  a.forEach((p, i) => {
    const q = next(a, i);
    b.forEach((r, j) => {
      if (a === b && (i === j || (i + 1) % a.length === j || (j + 1) % a.length === i)) return;
      const s = next(b, j);
      const [ux, uy, vx, vy] = [q[0] - p[0], q[1] - p[1], s[0] - r[0], s[1] - r[1]];
      const det = ux * vy - uy * vx;
      const [wx, wy] = [r[0] - p[0], r[1] - p[1]];
      const [t, m] = [(wx * vy - wy * vx) / det, (wx * uy - wy * ux) / det];
      if (!(t >= 0 && t < 1 && m >= 0 && m < 1)) return;
      if (p[2] + t * (q[2] - p[2]) > r[2] + m * (s[2] - r[2]))
        found.push({ over: i + t, under: j + m, sign: Math.sign(det) });
    });
  });
  return found;
}

/** The linking number: the signed count of the places where one passes over the other. */
export const linking = (a: number[][], b: number[][]) =>
  crossings(a, b).reduce((s, c) => s + c.sign, 0);

/** The Alexander polynomial at t, up to a power of t, from the crossings of a diagram. */
export function alexander(p: number[][], t = 2): number {
  const all = crossings(p, p).sort((a, b) => a.under - b.under);
  const n = all.length;
  if (n < 2) return 1;
  // Arc k runs from the crossing k − 1, where it comes up, to the crossing k, where it goes under.
  const arc = (at: number) => {
    const k = all.findIndex((c) => at < c.under);
    return k < 0 ? 0 : k;
  };
  const rows = all.map((c, k) => {
    const row = Array<number>(n).fill(0);
    const [before, after] = c.sign > 0 ? [k, (k + 1) % n] : [(k + 1) % n, k];
    row[arc(c.over)] += 1 - t;
    row[before] += t;
    row[after] -= 1;
    return row;
  });
  let d = determinant(rows.slice(1).map((r) => r.slice(1)));
  if (d < 0n) d = -d;
  while (d && d % BigInt(t) === 0n) d /= BigInt(t);
  return Number(d);
}
