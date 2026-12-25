import type { KnotPart } from '../api';
import { complexEigen } from '../linalg/eigen';
import { nullspace } from '../linalg/nullspace';
import type { Algebra } from './algebra';
import { coxeterMatrix, coxeterOrder } from './coxeter';

/**
 * The Coxeter element w as a motion. The space V of the roots, taken over the complex numbers,
 * is a sum of parts that w moves separately, and in each of them w belongs to a flow w^t:
 *
 * - an eigenvector v of w with eigenvalue e^{2πia} gives a complex coordinate z(β) = (v̄, β), which
 *   w^t turns by a t whole turns. The eigenvectors for a and 1 − a are conjugate, and give the
 *   coordinates z and z̄ of one real plane. Where w reverses an axis, z is real, and half a turn
 *   carries it through a second dimension.
 * - beyond affine type two null eigenvectors, for the spectral radius λ and for 1/λ, give two real
 *   coordinates, which w^t multiplies by λ^t and λ^{−t}.
 * - for affine type w leaves δ alone and moves a second vector f to f + cδ. The coordinate d along
 *   f (the defect) is constant, and the level, that along δ, grows by c d t. The form gives δ the
 *   length 0 and the level no scale of its own: it is measured so that c = RATE.
 *
 * The coordinates have the scale of the invariant form: of the squares of the first kind and d²,
 * the sum over all real planes and axes, less 2ab for the second kind, is (β, β).
 */
export interface FlowPart extends KnotPart {
  /** The two coordinates of a root in the part, as functionals on coefficient vectors. */
  x: number[];
  y: number[];
}

interface Complex {
  re: number[];
  im: number[];
}

/** Two eigenvalues nearer than this (turns) are one; the double 1 of an affine w splits by ε. */
const SAME = 1e-6;
const FIXED = 1e-4;
/** Angles are recognised as fractions of a turn up to this denominator. */
const DENOMINATOR = 60;
/** What w adds to the level of a root of defect 1, in the unit chosen for the level. */
const RATE = 1;

export function flowParts(alg: Algebra): FlowPart[] {
  const w = coxeterMatrix(alg.cartan, coxeterOrder(alg.cartan).order);
  const B = alg.gram.map((row) => row.map((g) => g / alg.den));
  const turns = eigenvalueTurns(w).flatMap((a) => turningParts(w, B, a));
  turns.sort((p, q) => p.turns - q.turns);
  if (alg.spec.ext === null) return turns;
  return [...turns, alg.spec.ext === 0 ? shiftPart(alg, w, B) : stretchPart(w, B)];
}

/** The angles in (0, ½] turns of the eigenvalues of w on the unit circle, each once. */
function eigenvalueTurns(w: number[][]): number[] {
  const found: number[] = [];
  for (const [re, im] of complexEigen(w).values) {
    if (Math.abs(Math.hypot(re, im) - 1) > SAME) continue;
    const a = Math.abs(Math.atan2(im, re)) / (2 * Math.PI);
    if (a > FIXED && !found.some((b) => Math.abs(a - b) < SAME)) found.push(a);
  }
  return found.map((a) => {
    const f = fraction(a);
    return f ? f[0] / f[1] : a;
  });
}

/** a as a fraction p/q in lowest terms with q ≤ 60, if it is one. */
export function fraction(a: number): [number, number] | null {
  for (let q = 1; q <= DENOMINATOR; q++) {
    const p = Math.round(a * q);
    if (Math.abs(a * q - p) < 1e-7 * q) return [p, q];
  }
  return null;
}

/** The parts for the eigenvalue e^{2πia}, 0 < a ≤ ½, and for its conjugate. */
function turningParts(w: number[][], B: number[][], a: number): FlowPart[] {
  const part = (turns: number, v: Complex, size: number): FlowPart => ({
    kind: 'turn',
    turns,
    fraction: fraction(turns),
    rate: 0,
    x: apply(B, v.re).map((c) => size * c),
    y: apply(B, v.im).map((c) => -size * c),
  });
  const conjugate = (v: Complex): Complex => ({ re: v.re, im: v.im.map((c) => -c) });
  if (a < 0.5) {
    return orthonormal(eigenspace(w, a), B).flatMap((v) => [
      part(a, v, Math.SQRT2),
      part(1 - a, conjugate(v), Math.SQRT2),
    ]);
  }
  // Axes that w reverses: two of them span a real plane, which w turns by half a turn.
  const zero = w.map(() => 0);
  const real = nullspace(w.map((row, i) => row.map((x, j) => x + (i === j ? 1 : 0))));
  const axes = orthonormal(
    real.map((re) => ({ re, im: zero })),
    B,
  );
  const parts: FlowPart[] = [];
  for (let k = 0; k + 1 < axes.length; k += 2) {
    const v = { re: axes[k].re, im: axes[k + 1].re };
    parts.push(part(0.5, v, 1), part(0.5, conjugate(v), 1));
  }
  if (axes.length % 2) parts.push(part(0.5, axes[axes.length - 1], 1));
  return parts;
}

/** Eigenvectors of w for e^{2πia} that span its eigenspace over the complex numbers. */
function eigenspace(w: number[][], a: number): Complex[] {
  const n = w.length;
  const [c, s] = [Math.cos(2 * Math.PI * a), Math.sin(2 * Math.PI * a)];
  // (w − c)x + s y = 0 and (w − c)y − s x = 0 for v = x + iy; the solutions come with iv as well.
  const less = w.map((row, i) => row.map((x, j) => x - (i === j ? c : 0)));
  const times = (k: number, i: number) => w.map((_, j) => (i === j ? k : 0));
  const real = nullspace([
    ...less.map((row, i) => [...row, ...times(s, i)]),
    ...less.map((row, i) => [...times(-s, i), ...row]),
  ]);
  return real.map((v) => ({ re: v.slice(0, n), im: v.slice(n) }));
}

/**
 * An orthonormal basis, for the Hermitian form of B, of the space that these vectors span over the
 * complex numbers. The parts of the simple roots in that space are made orthogonal one after
 * another, so that the basis does not depend on how the space was found: α_1 has a coordinate only
 * along the first vector, if it has any.
 */
function orthonormal(span: Complex[], B: number[][]): Complex[] {
  const some = gramSchmidt(span, B);
  const simple = B.map((_, i) => {
    // The orthogonal projection of α_i: Σ_v (v̄, α_i) v.
    const e = { re: B.map((_, j) => (i === j ? 1 : 0)), im: B.map(() => 0) };
    return some.reduce<Complex>(
      (sum, v) => {
        const [p, q] = hermitian(v, e, B);
        return add(sum, v, p, q);
      },
      { re: B.map(() => 0), im: B.map(() => 0) },
    );
  });
  return gramSchmidt(simple, B);
}

function gramSchmidt(vectors: Complex[], B: number[][]): Complex[] {
  const basis: Complex[] = [];
  for (let v of vectors) {
    // Twice, so that rounding leaves nothing of the vectors before.
    for (const u of [...basis, ...basis]) {
      const [p, q] = hermitian(u, v, B);
      v = add(v, u, -p, -q);
    }
    const size = Math.sqrt(Math.max(0, hermitian(v, v, B)[0]));
    if (size < 1e-6) continue;
    basis.push({ re: v.re.map((x) => x / size), im: v.im.map((x) => x / size) });
  }
  return basis;
}

/** (ū, v) for the form B: real and imaginary part. */
function hermitian(u: Complex, v: Complex, B: number[][]): [number, number] {
  const [re, im] = [apply(B, v.re), apply(B, v.im)];
  return [dot(u.re, re) + dot(u.im, im), dot(u.re, im) - dot(u.im, re)];
}

/** v + (p + iq) u. */
function add(v: Complex, u: Complex, p: number, q: number): Complex {
  return {
    re: v.re.map((x, i) => x + p * u.re[i] - q * u.im[i]),
    im: v.im.map((x, i) => x + p * u.im[i] + q * u.re[i]),
  };
}

/**
 * The null eigenvectors e₊ and e₋ of a Lorentzian w for λ and 1/λ, with (e₊, e₋) = −1: a root is
 * a e₊ + b e₋ and a part at right angles to both. A boost along the flow is free, and is chosen so
 * that Σ a² = Σ b² over the simple roots.
 */
function stretchPart(w: number[][], B: number[][]): FlowPart {
  const lambda = Math.max(...complexEigen(w).values.map(([re, im]) => (im ? 0 : re)));
  const eigenvector = (x: number) =>
    nullspace(
      w.map((row, i) => row.map((c, j) => c - (i === j ? x : 0))),
      1e-6,
    )[0];
  const plus = eigenvector(lambda);
  let minus = eigenvector(1 / lambda);
  const k = -1 / dot(minus, apply(B, plus));
  minus = minus.map((x) => x * k);
  const a = apply(B, minus).map((x) => -x);
  const b = apply(B, plus).map((x) => -x);
  const boost = Math.sqrt(Math.hypot(...b) / Math.hypot(...a));
  // Positive on the sum of the simple roots, as the null eigenvectors of w are in the light cone.
  const sign = Math.sign(a.reduce((s, x) => s + x, 0)) || 1;
  return {
    kind: 'stretch',
    turns: 0,
    fraction: null,
    rate: Math.log(lambda),
    x: a.map((x) => sign * boost * x),
    y: b.map((x) => (sign * x) / boost),
  };
}

/** The part of an affine w spanned by δ and f, with w f = f + cδ and (f, f) = 1: (d, level). */
function shiftPart(alg: Algebra, w: number[][], B: number[][]): FlowPart {
  const delta = [...alg.marks, 1];
  const once = w.map((row, i) => row.map((x, j) => x - (i === j ? 1 : 0)));
  const twice = once.map((row) =>
    once.map((_, j) => row.reduce((s, x, k) => s + x * once[k][j], 0)),
  );
  // The form vanishes on δ, so any vector of the plane that is not a multiple of δ gives f.
  const plane = nullspace(twice);
  const norm = (v: number[]) => dot(v, apply(B, v));
  const [f0] = plane.sort((u, v) => norm(v) - norm(u));
  const f = f0.map((x) => x / Math.sqrt(norm(f0)));
  const c = apply(once, f)[alg.r] / delta[alg.r];
  const defect = apply(B, f);
  // What is left of a root when its other coordinates are taken away is a multiple of δ, read off
  // at α_0: this is the functional that is 1 on δ and vanishes on f and on every other eigenvector.
  const level = levelFunctional(w, f, delta);
  // f may be moved along δ, that is the flow in time: make the level of the simple roots with
  // defect as small as it can be.
  const shift = dot(level, defect) / dot(defect, defect);
  return {
    kind: 'shift',
    turns: 0,
    fraction: null,
    rate: RATE,
    x: defect,
    y: level.map((x, i) => ((x - shift * defect[i]) * RATE) / c),
  };
}

/** The left generalised eigenvector ℓ of w for 1 with ℓ(δ) = 1 and ℓ(f) = 0. */
function levelFunctional(w: number[][], f: number[], delta: number[]): number[] {
  const n = w.length;
  const transposed = w.map((_, i) => w.map((row, j) => row[i] - (i === j ? 1 : 0)));
  const twice = transposed.map((row) =>
    transposed.map((_, j) => row.reduce((s, x, k) => s + x * transposed[k][j], 0)),
  );
  const [p, q] = nullspace(twice);
  // s p + t q with values 1 on δ and 0 on f.
  const [pd, qd, pf, qf] = [dot(p, delta), dot(q, delta), dot(p, f), dot(q, f)];
  const det = pd * qf - qd * pf;
  return Array.from({ length: n }, (_, i) => (qf * p[i] - pf * q[i]) / det);
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
const apply = (m: number[][], v: number[]): number[] => m.map((row) => dot(row, v));
