import { inverse, symmetricEigen } from '../linalg/eigen';
import { apply, form, rotation, transvection, type Vec } from '../../math/forms';

/**
 * A simplicial chamber {x : ⟨n_i, x⟩ ≥ 0} of a spherical or hyperbolic reflection group, with unit
 * normals realising the cosine matrix K (⟨n_i, n_j⟩ = K_ij = −cos(π/m_ij)) in the form diag(eta),
 * moved so that an interior point (the incentre when it exists) is e_0 = (1, 0, …).
 */
export interface Chamber {
  eta: number[];
  normals: Vec[];
}

const TOL = 1e-9;

export function realiseChamber(K: number[][]): Chamber {
  const { values, vectors } = symmetricEigen(K);
  if (values.some((v) => Math.abs(v) < TOL)) throw new RangeError('degenerate Gram matrix');
  const eta = values.map(Math.sign);
  const normals = K.map((_, i) => values.map((v, k) => vectors[k][i] * Math.sqrt(Math.abs(v))));
  let p = interiorPoint(K, normals, eta);
  if (p[0] < 0) {
    // Choose the time orientation in which p is future pointing (an isometry of the form).
    p = p.map((x, k) => (k === 0 ? -x : x));
    normals.forEach((n) => (n[0] = -n[0]));
  }
  const e0 = eta.map((_, k) => (k === 0 ? 1 : 0));
  const T = transvection(eta, p, e0);
  return { eta, normals: normals.map((n) => apply(T, n)) };
}

/**
 * A unit point with ⟨n_i, p⟩ > 0. The incentre (⟨n_i, p⟩ = 1 for all i) if it lies in the model
 * space; otherwise, for hyperbolic chambers of infinite volume, the timelike direction found by
 * weighting the walls by the negative eigenvector of K⁻¹.
 */
function interiorPoint(K: number[][], normals: Vec[], eta: number[]): Vec {
  const Kinv = inverse(K);
  const point = (s: number[]) => {
    const a = Kinv.map((row) => row.reduce((t, x, j) => t + x * s[j], 0));
    return normals[0].map((_, k) => normals.reduce((t, n, j) => t + a[j] * n[k], 0));
  };
  const target = eta.some((e) => e < 0) ? -1 : 1;
  const { values, vectors } = symmetricEigen(Kinv);
  const candidates = [
    K.map(() => 1),
    vectors[0].map(Math.abs),
    ...K.map((_, k) => K.map((_, j) => (j === k ? 1 : 0.05))),
  ];
  if (target > 0 || values[0] >= 0) candidates.length = 1;
  for (const s of candidates) {
    const p = point(s);
    const q = form(eta, p, p);
    if (q * target > TOL) return p.map((x) => x / Math.sqrt(Math.abs(q)));
  }
  throw new RangeError('the chamber has no interior point in the model space');
}

/** Rotate the chamber about e_0 so that the spatial direction d points up (+x2). */
export function pointUp(normals: Vec[], d: Vec): Vec[] {
  const R = rotation(normals[0].length, Math.PI / 2 - Math.atan2(d[2], d[1]));
  return normals.map((n) => apply(R, n));
}
