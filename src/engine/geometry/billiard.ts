import type { Billiard, BilliardQuery } from '../api';
import { pairing, type Algebra } from '../algebra/algebra';
import { inverse3, type Vec } from '../../math/forms';
import { coxeterAxis } from './axis';
import { outline } from './chambers';
import { realiseTriangle, type Triangle } from './disk';
import type { RootGram } from './gram';

const EPS = 1e-12;
/** A bounce this far along means the ball has run into a cusp or out to infinity. */
const FAR = 30;

/**
 * The billiard in the chamber of a hyperbolic triangle group (Sect. 10 of the paper): a ball
 * leaves the centre of the chamber in direction `angle`, moving along geodesics and reflecting
 * off the walls. For A_1^{+1} = AE_3 this is the billiard of pure gravity near a spacelike
 * singularity. Unfolded, the trajectory is one geodesic crossing the chambers w_0 C, w_1 C, …
 * with w_{k+1} = w_k s_i for the wall i hit at bounce k; the roots w_k^{-1} β then walk along
 * the reflection graph of β.
 *
 * For the modular triangle (2, 3, ∞) the forward end of the folded trajectory is read as the BKL
 * parameter, in the coordinate of the boundary with the cusp at ∞ and the walls at x = 0,
 * x = 1/2 and |z| = 1: the two cusp walls act as u ↦ −u and u ↦ 1 − u, so that two bounces
 * between them move u by one (an epoch), and the third as u ↦ 1/u (a new era).
 */
export function billiard(alg: Algebra, roots: number[][], g: RootGram, q: BilliardQuery): Billiard {
  const t = realiseTriangle(g);
  if (t.geometry !== 'hyperbolic') throw new RangeError('the billiard needs a hyperbolic chamber');
  const reflect = (i: number, x: Vec) => {
    const c = 2 * dot(t.covectors[i], x);
    return x.map((xi, k) => xi - c * t.vectors[i][k]);
  };
  let [x, v] = q.start === 'axis' ? onAxis(alg, roots, g, t) : fromCentre(q.angle);
  // The unfolded geodesic: from x − v to x + v at infinity.
  const ends = [...x.map((c, k) => c - v[k]), ...x.map((c, k) => c + v[k])];
  const forward = x.map((c, k) => c + v[k]);
  const start = x;
  let W: Vec[] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]; // columns of w_k
  const apply = (M: Vec[], y: Vec) =>
    [0, 1, 2].map((r) => M.reduce((s, col, k) => s + col[r] * y[k], 0));
  let root = roots[q.base];
  const exact = (j: number, r: number[]) => {
    const c = Math.round((2 * pairing(alg.gram, r, roots[j])) / g.gram[j][j]);
    return r.map((ri, i) => ri - c * roots[j][i]);
  };
  const walls: number[] = [];
  const folded: number[] = [];
  const unfolded: number[] = [];
  const crossed: number[] = [];
  const chambers: number[] = [1, 0, 0];
  const path: number[] = [...root];
  let end: Billiard['end'] = null;
  // Where the ball was, and which way it went, after 1, 2 and 3 bounces.
  const round: [Vec, Vec][] = [];
  // One reflection, in wall i at the point hit: the chamber w_k C becomes w_k s_i C.
  const bounce = (i: number, hit: Vec) => {
    walls.push(i);
    folded.push(...hit);
    unfolded.push(...apply(W, hit));
    // The mirror w_k(wall i) = {y : c_i · w_k⁻¹ y = 0}.
    const inv = inverse3([0, 1, 2].map((r) => W.map((col) => col[r])));
    crossed.push(...[0, 1, 2].map((k) => t.covectors[i].reduce((s, c, r) => s + c * inv[r][k], 0)));
    W = [0, 1, 2].map((k) =>
      apply(
        W,
        reflect(
          i,
          [0, 1, 2].map((r) => (r === k ? 1 : 0)),
        ),
      ),
    );
    chambers.push(...apply(W, [1, 0, 0]));
    root = exact(i, root);
    path.push(...root);
  };
  while (walls.length < q.bounces) {
    // The walls ahead: c·x cosh s + c·v sinh s = 0 at tanh s = −(c·x)/(c·v) ∈ (0, 1).
    const ahead = t.covectors.map((c) => {
      const [cx, cv] = [dot(c, x), dot(c, v)];
      const tanh = -cx / cv;
      return cv < 0 && tanh > EPS && tanh < 1 ? Math.atanh(tanh) : Infinity;
    });
    const s = Math.min(...ahead);
    if (s > FAR) {
      // No wall ahead: straight into a cusp, which lies on two walls, or out through the chamber's
      // arc at infinity, which lies within all three.
      const far = x.map((c, k) => c + v[k]);
      end = t.covectors.every((c) => dot(c, far) > 1e-6 * far[0]) ? 'infinity' : 'cusp';
      break;
    }
    const hit = x.map((xi, k) => Math.cosh(s) * xi + Math.sinh(s) * v[k]);
    let tangent = x.map((xi, k) => Math.sinh(s) * xi + Math.cosh(s) * v[k]);
    const at = [0, 1, 2].filter((i) => ahead[i] - s < 1e-9);
    // Through a corner of angle π/m the ball goes on into the opposite chamber, by the m
    // reflections of the longest element of the dihedral group: as it would close by on either side.
    const m = at.length === 2 ? t.m[3 - at[0] - at[1]] : 0;
    const sequence = m ? Array.from({ length: m }, (_, r) => at[r % 2]) : at;
    for (const i of sequence) {
      bounce(i, hit);
      tangent = reflect(i, tangent);
    }
    x = hit;
    v = tangent;
    // Renormalise against drift: x on the hyperboloid, v a unit tangent there.
    const nx = Math.sqrt(-form(x, x));
    x = x.map((c) => c / nx);
    const along = form(v, x);
    v = v.map((c, k) => c + along * x[k]);
    const nv = Math.sqrt(form(v, v));
    v = v.map((c) => c / nv);
    // On the axis of w, a product of three reflections, all is as it was three bounces before. An
    // error would grow like e^length, and the ball would leave its round after some 36 units.
    if (q.start === 'axis') [x, v] = round[walls.length % 3] ??= [x, v];
  }
  return {
    walls: Uint8Array.from(walls),
    folded: Float64Array.from(folded),
    unfolded: Float64Array.from(unfolded),
    crossed: Float64Array.from(crossed),
    chambers: Float64Array.from(chambers),
    ends: Float64Array.from(ends),
    roots: Int32Array.from(path),
    start: Float64Array.from(start),
    chamber: Float64Array.from(outline(t).flat()),
    modular: modular(t) ? bkl(t, walls, forward) : null,
    end,
  };
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const form = (x: Vec, y: Vec) => -x[0] * y[0] + x[1] * y[1] + x[2] * y[2];

/** The centre of the chamber, (1, 0, 0), and a unit tangent there. */
function fromCentre(angle: number): [Vec, Vec] {
  return [
    [1, 0, 0],
    [0, Math.cos(angle), Math.sin(angle)],
  ];
}

/**
 * A point of the axis of the Coxeter element inside the chamber (the middle of the part of the
 * axis there) and the unit tangent towards its attracting end.
 */
function onAxis(alg: Algebra, roots: number[][], g: RootGram, t: Triangle): [Vec, Vec] {
  const axis = coxeterAxis(alg, roots, g, { base: 0, steps: 0 });
  const [p, m] = [axis.ends.subarray(0, 3), axis.ends.subarray(3, 6)];
  // Points s p + (1 − s) m of the chord; the walls bound s to an interval.
  let [lo, hi] = [0, 1];
  for (const c of t.covectors) {
    const [a, b] = [dot(c, Array.from(p)), dot(c, Array.from(m))];
    // c · (s p + (1 − s) m) = b + s (a − b) > 0.
    if (a > b) lo = Math.max(lo, -b / (a - b));
    else if (a < b) hi = Math.min(hi, -b / (a - b));
    else if (b <= 0) throw new RangeError('the axis misses the chamber');
  }
  if (lo >= hi) throw new RangeError('the axis misses the chamber');
  const s = (lo + hi) / 2;
  let x = Array.from(p, (pk, k) => s * pk + (1 - s) * m[k]);
  const n = Math.sqrt(-form(x, x));
  x = x.map((c) => c / n);
  // The tangent towards p: its part orthogonal to x.
  const tangent = Array.from(p, (pk, k) => pk + form(Array.from(p), x) * x[k]);
  const len = Math.sqrt(form(tangent, tangent));
  return [x, tangent.map((c) => c / len)];
}

/** The modular triangle: angles π/2, π/3 and a cusp, an ideal vertex (not walls apart). */
function modular(t: Triangle): boolean {
  if ([...t.m].sort().join() !== '0,2,3') return false;
  const v = t.vertices[t.m.indexOf(0)];
  return Math.abs(-v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) < 1e-9 * (v[0] * v[0]);
}

/**
 * The BKL parameter after each bounce. It starts at the forward end of the trajectory in the
 * coordinate of `modularFrame`, and each bounce acts on it as its wall acts on the boundary:
 * u ↦ −u (the cusp wall x = 0), 1 − u (x = 1/2), 1/u (|z| = 1). Applying these exactly, rather
 * than reading each end off the circle, keeps u accurate deep in the cusp, where the ends crowd.
 */
function bkl(t: Triangle, walls: number[], forward: Vec): NonNullable<Billiard['modular']> {
  const frame = modularFrame(t);
  const act = (wall: number, u: number) =>
    wall === frame.right ? -u : wall === frame.third ? 1 / u : 1 - u;
  const u: number[] = [];
  let current = frame.coordinate(forward);
  for (const wall of walls) u.push((current = act(wall, current)));
  return { u: Float64Array.from(u), farey: frame.right, third: frame.third };
}

/**
 * The modular chamber as {0 < x < 1/2, |z| > 1} in the upper half-plane: the wall x = 0 (the
 * cusp wall at right angles to the third), the third wall |z| = 1, and the coordinate x on the
 * circle at infinity: the cusp at ∞, the other end of the wall x = 0 at 0, and the end of the
 * third wall on the chamber's side of it at 1. The circle is parametrised projectively by
 * τ = tan(φ/2) in the Klein model.
 */
export function modularFrame(t: Triangle) {
  const cusp = t.m.indexOf(0); // vertex k: where the two walls other than k meet
  const [a, b] = [0, 1, 2].filter((i) => i !== cusp); // the cusp walls
  const third = cusp;
  // The cusp wall at right angles to the third wall: m of the pair (it, third) is 2.
  const right = t.m[3 - a - third] === 2 ? a : b;
  const tau = (x: Vec) => {
    const phi = Math.atan2(x[2] / x[0], x[1] / x[0]);
    return Math.tan(phi / 2);
  };
  const ends = (c: Vec): Vec[] => {
    const n2 = c[1] * c[1] + c[2] * c[2];
    const [u, v] = [(-c[0] * c[1]) / n2, (-c[0] * c[2]) / n2];
    const h = Math.sqrt((1 - u * u - v * v) / n2);
    return [
      [1, u - h * c[2], v + h * c[1]],
      [1, u + h * c[2], v - h * c[1]],
    ];
  };
  const tc = tau(t.vertices[cusp]);
  const near = (p: Vec, q: Vec) => Math.hypot(p[1] / p[0] - q[1] / q[0], p[2] / p[0] - q[2] / q[0]);
  const [zero] = ends(t.covectors[right]).sort(
    (p, q) => near(q, t.vertices[cusp]) - near(p, t.vertices[cusp]),
  );
  // Of the third wall's ends (±1), the one on the chamber's side of the wall x = 0 is 1.
  const [one] = ends(t.covectors[third]).filter((p) => dot(t.covectors[right], p) > 0);
  const [t0, t1] = [tau(zero), tau(one)];
  const coordinate = (x: Vec) => {
    const s = tau(x);
    return ((s - t0) * (t1 - tc)) / ((s - tc) * (t1 - t0));
  };
  return { coordinate, right, third };
}
