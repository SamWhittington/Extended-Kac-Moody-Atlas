import type { Algebra } from '../algebra/algebra';
import { buildAlgebra } from '../algebra/algebra';
import {
  coxeterMatrix,
  coxeterOrder,
  rotationPlanes,
  type RotationPlane,
} from '../algebra/coxeter';
import { cholesky } from '../linalg/eigen';

/** A projection: rows are linear functionals on coefficient vectors. */
export type Projection = number[][];

const transpose = (m: number[][]) => m[0].map((_, j) => m.map((row) => row[j]));
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const scale = (a: number[], s: number) => a.map((x) => x * s);
const sub = (a: number[], b: number[]) => a.map((x, i) => x - b[i]);
const unit = (a: number[]) => scale(a, 1 / Math.hypot(...a));

/**
 * Projection to a plane rotated by the Coxeter element w, as a similarity image of how w acts.
 * Finite types: the orthogonal projection in Euclidean coordinates (the Coxeter plane for
 * plane 0). Otherwise c ↦ (Re l·c, Im l·c) for a left eigenvector l of w, which satisfies
 * l·(w c) = e^{iφ} l·c, so every Coxeter orbit lies on a circle.
 */
export function coxeterProjection(alg: Algebra, plane: number): Projection {
  if (alg.size === 1) return [[1], [0]];
  const frame = euclideanFrame(alg);
  if (frame) {
    const p = pick(frame.planes, plane);
    return orient([frame.functional(p.x), frame.functional(p.y)]);
  }
  const { x, y } = pick(rotationPlanes(transpose(coxeter(alg))), plane);
  return orient([x, y]);
}

/** Finite types: the Coxeter plane and a third axis from the next rotation plane. */
export function finiteProjection3d(alg: Algebra): Projection {
  const frame = euclideanFrame(alg);
  if (!frame) throw new RangeError('3D projection needs a finite type');
  const zero = Array<number>(alg.size).fill(0);
  if (alg.size <= 2) return [...coxeterProjection(alg, 0), zero];
  const [p, q] = frame.planes;
  // Without a second plane (e.g. A3, D4), the part of a simple root orthogonal to the first.
  const z =
    q?.x ??
    frame.simple
      .map((a) => sub(sub(a, scale(p.x, dot(a, p.x))), scale(p.y, dot(a, p.y))))
      .reduce((best, r) => (dot(r, r) > dot(best, best) ? r : best));
  return [...orient([frame.functional(p.x), frame.functional(p.y)]), frame.functional(unit(z))];
}

/** Affine types: the Coxeter plane of g for the finite part of a root, and its level as height (y). */
export function affineProjection3d(alg: Algebra, levelStep: number): Projection {
  if (alg.spec.ext !== 0) throw new RangeError('affine projection needs an affine type');
  const finite = coxeterProjection(buildAlgebra({ ...alg.spec, ext: null }), 0);
  // β = Σ c_i α_i + c_0 α_0 with α_0 = δ − θ: finite part c − c_0 θ, level c_0.
  const lift = (row: number[]) => [...row, -dot(row, alg.marks)];
  return [lift(finite[0]), [...Array<number>(alg.r).fill(0), levelStep], lift(finite[1])];
}

function coxeter(alg: Algebra): number[][] {
  return coxeterMatrix(alg.cartan, coxeterOrder(alg.cartan).order);
}

function pick(planes: RotationPlane[], k: number): RotationPlane {
  const p = planes[k];
  if (!p) throw new RangeError(`the Coxeter element has no rotation plane ${k}`);
  return p;
}

interface EuclideanFrame {
  /** Rotation planes of w with orthonormal x, y in Euclidean coordinates. */
  planes: RotationPlane[];
  /** Euclidean coordinates of the simple roots. */
  simple: number[][];
  /** The functional c ↦ u·x on coefficient vectors, for a Euclidean vector u. */
  functional(u: number[]): number[];
}

/** Finite types: Euclidean coordinates x = Lᵀc with B = L Lᵀ, where w is orthogonal. */
function euclideanFrame(alg: Algebra): EuclideanFrame | null {
  if (alg.spec.ext !== null || alg.size < 2) return null;
  const L = cholesky(alg.gram.map((row) => row.map((g) => g / alg.den)));
  const Lt = transpose(L);
  const W = mul(Lt, mul(coxeter(alg), transpose(invertLower(L))));
  const planes = rotationPlanes(W).map(({ angle, x, y }) => {
    const ux = unit(x);
    return { angle, x: ux, y: unit(sub(y, scale(ux, dot(y, ux)))) };
  });
  return { planes, simple: L, functional: (u) => mulVec(L, u) };
}

/** Rotate within the plane so that α_1 points up. */
function orient([x, y]: number[][]): Projection {
  const phi = Math.atan2(y[0], x[0]) - Math.PI / 2;
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  return [x.map((xi, i) => c * xi + s * y[i]), x.map((xi, i) => -s * xi + c * y[i])];
}

function mul(a: number[][], b: number[][]): number[][] {
  return a.map((row) => b[0].map((_, j) => row.reduce((s, x, k) => s + x * b[k][j], 0)));
}

function mulVec(a: number[][], v: number[]): number[] {
  return a.map((row) => dot(row, v));
}

function invertLower(L: number[][]): number[][] {
  const n = L.length;
  const inv = L.map(() => Array<number>(n).fill(0));
  for (let j = 0; j < n; j++) {
    inv[j][j] = 1 / L[j][j];
    for (let i = j + 1; i < n; i++) {
      let s = 0;
      for (let k = j; k < i; k++) s += L[i][k] * inv[k][j];
      inv[i][j] = -s / L[i][i];
    }
  }
  return inv;
}
