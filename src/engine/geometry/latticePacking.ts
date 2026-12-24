import type { LatticePacking } from '../api';
import { finitePart, pairing, type Algebra } from '../algebra/algebra';
import { cholesky, inverse } from '../linalg/eigen';
import { apply, type Mat, type Vec } from '../../math/forms';

/** Radius of the balls: half the least distance √2 of the lattice. */
const RADIUS = Math.SQRT1_2;
/** Radius of the cluster of centres, for the balls about one and for the whole lattice. */
const EXTENT = { finite: 3.2, affine: 8.2 };
/** Paths longer than this through the lattice are not considered. */
const LONGEST = 2.1;

const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0);
const sum = (a: Vec, b: Vec, k = 1) => a.map((x, i) => x + k * b[i]);

/**
 * The packing by the lattice M ⊂ h* of the translations in W(ĝ) = W ⋉ M, which is spanned by the
 * images under W of δ − α_0 restricted to h, all of norm 2 (Kac, Prop. 6.5 and (6.5.8)): the root
 * lattice for A, D, E. Those images form a root system of their own; three of its simple roots span
 * the space that cuts the lattice, linked in a chain if they can be, which gives the densest layer.
 */
export function latticePacking(alg: Algebra): LatticePacking {
  const g = finitePart(alg);
  const r = g.size;
  const basis = cholesky(g.gram.map((row) => row.map((x) => x / g.den)));
  const place = (c: number[]) =>
    c.reduce((v, x, i) => sum(v, basis[i], x), Array<number>(r).fill(0));
  const short = orbit(g, alg.marks);
  const simple = indecomposable(short);
  const chosen = threeOf(simple, (a, b) => pairing(g.gram, a, b) / g.den);
  const span = chosen.length;
  const rest = simple.filter((s) => !chosen.includes(s));

  const axes = orthonormal(chosen.map(place));
  const along = (v: Vec) => axes.map((a) => dot(a, v));
  const across = (v: Vec) => axes.reduce((x, a) => sum(x, a, -dot(a, v)), v);

  // The lattice modulo its part in the moving space, projected to the directions across it.
  const steps = rest.map(place);
  const shadows = steps.map(across);
  const { path, cosets } = passage(shadows);
  const period = Math.hypot(...path);
  const extent = alg.spec.ext === null ? EXTENT.finite : EXTENT.affine;
  const inPlane = chosen.map(place).map(along);
  const centres: number[] = [];
  const offsets: number[] = [];
  const shell: number[] = [];
  for (const c of cosets) {
    const at = c.reduce((v, x, i) => sum(v, steps[i], x), Array<number>(r).fill(0));
    const q = across(at);
    const start = along(at);
    for (const x of latticePoints(inPlane, start, extent)) {
      centres.push(...x, ...Array<number>(3 - span).fill(0));
      offsets.push(dot(q, q), period ? dot(q, path) / period : 0);
      shell.push(Math.min(255, Math.round((dot(x, x) + dot(q, q)) / 2)));
    }
  }
  const roots = g.cartan.flatMap((_, i) =>
    orbit(
      g,
      g.cartan.map((_, j) => (i === j ? 1 : 0)),
    ),
  );
  const mirrors = new Map<string, number[]>();
  for (const v of roots.map(place)) {
    if (Math.hypot(...across(v)) > 1e-7) continue;
    const u = [...along(v), 0, 0].slice(0, 3).map((x) => x / Math.hypot(...v));
    const s = u.find((x) => Math.abs(x) > 1e-7)! < 0 ? -1 : 1;
    mirrors.set(
      u.map((x) => Math.round(1e6 * s * x) + 0).join(),
      u.map((x) => s * x),
    );
  }
  return {
    dimension: r,
    span,
    count: shell.length,
    centres: Float32Array.from(centres),
    offsets: Float32Array.from(offsets),
    shell: Uint8Array.from(shell),
    radius: RADIUS,
    extent,
    period,
    mirrors: [...mirrors.values()],
    kissing: short.length,
    kissingInSpan: short.filter((c) => Math.hypot(...across(place(c))) < 1e-7).length,
  };
}

/** The images of a vector (coefficients over the simple roots) under the finite Weyl group. */
function orbit(g: Algebra, start: number[]): number[][] {
  const seen = new Set([start.join()]);
  const found = [start];
  for (const c of found) {
    for (let i = 0; i < g.size; i++) {
      const k = g.cartan[i].reduce((s, a, j) => s + a * c[j], 0);
      if (!k) continue;
      const next = c.map((x, j) => (j === i ? x - k : x) + 0);
      if (seen.has(next.join())) continue;
      seen.add(next.join());
      found.push(next);
    }
  }
  return found;
}

/** The simple roots of a root system: its positive vectors that are no sum of two others. */
function indecomposable(roots: number[][]): number[][] {
  const positive = roots.filter((c) => c.every((x) => x >= 0));
  const known = new Set(positive.map((c) => c.join()));
  return positive.filter(
    (c) => !positive.some((a) => a !== c && known.has(c.map((x, i) => x - a[i]).join())),
  );
}

/** Three of the simple roots, the most closely linked, or all if there are fewer. */
function threeOf(simple: number[][], form: (a: number[], b: number[]) => number): number[][] {
  if (simple.length <= 3) return simple;
  let [best, links] = [simple.slice(0, 3), -1];
  for (const a of simple)
    for (const b of simple)
      for (const c of simple) {
        if (a === b || b === c || a === c) continue;
        const n = Number(form(a, b) < 0) + Number(form(b, c) < 0);
        if (n > links) [best, links] = [[a, b, c], n];
      }
  return best;
}

function orthonormal(vs: Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const v of vs) {
    const p = out.reduce((x, e) => sum(x, e, -dot(e, v)), v);
    const size = Math.hypot(...p);
    if (size > 1e-9) out.push(p.map((x) => x / size));
  }
  return out;
}

/**
 * The way that the space moves: to a point p of the projected lattice, chosen to pass near as
 * many others as can be for its length; and the points q within a ball's radius of that way, as
 * integer combinations of the given vectors.
 */
function passage(vectors: Vec[]): { path: Vec; cosets: number[][] } {
  if (!vectors.length) return { path: [0], cosets: [[]] };
  const at = (c: number[]) =>
    c.reduce((v, x, i) => sum(v, vectors[i], x), Array<number>(vectors[0].length).fill(0));
  const nearWay = (p: Vec): number[][] => {
    const seen = new Map<string, number[]>();
    for (let k = 0; k <= 12; k++) {
      const centre = p.map((x) => (k / 12) * x);
      for (const c of closeTo(vectors, centre, RADIUS + 0.03)) seen.set(c.join(), c);
    }
    return [...seen.values()];
  };
  // One way for each length: the group of the lattice permutes many of the others.
  const byLength = new Map<number, Vec>();
  for (const c of closeTo(vectors, Array<number>(vectors[0].length).fill(0), LONGEST)) {
    const p = at(c);
    const size = Math.round(1e6 * dot(p, p));
    if (size > 0 && !byLength.has(size)) byLength.set(size, p);
  }
  let best: { path: Vec; cosets: number[][]; score: number } | null = null;
  for (const path of byLength.values()) {
    const cosets = nearWay(path);
    const score = cosets.length - 1.5 * Math.hypot(...path);
    if (!best || score > best.score + 1e-9) best = { path, cosets, score };
  }
  return best!;
}

/** Integer combinations of independent vectors within a distance of a point (Fincke and Pohst). */
function closeTo(vectors: Vec[], point: Vec, radius: number): number[][] {
  const n = vectors.length;
  const L = cholesky(vectors.map((a) => vectors.map((b) => dot(a, b))));
  // Coordinates of the point over the vectors, and the form Σ_j (Σ_i≥j x_i L_ij)².
  const x0 = apply(
    inverse(vectors.map((a) => vectors.map((b) => dot(a, b)))),
    vectors.map((v) => dot(v, point)),
  );
  const found: number[][] = [];
  const c = Array<number>(n).fill(0);
  const search = (j: number, left: number) => {
    if (j < 0) {
      found.push(c.map((x) => x + 0));
      return;
    }
    let shift = 0;
    for (let i = j + 1; i < n; i++) shift += (c[i] - x0[i]) * L[i][j];
    const middle = x0[j] - shift / L[j][j];
    const reach = Math.sqrt(left) / L[j][j];
    for (let v = Math.ceil(middle - reach); v <= middle + reach; v++) {
      c[j] = v;
      const d = (v - middle) * L[j][j];
      search(j - 1, Math.max(0, left - d * d));
    }
  };
  search(n - 1, radius * radius);
  return found;
}

/** The points start + Σ k_i v_i within a radius of the origin. */
function latticePoints(vs: Mat, start: Vec, radius: number): Vec[] {
  return closeTo(
    vs,
    start.map((x) => -x),
    radius,
  ).map((c) => c.reduce((v, k, i) => sum(v, vs[i], k), start));
}
