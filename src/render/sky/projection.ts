import type { Vec } from '../../math/forms';
import type { Point } from '../disk/gestures';

/** The stereographic picture of the sky: where the direction ahead is, and pixels per unit of z. */
export interface Frame {
  cx: number;
  cy: number;
  scale: number;
}

/** The direction, to the right, above and ahead, that is seen at a point of the screen. */
export function directionAt({ cx, cy, scale }: Frame, { x, y }: Point): Vec {
  const [a, b] = [(x - cx) / scale, (cy - y) / scale];
  const k = a * a + b * b;
  return [2 * a, 2 * b, 1 - k].map((v) => v / (1 + k));
}

/** A star on the screen: its place in the list, its energy, and the radius within which it is meant. */
export interface Seen extends Point {
  star: number;
  energy: number;
  radius: number;
}

/** No star is harder to point at than one of this radius (CSS pixels). */
const LEAST = 6;

/** The uniforms of the shaders that a star is found by. */
interface Look {
  uView: { value: { elements: number[] } };
  uFaint: { value: number };
  uListed: { value: number };
}

/** Of the first `count` stars the one that a point is nearest to, in units of half the void round it. */
export function starAt(
  { cx, cy, scale }: Frame,
  at: Point,
  stars: Float32Array,
  count: number,
  { uView, uFaint, uListed }: Look,
): Seen | null {
  const m = uView.value.elements;
  const last = 0.85 * Math.min(uFaint.value, uListed.value);
  let best = 1;
  let found: Seen | null = null;
  for (let i = 0; i < 4 * count; i += 4) {
    const [p, q, r, s] = [stars[i], stars[i + 1], stars[i + 2], stars[i + 3]];
    const energy = m[0] * p + m[4] * q + m[8] * r + m[12] * s;
    const depth = energy + m[3] * p + m[7] * q + m[11] * r + m[15] * s;
    if (energy > last || depth < 0.1 * energy) continue;
    const a = (m[1] * p + m[5] * q + m[9] * r + m[13] * s) / depth;
    const b = (m[2] * p + m[6] * q + m[10] * r + m[14] * s) / depth;
    const [x, y] = [cx + scale * a, cy - scale * b];
    const half = (0.5 * scale * (1 + a * a + b * b)) / Math.sqrt(energy * uFaint.value);
    const radius = Math.max(LEAST, half);
    const off = Math.hypot(x - at.x, y - at.y) / radius;
    if (off >= best) continue;
    best = off;
    found = { star: i / 4, energy, x, y, radius };
  }
  return found;
}
