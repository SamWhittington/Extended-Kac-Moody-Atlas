import type { Cosmology } from '../../engine/api';
import { identity, type Vec } from '../../math/forms';
import { geodesicPoint } from '../disk/billiard';
import { klein } from '../disk/primitives';
import { GEOMETRY } from '../disk/PlaneView';
import { projectPoint } from '../disk/projection';

/** Pieces that a geodesic is drawn in. */
const PIECES = 12;
/** A wall that is hit fades as fast as this (per unit of time). */
const FADING = 3.5;
const HERE = identity(3);

const vector = (a: ArrayLike<number>, k: number): Vec => [a[3 * k], a[3 * k + 1], a[3 * k + 2]];

/** A point of the hyperboloid, or a null vector, in the Poincaré disk of an SVG picture. */
function inDisk(x: Vec): [number, number] {
  const [a, b] = projectPoint(x, HERE, GEOMETRY.hyperbolic)!;
  return [a, -b];
}

/** A path of geodesics through points, the first of them again at the end. */
function path(points: Vec[]): string {
  const corners = [...points, points[0]].map((x) => klein(x, false)!);
  const drawn = corners.slice(1).flatMap((b, k) =>
    Array.from({ length: PIECES }, (_, i) => {
      const t = (i + 1) / PIECES;
      return inDisk(b.map((x, j) => corners[k][j] + t * (x - corners[k][j])));
    }),
  );
  return `M${drawn.map((p) => p.map((c) => c.toFixed(4)).join()).join('L')}Z`;
}

/** The table, and its side on each wall, opposite to a vertex. */
export const tablePath = (chamber: Float64Array) => path([0, 1, 2].map((k) => vector(chamber, k)));
export const wallPath = (chamber: Float64Array, wall: number) =>
  path([0, 1, 2].filter((k) => k !== wall).map((k) => vector(chamber, k)));

export const trajectoryPath = ({ folded, bounces }: Cosmology) =>
  path(Array.from(bounces, (_, k) => vector(folded, k)));

/** The circles of the mirrors, which meet that of the disk at right angles. */
export const mirrorCircles = (mirrors: Float64Array) =>
  Array.from({ length: mirrors.length / 3 }, (_, k) => {
    const [c, x, y] = vector(mirrors, k);
    return { cx: -x / c, cy: y / c, r: 1 / c };
  });

/** The number of the era at a time on the knot, counted on in the second period of a glide. */
export function eraAt({ starts, length }: Cosmology, time: number): number {
  const since = starts.filter((s) => s <= time % length).length - 1;
  return since + starts.length * Math.floor(time / length);
}

/** Where the ball is, and how brightly each wall is lit since it was hit. */
export function ballAt(data: Cosmology, time: number): { at: [number, number]; lit: number[] } {
  const { bounces, folded, walls, length } = data;
  const t = time % length;
  const count = bounces.length;
  const after = bounces.findIndex((b) => b > t);
  const next = after < 0 ? count : after;
  const [from, to] = [bounces[next - 1], next < count ? bounces[next] : length];
  const at = geodesicPoint(
    vector(folded, next - 1),
    vector(folded, next % count),
    to - from,
    (t - from) / (to - from),
  );
  const lit = [0, 1, 2].map((wall) =>
    walls.reduce((most, hit, k) => {
      const since = (t - bounces[k] + length) % length;
      return hit & (1 << wall) ? Math.max(most, Math.exp(-FADING * since)) : most;
    }, 0),
  );
  return { at: inDisk(at), lit };
}
