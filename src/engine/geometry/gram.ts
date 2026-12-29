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

/** The generalised Cartan matrix a_ij = 2(β_i, β_j)/(β_i, β_i) of the roots. */
export const cartanOf = ({ gram }: RootGram): number[][] =>
  gram.map((row, i) => row.map((x) => Math.round((2 * x) / gram[i][i])));

/**
 * The Cartan product a_ij a_ji = 4 g_ij² / (g_ii g_jj) of two real roots, an integer: 0, 1, 2, 3
 * when their mirrors meet at π/m with m = 2, 3, 4, 6; 4 when they are parallel (meet at
 * infinity); more when they never meet, at distance arccosh(√p / 2).
 */
function cartanProduct(gii: number, gjj: number, gij: number): number {
  return Math.round((4 * gij * gij) / (gii * gjj));
}

/** m of the angle π/m between mirrors with Cartan product p; 0 (m = ∞) when they do not meet. */
export function mOfProduct(p: number): number {
  return [2, 3, 4, 6][p] ?? 0;
}

/** m for roots i and j of a chamber, whose inner products are non-positive. */
export function coxeterM({ gram }: RootGram, i: number, j: number): number {
  if (gram[i][j] > 0) throw new RangeError('the roots do not bound a chamber');
  return mOfProduct(cartanProduct(gram[i][i], gram[j][j], gram[i][j]));
}

export function cosineMatrix({ gram }: RootGram): number[][] {
  return gram.map((row, i) => row.map((g, j) => g / Math.sqrt(gram[i][i] * gram[j][j])));
}

/**
 * Spherical, Euclidean or hyperbolic as the Gram determinant of three roots is positive, zero or
 * negative: inside a Lorentzian space a 3-space has at most one negative direction. Exact for
 * the integer Gram matrices (times den) used here.
 */
export function gramGeometry([a, b, c]: number[][]): Geometry {
  const det =
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
    a[1] * (b[0] * c[2] - b[2] * c[0]) +
    a[2] * (b[0] * c[1] - b[1] * c[0]);
  return det > 0 ? 'spherical' : det === 0 ? 'euclidean' : 'hyperbolic';
}
