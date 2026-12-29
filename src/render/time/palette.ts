import { Vector3 } from 'three';

/** A colour for each node of the diagram, in linear light. */
const WALLS: [number, number, number][] = [
  [0.05, 0.33, 0.75],
  [0.85, 0.16, 0.1],
  [1, 0.62, 0.12],
  [0.03, 0.46, 0.33],
  [0.4, 0.16, 0.8],
  [0.95, 0.72, 0.5],
  [0.9, 0.16, 0.42],
  [0.4, 0.6, 0.08],
  [0.06, 0.1, 0.6],
  [1, 0.34, 0.04],
  [0.3, 0.62, 0.9],
  [0.45, 0.03, 0.12],
  [0.35, 0.78, 0.5],
  [0.7, 0.35, 0.95],
  [0.45, 0.22, 0.06],
  [0.02, 0.24, 0.32],
  [1, 0.45, 0.6],
  [0.16, 0.3, 0.05],
  [0.2, 0.2, 0.95],
  [0.75, 0.78, 0.2],
  [0.5, 0.05, 0.4],
  [0.03, 0.62, 0.72],
  [0.35, 0.38, 0.45],
];

export const PAINTS = WALLS.map((c) => new Vector3(...c));

/** The colour of a wall as the picture shows it, at its brightest. */
export function wallColour(node: number): string {
  const [r, g, b] = WALLS[node].map((c) => {
    const x = 1.05 * c;
    const film = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    return Math.round(255 * Math.min(film, 1) ** (1 / 2.2));
  });
  return `rgb(${r} ${g} ${b})`;
}
