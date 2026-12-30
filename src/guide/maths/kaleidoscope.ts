import type { Geometry } from '../../engine/api';
import { realiseChamber } from '../../engine/geometry/chamber';
import { identity, mul, type Mat, type Vec } from '../../math/forms';

/**
 * Three mirrors that meet in pairs at the angles π/m, on the sphere, the plane or the hyperbolic
 * plane, in the model coordinates of the engine's DiskScene: the chamber is {x : cov_i · x ≥ 0}
 * about the point (1, 0, 0), and mirror i reflects x to x − 2 (cov_i · x) vec_i.
 */
export interface Kaleidoscope {
  geometry: Geometry;
  covectors: Vec[];
  vectors: Vec[];
  /** The reflections as matrices. */
  mirrors: Mat[];
  /** The corners of the chamber, corner k opposite mirror k. */
  corners: Vec[];
}

export const dot = (a: Vec, b: Vec): number => a.reduce((s, x, i) => s + x * b[i], 0);

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** The geometry in which a triangle has the angles π/m: that of its angle sum. 0 stands for m = ∞. */
export function geometryOf(m: number[]): Geometry {
  const sum = m.reduce((s, x) => s + (x ? 1 / x : 0), 0);
  return Math.abs(sum - 1) < 1e-9 ? 'euclidean' : sum > 1 ? 'spherical' : 'hyperbolic';
}

/** The mirrors with angle π/m[k] between the two other than k. */
export function kaleidoscope(m: [number, number, number]): Kaleidoscope {
  const geometry = geometryOf(m);
  const angle = (k: number) => (m[k] ? Math.PI / m[k] : 0);
  const { covectors, vectors } = geometry === 'euclidean' ? flat(angle) : curved(angle);
  const corners = [0, 1, 2].map((k) => {
    const v = cross(covectors[(k + 1) % 3], covectors[(k + 2) % 3]);
    const sign = Math.sign(dot(covectors[k], v));
    return v.map((x) => (sign * x) / Math.hypot(...v));
  });
  const mirrors = covectors.map((c, i) =>
    identity(3).map((row, a) => row.map((x, b) => x - 2 * vectors[i][a] * c[b])),
  );
  return { geometry, covectors, vectors, mirrors, corners };
}

function curved(angle: (k: number) => number) {
  const cosines = [0, 1, 2].map((i) =>
    [0, 1, 2].map((j) => (i === j ? 1 : -Math.cos(angle(3 - i - j)))),
  );
  const { eta, normals } = realiseChamber(cosines);
  return { covectors: normals.map((n) => n.map((x, a) => eta[a] * x)), vectors: normals };
}

/** The distance of the walls from the centre of a flat chamber, in units of the picture. */
const INRADIUS = 0.11;

function flat(angle: (k: number) => number) {
  const turns = [Math.PI / 2, 1.5 * Math.PI - angle(2), Math.PI / 2 - (Math.PI - angle(1))];
  const vectors = turns.map((t) => [0, Math.cos(t), Math.sin(t)]);
  return { covectors: vectors.map(([, x, y]) => [INRADIUS, x, y]), vectors };
}

/** Where a vector of the model is in the picture: the disk, the plane, or a globe from in front. */
export function project(geometry: Geometry, [t, x, y]: Vec): [number, number] {
  const square = x * x + y * y;
  const d = {
    hyperbolic: t + Math.sqrt(Math.max(t * t - square, 0)),
    euclidean: t,
    spherical: Math.sqrt(t * t + square),
  }[geometry];
  return [x / d, y / d];
}

/** The point of the model at a point of the picture; null off the disk or the globe. */
export function lift(geometry: Geometry, [x, y]: [number, number]): Vec | null {
  const square = x * x + y * y;
  if (geometry === 'euclidean') return [1, x, y];
  if (square >= 1) return null;
  return geometry === 'hyperbolic'
    ? [(1 + square) / (1 - square), (2 * x) / (1 - square), (2 * y) / (1 - square)]
    : [Math.sqrt(1 - square), x, y];
}

const reflect = (k: Kaleidoscope, i: number, x: Vec): Vec => {
  const twice = 2 * dot(k.covectors[i], x);
  return x.map((c, a) => c - twice * k.vectors[i][a]);
};

/** The mirrors i, j, … that take a point into the chamber in turn: a shortest word s_i s_j … for its tile. */
export function fold(k: Kaleidoscope, x: Vec): { word: number[]; at: Vec } {
  const word: number[] = [];
  let at = x;
  while (word.length < 200) {
    const values = k.covectors.map((c) => dot(c, at));
    const least = Math.min(...values);
    if (least > -1e-9) break;
    const i = values.indexOf(least);
    at = reflect(k, i, at);
    word.push(i);
  }
  return { word, at };
}

export interface Tile {
  /** The element w of the group that carries the chamber to this tile. */
  matrix: Mat;
  /** Its length: the fewest reflections that make it. */
  length: number;
}

/** The tiles in order of length, up to `most`, of those whose centres `wanted` accepts. */
export function tiles(k: Kaleidoscope, most: number, wanted: (at: Vec) => boolean): Tile[] {
  const seen = new Set<string>();
  const found: Tile[] = [];
  const add = (matrix: Mat, length: number) => {
    const centre = matrix.map((row) => row[0]);
    // On the globe the picture alone does not tell the front from the back.
    const key = [...project(k.geometry, centre), Math.sign(centre[0] + 1e-9)]
      .map((x) => Math.round(1e5 * x))
      .join();
    if (seen.has(key) || !wanted(centre)) return;
    seen.add(key);
    found.push({ matrix, length });
  };
  add(identity(3), 0);
  for (let n = 0; n < found.length && found.length < most; n++)
    for (const s of k.mirrors) add(mul(found[n].matrix, s), found[n].length + 1);
  return found;
}

/**
 * Points of the picture along the geodesic from a to b, without a: more of them on a longer one, and
 * closer together towards its ends, which may be at infinity. The ends count alike whatever their size.
 */
export function geodesic(geometry: Geometry, from: Vec, to: Vec): [number, number][] {
  if (geometry === 'euclidean') return [project(geometry, to)];
  const [a, b] = [from, to].map((v) => v.map((x) => x / Math.hypot(...v)));
  const [p, q] = [project(geometry, a), project(geometry, b)];
  const pieces = Math.ceil(2 + 14 * Math.min(1, Math.hypot(p[0] - q[0], p[1] - q[1])));
  return Array.from({ length: pieces }, (_, n) => {
    const t = Math.sin((Math.PI * (n + 1)) / (2 * pieces)) ** 2;
    return project(
      geometry,
      a.map((x, i) => (1 - t) * x + t * b[i]),
    );
  });
}
