import { BufferAttribute, BufferGeometry, Color } from 'three';
import type { RootScene } from '../../engine/api';
import { FACE_COLOURS } from '../../theme';

/** The rank-2 cells as triangle fans from their centroids, coloured by m (as in Fig. 2b). */
export function cellGeometry(scene: RootScene): BufferGeometry {
  const { offsets, vertices, m } = scene.cells;
  const X = scene.positions;
  const position: number[] = [];
  const colour: number[] = [];
  const c = new Color();
  for (let k = 0; k < m.length; k++) {
    const ring = Array.from(vertices.subarray(offsets[k], offsets[k + 1]));
    const centre = [0, 1, 2].map((a) => ring.reduce((s, v) => s + X[3 * v + a], 0) / ring.length);
    c.set(FACE_COLOURS[m[k]][0]);
    ring.forEach((v, i) => {
      const u = ring[(i + 1) % ring.length];
      position.push(
        ...centre,
        X[3 * v],
        X[3 * v + 1],
        X[3 * v + 2],
        X[3 * u],
        X[3 * u + 1],
        X[3 * u + 2],
      );
      colour.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  g.setAttribute('color', new BufferAttribute(Float32Array.from(colour), 3));
  return g;
}
