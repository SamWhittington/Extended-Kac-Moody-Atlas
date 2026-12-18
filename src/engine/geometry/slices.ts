import type { Geometry } from '../api';
import { simpleConjugate, type Algebra } from '../algebra/algebra';
import { rank } from '../linalg/exact';
import { gramGeometry } from './gram';

/**
 * Slices among a pool of mirrors (Sect. 8 of the paper): sets of 3 or 4 real roots that, with
 * signs chosen to make their inner products non-positive, form a connected generalised Cartan
 * matrix; for 4, a Lorentzian one. Their types are the matrices up to reordering.
 */

/** Larger Cartan integers (mirrors very far apart) do not fit the type key and are left out. */
const MAX_ENTRY = 255;
export interface Pool {
  roots: number[][];
  height: number[];
  /** Weyl orbit of each root. */
  orbit: number[];
  /** Gram matrix (times den), flat P × P. */
  gram: Float64Array;
}

export interface Realisation {
  idx: number[];
  /** Sign of each root that makes the inner products non-positive. */
  signs: number[];
  /** Gram matrix of the signed roots (times den). */
  gram: number[][];
  cartan: number[][];
  geometry: Geometry;
  cost: number;
}

/** The given mirrors, with their Gram matrix and orbits. */
export function makePool(alg: Algebra, roots: number[][]): Pool {
  const P = roots.length;
  const B = roots.map((r) => alg.gram.map((row) => row.reduce((s, x, j) => s + x * r[j], 0)));
  const gram = new Float64Array(P * P);
  for (let i = 0; i < P; i++) {
    for (let j = i; j < P; j++) {
      const g = roots[i].reduce((s, x, k) => s + x * B[j][k], 0);
      gram[i * P + j] = gram[j * P + i] = g;
    }
  }
  return {
    roots,
    height: roots.map((r) => r.reduce((s, c) => s + c, 0)),
    orbit: roots.map((r) => alg.orbits[simpleConjugate(alg.cartan, r)]),
    gram,
  };
}

/**
 * Every type realised by `size` mirrors of the pool, keyed canonically, with its cheapest
 * realisation. Only sets containing an anchor are tried, if given, and only the first `among`
 * mirrors are used, if given.
 */
export function realisedTypes(
  pool: Pool,
  size: 3 | 4,
  { anchors, among }: { anchors?: number[]; among?: number } = {},
): Map<string, Realisation> {
  const P = among ?? pool.roots.length;
  const best = new Map<string, Realisation>();
  const consider = (idx: number[]) => {
    const c = signedCartan(pool, idx);
    if (!c) return;
    const key = canonicalKey(c.cartan);
    const cost = idx.reduce((s, i) => s + pool.height[i], 0);
    const old = best.get(key);
    if (old && old.cost <= cost) return;
    const r = realise(pool, idx, c.signs, c.cartan, cost);
    if (r) best.set(key, r);
  };
  for (const a of anchors ?? Array.from({ length: P }, (_, i) => i)) {
    // Without anchors each set is taken once, from its first member.
    const start = anchors ? 0 : a + 1;
    for (let j = start; j < P; j++) {
      if (j === a) continue;
      for (let k = j + 1; k < P; k++) {
        if (k === a) continue;
        if (size === 3) {
          consider([a, j, k]);
          continue;
        }
        for (let l = k + 1; l < P; l++) {
          if (l !== a && lorentzian(pool.gram, pool.roots.length, a, j, k, l))
            consider([a, j, k, l]);
        }
      }
    }
  }
  return best;
}

/**
 * Signs making the inner products non-positive, (s_i β_i, s_j β_j) ≤ 0, propagated along the
 * non-zero ones, and the Cartan matrix of the signed roots; null if the set is not connected,
 * no signs work, or an entry is too large.
 */
function signedCartan(pool: Pool, idx: number[]): { signs: number[]; cartan: number[][] } | null {
  const P = pool.roots.length;
  const n = idx.length;
  const G = pool.gram;
  const signs = [1, 0, 0, 0].slice(0, n);
  let reached = 1;
  for (let pass = 1; pass < n; pass++) {
    for (let x = 0; x < n; x++) {
      if (!signs[x]) continue;
      for (let y = 0; y < n; y++) {
        const g = G[idx[x] * P + idx[y]];
        if (y === x || g === 0) continue;
        const s = g > 0 ? -signs[x] : signs[x];
        if (!signs[y]) {
          signs[y] = s;
          reached++;
        } else if (signs[y] !== s) return null;
      }
    }
  }
  if (reached < n) return null;
  const cartan: number[][] = [];
  for (let x = 0; x < n; x++) {
    const row: number[] = [];
    const gxx = G[idx[x] * P + idx[x]];
    for (let y = 0; y < n; y++) {
      const a = Math.round((2 * signs[x] * signs[y] * G[idx[x] * P + idx[y]]) / gxx) + 0;
      if (a < -MAX_ENTRY) return null;
      row.push(a);
    }
    cartan.push(row);
  }
  return { signs, cartan };
}

/** The realisation, with its geometry, or null if three roots of zero Gram determinant do not form an affine slice. */
function realise(
  pool: Pool,
  idx: number[],
  signs: number[],
  cartan: number[][],
  cost: number,
): Realisation | null {
  const P = pool.roots.length;
  const gram = idx.map((i, x) => idx.map((j, y) => signs[x] * signs[y] * pool.gram[i * P + j] + 0));
  let geometry: Geometry = 'hyperbolic'; // four mirrors: Lorentzian, checked by the caller
  if (idx.length === 3) {
    geometry = gramGeometry(gram);
    // Dependent roots, or a product with mirrors that never meet, have no affine realisation.
    if (geometry === 'euclidean' && (rank(idx.map((i) => pool.roots[i])) < 3 || far(cartan)))
      return null;
  }
  return { idx, signs, gram, cartan, geometry, cost };
}

/** Two of the mirrors never meet: a Cartan product above 4. */
export const far = (cartan: number[][]) =>
  cartan.some((row, i) => row.some((a, j) => i !== j && a * cartan[j][i] > 4));

/**
 * The Cartan matrix up to reordering. Each ordered pair of entries a_xy, a_yx is 16 bits; the
 * first three pairs form one number and the rest another, compared in turn over the orderings.
 */
function canonicalKey(cartan: number[][]): string {
  const n = cartan.length;
  const code = (x: number, y: number) => -cartan[x][y] * 256 - cartan[y][x];
  // The least key begins with the least code of an ordered pair: only those orderings compete.
  let first = Infinity;
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) if (x !== y) first = Math.min(first, code(x, y));
  let [hi, lo] = [Infinity, Infinity];
  for (const p of PERMS[n]) {
    if (code(p[0], p[1]) !== first) continue;
    let [h, l, count] = [0, 0, 0];
    for (let x = 0; x < n; x++) {
      for (let y = x + 1; y < n; y++) {
        const c = code(p[x], p[y]);
        if (count++ < 3) h = h * 65536 + c;
        else l = l * 65536 + c;
      }
    }
    if (h < hi || (h === hi && l < lo)) [hi, lo] = [h, l];
  }
  return `${hi}/${lo}`;
}

/**
 * Whether four mirrors span a Lorentzian space: det < 0, which signs do not change. Read from
 * the pool directly (Laplace expansion along the first two rows), as most sets fail it.
 */
function lorentzian(
  G: Float64Array,
  P: number,
  a: number,
  b: number,
  c: number,
  d: number,
): boolean {
  const r = [a, b, c, d];
  const top = (x: number, y: number) =>
    G[a * P + r[x]] * G[b * P + r[y]] - G[a * P + r[y]] * G[b * P + r[x]];
  const low = (x: number, y: number) =>
    G[c * P + r[x]] * G[d * P + r[y]] - G[c * P + r[y]] * G[d * P + r[x]];
  const det =
    top(0, 1) * low(2, 3) -
    top(0, 2) * low(1, 3) +
    top(0, 3) * low(1, 2) +
    top(1, 2) * low(0, 3) -
    top(1, 3) * low(0, 2) +
    top(2, 3) * low(0, 1);
  return det < 0;
}

const PERMS: Record<number, number[][]> = { 3: permutations(3), 4: permutations(4) };

function permutations(n: number): number[][] {
  if (n === 1) return [[0]];
  return permutations(n - 1).flatMap((p) =>
    Array.from({ length: n }, (_, k) => [...p.slice(0, k), n - 1, ...p.slice(k)]),
  );
}
