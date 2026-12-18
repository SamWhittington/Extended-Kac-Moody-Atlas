import type { Geometry } from '../api';
import { pairing, simpleConjugate, type Algebra } from '../algebra/algebra';

/** Exact Gram matrix (times den) of a list of real roots, and the Weyl orbit of each. */
export interface RootGram {
  gram: number[][];
  orbits: number[];
}

export function rootGram(alg: Algebra, roots: number[][]): RootGram {
  if (roots.some((r) => r.length !== alg.size)) throw new RangeError('root of the wrong length');
  return {
    gram: roots.map((a) => roots.map((b) => pairing(alg.gram, a, b))),
    orbits: roots.map((r) => alg.orbits[simpleConjugate(alg.cartan, r)]),
  };
}

const M_OF_PRODUCT = [2, 3, 4, 6, 0];

/**
 * m with angle π/m between the mirrors of roots with Gram entries gii, gjj, gij, if they bound
 * a chamber: (β_i, β_j) ≤ 0 and a_ij a_ji = 4 g_ij² / (g_ii g_jj) ∈ {0, 1, 2, 3, 4} (4: m = ∞).
 */
export function bondM(gii: number, gjj: number, gij: number): number | null {
  if (gij > 0) return null;
  const k = M_OF_PRODUCT.findIndex((_, p) => 4 * gij * gij === p * gii * gjj);
  return k < 0 ? null : M_OF_PRODUCT[k];
}

export function coxeterM({ gram }: RootGram, i: number, j: number): number {
  const m = bondM(gram[i][i], gram[j][j], gram[i][j]);
  if (m === null) throw new RangeError('the roots do not bound a Coxeter chamber');
  return m;
}

export function cosineMatrix({ gram }: RootGram): number[][] {
  return gram.map((row, i) => row.map((g, j) => g / Math.sqrt(gram[i][i] * gram[j][j])));
}

/** Spherical, Euclidean or hyperbolic as 1/p + 1/q + 1/r is >, = or < 1 (exact, in twelfths). */
export function triangleGeometry(m: number[]): Geometry {
  const s = m.reduce((t, x) => t + (x === 0 ? 0 : 12 / x), 0);
  return s > 12 ? 'spherical' : s === 12 ? 'euclidean' : 'hyperbolic';
}
