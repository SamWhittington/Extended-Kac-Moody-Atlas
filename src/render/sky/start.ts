import type { LatticeSky } from '../../engine/api';
import type { Vec } from '../../math/forms';
import type { Start } from './journey';

/** At rest the brightest star is seen a little to the left and above; or, with few others, to the right. */
const LEFT = [-0.3, 0.16, 0.94];
const RIGHT = [0.42, -0.1, 0.9];
/** From there most of the next brightest lie this way; or, for a circle, its axis points this way. */
const NEXT = [0.8, -0.55, 0];
const AXIS = [0.35, 1, 0.4];
const NEAR = 60;
const MOTION = [-0.9, 0.3, 0.2];

export function startOf({ shape, dense, stars, count }: LatticeSky): Start {
  const middle = [1, 2, 3].map((a) => {
    let sum = 0;
    for (let i = 0; i < Math.min(NEAR, count); i++) sum += stars[4 * i + a] / stars[4 * i];
    return sum;
  });
  const first = Array.from(stars.subarray(1, 4));
  const circle = shape === 'circle';
  const there = triad(first, { sphere: middle, circle: [0, 0, 1], point: [1, 0, 0] }[shape]);
  const here = triad(dense || shape === 'sphere' ? LEFT : RIGHT, circle ? AXIS : NEXT);
  // Most of the bright stars of a circle are to the right, if need be in a mirror.
  const mirrored = circle && middle.reduce((s, x, i) => s + x * there[2][i], 0) > 0;
  if (mirrored) there[2] = there[2].map((x) => -x);
  const look = [0, 1, 2].map((i) => [
    0,
    ...[0, 1, 2].map((j) => there.reduce((s, v, k) => s + v[i] * here[k][j], 0)),
  ]);
  return { look: [[1, 0, 0, 0], ...look], motion: MOTION };
}

/** Three directions at right angles: along a, in the plane of a and b, and across it. */
function triad(a: Vec, b: Vec): Vec[] {
  const unit = (v: Vec) => v.map((x) => x / Math.hypot(...v));
  const first = unit(a);
  const along = first.reduce((s, x, i) => s + x * b[i], 0);
  const second = unit(b.map((x, i) => x - along * first[i]));
  const across = [1, 2, 0].map(
    (j, i) => first[j] * second[(i + 2) % 3] - first[(i + 2) % 3] * second[j],
  );
  return [first, second, across];
}
