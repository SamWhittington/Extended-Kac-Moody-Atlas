import type { AlgebraSpec } from '../api';
import { headData } from './finite';
import { validateSpec } from '../../spec';

/**
 * A finite, affine or n-extended algebra. Gram matrix (α_i, α_j) = gram[i][j] / den exactly;
 * cartan[i][j] = <α_j, α_i^∨> = 2 (α_i, α_j) / (α_i, α_i).
 */
export interface Algebra {
  spec: AlgebraSpec;
  /** Rank of the finite algebra g, or of the head of a twisted type. */
  r: number;
  /** Number of simple roots. */
  size: number;
  cartan: number[][];
  gram: number[][];
  den: number;
  /** Coefficients of δ − α_0 over g: the highest root θ, or for a twisted type see headData. */
  marks: number[];
  /** Weyl orbit of each simple root. */
  orbits: number[];
}

export function buildAlgebra(spec: AlgebraSpec): Algebra {
  validateSpec(spec);
  const { cartan: Ag, sym, den, marks } = headData(spec);
  const r = Ag.length;
  const n = spec.ext;
  const size = n === null ? r : r + 1 + n;
  const gram = Array.from({ length: size }, () => Array<number>(size).fill(0));
  for (let i = 0; i < r; i++) for (let j = 0; j < r; j++) gram[i][j] = sym[i] * Ag[i][j];
  if (n !== null) {
    // α_0 = δ − θ: (α_i, α_0) = −(α_i, θ), (α_0, α_0) = 2; the tail is a path of long roots.
    for (let i = 0; i < r; i++) {
      const pair = marks.reduce((s, m, j) => s + gram[i][j] * m, 0);
      gram[i][r] = gram[r][i] = -pair;
    }
    for (let k = r; k < size; k++) gram[k][k] = 2 * den;
    for (let k = r + 1; k < size; k++) gram[k - 1][k] = gram[k][k - 1] = -den;
  }
  const cartan = gram.map((row, i) =>
    row.map((g) => {
      const a = (2 * g) / gram[i][i];
      if (!Number.isInteger(a)) throw new Error(`non-integral Cartan entry ${a}`);
      return a;
    }),
  );
  return { spec, r, size, cartan, gram, den, marks, orbits: weylOrbits(cartan) };
}

/** The finite head g on its own: the first r simple roots, as normalised in the algebra. */
export function finitePart(alg: Algebra): Algebra {
  const cut = (m: number[][]) => m.slice(0, alg.r).map((row) => row.slice(0, alg.r));
  const cartan = cut(alg.cartan);
  return {
    ...alg,
    spec: { ...alg.spec, ext: null },
    size: alg.r,
    cartan,
    gram: cut(alg.gram),
    orbits: weylOrbits(cartan),
  };
}

/** Simple roots α_i, α_j are W-conjugate iff joined by a path of single bonds. */
function weylOrbits(cartan: number[][]): number[] {
  const n = cartan.length;
  const label = Array<number>(n).fill(-1);
  let next = 0;
  for (let s = 0; s < n; s++) {
    if (label[s] >= 0) continue;
    label[s] = next;
    const stack = [s];
    while (stack.length) {
      const i = stack.pop()!;
      for (let j = 0; j < n; j++) {
        if (label[j] < 0 && cartan[i][j] * cartan[j][i] === 1) {
          label[j] = next;
          stack.push(j);
        }
      }
    }
    next++;
  }
  return label;
}

/** (u, v) · den for integer coefficient vectors. */
export function pairing(gram: number[][], u: ArrayLike<number>, v: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < gram.length; i++) {
    if (u[i] === 0) continue;
    for (let j = 0; j < gram.length; j++) s += u[i] * gram[i][j] * v[j];
  }
  return s;
}

/**
 * The simple root W-conjugate to the real root β, found by lowering its height with reflections
 * s_i where ⟨β, α_i^∨⟩ > 0. Throws if β is not a real root.
 */
export function simpleConjugate(cartan: number[][], beta: number[]): number {
  const b = beta.every((c) => c <= 0) ? beta.map((c) => -c) : [...beta];
  const coroot = (i: number) => cartan[i].reduce((s, a, j) => s + a * b[j], 0);
  for (;;) {
    if (b.some((c) => c < 0)) throw new RangeError('not a root');
    const height = b.reduce((s, c) => s + c, 0);
    if (height === 1) return b.indexOf(1);
    const i = b.findIndex((_, k) => coroot(k) > 0);
    if (i < 0) throw new RangeError('not a real root');
    b[i] -= coroot(i);
  }
}
