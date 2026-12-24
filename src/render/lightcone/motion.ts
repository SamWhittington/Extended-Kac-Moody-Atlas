import type { Geometry } from '../../engine/api';
import { mul, orthonormalise, rotation, transvection, type Mat, type Vec } from '../../math/forms';

/**
 * Isometries of the form (β, β) = −ηt² + x² + y² acting on roots (t, x, y): Lorentz
 * transformations, shears t ↦ t + d·(x, y) (the translations of the Euclidean plane, acting on
 * the lines that are the mirrors), and rotations.
 */

const ETA: Record<Geometry, Vec> = {
  hyperbolic: [-1, 1, 1],
  euclidean: [1, 1, 1],
  spherical: [1, 1, 1],
};
const E0 = [1, 0, 0];

/** Beyond this the picture would run out of the roots that were computed. */
const LIMIT: Record<Geometry, number> = { hyperbolic: 2.2, euclidean: 1, spherical: Infinity };

const shear = ([dx, dy]: [number, number]): Mat => [
  [1, dx, dy],
  [0, 1, 0],
  [0, 0, 1],
];

/** Follow `m` by the motion along (dx, dy), of rapidity, distance or angle `rate` per unit. */
export function boost(g: Geometry, m: Mat, [dx, dy]: [number, number], rate: number): Mat {
  const length = Math.hypot(dx, dy) * rate;
  if (length === 0) return m;
  const [ux, uy] = [(dx * rate) / length, (dy * rate) / length];
  if (g === 'euclidean') return mul(shear([0.5 * length * ux, 0.5 * length * uy]), m);
  return tidy(g, moveAxis(g, m, [ux, uy], length));
}

/** Follow `m` by the motion of the disk that carries its point `from` to `to`. */
export function dragDisk(g: Geometry, m: Mat, from: [number, number], to: [number, number]): Mat {
  if (g === 'euclidean') return mul(shear([to[0] - from[0], to[1] - from[1]]), m);
  return tidy(g, mul(transvection(ETA[g], lift(g, from), lift(g, to)), m));
}

/** The point of the hyperboloid or the sphere shown at z. */
function lift(g: Geometry, z: [number, number]): Vec {
  const r = Math.hypot(z[0], z[1]);
  const k = r > 0.97 ? 0.97 / r : 1;
  const [a, b] = [z[0] * k, z[1] * k];
  const s = a * a + b * b;
  return g === 'hyperbolic'
    ? [(1 + s) / (1 - s), (2 * a) / (1 - s), (2 * b) / (1 - s)]
    : [Math.sqrt(1 - s), a, b];
}

/** How far a motion carries the time axis: the rapidity of the boost, a distance or an angle. */
export function rapidity(g: Geometry, m: Mat): number {
  if (g === 'euclidean') return Math.hypot(m[0][1], m[0][2]);
  if (g === 'hyperbolic') return Math.acosh(Math.max(m[0][0], 1));
  return Math.acos(Math.min(Math.max(m[0][0], -1), 1));
}

/** `next`, or `now` where that would leave the limit and go further out. */
export function clampBoost(g: Geometry, now: Mat, next: Mat): Mat {
  const r = rapidity(g, next);
  return r > LIMIT[g] && r > rapidity(g, now) ? now : next;
}

/** A fraction k of the way back to rest: first the time axis, and with it what is left to turn. */
export function relax(g: Geometry, m: Mat, k: number): Mat {
  if (g === 'euclidean') return mul(shear([-k * m[0][1], -k * m[0][2]]), m);
  const [x, y] = [m[1][0], m[2][0]];
  const back = -k * rapidity(g, m);
  const n = Math.hypot(x, y);
  // Opposite to where it started the axis may turn back any way.
  const u: [number, number] = n < 1e-9 ? [1, 0] : [x / n, y / n];
  const c = moveAxis(g, m, u, back);
  const left = Math.atan2(c[2][1] - c[1][2], c[1][1] + c[2][2]);
  return tidy(g, mul(rotation(3, -k * left), c));
}

/** Move the image of the time axis along its own geodesic from the axis, in the direction u. */
function moveAxis(g: Geometry, m: Mat, [ux, uy]: [number, number], by: number): Mat {
  const [c, s] = g === 'hyperbolic' ? [Math.cosh(by), Math.sinh(by)] : [Math.cos(by), Math.sin(by)];
  return mul(transvection(ETA[g], E0, [c, s * ux, s * uy]), m);
}

/** Undo the drift of rounding. */
function tidy(g: Geometry, m: Mat): Mat {
  if (g === 'euclidean') return m;
  return orthonormalise(m, ETA[g]);
}
