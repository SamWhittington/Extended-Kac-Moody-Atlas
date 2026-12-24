import type { OrbitPacking } from '../../engine/api';
import { apply, mul, type Mat, type Vec } from '../../math/forms';
import { rotationAbout } from './moebius';

/** The packing is first seen from a little above and to one side. */
export const START: Mat = mul(rotationAbout([1, 0, 0], 0.42), rotationAbout([0, 1, 0], -0.5));
/** Of a ball with hollows, the point between the largest ones is seen at first, a little aside. */
const FACING: Vec = [-0.16, 0.2, 0.967];
const LARGEST = 10;

/**
 * The rotation that brings to the front the point of the sphere farthest outside the largest
 * hollows, round which the small ones gather. A hollow looked straight into would hide the rest.
 */
export function between(data: OrbitPacking, frame: Mat): Mat {
  // A disk on the sphere has its centre at n/|n| and the angular radius arccos(v0/|n|).
  const disks = Array.from({ length: Math.min(data.count, 60) }, (_, b) => {
    const [v0, ...rest] = apply(frame, Array.from(data.balls.subarray(5 * b, 5 * b + 5)));
    const n = rest.slice(0, 3);
    const size = Math.hypot(...n);
    return { at: n.map((x) => x / size), radius: Math.acos(Math.min(1, Math.max(-1, v0 / size))) };
  })
    .sort((a, b) => b.radius - a.radius)
    .slice(0, LARGEST);
  let best: Vec = [0, 0, 1];
  let most = -Infinity;
  const tries = 1500;
  for (let k = 0; k < tries; k++) {
    // Points spread evenly over the sphere, along a spiral.
    const z = 1 - (2 * k + 1) / tries;
    const turn = k * Math.PI * (3 - Math.sqrt(5));
    const u = [Math.sqrt(1 - z * z) * Math.cos(turn), Math.sqrt(1 - z * z) * Math.sin(turn), z];
    const angle = (at: Vec) => Math.acos(Math.min(1, Math.max(-1, dot(u, at))));
    const room = Math.min(...disks.map((d) => angle(d.at) - d.radius));
    if (room > most) [best, most] = [u, room];
  }
  const axis = [
    best[1] * FACING[2] - best[2] * FACING[1],
    best[2] * FACING[0] - best[0] * FACING[2],
    best[0] * FACING[1] - best[1] * FACING[0],
  ];
  const sine = Math.hypot(...axis);
  if (sine < 1e-6) return START;
  return rotationAbout(
    axis.map((x) => x / sine),
    Math.atan2(sine, dot(best, FACING)),
  );
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
