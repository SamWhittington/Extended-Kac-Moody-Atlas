import type { Knots } from '../../engine/api';
import { flowPoint } from '../../math/flow';
import { mul, orthonormalise, type Mat, type Vec } from '../../math/forms';
import { planeTurn } from '../sphere3/Turning';
import { curveOf, pairOf, spanOf } from './strands';

/** The 3-sphere as it is turned at first, but for the point that is torn. */
const START: Mat = [
  planeTurn([1, 0, 0, 0], [0, 1, 0, 0], 0.35),
  planeTurn([1, 0, 0, 0], [0, 0, 1, 0], 0.5),
  planeTurn([0, 1, 0, 0], [0, 0, 1, 0], 0.62),
  planeTurn([0, 1, 0, 0], [0, 0, 0, 1], 0.24),
].reduce((m, r) => mul(r, m));
/** How far that point may be moved (radians), and the points tried on the way. */
const MOVE = 0.7;
/** No strand should come nearer to it than this (radians); those that run to a limit may. */
const CLEAR = 0.42;
const CLOSE = 0.12;
const TRIALS = 160;
/** Points looked at on all the curves. */
const POINTS = 1600;

/** The first view: one in which no strand comes near the point that is torn. */
export function opening(data: Knots): Mat {
  const pair = pairOf(data);
  const curves = data.closed.length;
  const clear = 1 - Math.cos(pair[1]?.kind === 'stretch' ? CLOSE : CLEAR);
  const each = Math.max(40, Math.ceil(POINTS / curves));
  const points: Vec[] = [];
  for (let c = 0; c < curves; c++) {
    const [from, to] = spanOf(data, c);
    for (let i = 0; i < each; i++)
      points.push(flowPoint(pair, curveOf(data, c), from + ((to - from) * i) / each));
  }
  let [best, view] = [-1, START];
  for (let k = 0; k < TRIALS; k++) {
    // Directions spread evenly over a sphere, further and further out.
    const z = 1 - (2 * k + 1) / TRIALS;
    const a = 2.39996 * k;
    const s = Math.sqrt(1 - z * z);
    const angle = (MOVE * k) / TRIALS;
    const turn = planeTurn([0, 0, 0, 1], [s * Math.cos(a), s * Math.sin(a), z, 0], angle);
    const m = mul(turn, START);
    const pole = m[3];
    let nearest = 2;
    for (const p of points)
      nearest = Math.min(
        nearest,
        1 - (p[0] * pole[0] + p[1] * pole[1] + p[2] * pole[2] + p[3] * pole[3]),
      );
    if (nearest > best) [best, view] = [nearest, m];
    if (nearest > clear) break;
  }
  return orthonormalise(view, [1, 1, 1, 1]);
}
