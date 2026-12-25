import { symmetricEigen } from '../linalg/eigen';
import { form, identity, mul, type Mat, type Vec } from '../../math/forms';
import type { Regions } from './regions';

const TOL = 1e-9;
const ETA = [-1, 1, 1, 1];

/** A cusp of the chamber: the walls that meet there, and the regions that reach it. */
export interface Cusp {
  walls: Set<number>;
  /** Regions from which one can go on for ever by letters of those walls. */
  regions: Set<number>;
  /** The rank of the lattice of translations that fix it. */
  rank: 1 | 2;
}

/**
 * The cusps of a chamber with the given unit normals: where two walls are parallel, together with a
 * wall at right angles to both, or where three make an affine triangle.
 */
export function cuspsOf(normals: Vec[], { wall, from, live }: Regions): Cusp[] {
  const K = normals.map((a) => normals.map((b) => form(ETA, a, b)));
  const nodes = normals.map((_, i) => i);
  const found: { walls: Set<number>; rank: 1 | 2 }[] = [];
  for (const i of nodes)
    for (const j of nodes) {
      if (j <= i) continue;
      if (Math.abs(K[i][j] + 1) < TOL) {
        const across = nodes.filter((k) => Math.abs(K[i][k]) < TOL && Math.abs(K[j][k]) < TOL);
        found.push({ walls: new Set([i, j, ...across]), rank: 1 });
      }
      for (const k of nodes) {
        if (k <= j) continue;
        const three = [i, j, k];
        const least = symmetricEigen(three.map((a) => three.map((b) => K[a][b]))).values[0];
        const parallel = [K[i][j], K[i][k], K[j][k]].some((x) => Math.abs(x + 1) < TOL);
        if (Math.abs(least) < TOL && !parallel) found.push({ walls: new Set(three), rank: 2 });
      }
    }
  return found.map(({ walls, rank }) => {
    const regions = new Set(live.filter((i) => walls.has(wall[i])));
    for (let before = 0; before !== regions.size;) {
      before = regions.size;
      for (const i of regions) if (!from[i].some((j) => regions.has(j))) regions.delete(i);
    }
    return { walls, regions, rank };
  });
}

/** An isometry of the space and how often it counts. */
export interface Term {
  move: Mat;
  weight: number;
}

/** Terms of a sum taken one by one, then intervals that double, with these points in each. */
const SINGLE = 11;
const DOUBLINGS = 13;
const GAUSS = [
  [0.5 - Math.sqrt(0.15), 5 / 18],
  [0.5, 8 / 18],
  [0.5 + Math.sqrt(0.15), 5 / 18],
];

/** The isometry w⁻¹. */
export const inverseOf = (w: Mat): Mat =>
  w.map((_, i) => w.map((row, j) => ETA[i] * ETA[j] * row[i]));

/**
 * The powers p, p², p³ … of an isometry that fixes a cusp, for summing over them a function f that
 * falls like m^{−fall}. Some q = p^e is unipotent, so that qⁿ = 1 + n L + n² L²/2 with
 * L = log q for every real n. The sum over n is taken by itself at first and then as an integral,
 * Σ_{n > N} f(n) = ∫_{N+½} f + f′(N+½)/24, on intervals that double, with ∫_X f = X f(X)/(fall − 1)
 * for what is left.
 */
export function powers(p: Mat, fall: number): Term[] {
  const steps: Mat[] = [p];
  let L: Mat | null = null;
  for (let e = 1; e <= 12 && !L; e++) {
    if (e > 1) steps.push(mul(p, steps[e - 2]));
    L = logarithm(steps[e - 1]);
  }
  if (!L) throw new RangeError('the isometry fixes no cusp');
  const S = mul(L, L);
  const power = (n: number): Mat =>
    identity(4).map((row, a) => row.map((x, b) => x + n * L[a][b] + 0.5 * n * n * S[a][b]));
  const nodes: [n: number, weight: number][] = [];
  for (let n = 0; n <= SINGLE; n++) nodes.push([n, n === SINGLE ? 1 - 1 / 24 : 1]);
  nodes.push([SINGLE + 1, 1 / 24]);
  let at = SINGLE + 0.5;
  for (let k = 0; k < DOUBLINGS; k++, at *= 2)
    for (const [x, w] of GAUSS) nodes.push([at * (1 + x), at * w]);
  nodes.push([at, at / (fall - 1)]);
  return nodes.flatMap(([n, weight]) => {
    const q = power(n);
    return steps.map((step) => ({ move: mul(q, step), weight }));
  });
}

/** N − N²/2 for a unipotent isometry 1 + N other than 1; null for any other. */
function logarithm(q: Mat): Mat | null {
  const N = q.map((row, i) => row.map((x, j) => x - (i === j ? 1 : 0)));
  const N2 = mul(N, N);
  const size = (m: Mat) => Math.max(...m.flat().map(Math.abs));
  const scale = size(N);
  if (scale < 1e-6 || size(mul(N2, N)) > 1e-7 * scale ** 3 + 1e-9) return null;
  return N.map((row, i) => row.map((x, j) => x - 0.5 * N2[i][j]));
}
