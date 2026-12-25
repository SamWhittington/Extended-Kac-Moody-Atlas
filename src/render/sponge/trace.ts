import type { Sponge, SpongeField } from '../../engine/api';
import type { Vec } from '../../math/forms';

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (p: Vec, d: Vec, t: number) => p.map((x, i) => x + t * d[i]);

/** The value of a periodic function at a point of its space, and its gradient there. */
export function fieldAt({ axes, terms }: SpongeField, x: Vec): { value: number; gradient: Vec } {
  const phases = [0, 1, 2].map((j) => dot(axes.slice(3 * j, 3 * j + 3), x));
  let value = 0;
  const slopes = [0, 0, 0];
  for (let i = 0; i < terms.length; i += 4) {
    const phase = terms[i] * phases[0] + terms[i + 1] * phases[1] + terms[i + 2] * phases[2];
    const c = terms[i + 3];
    value += c * Math.cos(phase);
    const s = -c * Math.sin(phase);
    for (let j = 0; j < 3; j++) slopes[j] += s * terms[i + j];
  }
  const gradient = [0, 1, 2].map((k) => slopes.reduce((s, x_, j) => s + x_ * axes[3 * j + k], 0));
  return { value, gradient };
}

/** The level that a share of the torus lies above, in per cent. */
export function levelAt(data: Sponge, fill: number): number {
  const j = Math.min(Math.floor(fill), 99);
  return data.levels[j] + (fill - j) * (data.levels[j + 1] - data.levels[j]);
}

/** Steps after which a ray is given up. */
const PATIENCE = 400;

/**
 * Where a ray from p in the unit direction d meets the solid {f ≥ level} inside the ball about
 * `centre`, as the shader finds it: on the skin of the ball or on a wall; null if it misses.
 */
export function trace(
  data: Sponge,
  fill: number,
  ball: { centre: Vec; radius: number },
  p: Vec,
  d: Vec,
): { x: Vec; skin: boolean } | null {
  const level = levelAt(data, fill);
  const bend = data.bends[Math.floor(fill)];
  const o = along(p, ball.centre, -1);
  const b = dot(o, d);
  const inside = b * b - dot(o, o) + ball.radius ** 2;
  if (inside <= 0) return null;
  const exit = -b + Math.sqrt(inside);
  let t = -b - Math.sqrt(inside);
  for (let k = 0; k < PATIENCE && t < exit; k++) {
    const x = along(p, d, t);
    const { value, gradient } = fieldAt(data.field, x);
    if (value >= level) return { x, skin: k === 0 };
    const slope = dot(gradient, d);
    const step = (Math.sqrt(slope * slope + 2 * bend * (level - value)) - slope) / bend;
    t += Math.max(step, 1e-3 * ball.radius);
  }
  return null;
}
