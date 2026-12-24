import type { TodaModel } from '../api';
import { cholesky, inverse, symmetricEigen } from '../linalg/eigen';
import { coxeterProjection } from '../roots/projection';
import { buildAlgebra, finitePart, type Algebra } from './algebra';

/**
 * The Toda field theory of an algebra (see TodaModel).
 *
 * For g^{+n} the potential Σ e^{(α_i, φ)} over the simple roots has no minimum. As in (3.7)–(3.10)
 * of Fring and Whittington, "Lorentzian Toda field theories" (Rev. Math. Phys. 33, 2021), a root
 * β = −Σ n_i α_i is added, with n_i the marks on ĝ and 1 on the tail. For n = 1 this is their
 * theory (g̊)_{−2}, and β is their α_{−2} = k̄, a null vector; for n ≥ 2 it is the same step taken
 * from the longer tail, and β is null again.
 *
 * Their mass matrix (3.12) is the matrix of second derivatives of V in coordinates orthonormal
 * for a Euclidean form: the Lorentzian one with the sign of a unit timelike vector t reversed,
 *
 *   ⟨x, y⟩ = (x, y) + 2 (x, t)(y, t),   t = (2δ + α_{−1})/√2 = (k − k̄)/√2
 *
 * in the splitting Q(g) ⊕ Π^{1,1} ⊕ A_{n−1} of the root lattice. All its eigenvalues are positive.
 */
export function toda(alg: Algebra): TodaModel {
  const base = alg.spec.ext === null ? buildAlgebra({ ...alg.spec, ext: 0 }) : alg;
  const { r, size } = base;
  const form = base.gram.map((row) => row.map((x) => x / base.den));
  const lorentzian = (base.spec.ext ?? 0) > 0;
  const labels = [...base.marks, ...Array<number>(size - r).fill(1)];
  // The independent roots: α_1 … α_r for ĝ, whose α_0 is the dependent one, else all of them.
  const fields = lorentzian ? size : r;
  const free = form.slice(0, fields).map((row) => row.slice(0, fields));
  if (lorentzian) labels.push(1);
  const time = lorentzian ? timelike(free, base.marks) : null;
  const positive = time ? free.map((row, i) => row.map((x, j) => x + 2 * time[i] * time[j])) : free;
  const gram = close(positive, labels);

  // Orthonormal coordinates x of φ, those along g first: u = L x with gram = L Lᵀ.
  const L = cholesky(positive);
  const rows = [...L, last(L, labels)];
  const { values, vectors } = symmetricEigen(hessian(rows, labels));
  const along = (x: number[]) => L.map((row) => dot(row, x));
  const plane = planeOf(base);
  return {
    fields,
    labels,
    gram,
    masses: values.map((m) => Math.sqrt(m)),
    modes: vectors.map((v) => along(v[largest(v)] < 0 ? v.map((x) => -x) : v)),
    roots: rows.map((x) => along(x.map((c) => c / Math.hypot(...x)))),
    // e ↦ (α_i, e) is the coordinate of α_i itself; the roots of the tail are not seen in the
    // plane, but for α_0 = δ − θ.
    wheel: plane.map((p) => [
      ...p,
      ...Array.from({ length: fields - r }, (_, i) => (i ? 0 : -dot(p, base.marks))),
    ]),
    plane: plane.map((p) => {
      const g = inverse(free.slice(0, r).map((row) => row.slice(0, r)));
      return [...g.map((row) => dot(row, p)), ...Array<number>(fields - r).fill(0)];
    }),
    coordinates: inverse(L).map((row, i) => row.slice(0, i + 1)),
    runaway: time ? runaway(free, labels) : null,
  };
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

const largest = (v: number[]) =>
  v.reduce((best, x, i) => (Math.abs(x) > Math.abs(v[best]) + 1e-9 ? i : best), 0);

/** −Σ n_i row_i over the independent roots: the dependent one. */
const last = (rows: number[][], labels: number[]) =>
  rows[0].map((_, j) => -rows.reduce((s, row, i) => s + labels[i] * row[j], 0));

/** The products of the independent roots completed by those with the dependent root. */
function close(form: number[][], labels: number[]): number[][] {
  const row = last(form, labels);
  const corner = -row.reduce((s, x, i) => s + labels[i] * x, 0);
  return [...form.map((x, i) => [...x, row[i]]), [...row, corner]];
}

/** ∂²V at φ = 0 in the coordinates x: Σ n_i x_i x_iᵀ over the rows x_i of the roots. */
function hessian(rows: number[][], labels: number[]): number[][] {
  return rows[0].map((_, a) =>
    rows[0].map((_, b) => rows.reduce((s, x, i) => s + labels[i] * x[a] * x[b], 0)),
  );
}

/** (α_i, t) for t = (2δ + α_{−1})/√2, with δ = α_0 + Σ marks α_i. */
function timelike(form: number[][], marks: number[]): number[] {
  const r = marks.length;
  const t = form.map((_, i) => (i < r ? 2 * marks[i] : i === r ? 2 : i === r + 1 ? 1 : 0));
  return form.map((row) => dot(row, t) / Math.SQRT2);
}

/**
 * The negative m² of □φ = −Σ n_i α_i e^{(α_i, φ)} with the Lorentzian form B: linearised, the u_i
 * have the matrix B̄ D over all the roots, B̄ closed by the dependent one. It is similar to
 * √D B̄ √D, symmetric with one negative eigenvalue, that of the form.
 */
function runaway(form: number[][], labels: number[]): number {
  const full = close(form, labels);
  const root = labels.map(Math.sqrt);
  return symmetricEigen(full.map((row, i) => row.map((x, j) => root[i] * x * root[j]))).values[0];
}

/** The coordinates of α_1 … α_r in the Coxeter plane of g; for rank 1, on a line. */
function planeOf(alg: Algebra): number[][] {
  const g = finitePart(alg);
  if (g.size > 1) return coxeterProjection(g, 0);
  return [[Math.sqrt(g.gram[0][0] / g.den)], [0]];
}
