import { Color } from 'three';
import { apply, mul, type Mat, type Vec } from '../../math/forms';
import { rotationAbout } from '../marbles/moebius';

/** Body colours: by size, from the largest to the smallest, and by the kind of cusp. */
export const PEARL_RAMP = ['#2b4056', '#43717c', '#b9a9c6', '#efd7c5', '#f8eedb'];
export const PEARL_KINDS = ['#f6ead9', '#3d5566', '#e6bd7c', '#dfa9ae'];

/** A colour as the nacre mixes it: by the light it stands for. */
export const pearlColour = (c: string): Color => new Color(c);

const unit = (v: Vec): Vec => v.map((x) => x / Math.hypot(...v));

/** The rotation about a line across both that takes the z axis to a direction, after a turn about it. */
function towards(direction: Vec, turn: number): Mat {
  const d = unit(direction);
  const across = unit([-d[1], d[0], 0]);
  return mul(rotationAbout(across, Math.acos(d[2])), rotationAbout([0, 0, 1], turn));
}

/**
 * In the pictures of the engine a cusp of the kind looked from lies at (0, 0, 1). At first it is
 * seen at the back of the ball, through the corner that is cut open; the string of a necklace a
 * little from above; and a single pearl lies at the bottom.
 */
export const SETTINGS = {
  packing: towards([-0.42, 0.36, -0.83], 0.35),
  necklace: mul(rotationAbout([1, 0, 0], 0.5), rotationAbout([0, 1, 0], -2.45)),
  single: towards([0.28, -0.88, 0.38], 0.3),
};

/** A pearl that is clicked comes to the front, where its rosette is seen nearly straight. */
export const FACING = towards([-0.1, 0.1, 0.99], 0);

/** A pearl is cut open beyond this point: at 0 outside it, and at 1 well past its middle. */
export function cornerOf({ centre, radius }: Place, cut: number): Vec {
  const along = ((1.05 - 1.9 * cut) * radius) / Math.sqrt(3);
  return centre.map((x) => x + along);
}

/** Where a ray o + td, |d| = 1, meets a layer: see LAYER in nacre.ts; null if it misses. */
export function meetLayer(ball: Vec, corner: Vec, o: Vec, d: Vec): number | null {
  const [k, n, l] = [ball[0] - ball[4], ball.slice(1, 4), ball[0] + ball[4]];
  const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const half = k * dot(o, d) - dot(n, d);
  const power = k * dot(o, o) - 2 * dot(n, o) + l;
  const disc = half * half - k * power;
  if (disc < 0) return null;
  const [enter, leave] = [power / (Math.sqrt(disc) - half), (Math.sqrt(disc) - half) / k];
  if (o.some((x, i) => x + enter * d[i] < corner[i])) return enter;
  const planes = [0, 1, 2]
    .filter((i) => d[i] < 0)
    .map((i) => (corner[i] - o[i]) / d[i])
    .filter((t) => t >= enter && t < leave);
  return planes.length ? Math.min(...planes) : null;
}

interface Place {
  centre: Vec;
  radius: number;
}

/** The centre and the radius of a ball given by its vector after a map. */
export function placeOf(map: Mat, ball: Vec): Place {
  const v = apply(map, ball);
  const k = v[0] - v[4];
  return { centre: [v[1] / k, v[2] / k, v[3] / k], radius: 1 / k };
}

/** A breath takes this long (ms), from beads of the least size to pearls that touch and back. */
const BREATH_MS = 14_000;
const LEAST = 0.12;

/** The size after breathing for a time, 1 when the pearls touch: even in the logarithm. */
export const sizeAt = (ms: number): number =>
  LEAST ** ((1 - Math.cos((2 * Math.PI * ms) / BREATH_MS)) / 2);

/** A time at which they have a size, on the way down. */
export function breathAt(size: number): number {
  const share = Math.min(1, Math.max(0, Math.log(size) / Math.log(LEAST)));
  return (Math.acos(1 - 2 * share) * BREATH_MS) / (2 * Math.PI);
}
