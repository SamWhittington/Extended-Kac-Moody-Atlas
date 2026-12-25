import type { Geode } from '../../engine/api';
import { apply, identity, mul, type Mat, type Vec } from '../../math/forms';
import { handedness, Space } from '../honeycomb/flight';
import { inverse } from '../matrix';

/** Geodesic radius of the largest ball; in Euclidean space the engine gives it. */
const LARGEST = { hyperbolic: 4.7, spherical: 2.4 };
/** Every ball grows in the picture as a hyperbolic one does that ends with this radius. */
const GROWTH = 4.7;
/** The share of the largest radius that is shown first. */
export const FIRST = 0.7;
/** The thickness of a layer of agate, in inradii of the chamber. */
const LAYER = 3.2;
/** Points of the skin that tell how long the words are there. */
const SAMPLES = 400;

/** The chamber at a point: a shortest word for it, and in which cell the point is. */
export interface Found {
  /** From the chamber that holds the centre of the ball. */
  word: number[];
  /** The vertex of the chamber that the cell stands about. */
  cell: number;
}

/** The space filled with chambers, and the ball in it: a point z of the ball's picture has x = lift(z). */
export class Crystal {
  readonly curvature: -1 | 0 | 1;
  /** Covectors that give the values of a point on the walls, completed to a basis. */
  readonly walls: Mat;
  /** The products of the walls: column w reflects in wall w, in values on the walls. */
  readonly gram: Mat;
  /** On values on the walls: how much a point belongs to each cell, and to each wall. */
  readonly byCell: Mat;
  readonly byWall: Mat;
  /** For two cells, 1 over the length of the difference of their covectors: see the shader's agate. */
  readonly apart: Mat;
  /** Layers of agate for a unit of length. */
  readonly layers: number;
  readonly inradius: number;
  readonly home: Mat;
  /** About how long the words are at the skin of the ball shown first. */
  readonly depth: number;
  private readonly space: Space;
  private readonly cells: Mat;
  private readonly largest: number;
  /** From the middle of the chamber one may go so far before one is astray. */
  private readonly roam: number;

  constructor(data: Geode) {
    this.space = new Space(data);
    this.curvature = this.space.curvature;
    this.largest = data.geometry === 'euclidean' ? data.extent : LARGEST[data.geometry];
    const rows = (a: Float64Array) =>
      data.orbits.map((_, i) => Array.from(a.subarray(4 * i, 4 * i + 4)));
    const vectors = rows(data.vectors);
    this.cells = rows(data.cells);
    this.walls = data.along ? [...rows(data.covectors), data.along] : rows(data.covectors);
    this.gram = this.walls.map((c) =>
      [0, 1, 2, 3].map((w) => (vectors[w] ? c.reduce((s, x, a) => s + x * vectors[w][a], 0) : 0)),
    );
    const back = inverse(this.walls);
    this.byCell = padded(mul(this.cells, back));
    this.byWall = padded(vectors.map((_, i) => [0, 1, 2, 3].map((j) => (i === j ? -1 : 0))));
    this.home = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((k) => data.home[4 * k + i]));
    const inner = data.along?.[0] === 1 ? [1, 0, 0, 1] : [1, 0, 0, 0];
    const nearest = Math.min(...apply(rows(data.covectors), inner));
    this.inradius =
      this.curvature < 0 ? Math.asinh(nearest) : this.curvature > 0 ? Math.asin(nearest) : nearest;
    this.layers = 1 / (LAYER * this.inradius);
    this.apart = padded(
      this.cells.map((a) => [0, 1, 2, 3].map((l) => this.between(a, this.cells[l]))),
    );
    this.roam = this.curvature < 0 ? 1 : data.along?.[0] === 1 ? 0.35 : Infinity;
    this.depth = this.lengthAtSkin();
  }

  /**
   * The ball whose radius is this share of the largest: its radius in the picture, and by how much
   * the picture is magnified to give the coordinate z, tanh(r/2), r/2 or tan(r/2) at distance r.
   */
  ball(share: number): { radius: number; deep: number; geodesic: number } {
    const geodesic = share * this.largest;
    const radius = Math.tanh((share * GROWTH) / 2);
    const half = geodesic / 2;
    const z = this.curvature < 0 ? Math.tanh(half) : this.curvature > 0 ? Math.tan(half) : half;
    return { radius, deep: z / radius, geodesic };
  }

  /** 1 over the length of the difference of two covectors, whose plane is between the cells. */
  private between(a: Vec, b: Vec | undefined): number {
    if (!b || a === b) return 0;
    const [t, x, y, z] = a.map((v, i) => v - b[i]);
    return 1 / Math.sqrt(this.curvature * t * t + x * x + y * y + z * z);
  }

  /** The point of the space at z, for a ball whose centre is e_0. */
  lift(z: Vec): Vec {
    const s = this.curvature * z.reduce((t, x) => t + x * x, 0);
    return [(1 - s) / (1 + s), ...z.map((x) => (2 * x) / (1 + s))];
  }

  /** The motion that takes e_0 a distance |way| along `way`. */
  shift(way: Vec): Mat {
    const size = Math.hypot(...way);
    if (size < 1e-12) return identity(4);
    const d = [0, ...way.map((x) => x / size)];
    const κ = this.curvature;
    const [C, S] =
      κ < 0
        ? [Math.cosh(size), Math.sinh(size)]
        : κ > 0
          ? [Math.cos(size), Math.sin(size)]
          : [1, size];
    return identity(4).map((row, i) =>
      row.map((x, j) => {
        if (i === 0) return j === 0 ? C : -κ * S * d[j];
        return j === 0 ? S * d[i] : x + (C - 1) * d[i] * d[j];
      }),
    );
  }

  /** The place carried by the group so that it lies in the fundamental chamber. */
  fold(pose: Mat): Mat {
    return this.space.fold(pose);
  }

  /**
   * How far astray a place is, 0 to 1, in a space whose chambers have no end, and the direction
   * in the ball along which the crystal must move to bring the middle of the chamber back.
   */
  astray(pose: Mat): { away: number; back: Vec } {
    const middle = this.space.between(pose, identity(4)).slice(1);
    const from = middle.map((row) => row[0]);
    const size = Math.hypot(...from);
    const reach = this.curvature < 0 ? Math.asinh(size) : size;
    const t = Math.min(1, Math.max(0, reach / this.roam - 1));
    return { away: t * t * (3 - 2 * t), back: from.map((x) => -x / Math.max(size, 1e-9)) };
  }

  /** −1 where the group has turned the picture into its mirror image, against the start. */
  parity(pose: Mat): number {
    return handedness(pose) * handedness(this.home);
  }

  /** The chamber and the cell at the point z of a ball in the given place. */
  find(pose: Mat, z: Vec): Found {
    let x = apply(mul(this.walls, pose), this.lift(z));
    const word: number[] = [];
    for (let n = 0; n < 1000; n++) {
      const sides = x.slice(0, this.cells.length);
      const i = sides.indexOf(Math.min(...sides));
      if (sides[i] >= 0) break;
      word.push(i);
      x = x.map((v, j) => v - 2 * sides[i] * this.gram[j][i]);
    }
    const near = apply(this.byCell, x).slice(0, this.cells.length);
    return { word, cell: near.indexOf(Math.max(...near)) };
  }

  private lengthAtSkin(): number {
    const { radius, deep } = this.ball(FIRST);
    const lengths = Array.from({ length: SAMPLES }, (_, i) => {
      const z = 1 - (2 * i + 1) / SAMPLES;
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const r = Math.sqrt(1 - z * z);
      const at = [r * Math.cos(angle), r * Math.sin(angle), z].map((c) => c * radius * deep);
      return this.find(this.home, at).word.length;
    }).sort((a, b) => a - b);
    return Math.max(3, lengths[Math.floor(0.92 * SAMPLES)]);
  }
}

const padded = (rows: Mat): Mat => (rows.length === 4 ? rows : [...rows, [0, 0, 0, 0]]);
