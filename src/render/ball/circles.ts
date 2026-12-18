import { Color } from 'three';
import type { BallScene } from '../../engine/api';
import { ORBIT_COLOURS } from '../../theme';

/** Line widths in CSS pixels; each circle goes to the class matching its size. */
export const WIDTHS = [0.7, 1.1, 1.6, 2.3];

export interface CircleBatch {
  width: number;
  /** Segment end points: x1 y1 z1 x2 y2 z2 … */
  positions: Float32Array;
  colors: Float32Array;
}

const orbitRgb = ORBIT_COLOURS.map((c) => new Color(c));
/** Slightly above the sphere, so that the front of each circle wins the depth test. */
const LIFT = 1.002;

/**
 * Polylines of the mirror circles, grouped by line width. Large circles (mirrors near the centre
 * of the ball) are wider, brighter and finer-grained than small ones near the sphere.
 */
export function circleBatches(scene: BallScene): CircleBatch[] {
  // First pass: the class and segment count of every circle, to allocate each batch once.
  const cls = new Uint8Array(scene.count);
  const segs = new Uint16Array(scene.count);
  const totals = WIDTHS.map(() => 0);
  for (let k = 0; k < scene.count; k++) {
    const size = Math.sin(scene.circles[4 * k + 3]);
    cls[k] = Math.min(WIDTHS.length - 1, Math.floor(Math.pow(size, 0.8) * WIDTHS.length * 1.15));
    segs[k] = Math.round(Math.min(160, Math.max(12, 8 + 170 * size)));
    totals[cls[k]] += segs[k];
  }
  const batches = WIDTHS.map((width, i) => ({
    width,
    positions: new Float32Array(6 * totals[i]),
    colors: new Float32Array(6 * totals[i]),
  }));
  const fill = WIDTHS.map(() => 0);
  const c = new Color();
  const e1 = [0, 0, 0];
  const e2 = [0, 0, 0];
  for (let k = 0; k < scene.count; k++) {
    const [cx, cy, cz, rho] = scene.circles.subarray(4 * k, 4 * k + 4);
    const b = batches[cls[k]];
    c.copy(orbitRgb[scene.orbit[k] % orbitRgb.length]).multiplyScalar(
      0.35 + 0.65 * Math.sqrt(Math.sin(rho)),
    );
    basis(cx, cy, cz, e1, e2);
    const [cr, sr] = [LIFT * Math.cos(rho), LIFT * Math.sin(rho)];
    const n = segs[k];
    for (let s = 0; s < n; s++) {
      for (let end = 0; end < 2; end++) {
        const t = (2 * Math.PI * (s + end)) / n;
        const [ct, st] = [Math.cos(t), Math.sin(t)];
        const at = 3 * fill[cls[k]]++;
        b.positions[at] = cr * cx + sr * (ct * e1[0] + st * e2[0]);
        b.positions[at + 1] = cr * cy + sr * (ct * e1[1] + st * e2[1]);
        b.positions[at + 2] = cr * cz + sr * (ct * e1[2] + st * e2[2]);
        b.colors[at] = c.r;
        b.colors[at + 1] = c.g;
        b.colors[at + 2] = c.b;
      }
    }
  }
  return batches;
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
