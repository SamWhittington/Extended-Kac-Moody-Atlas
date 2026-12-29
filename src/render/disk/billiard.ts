import { BufferGeometry, Mesh, Points, ShaderMaterial, type Scene } from 'three';
import type { Billiard } from '../../engine/api';
import {
  dots,
  edgeMaterial,
  fans,
  fillMaterial,
  klein,
  pointMaterial,
  ribbons,
  type Uniforms,
} from './primitives';

const CHORD = 96;
const WHITE = [0.96, 0.97, 1];
const GOLD = [0.95, 0.79, 0.3];
const CORAL = [0.95, 0.5, 0.35];
const TEAL = [0.17, 0.7, 0.75];
/** Speed of the balls, in units of hyperbolic length per second. */
const SPEED = 0.9;
/** The unfolded ball is followed until it is this far out (x0), then the run restarts. */
const HORIZON = 400;

/**
 * The billiard over the disk (Sect. 10 of the paper): the unfolded trajectory, one geodesic;
 * its path through the centres of the chambers it crosses (a path in the Cayley graph); the
 * folded trajectory, bouncing inside the chamber; and in the root graph, the walk of the roots
 * w_k⁻¹ β. Two balls run along the unfolded and the folded trajectory together.
 */
export class BilliardOverlay {
  private readonly chamber: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly line: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly paths: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly balls: Points<BufferGeometry, ShaderMaterial>;
  /** Corners of the unfolded and folded trajectories, and the lengths between them. */
  private run: { unfolded: number[][]; folded: number[][]; lengths: number[] } | null = null;
  private clock = 0;

  constructor(scene: Scene, uniforms: Uniforms) {
    this.chamber = new Mesh(new BufferGeometry(), fillMaterial(uniforms));
    this.line = new Mesh(new BufferGeometry(), edgeMaterial(uniforms, 0.7));
    this.paths = new Mesh(new BufferGeometry(), edgeMaterial(uniforms, 1.5));
    this.balls = new Points(new BufferGeometry(), pointMaterial(uniforms));
    [this.chamber, this.line, this.paths, this.balls].forEach((o, k) => {
      o.renderOrder = 20 + k;
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
    });
  }

  /** The trajectory, and the positions of the roots of the walk in the graph (or none). */
  show(b: Billiard | null, walk: number[][]): void {
    for (const o of [this.chamber, this.line, this.paths, this.balls]) {
      o.geometry.dispose();
      o.visible = b !== null;
    }
    this.run = null;
    if (!b) return;
    const at = (a: Float64Array, k: number) => Array.from(a.subarray(3 * k, 3 * k + 3));
    const n = b.walls.length;
    const start = Array.from(b.start);
    const ends = [0, 1].map((k) => klein(at(b.ends, k), false)!);
    this.line.geometry = ribbons([ends], () => [...WHITE, 0.4], CHORD);
    // The table: the chamber the ball bounces in, faintly lit.
    const corners = Array.from({ length: b.chamber.length / 3 }, (_, k) =>
      klein(at(b.chamber, k), false)!,
    );
    this.chamber.geometry = fans([{ centre: [1, 0, 0], ring: corners }], () => [...CORAL, 0.14]);
    // Unfolded corners lie on the chord; the start lies there too, as unfolding begins in C.
    const unfolded = [start, ...Array.from({ length: n }, (_, k) => at(b.unfolded, k))];
    const folded = [start, ...Array.from({ length: n }, (_, k) => at(b.folded, k))];
    const centres = Array.from({ length: n + 1 }, (_, k) => at(b.chambers, k));
    const pairs = (points: number[][]) =>
      points.slice(1).map((p, k) => [klein(points[k], false)!, klein(p, false)!]);
    const lengths = unfolded
      .slice(1)
      .map((p, k) => Math.acosh(Math.max(1, -lorentz(unfolded[k], p))));
    // Distance travelled at each corner: at the start, then at bounce k.
    const travelled = [0];
    for (const d of lengths) travelled.push(travelled.at(-1)! + d);
    // A leg lights up as the ball runs along it; a step between chambers or roots at its bounce.
    const leg = (corners: number[][], tint: number[]) =>
      pairs(corners).map((s, k) => ({
        s,
        tint,
        reach: (p: number[]) => travelled[k] + distance(corners[k], p),
      }));
    const steps = (points: number[][], tint: number[]) =>
      pairs(points).map((s, k) => ({ s, tint, reach: () => travelled[Math.min(k + 1, n)] }));
    const segments = [
      ...steps(centres, [...GOLD, 0.8]),
      ...leg(unfolded, [...WHITE, 0.95]),
      ...leg(folded, [...CORAL, 1]),
      ...steps(walk, [...TEAL, 0.95]),
    ];
    this.paths.geometry = ribbons(
      segments.map((x) => x.s),
      (i) => segments[i].tint,
      undefined,
      (i, p) => segments[i].reach(p),
    );
    // Whole until the balls run (they do not when motion is reduced).
    this.paths.material.uniforms.uReach.value = Infinity;
    this.run = { unfolded, folded, lengths };
    this.clock = 0;
    this.place(0);
  }

  /** Moves the balls on; false when there is nothing to animate. */
  advance(seconds: number): boolean {
    if (!this.run) return false;
    this.clock += seconds * SPEED;
    if (!this.place(this.clock)) {
      this.clock = 0;
      this.place(0);
    }
    this.paths.material.uniforms.uReach.value = this.clock;
    return true;
  }

  dispose(): void {
    for (const o of [this.chamber, this.line, this.paths, this.balls]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }

  /** Puts the balls at distance s along the trajectory; false past its end or the horizon. */
  private place(s: number): boolean {
    const { unfolded, folded, lengths } = this.run!;
    let k = 0;
    while (k < lengths.length && s > lengths[k]) s -= lengths[k++];
    if (k === lengths.length) return false;
    const t = lengths[k] > 0 ? s / lengths[k] : 0;
    const ball = geodesicPoint(unfolded[k], unfolded[k + 1], lengths[k], t);
    if (ball[0] > HORIZON) return false;
    const g = dots([
      { at: ball, size: 13, tint: WHITE },
      { at: geodesicPoint(folded[k], folded[k + 1], lengths[k], t), size: 13, tint: CORAL },
    ]);
    this.balls.geometry.dispose();
    this.balls.geometry = g;
    return true;
  }
}

const lorentz = (x: number[], y: number[]) => -x[0] * y[0] + x[1] * y[1] + x[2] * y[2];

/** Hyperbolic distance from a point of the hyperboloid to the point with Klein coordinates p. */
function distance(a: number[], p: number[]): number {
  const norm = Math.sqrt(Math.max(-lorentz(p, p), 1e-300));
  return Math.acosh(Math.max(1, -lorentz(a, p) / norm));
}

/** The point a fraction t of the way from a to b (points of the hyperboloid, d apart). */
export function geodesicPoint(a: number[], b: number[], d: number, t: number): number[] {
  if (d < 1e-12) return a;
  const [p, q] = [Math.sinh((1 - t) * d), Math.sinh(t * d)];
  return a.map((x, k) => (p * x + q * b[k]) / Math.sinh(d));
}
