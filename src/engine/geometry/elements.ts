import { addTo, bandMatrix, type Band } from '../linalg/band';
import type { Curvature, Mesh, Point } from './mesh';

/** Degree of the polynomials on each triangle, and the number of them. */
export const DEGREE = 4;
export const LOCAL = ((DEGREE + 1) * (DEGREE + 2)) / 2;

/** The Lagrange nodes of a triangle, as multiples of 1/DEGREE of its corners. */
export const NODES: number[][] = [];
for (let i = DEGREE; i >= 0; i--) {
  for (let j = DEGREE - i; j >= 0; j--) NODES.push([i, j, DEGREE - i - j]);
}

/** Functions on a mesh, polynomials on each triangle, that vanish on its boundary. */
export interface Elements {
  mesh: Mesh;
  /** Unknowns: the values at the nodes inside the domain. */
  size: number;
  /** Per triangle its LOCAL nodes, as numbers of unknowns; −1 on the boundary. */
  nodes: Int32Array;
}

export function buildElements(mesh: Mesh): Elements {
  const { triangles } = mesh;
  const sides = new Map<string, number>();
  const side = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  for (const [a, b, c] of triangles) {
    for (const s of [side(a, b), side(b, c), side(c, a)]) sides.set(s, (sides.get(s) ?? 0) + 1);
  }
  const boundary = new Set<number>();
  for (const [s, n] of sides) if (n === 1) s.split(',').forEach((p) => boundary.add(Number(p)));

  // A node is known by the corners it lies between and its weights there.
  const index = new Map<string, number>();
  const nodes = new Int32Array(triangles.length * LOCAL);
  triangles.forEach((t, e) => {
    NODES.forEach((w, l) => {
      const at = w.flatMap((x, c) => (x ? [[t[c], x]] : [])).sort((p, q) => p[0] - q[0]);
      const outer =
        at.length === 1
          ? boundary.has(at[0][0])
          : at.length === 2 && sides.get(side(at[0][0], at[1][0])) === 1;
      const key = at.join(';');
      if (!outer && !index.has(key)) index.set(key, index.size);
      nodes[e * LOCAL + l] = outer ? -1 : index.get(key)!;
    });
  });
  const order = narrow(nodes, index.size);
  return { mesh, size: index.size, nodes: nodes.map((n) => (n < 0 ? n : order[n])) };
}

/** Renumber the unknowns for a narrow band (reverse Cuthill–McKee). */
function narrow(nodes: Int32Array, size: number): Int32Array {
  const near = Array.from({ length: size }, () => new Set<number>());
  for (let e = 0; e < nodes.length; e += LOCAL) {
    const own = nodes.subarray(e, e + LOCAL).filter((n) => n >= 0);
    for (const a of own) for (const b of own) if (a !== b) near[a].add(b);
  }
  const levels = (start: number) => {
    const seen = new Uint8Array(size);
    const order = [start];
    seen[start] = 1;
    for (let k = 0; k < order.length; k++) {
      const next = [...near[order[k]]].filter((n) => !seen[n]);
      next.sort((a, b) => near[a].size - near[b].size);
      for (const n of next) seen[n] = 1;
      order.push(...next);
    }
    return order;
  };
  // Begin at a far end of the domain: twice the last node reached.
  const order = levels(levels(levels(0).at(-1)!).at(-1)!);
  const at = new Int32Array(size);
  order.forEach((n, k) => (at[n] = size - 1 - k));
  return at;
}

/** The values at barycentric coordinates b of the LOCAL polynomials, and their derivatives. */
export function shapes(b: number[]): { value: number[]; gradient: number[][] } {
  // P_m(z) = z (z − 1) … (z − m + 1) / m! at z = DEGREE · b, and its derivative in b.
  const table = b.map((x) => {
    const z = DEGREE * x;
    const p = [1];
    const d = [0];
    for (let m = 1; m <= DEGREE; m++) {
      p.push((p[m - 1] * (z - m + 1)) / m);
      d.push((d[m - 1] * (z - m + 1) + DEGREE * p[m - 1]) / m);
    }
    return { p, d };
  });
  const [A, B, C] = table;
  return {
    value: NODES.map(([i, j, k]) => A.p[i] * B.p[j] * C.p[k]),
    gradient: NODES.map(([i, j, k]) => [
      A.d[i] * B.p[j] * C.p[k],
      A.p[i] * B.d[j] * C.p[k],
      A.p[i] * B.p[j] * C.d[k],
    ]),
  };
}

/** Gauss–Legendre points and weights on [0, 1]. */
function gauss(n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let dp = 1;
    for (let step = 0; step < 20; step++) {
      let [p0, p1] = [1, x];
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * x * p1 - (k - 1) * p0) / k];
      dp = (n * (x * p1 - p0)) / (x * x - 1);
      x -= p1 / dp;
    }
    return [(1 - x) / 2, 1 / ((1 - x * x) * dp * dp)];
  });
}

/** Quadrature on a triangle: barycentric points and weights that sum to 1 (squares collapsed). */
export function quadrature(n: number): { b: number[]; weight: number }[] {
  const line = gauss(n);
  return line.flatMap(([s, ws]) =>
    line.map(([t, wt]) => ({ b: [1 - s, s * (1 - t), s * t], weight: 2 * s * ws * wt })),
  );
}

/** Where a barycentric point of triangle e lies. */
export function pointIn(mesh: Mesh, e: number, b: number[]): Point {
  const [p, q, r] = mesh.triangles[e].map((v) => mesh.points[v]);
  return [b[0] * p[0] + b[1] * q[0] + b[2] * r[0], b[0] * p[1] + b[1] * q[1] + b[2] * r[1]];
}

/** The area density of the metric in projective coordinates. */
export const density = ([x, y]: Point, k: Curvature): number => (1 + k * (x * x + y * y)) ** -1.5;

/**
 * The matrices of ∫ ∇u·∇v (stiffness) and ∫ u v (mass) over the surface of curvature k. In
 * projective coordinates X, with s = 1 + k|X|², the metric gives them the densities
 * s^{−1/2} ∇uᵀ (1 + k X Xᵀ) ∇v and s^{−3/2} u v.
 */
export function assemble(el: Elements, k: Curvature): { stiffness: Band; mass: Band } {
  const { mesh, nodes, size } = el;
  let width = 0;
  for (let e = 0; e < nodes.length; e += LOCAL) {
    const own = nodes.subarray(e, e + LOCAL).filter((n) => n >= 0);
    if (own.length) width = Math.max(width, Math.max(...own) - Math.min(...own));
  }
  const stiffness = bandMatrix(size, width);
  const mass = bandMatrix(size, width);
  const rule = quadrature(DEGREE + 2).map((q) => ({ ...q, ...shapes(q.b) }));
  const A = new Float64Array(LOCAL * LOCAL);
  const B = new Float64Array(LOCAL * LOCAL);
  const gx = new Float64Array(LOCAL);
  const gy = new Float64Array(LOCAL);
  mesh.triangles.forEach((t, e) => {
    const [p, q, r] = t.map((v) => mesh.points[v]);
    const twice = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
    // The gradients of the barycentric coordinates.
    const bx = [q[1] - r[1], r[1] - p[1], p[1] - q[1]].map((x) => x / twice);
    const by = [r[0] - q[0], p[0] - r[0], q[0] - p[0]].map((x) => x / twice);
    A.fill(0);
    B.fill(0);
    for (const { b, weight, value, gradient } of rule) {
      const X = pointIn(mesh, e, b);
      const s = 1 + k * (X[0] * X[0] + X[1] * X[1]);
      const area = (weight * Math.abs(twice)) / 2;
      const [wa, wb] = [area / Math.sqrt(s), area * s ** -1.5];
      for (let i = 0; i < LOCAL; i++) {
        const g = gradient[i];
        gx[i] = g[0] * bx[0] + g[1] * bx[1] + g[2] * bx[2];
        gy[i] = g[0] * by[0] + g[1] * by[1] + g[2] * by[2];
      }
      for (let i = 0; i < LOCAL; i++) {
        const along = k * (gx[i] * X[0] + gy[i] * X[1]);
        const [ax, ay] = [wa * (gx[i] + along * X[0]), wa * (gy[i] + along * X[1])];
        const v = wb * value[i];
        for (let j = 0; j <= i; j++) {
          A[i * LOCAL + j] += ax * gx[j] + ay * gy[j];
          B[i * LOCAL + j] += v * value[j];
        }
      }
    }
    const own = nodes.subarray(e * LOCAL, (e + 1) * LOCAL);
    for (let i = 0; i < LOCAL; i++) {
      if (own[i] < 0) continue;
      for (let j = 0; j <= i; j++) {
        if (own[j] < 0) continue;
        addTo(stiffness, own[i], own[j], A[i * LOCAL + j]);
        addTo(mass, own[i], own[j], B[i * LOCAL + j]);
      }
    }
  });
  return { stiffness, mass };
}

/**
 * Finds the triangle that holds a point, walking from the last one found across the side the
 * point lies beyond. The domain is convex in the projective model, so the walk stays inside.
 */
export class Locator {
  private readonly across: Int32Array;
  private last = 0;

  constructor(private readonly mesh: Mesh) {
    const { triangles } = mesh;
    this.across = new Int32Array(3 * triangles.length).fill(-1);
    const open = new Map<string, number>();
    triangles.forEach((t, e) => {
      for (let c = 0; c < 3; c++) {
        const [a, b] = [t[(c + 1) % 3], t[(c + 2) % 3]];
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        const other = open.get(key);
        if (other === undefined) open.set(key, 3 * e + c);
        else {
          this.across[3 * e + c] = Math.floor(other / 3);
          this.across[other] = e;
        }
      }
    });
  }

  /** The triangle and the barycentric coordinates in it; slightly negative just outside. */
  find(x: Point): { triangle: number; b: number[] } {
    let e = this.last;
    let b = this.coordinates(e, x);
    for (let step = 0; step < this.across.length; step++) {
      const c = b[0] <= b[1] && b[0] <= b[2] ? 0 : b[1] <= b[2] ? 1 : 2;
      if (b[c] >= -1e-12 || this.across[3 * e + c] < 0) break;
      e = this.across[3 * e + c];
      b = this.coordinates(e, x);
    }
    this.last = e;
    return { triangle: e, b };
  }

  private coordinates(e: number, x: Point): number[] {
    const [p, q, r] = this.mesh.triangles[e].map((v) => this.mesh.points[v]);
    const twice = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
    const b1 = ((x[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (x[1] - p[1])) / twice;
    const b2 = ((q[0] - p[0]) * (x[1] - p[1]) - (x[0] - p[0]) * (q[1] - p[1])) / twice;
    return [1 - b1 - b2, b1, b2];
  }
}
