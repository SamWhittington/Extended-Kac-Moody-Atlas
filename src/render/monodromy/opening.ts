import type { Monodromy } from '../../engine/api';
import { apply, type Mat, type Vec } from '../../math/forms';
import { STRIDE } from './geometry';

/** Every so many-th vertex of the page stands for it, in rows and in columns. */
const SPARSE = 5;
/** The radius of the ball round the page in the picture: near the camera things look larger. */
const FILL = 0.93;

/**
 * The first view: the 3-sphere turned so that the pole comes to e₄, the point at infinity, and its
 * orbit under (x, y) → e^{it}(x, y) becomes the vertical axis. It is a rotation, so that space keeps
 * its orientation, and the link of a complex curve its handedness.
 */
export function opening({ pole: [p, q, r, s] }: Monodromy): Mat {
  return [
    [r, -s, -p, q],
    [q, -p, s, -r],
    [-s, -r, q, p],
    [p, q, r, s],
  ];
}

/** The projection from e₄, as in the shaders. */
export function project(q: Vec, [x, y, z, scale]: Vec = [0, 0, 0, 1]): Vec {
  const k = scale / (1 - q[3]);
  return [k * q[0] - scale * x, k * q[1] - scale * y, k * q[2] - scale * z];
}

/** The middle and the scale that fit a ball round the page, so turned, into the picture. */
export function frameOf(page: Vec[], turn: Mat): [number, number, number, number] {
  const points = page.map((z) => project(apply(turn, z)));
  let [middle, radius] = [[0, 0, 0], 0];
  // Step by step towards the farthest point, in ever smaller steps.
  for (let k = 1; k < 300; k++) {
    let far = middle;
    radius = 0;
    for (const p of points) {
      const away = Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]);
      if (away > radius) [far, radius] = [p, away];
    }
    middle = middle.map((e, i) => e + (far[i] - e) / (k + 1));
  }
  return [middle[0], middle[1], middle[2], FILL / radius];
}

/** Points spread over the whole page at the angle 0. */
export function pagePoints({ tile, grid: [, columns], sheets }: Monodromy): Vec[] {
  const points: Vec[] = [];
  for (let k = 0; k < sheets.length; k += 3) {
    const [x, y, mirror] = sheets.subarray(k, k + 3);
    const [a, b] = [Math.cos(x), Math.sin(x)];
    const [c, d] = [Math.cos(y), Math.sin(y)];
    for (let i = 0; i * STRIDE < tile.length; i++) {
      if (Math.floor(i / columns) % SPARSE || (i % columns) % SPARSE) continue;
      const [p, q, r, s] = tile.subarray(i * STRIDE, i * STRIDE + 4);
      const [u, v] = [q * mirror, s * mirror];
      points.push([a * p - b * u, b * p + a * u, c * r - d * v, d * r + c * v]);
    }
  }
  return points;
}
