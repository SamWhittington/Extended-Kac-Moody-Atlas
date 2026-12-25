import type { Enamel } from '../../engine/api';
import { apply, identity, mul, type Mat, type Vec } from '../../math/forms';
import { handedness, Space } from '../honeycomb/flight';
import { rotationAbout } from '../marbles/moebius';
import { inverse } from '../matrix';

/** One may go this far from the middle of a chamber: beyond there is only one panel to see. */
const FAR = 3.4;
/** The turn at the start: how far the axis of the picture rises, and turns aside. */
const RISE = { empty: 0.5, point: 0.5, circle: 0.85, dust: 0.85, fractal: 0.35 };
const ASIDE = 0.35;

/** A panel: a shortest word for its chamber, from the chamber where the centre of the ball is. */
export interface Panel {
  word: number[];
  /** The part of the chamber that it is: an index into Enamel.parts, or −1. */
  part: number;
}

/** The motions of hyperbolic space that move the sphere at infinity, and the chambers there. */
export class Sphere {
  readonly walls: Mat;
  /** The products of the walls: column w reflects in wall w, in values on the walls. */
  readonly gram: Mat;
  /** −⟨centre, x⟩ from the values of x on the walls. */
  readonly centre: Vec;
  /** The parts of a panel, by covectors on the values on the walls: see PanelPart. */
  readonly parts: { inside: Vec; round: Vec[] }[];
  /** The place where the picture begins. */
  readonly start: Mat;
  private readonly space: Space;
  private readonly axis: Mat | null;

  constructor(readonly data: Enamel) {
    const { count } = data;
    const rows = (a: Float64Array, n: number) =>
      Array.from({ length: n }, (_, i) => Array.from(a.subarray(4 * i, 4 * i + 4)));
    this.walls = rows(data.walls, 4);
    const vectors = rows(data.vectors, count);
    this.gram = this.walls.map((c) =>
      [0, 1, 2, 3].map((w) => (w < count ? dot(c, vectors[w]) : 0)),
    );
    const back = inverse(this.walls);
    const toWalls = (c: Vec) => mul([c], back)[0];
    const [t, ...s] = data.centre;
    this.centre = toWalls([t, ...s.map((x) => -x)]);
    this.space = new Space({
      geometry: 'hyperbolic',
      covectors: data.walls.subarray(0, 4 * count),
      vectors: data.vectors,
    });
    const columns = (f: number[]) => [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((k) => f[4 * k + i]));
    // A single mirror is seen from its side.
    const rise = count === 1 ? 1.2 : RISE[data.limit];
    const turn = mul(rotationAbout([1, 0, 0], -rise), rotationAbout([0, 1, 0], ASIDE));
    this.start = mul(columns(data.home), spun(turn));
    this.axis = data.dive && columns(data.dive.frame);
    this.parts = data.parts.map(({ disc, round: [e, f] }) => ({
      inside: disc ? toWalls(disc.inside) : this.centre,
      round: [toWalls(e), toWalls(f)],
    }));
  }

  /** The place carried by the group to the fundamental chamber; a finite group is left alone. */
  fold(pose: Mat): Mat {
    return this.data.order === null ? this.space.fold(pose) : this.space.tidy(pose);
  }

  /** −1 where the group has turned the picture into its mirror image, against the start. */
  parity(pose: Mat): number {
    return handedness(pose) * handedness(this.start);
  }

  /** Whether the ball is centred so far inside a panel that nothing else would be seen. */
  astray(pose: Mat): boolean {
    return this.distance(pose) > FAR;
  }

  further(pose: Mat, before: Mat): boolean {
    return this.distance(pose) > this.distance(before);
  }

  private distance(pose: Mat): number {
    if (this.data.order !== null) return Math.acosh(Math.max(1, pose[0][0]));
    const [t, ...s] = this.data.centre;
    const cosh = t * pose[0][0] - s.reduce((sum, x, i) => sum + x * pose[i + 1][0], 0);
    return Math.acosh(Math.max(1, cosh));
  }

  /** Whether a place is of the hand of the axis (1), or its mirror image (−1). */
  handOf(pose: Mat): number {
    return handedness(pose) * handedness(this.axis!);
  }

  /** The place on the axis of the Coxeter element, a share of its step along, looking ahead. */
  onAxis(share: number, hand: number): Mat {
    const { length, turn } = this.data.dive!;
    const axis = this.axis!.map(([at, right, up, ahead]) => [at, hand * right, up, ahead]);
    const along = boost([0, 0, share * length]);
    return mul(mul(axis, along), spun(rotationAbout([0, 0, 1], -hand * share * turn)));
  }

  /** From one place to another along a line, turning evenly. */
  partWay(from: Mat, to: Mat, share: number): Mat {
    return mul(from, this.space.part(this.space.between(from, to), share));
  }

  /** The panel at the point u of the ball's sphere, or null where it is smaller than `pixel`. */
  find(pose: Mat, u: Vec, pixel: number): Panel | null {
    let x = apply(mul(this.walls, pose), [1, ...u]);
    const { count, inradius } = this.data;
    const word: number[] = [];
    while (word.length < 2000) {
      const sides = x.slice(0, count);
      const i = sides.indexOf(Math.min(...sides));
      if (sides[i] >= 0)
        return { word, part: this.parts.findIndex(({ inside }) => dot(inside, x) > 0) };
      if (inradius * dot(this.centre, x) < 0.5 * pixel) return null;
      word.push(i);
      x = x.map((v, j) => v - 2 * sides[i] * this.gram[j][i]);
    }
    return null;
  }
}

/** The motion that takes the centre of the ball a distance |way| along `way`. */
export function boost(way: Vec): Mat {
  const size = Math.hypot(...way);
  if (size < 1e-12) return identity(4);
  const d = [0, ...way.map((x) => x / size)];
  const [C, S] = [Math.cosh(size), Math.sinh(size)];
  return identity(4).map((row, i) =>
    row.map((x, j) => {
      if (i === 0) return j === 0 ? C : S * d[j];
      return j === 0 ? S * d[i] : x + (C - 1) * d[i] * d[j];
    }),
  );
}

/** A rotation R of the picture as a change of its place: what is seen at Ru was seen at u. */
export const spun = (R: Mat): Mat => [
  [1, 0, 0, 0],
  ...[0, 1, 2].map((i) => [0, ...R.map((row) => row[i])]),
];

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  Array.from(a).reduce((s, x, i) => s + x * b[i], 0);
