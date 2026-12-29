import { BufferAttribute, BufferGeometry } from 'three';

/** A triangle that covers the whole picture. */
export function screenTriangle(): BufferGeometry {
  const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  return new BufferGeometry().setAttribute('position', new BufferAttribute(corners, 3));
}

/** Points spread evenly over a pixel, the first in its middle: a lattice made of the plastic number. */
export const withinPixel = (k: number): number[] =>
  [0.7548776662, 0.569840291].map((step) => ((k * step + 0.5) % 1) - 0.5);
