import type { Geometry } from '../api';
import { coxeterOrder, rotationPlanes } from '../algebra/coxeter';
import { symmetricEigen } from '../linalg/eigen';
import { apply, form, identity, mul, type Mat, type Vec } from '../../math/forms';
import { cartanOf, type RootGram } from './gram';
import { complement } from './honeycomb';

export interface Screw {
  /** Position, right, up and forward, 4 × 4 by columns. */
  frame: number[];
  length: number;
  turn: number;
}

/**
 * An orientation-preserving isometry w of a 3-dimensional space as a motion along a line: a
 * frame on the line that w carries forward by `length` while turning it by `turn` from right to
 * up. In hyperbolic space the line is the axis of w; in Euclidean space that of a screw; on the
 * 3-sphere, where w turns two planes, the great circle that it turns by the smaller angle.
 */
export function screwMotion(geometry: Geometry, w: Mat): Screw {
  const eta = geometry === 'hyperbolic' ? [-1, 1, 1, 1] : [1, 1, 1, 1];
  const { at, forward, length } =
    geometry === 'hyperbolic'
      ? hyperbolicAxis(w)
      : geometry === 'spherical'
        ? circle(w)
        : euclideanAxis(w);
  const [right, up] =
    geometry === 'euclidean'
      ? complement([1, 1, 1], [forward.slice(1)]).map((e) => [0, ...e])
      : complement(eta, [at, forward]);
  const image = apply(w, right);
  const turn = Math.atan2(form(eta, image, up), form(eta, image, right));
  return { frame: [...at, ...right, ...up, ...forward], length, turn };
}

/**
 * The motion of the Coxeter element w of a hyperbolic group with these unit normals along its axis;
 * of its square for three mirrors, where w itself is a glide reflection.
 */
export function coxeterScrew(g: RootGram, normals: Vec[]): Screw {
  const eta = [-1, 1, 1, 1];
  const mirror = (n: Vec): Mat =>
    identity(4).map((row, a) => row.map((x, b) => x - 2 * n[a] * eta[b] * n[b]));
  const { order } = coxeterOrder(cartanOf(g));
  const w = order.reduce((product, i) => mul(product, mirror(normals[i])), identity(4));
  return screwMotion('hyperbolic', normals.length % 2 ? mul(w, w) : w);
}

const unit = (v: Vec) => v.map((x) => x / Math.hypot(...v));

/** Between the null eigenvectors of w for λ > 1 and 1/λ; it moves points by log λ. */
function hyperbolicAxis(w: Mat) {
  const transpose = w.map((_, i) => w.map((row, j) => ((i && j) || i === j ? row[i] : -row[i])));
  const [plus, lambda] = dominant(w);
  const [minus] = dominant(transpose); // w⁻¹ = η wᵀ η
  const k = 1 / Math.sqrt(-2 * form([-1, 1, 1, 1], plus, minus));
  return {
    at: plus.map((x, i) => k * (x + minus[i])),
    forward: plus.map((x, i) => k * (x - minus[i])),
    length: Math.log(lambda),
  };
}

/** The dominant eigenvector of w, future pointing, and its eigenvalue. */
function dominant(w: Mat): [Vec, number] {
  let x = [1, 0, 0, 0];
  let value = 1;
  for (let n = 0; n < 4000; n++) {
    const y = apply(w, x);
    value = y[0] / x[0];
    const next = y.map((c) => c / y[0]);
    const moved = Math.max(...next.map((c, i) => Math.abs(c - x[i])));
    x = next;
    if (moved < 1e-15) break;
  }
  if (value < 1 + 1e-9) throw new RangeError('w has no axis: the group is not hyperbolic');
  return [x, value];
}

function circle(w: Mat) {
  // w(x + iy) = e^{iφ}(x + iy): w turns x towards −y by φ.
  const { angle, x, y } = rotationPlanes(w)[0];
  return { at: unit(x), forward: unit(y).map((c) => -c), length: angle };
}

/** w(1, x) = (1, Lx + t): the axis is along the fixed direction of L. */
function euclideanAxis(w: Mat) {
  const L = w.slice(1).map((row) => row.slice(1));
  const t = w.slice(1).map((row) => row[0]);
  const D = L.map((row, i) => row.map((x, j) => (i === j ? 1 : 0) - x));
  const { values, vectors } = symmetricEigen(
    D.map((_, i) => D.map((_, j) => D.reduce((s, row) => s + row[i] * row[j], 0))),
  );
  const along = vectors[0].reduce((s, x, i) => s + x * t[i], 0);
  const a = vectors[0].map((x) => (along < 0 ? -x : x));
  // The point x of the axis nearest the origin: (1 − L) x is the part of t across it.
  const rhs = D.map((_, i) => D.reduce((s, row, k) => s + row[i] * t[k], 0));
  const x = [1, 2].reduce(
    (sum, k) => {
      const c = vectors[k].reduce((s, v, i) => s + v * rhs[i], 0) / values[k];
      return sum.map((v, i) => v + c * vectors[k][i]);
    },
    [0, 0, 0],
  );
  return { at: [1, ...x], forward: [0, ...a], length: Math.abs(along) };
}
