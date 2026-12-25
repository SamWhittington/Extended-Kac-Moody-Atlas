import { Color } from 'three';
import type { GeodeVertex } from '../../engine/api';
import { ORBIT_COLOURS } from '../../theme';

/** The colours of the cells: the one with the most symmetry takes the first. */
const COLOURS = [0, 2, 1, 3].map((i) => ORBIT_COLOURS[i]);
/** Stone is deeper in colour than the marks of the interface. */
const DEEPER = 1.4;

/** A colour of the theme as the shader mixes it, by its display values, in stone. */
export function stone(colour: string): Color {
  const { r, g, b } = new Color(colour).convertLinearToSRGB();
  return new Color(r ** DEEPER, g ** DEEPER, b ** DEEPER);
}
const PLACES = { beyond: 2, ideal: 1, finite: 0 };

/** Which cells come first: those without end, then by the order of their group. */
export function cellOrder(vertices: GeodeVertex[]): number[] {
  return vertices
    .map((_, k) => k)
    .sort((a, b) => {
      const [p, q] = [vertices[a], vertices[b]];
      return PLACES[q.place] - PLACES[p.place] || (q.order ?? 0) - (p.order ?? 0) || a - b;
    });
}

export function cellColours(vertices: GeodeVertex[]): string[] {
  const order = cellOrder(vertices);
  return vertices.map((_, k) => COLOURS[order.indexOf(k)]);
}
