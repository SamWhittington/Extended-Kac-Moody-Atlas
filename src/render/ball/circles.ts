import { Color } from 'three';
import type { BallScene } from '../../engine/api';
import { ORBIT_COLOURS } from '../../theme';

/** Line widths in CSS pixels; each circle goes to the class matching its size. */
const WIDTHS = [0.7, 1.1, 1.6, 2.3];

export interface CircleBatch {
  width: number;
  /** Segment end points: x1 y1 z1 x2 y2 z2 … */
  positions: Float32Array;
  colors: Float32Array;
  /**
   * Where each segment lies on its circle, from 0 at one point of it to 1 at the opposite point:
   * a circle is drawn up to a value of this, both ways round at once.
   */
  sweep: Float32Array;
  /** The reflection depth of the mirrors, in batches of one depth each; else −1. */
  depth: number;
}

const orbitRgb = ORBIT_COLOURS.map((c) => new Color(c));
/** Slightly above the sphere, so that the front of each circle wins the depth test. */
const LIFT = 1.002;

/**
 * Polylines of the mirror circles, grouped by line width. Large circles (mirrors near the centre
 * of the ball) are wider, brighter and finer-grained than small ones near the sphere.
 */
export function circleBatches(scene: BallScene, byDepth = false): CircleBatch[] {
  // First pass: the class and segment count of every circle, to allocate each batch once.
  const W = WIDTHS.length;
  const depths = byDepth ? scene.depth.reduce((m, d) => Math.max(m, d), 0) + 1 : 1;
  const cls = new Uint16Array(scene.count);
  const segs = new Uint16Array(scene.count);
  const totals = new Uint32Array(depths * W);
  for (let k = 0; k < scene.count; k++) {
    const size = Math.sin(scene.circles[4 * k + 3]);
    const width = Math.min(W - 1, Math.floor(Math.pow(size, 0.8) * W * 1.15));
    cls[k] = (byDepth ? scene.depth[k] * W : 0) + width;
    segs[k] = Math.round(Math.min(160, Math.max(12, 8 + 170 * size)));
    totals[cls[k]] += segs[k];
  }
  const batches = Array.from(totals, (total, i) => ({
    width: WIDTHS[i % W],
    positions: new Float32Array(6 * total),
    colors: new Float32Array(6 * total),
    sweep: new Float32Array(total),
    depth: byDepth ? Math.floor(i / W) : -1,
  }));
  const fill = new Uint32Array(depths * W);
  const c = new Color();
  for (let k = 0; k < scene.count; k++) {
    const circle = scene.circles.subarray(4 * k, 4 * k + 4);
    c.copy(orbitRgb[scene.orbit[k] % orbitRgb.length]).multiplyScalar(
      0.35 + 0.65 * Math.sqrt(Math.sin(circle[3])),
    );
    writeCircle(batches[cls[k]], 2 * fill[cls[k]], circle, segs[k], c);
    fill[cls[k]] += segs[k];
  }
  return batches;
}

/** Circles in one batch, each in its own colour (centre x y z and angular radius each). */
export function circleBatch(
  circles: ArrayLike<number>[],
  colours: Color[],
  width: number,
): CircleBatch {
  const n = 160;
  const b = {
    width,
    positions: new Float32Array(6 * n * circles.length),
    colors: new Float32Array(6 * n * circles.length),
    sweep: new Float32Array(n * circles.length),
    depth: -1,
  };
  circles.forEach((circle, k) => writeCircle(b, 2 * n * k, circle, n, colours[k]));
  return b;
}

/** A circle as n segments, written into the batch from vertex `at` on. */
function writeCircle(b: CircleBatch, at: number, circle: ArrayLike<number>, n: number, c: Color) {
  const [cx, cy, cz, rho] = [circle[0], circle[1], circle[2], circle[3]];
  const e1 = [0, 0, 0];
  const e2 = [0, 0, 0];
  basis(cx, cy, cz, e1, e2);
  const [cr, sr] = [LIFT * Math.cos(rho), LIFT * Math.sin(rho)];
  for (let s = 0; s < n; s++) {
    b.sweep[at / 2] = Math.abs((2 * s + 1) / n - 1);
    for (let end = 0; end < 2; end++) {
      const t = (2 * Math.PI * (s + end)) / n;
      const [ct, st] = [Math.cos(t), Math.sin(t)];
      const i = 3 * at++;
      b.positions[i] = cr * cx + sr * (ct * e1[0] + st * e2[0]);
      b.positions[i + 1] = cr * cy + sr * (ct * e1[1] + st * e2[1]);
      b.positions[i + 2] = cr * cz + sr * (ct * e1[2] + st * e2[2]);
      b.colors[i] = c.r;
      b.colors[i + 1] = c.g;
      b.colors[i + 2] = c.b;
    }
  }
}

/** Orthonormal e1, e2 spanning the plane orthogonal to the unit vector c (written in place). */
function basis(cx: number, cy: number, cz: number, e1: number[], e2: number[]): void {
  const [ax, ay] = Math.abs(cx) < 0.9 ? [1, 0] : [0, 1];
  const d = ax * cx + ay * cy;
  const [ux, uy, uz] = [ax - d * cx, ay - d * cy, -d * cz];
  const n = Math.hypot(ux, uy, uz);
  [e1[0], e1[1], e1[2]] = [ux / n, uy / n, uz / n];
  [e2[0], e2[1], e2[2]] = [
    cy * e1[2] - cz * e1[1],
    cz * e1[0] - cx * e1[2],
    cx * e1[1] - cy * e1[0],
  ];
}
