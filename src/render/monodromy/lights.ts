import { Quaternion, Vector3, Vector4 } from 'three';

/**
 * The lights of the studio as seen from its middle, in the space of the camera: soft discs, whose
 * edges lie between two cosines, each with a number of lamps to stand for it.
 */
export const DISCS = [
  { at: [-0.62, 0.5, 0.61], edge: [0.9, 0.95], colour: [13, 12.35, 11.4], count: 14 },
  { at: [0.47, 0.69, -0.54], edge: [0.72, 0.86], colour: [1.05, 1.8, 3], count: 8 },
  { at: [0.75, -0.46, 0.48], edge: [0.78, 0.9], colour: [2, 0.9, 0.7], count: 6 },
].map((disc) => ({ ...disc, at: new Vector3(...disc.at).normalize() }));
/** The dim light of the room, from below and from above, and its lamps, which come last. */
export const ROOM = { below: [0.01, 0.013, 0.022], above: [0.05, 0.07, 0.12], count: 20 };
/** The most lamps there are. */
export const LAMPS = DISCS.reduce((sum, { count }) => sum + count, ROOM.count);

/** How many of `count` lamps are lit when only this share of them is. */
export const lit = (count: number, share: number) => Math.ceil(count * share);

/** Points spread evenly over a sphere, or a cap of it, lie on a spiral with this angle. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const TOP = new Vector3(0, 0, 1);
/** Later draws are shifted along the spiral by multiples of this share of a step. */
const SHIFT = (Math.sqrt(5) - 1) / 2;

/** The k-th of `count` points spread over the cap {z ≥ least} of the unit sphere. */
function spiral(k: number, count: number, least: number, turn: number, shift = 0.5): Vector3 {
  const z = 1 - ((k + shift) / count) * (1 - least);
  const r = Math.sqrt(1 - z * z);
  const angle = k * GOLDEN + turn;
  return new Vector3(r * Math.cos(angle), r * Math.sin(angle), z);
}

/**
 * The lamps: for each two axes across the direction it lies in and that direction, with its colour
 * in the fourth places. Another `draw` places them elsewhere on the same lights, so that the mean
 * over many draws has the shadows of the whole discs. A smaller `share` of lamps shines as brightly.
 */
export function lamps(draw: number, share: number): Vector4[] {
  const lamp = (d: Vector3, colour: number[], size: number) => {
    const across = new Vector3(0, 1, 0).cross(d).normalize();
    return [across, d.clone().cross(across), d].map(
      (axis, i) => new Vector4(...axis.toArray(), colour[i] * size),
    );
  };
  const discs = DISCS.flatMap(({ at, edge, colour, count }) => {
    const least = (edge[0] + edge[1]) / 2;
    const n = lit(count, share);
    const aim = new Quaternion().setFromUnitVectors(TOP, at);
    return Array.from({ length: n }, (_, k) =>
      lamp(
        spiral(k, n, least, 2.4 * draw, (0.5 + draw * SHIFT) % 1).applyQuaternion(aim),
        colour,
        (2 * Math.PI * (1 - least)) / n,
      ),
    );
  });
  const tilt = new Quaternion().setFromUnitVectors(TOP, spiral(draw, 64, -1, 0));
  const n = lit(ROOM.count, share);
  const room = Array.from({ length: n }, (_, k) => {
    const d = spiral(k, n, -1, draw).applyQuaternion(tilt);
    const height = (0.5 + 0.5 * d.y) ** 2;
    const colour = ROOM.below.map((c, i) => c + height * (ROOM.above[i] - c));
    return lamp(d, colour, (4 * Math.PI) / n);
  });
  return [...discs, ...room].flat();
}
