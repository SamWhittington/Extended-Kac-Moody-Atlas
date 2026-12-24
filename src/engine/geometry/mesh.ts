import type { Vec } from '../../math/forms';

/** Curvature of the model plane: the sphere, the Euclidean plane, the hyperbolic plane. */
export type Curvature = 1 | 0 | -1;

/** x/x0: the projective (Klein) model, in which geodesics are straight lines. */
export type Point = [number, number];

/** Triangles with straight sides in the projective model; `triangles` holds three points each. */
export interface Mesh {
  points: Point[];
  triangles: number[][];
}

/** The model vector at a point of the projective model. */
export function lift([x, y]: Point, k: Curvature): Vec {
  const s = 1 / Math.sqrt(1 + k * (x * x + y * y));
  return k ? [s, x * s, y * s] : [1, x, y];
}

export function geodesicDistance(a: Point, b: Point, k: Curvature): number {
  if (!k) return Math.hypot(a[0] - b[0], a[1] - b[1]);
  const [u, v] = [lift(a, k), lift(b, k)];
  // From the chord, which keeps its digits where the points are close.
  const d = [0, 1, 2].map((i) => u[i] - v[i]);
  const chord = Math.sqrt(Math.max(0, k * d[0] * d[0] + d[1] * d[1] + d[2] * d[2]));
  return k > 0 ? 2 * Math.asin(Math.min(1, chord / 2)) : 2 * Math.asinh(chord / 2);
}

function midpoint(a: Point, b: Point, k: Curvature): Point {
  const [u, v] = [lift(a, k), lift(b, k)];
  const s = u[0] + v[0];
  return [(u[1] + v[1]) / s, (u[2] + v[2]) / s];
}

/**
 * Bisect sides at their geodesic midpoints until none is longer than `size`. A triangle is always
 * cut through its longest side first (Rivara), which keeps the angles away from 0 and leaves no
 * point of one triangle inside a side of another.
 */
export function refine(mesh: Mesh, size: number, k: Curvature): Mesh {
  const points = [...mesh.points];
  let triangles = mesh.triangles;
  const lengths = new Map<number, number>();
  const key = (a: number, b: number) => (a < b ? a * STRIDE + b : b * STRIDE + a);
  const length = (a: number, b: number) => {
    const id = key(a, b);
    let d = lengths.get(id);
    if (d === undefined) lengths.set(id, (d = geodesicDistance(points[a], points[b], k)));
    return d;
  };
  /** The triangle turned so that its longest side comes first; ties are settled by the key. */
  const turned = ([a, b, c]: number[]) => {
    const sides = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ];
    return sides.reduce((s, t) => {
      const d = length(t[0], t[1]) - length(s[0], s[1]);
      return d > 1e-12 || (Math.abs(d) <= 1e-12 && key(t[0], t[1]) > key(s[0], s[1])) ? t : s;
    });
  };
  for (;;) {
    triangles = triangles.map(turned);
    const cut = new Map<number, number>();
    const mark = (a: number, b: number) => {
      if (cut.has(key(a, b))) return;
      cut.set(key(a, b), points.length);
      points.push(midpoint(points[a], points[b], k));
    };
    for (const [a, b] of triangles) if (length(a, b) > size) mark(a, b);
    if (!cut.size) return { points, triangles };
    // A triangle with any side cut is cut through its longest side too.
    for (let before = -1; before !== cut.size;) {
      before = cut.size;
      for (const [a, b, c] of triangles) if (cut.has(key(b, c)) || cut.has(key(c, a))) mark(a, b);
    }
    triangles = triangles.flatMap((t) => bisect(t, (a, b) => cut.get(key(a, b))));
  }
}

const STRIDE = 1 << 24;

function bisect([a, b, c]: number[], cut: (a: number, b: number) => number | undefined) {
  const m = cut(a, b);
  if (m === undefined) return [[a, b, c]];
  const half = (p: number, q: number, r: number) => {
    // The side q r of the old triangle may be cut as well.
    const s = cut(q, r);
    return s === undefined
      ? [[p, q, r]]
      : [
          [p, q, s],
          [p, s, r],
        ];
  };
  return [...half(m, b, c), ...half(m, c, a)];
}
