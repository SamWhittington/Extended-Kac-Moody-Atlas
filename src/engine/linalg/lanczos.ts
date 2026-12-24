import { rng } from '../layout/random';
import { bandCholesky, bandSolve, bandTimes, type Band } from './band';
import { symmetricEigen } from './eigen';

/** Vectors added at once: eigenvalues up to this multiplicity are found together. */
const BLOCK = 6;

export interface LowestEigenpairs {
  /** Ascending. */
  values: Float64Array;
  /** One per value, orthonormal in M. */
  vectors: Float64Array[];
}

/**
 * The lowest `count` solutions of K u = λ M u for positive definite band matrices, by block
 * Lanczos iteration on K⁻¹M in the inner product of M. The basis is kept orthogonal throughout
 * (twice is enough), so that no eigenvalue is found twice.
 */
export function lowestEigenpairs(K: Band, M: Band, count: number): LowestEigenpairs {
  const n = K.size;
  if (count > n) throw new RangeError('more eigenvalues than unknowns');
  const L = bandCholesky(K);
  const next = rng(7);
  const basis: Float64Array[] = [];
  const images: Float64Array[] = []; // M times the basis
  const steps = Math.min(n, 2 * count + 16 * BLOCK);
  const T = Array.from({ length: steps }, () => new Array<number>(steps).fill(0));

  /** Make w orthogonal to the basis, adding what is taken off to `parts`, and append it. */
  const append = (w: Float64Array, parts: number[] | null) => {
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < basis.length; j++) {
        const c = dot(w, images[j]);
        if (parts) parts[j] += c;
        axpy(-c, basis[j], w);
      }
    }
    const image = new Float64Array(n);
    bandTimes(M, w, image);
    const norm = Math.sqrt(dot(w, image));
    if (!(norm > 0) || basis.length === steps) return norm;
    const s = 1 / norm;
    for (let i = 0; i < n; i++) {
      w[i] *= s;
      image[i] *= s;
    }
    basis.push(w);
    images.push(image);
    return norm;
  };

  for (let b = 0; b < BLOCK; b++)
    append(
      Float64Array.from({ length: n }, () => next() - 0.5),
      null,
    );
  for (let j = 0; j < basis.length; j++) {
    const w = images[j].slice();
    bandSolve(L, w);
    const parts = new Array<number>(steps).fill(0);
    const before = basis.length;
    const norm = append(w, parts);
    if (basis.length > before) parts[before] = norm;
    for (let i = 0; i < steps; i++) T[i][j] = parts[i];
  }
  const m = basis.length;
  const S = T.slice(0, m).map((row, i) => row.slice(0, m).map((x, j) => (x + T[j][i]) / 2));
  const ritz = symmetricEigen(S);
  const values = new Float64Array(count);
  const vectors: Float64Array[] = [];
  for (let k = 0; k < count; k++) {
    values[k] = 1 / ritz.values[m - 1 - k];
    const u = new Float64Array(n);
    ritz.vectors[m - 1 - k].forEach((c, j) => axpy(c, basis[j], u));
    vectors.push(u);
  }
  return { values, vectors };
}

/** Four partial sums run side by side, which the processor can add at once. */
function dot(a: Float64Array, b: Float64Array): number {
  const n = a.length;
  const whole = n - (n % 4);
  let [s0, s1, s2, s3] = [0, 0, 0, 0];
  for (let i = 0; i < whole; i += 4) {
    s0 += a[i] * b[i];
    s1 += a[i + 1] * b[i + 1];
    s2 += a[i + 2] * b[i + 2];
    s3 += a[i + 3] * b[i + 3];
  }
  for (let i = whole; i < n; i++) s0 += a[i] * b[i];
  return s0 + s1 + s2 + s3;
}

function axpy(c: number, x: Float64Array, y: Float64Array): void {
  for (let i = 0; i < x.length; i++) y[i] += c * x[i];
}
