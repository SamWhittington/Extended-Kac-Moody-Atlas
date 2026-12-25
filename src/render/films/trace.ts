import type { Films } from '../../engine/api';
import type { Mat, Vec } from '../../math/forms';

/** Steps of the way through the chambers, as in the shader. */
const STEPS = 400;
/** A film shown less than this is not picked. */
const SEEN = 0.25;

/** A film that a line of sight meets. */
export interface Met {
  /** The generators of the element that takes the chamber to the one behind the film. */
  word: number[];
  /** The wall of that chamber that carries the film. */
  wall: number;
  /** The covector of its mirror in the coordinates of the picture. */
  mirror: Vec;
}

/** A line x + t d of the picture, with x its point nearest to the middle. */
export interface Sight {
  x: Vec;
  d: Vec;
}

/** Where a film is met: the point, its heights along the directions that the group leaves alone, */
export interface Spot {
  x: Vec;
  heights: Vec;
  /** and the covectors of the walls of the chamber before it. */
  walls: Vec[];
}

const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0);

/**
 * The walls of the chamber as the picture has them: covectors c with c · X = 0 for
 * X = (1 + κ|x|², 2x).
 */
export function wallsAt(data: Films, pose: Mat): Vec[] {
  const half = data.geometry === 'euclidean' ? 0.5 : 1;
  return [0, 1, 2, 3].map((i) =>
    [0, 1, 2, 3].map((j) => {
      // A direction that the group leaves alone counts by its coordinate.
      const value =
        i < data.size
          ? pose.reduce((s, row, k) => s + data.covectors[4 * i + k] * row[j], 0)
          : pose[i][j];
      return (j ? half : 1) * value;
    }),
  );
}

/** The products of the normals of the walls. */
export const products = ({ size, covectors, vectors }: Films): Mat =>
  [0, 1, 2, 3].map((i) =>
    [0, 1, 2, 3].map((j) =>
      i < size && j < size
        ? [0, 1, 2, 3].reduce((s, k) => s + covectors[4 * i + k] * vectors[4 * j + k], 0)
        : 0,
    ),
  );

/**
 * The film nearest to the eye on a line of sight: the line is followed from its middle through the
 * chambers, first towards the eye, where the last film met is wanted, and then away from it.
 * `seen` tells how much is shown of a film where it is met.
 */
export function trace(
  data: Films,
  pose: Mat,
  { x, d }: Sight,
  kappa: number,
  end: number,
  seen: (at: Spot) => number,
): Met | null {
  const gram = products(data);
  const at = (p: Vec) => [1 + kappa * dot(p, p), ...p.map((c) => 2 * c)];
  const walls = wallsAt(data, pose);
  const start = { walls, a: walls.map((c) => dot(c, at(x))), word: [] as number[] };
  const real = [0, 1, 2, 3].filter((i) => i < data.size);
  const beyond = (w: Vec[], i: number) =>
    w.map((c, j) => c.map((y, k) => y - 2 * gram[i][j] * w[i][k]));
  for (let n = 0; n < STEPS; n++) {
    const i = real.reduce((p, q) => (start.a[q] < start.a[p] ? q : p));
    if (start.a[i] >= -1e-12) break;
    start.a = start.a.map((y, j) => y - 2 * gram[i][j] * start.a[i]);
    start.walls = beyond(start.walls, i);
    start.word.push(i);
  }
  for (const way of [-1, 1]) {
    let { walls: w, a } = start;
    const word = [...start.word];
    let [t, met]: [number, Met | null] = [0, null];
    for (let n = 0; n < STEPS; n++) {
      const b = w.map((c) => 2 * way * dot(c.slice(1), d) + 2 * t * kappa * c[0]);
      const c2 = w.map((c) => kappa * c[0]);
      const leave = real.map((i) => firstFall(a[i], b[i], c2[i]));
      const step = Math.min(...leave);
      if (!(t + step <= end)) break;
      const i = leave.indexOf(step);
      t += step;
      a = a.map((y, j) => {
        const next = y + step * (b[j] + step * c2[j]);
        return j === i ? 0 : j < data.size ? Math.max(0, next) : next;
      });
      const p = x.map((y, k) => y + way * t * d[k]);
      if (data.walls & (1 << i) && seen({ x: p, heights: a.slice(data.size), walls: w }) > SEEN) {
        met = { word: [...word], wall: i, mirror: w[i] };
        if (way > 0) return met;
      }
      w = beyond(w, i);
      word.push(i);
    }
    if (met) return met;
  }
  return null;
}

/** The distances from the middle of the centres of the two cells that a film of a flat foam parts. */
export function cellsBeside(walls: Vec[], k: number): [number, number] {
  const cross = (p: Vec, q: Vec) =>
    [0, 1, 2].map((i) => p[(i + 1) % 3] * q[(i + 2) % 3] - p[(i + 2) % 3] * q[(i + 1) % 3]);
  const [a, b, c] = [1, 2, 3].map((i) => walls[(k + i) % 4]);
  const [na, nb, nc] = [a, b, c].map((w) => w.slice(1));
  const sides = [cross(nb, nc), cross(nc, na), cross(na, nb)];
  const centre = [0, 1, 2].map(
    (i) => (-0.5 * [a, b, c].reduce((s, w, j) => s + w[0] * sides[j][i], 0)) / dot(na, sides[0]),
  );
  const n = walls[k].slice(1);
  const side = walls[k][0] + 2 * dot(n, centre);
  return [Math.hypot(...centre), Math.hypot(...centre.map((x, i) => x - 4 * side * n[i]))];
}

/** When a + b t + c t², which is not negative at 0, first falls below 0. */
function firstFall(a: number, b: number, c: number): number {
  const square = b * b - 4 * a * c;
  if (b <= 0) return square < 0 ? Infinity : (2 * a) / Math.max(Math.sqrt(square) - b, 1e-300);
  return c < 0 ? (b + Math.sqrt(square)) / (-2 * c) : Infinity;
}
