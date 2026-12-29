import type { Geometry, Landscape } from '../../engine/api';
import { apply, inverse3, type Vec } from '../../math/forms';
import { dot, evaluate, fold, onModel, type Potential } from '../../math/potential';
import type { Navigation } from '../disk/navigation';
import type { Pair, Tilt } from './Tilt';

/**
 * How the ground is shaped: its depth where the potential is `level` (by default its least value).
 * That of all hyperbolic slices is about the least value for AE₃, so that a larger chamber makes a
 * deeper bowl.
 */
const SHAPE: Record<Geometry, { level: number; depth: number }> = {
  hyperbolic: { level: 90, depth: 0.32 },
  euclidean: { level: 0, depth: 0.083 },
  spherical: { level: 0, depth: 0.2 },
};
/** The depth is (1 + SOFT) / (SOFT + V/level) of that, finite where nothing repels. */
export const SOFT = 0.5;
/** A ball is let go where V is at most so many times the level. */
const STEEPEST = 5;

/** The ground of a landscape for given couplings, as the shader has it (see groundChunk). */
export class Relief {
  readonly level: number;
  readonly depth: number;
  readonly geometry: Geometry;
  readonly inradius: number;

  constructor(
    readonly landscape: Landscape,
    readonly potential: Potential,
  ) {
    this.geometry = landscape.disk.geometry;
    const { level, depth } = SHAPE[this.geometry];
    this.level = level || landscape.least;
    this.depth = depth;
    const { covectors } = landscape.disk;
    this.inradius = Math.min(covectors[0], covectors[3], covectors[6]);
  }

  /** The potential at a point of the model, in any chamber. */
  value(x: Vec): number {
    return evaluate(this.potential, fold(this.landscape.disk, x).x).value;
  }

  /** How deep the ground is where the potential is V: 1 where it is at the level. */
  depthOf(V: number): number {
    return (1 + SOFT) / (SOFT + V / this.level);
  }

  /** The nearest place towards the middle of its chamber, in place of one on the crest of a ridge. */
  offRidge(place: Vec): Vec {
    const { x, into } = fold(this.landscape.disk, place);
    const inwards = (t: number) =>
      onModel(
        this.geometry,
        x.map((c, a) => c + t * ((a ? 0 : 1) - c)),
      );
    let t = 0;
    while (t < 1 && this.value(inwards(t)) > STEEPEST * this.level) t += 0.01;
    return apply(inverse3(into), inwards(t));
  }

  /** The point of the ground over a point of the model (in view coordinates) where it is V. */
  spot(y: Vec, V: number): Vec {
    if (this.geometry === 'spherical')
      return [y[1], y[2], y[0]].map((c) => c * (1 - this.depth * this.depthOf(V)));
    if (this.geometry === 'euclidean') return [y[1], y[2], -this.depth * this.depthOf(V)];
    const z = [y[1] / (1 + y[0]), y[2] / (1 + y[0])];
    return [...z, -this.depth * this.depthOf(V) * this.unit(z)];
  }

  /** The ground at a point of the model, in view coordinates, and its unit normal. */
  standing(y: Vec, nav: Navigation): { spot: Vec; normal: Vec } {
    const at = (x: Vec) => this.spot(x, this.value(apply(nav.view, x)));
    const spot = at(y);
    // Two ways along the ground: a little in the coordinates in which y is small.
    const [a, b] =
      this.geometry === 'euclidean'
        ? [1, 2]
        : [0, 1, 2].sort((i, j) => Math.abs(y[i]) - Math.abs(y[j]));
    const [u, v] = [a, b].map((axis) => {
      const near = onModel(
        this.geometry,
        y.map((c, i) => (i === axis ? c + 1e-4 * Math.hypot(...y) : c)),
      );
      return at(near).map((c, i) => c - spot[i]);
    });
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const up = this.geometry === 'spherical' ? dot(n, spot) : n[2];
    return { spot, normal: n.map((c) => (Math.sign(up) * c) / Math.hypot(...n)) };
  }

  /** Lengths of the picture per length of the model. */
  unit([x, y]: Vec): number {
    return this.geometry === 'hyperbolic' ? (1 - x * x - y * y) / 2 : 1;
  }

  /** The point of the model, in view coordinates, whose ground shows at p; null if none does. */
  pick(p: Pair, tilt: Tilt, nav: Navigation): Vec | null {
    const round = this.geometry === 'spherical';
    const q = round ? [...p, Math.sqrt(1 - p[0] ** 2 - p[1] ** 2)] : [...tilt.unproject(p), 0];
    if (this.geometry === 'hyperbolic' ? Math.hypot(q[0], q[1]) > 0.998 : !(q[2] >= 0)) return null;
    const ray = round ? [0, 0, -1] : tilt.ray(q);
    const at = (t: number) => {
      const P = q.map((c, a) => c + t * ray[a]);
      const y = round ? onModel('spherical', [P[2], P[0], P[1]]) : nav.lift([P[0], P[1]]);
      const value = this.value(apply(nav.view, y));
      const over = round ? Math.hypot(...P) - 1 : P[2];
      return { y, gap: over + this.depth * this.depthOf(value) * this.unit(P) };
    };
    // Down to where the line of sight is under the ground, and back by halves.
    const end = round
      ? 2 * q[2]
      : (1.01 * this.depth * this.depthOf(0) * this.unit([0, 0])) / -ray[2];
    let [above, below] = [0, 0];
    while (below < end && at(below).gap >= 0) [above, below] = [below, below + end / 200];
    if (below >= end) return round ? null : at(end).y;
    for (let k = 0; k < 12; k++) {
      const middle = (above + below) / 2;
      if (at(middle).gap >= 0) above = middle;
      else below = middle;
    }
    return at(above).y;
  }
}
