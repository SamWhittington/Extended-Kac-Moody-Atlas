import type { ModularKnot } from '../../engine/api';
import type { Mat, Vec } from '../../math/forms';
import { layOut } from '../sphere3/projection';
import type { Curve } from './Tube';

/**
 * How the 3-sphere is laid out in a ball: a point at the angle d from the centre goes to the distance
 * SIZE tan(BEND d). Between the unrolling (BEND → 0) and the stereographic projection (½) shapes stay
 * nearly true, and nothing runs off to infinity.
 */
export const BEND = 0.35;
export const SIZE = 0.82;
/** The trefoil’s free lobe points up, and the picture is centred below its axis. */
export const SHIFT = 0.07;

/** Coordinates (X, Y) turned so that the point (0, −1), which no short knot comes near, is torn. */
export const HOME: Mat = [
  [0, -1, 0, 0],
  [1, 0, 0, 0],
  [0, 0, 0, 1],
  [0, 0, -1, 0],
];

/** Where a point of the 3-sphere, already turned, is drawn in the ball. */
export function placeOf(q: Vec): Vec {
  const [x, y, z] = layOut(q, (d) => SIZE * Math.tan(BEND * d));
  return [x, y - SHIFT, z];
}

/** Tubes grow outwards less than the picture does: their size at a point of the 3-sphere. */
export const swell = (q: Vec): number =>
  ((SIZE * Math.tan(BEND * Math.acos(-q[3]))) / Math.hypot(q[0], q[1], q[2])) ** 0.4;

const POINTS = 900;
const GOLD = '#ffcd79';
/** The trefoil X³ = Y², at |X| = r², |Y| = r³ with r⁴ + r⁶ = 1. */
const [RX, RY] = [0.7548776662466927, 0.7548776662466927 ** 1.5];

export const trefoil = (): Curve => {
  const times = Array.from({ length: POINTS + 1 }, (_, i) => (2 * Math.PI * i) / POINTS);
  const points = times.flatMap((a) => [
    RX * Math.cos(2 * a),
    RX * Math.sin(2 * a),
    RY * Math.cos(3 * a),
    RY * Math.sin(3 * a),
  ]);
  return { points, times, colour: GOLD };
};

/** Colours of the knots by the length of the trajectory. */
const RAMP: [number, string][] = [
  [0.96, '#ff2438'],
  [1.76, '#ff6a2e'],
  [2.55, '#ff5fa8'],
  [3.15, '#a45cff'],
  [3.7, '#4f74ff'],
  [4.3, '#1fa8ff'],
  [7, '#16d0d8'],
  [14, '#3fe0a0'],
];

/** The colour for a length, as '#rrggbb'. */
export function colourOf(length: number): string {
  const after = Math.max(
    1,
    RAMP.findIndex(([l]) => l > length),
  );
  const last = length >= RAMP[RAMP.length - 1][0];
  const [[l0, c0], [l1, c1]] = last ? RAMP.slice(-2) : [RAMP[after - 1], RAMP[after]];
  const t = Math.min(1, Math.max(0, (length - l0) / (l1 - l0)));
  const mixed = [1, 3, 5].map((i) => {
    const [a, b] = [c0, c1].map((c) => parseInt(c.slice(i, i + 2), 16));
    return Math.round(a + t * (b - a));
  });
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The same trajectory seen in a mirror. An even number of eras then begins with the second, and the
 * knot is another; with an odd number it is the same knot.
 */
export function mirrored(knot: ModularKnot): ModularKnot {
  return {
    ...knot,
    eras: [...knot.eras.slice(1), knot.eras[0]],
    linking: 0 - knot.linking,
    points: knot.points.map((x, i) => (i % 2 ? -x : x)),
  };
}
