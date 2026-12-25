import type { KnotPart } from '../engine/api';
import type { Vec } from './forms';

/** The parts of a picture of the Coxeter knots; null where there is no second part. */
export type FlowPair = [KnotPart, KnotPart | null];

/** The point (x₁, y₁, x₂, y₂) moved by the flow for a time t, up to a positive factor. */
export function flow(pair: FlowPair, p: ArrayLike<number>, t: number): Vec {
  const out = [0, 0, 0, 0];
  let factor = 1;
  pair.forEach((part, k) => {
    const [x, y] = [p[2 * k], p[2 * k + 1]];
    if (!part) return;
    if (part.kind === 'turn') {
      const a = 2 * Math.PI * part.turns * t;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      [out[2 * k], out[2 * k + 1]] = [c * x - s * y, s * x + c * y];
    } else if (part.kind === 'shift') [out[2 * k], out[2 * k + 1]] = [x, y + part.rate * x * t];
    else {
      // The larger of the two powers is divided out, so that long times do not overflow.
      const e = Math.exp(-2 * part.rate * Math.abs(t));
      [out[2 * k], out[2 * k + 1]] = t > 0 ? [x, y * e] : [x * e, y];
      factor = Math.exp(-part.rate * Math.abs(t));
    }
  });
  if (factor !== 1)
    pair.forEach((part, k) => {
      if (part?.kind === 'stretch') return;
      out[2 * k] *= factor;
      out[2 * k + 1] *= factor;
    });
  return out;
}

export const unit = (v: Vec): Vec => {
  const size = Math.hypot(...v);
  return v.map((x) => x / size);
};

/** The point of the unit 3-sphere on the curve through p after a time t. */
export const flowPoint = (pair: FlowPair, p: ArrayLike<number>, t: number): Vec =>
  unit(flow(pair, p, t));
