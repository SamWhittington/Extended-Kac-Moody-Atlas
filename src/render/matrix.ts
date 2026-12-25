import { Matrix4 } from 'three';
import type { Mat } from '../math/forms';

export type Row16 = Parameters<Matrix4['set']>;

/** The inverse of a 4 × 4 matrix. */
export function inverse(m: Mat): Mat {
  const { elements } = new Matrix4().set(...(m.flat() as Row16)).invert();
  return m.map((_, i) => m.map((_, j) => elements[4 * j + i]));
}
