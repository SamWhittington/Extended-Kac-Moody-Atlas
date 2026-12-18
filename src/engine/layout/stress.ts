import type { Progress } from '../api';
import { symmetricEigen } from '../linalg/eigen';
import { adjacency, type Adjacency } from '../roots/graph';
import { gaussian, rng, shuffle } from './random';
import { crossings } from './crossings';
import { allPairs, bfs, sparseTerms, type Terms } from './terms';

/**
 * Stress layout in R³, or in the plane z = 0, by stochastic gradient descent (Zheng, Pawar,
 * Goodman 2018): Euclidean distances imitate graph distances. Components are laid out separately
 * and placed side by side. Returns count × 3 positions with mean edge length 1.
 */
export function stressLayout(
  count: number,
  edges: Uint32Array,
  flat: boolean,
  progress?: Progress,
): Float32Array {
  const adj = adjacency(count, edges);
  const comps = components(adj, count).sort((a, b) => b.length - a.length);
  const total = comps.reduce((s, c) => s + c.length, 0);
  const out = new Float32Array(count * 3);
  let done = 0;
  let x = 0;
  let prevRadius = 0;
  for (const comp of comps) {
    const X = layoutComponent(adj, comp, flat, (f) => progress?.((done + f * comp.length) / total));
    done += comp.length;
    const r = radius(X);
    x += prevRadius + r + (prevRadius ? 2 : 0);
    comp.forEach((v, i) => out.set([X[3 * i] + x, X[3 * i + 1], X[3 * i + 2]], 3 * v));
    prevRadius = r;
  }
  return out;
}

const EXACT_MAX = 500;
const EPOCHS = 40;
const SEED = 1;

/** Random starts tried for small planar components; the layout with fewest crossings wins. */
const TRIES = 6;

function layoutComponent(
  adj: Adjacency,
  comp: number[],
  flat: boolean,
  progress: Progress,
): Float64Array {
  const m = comp.length;
  if (m === 1) return new Float64Array(3);
  const local = restrict(adj, comp);
  const next = rng(SEED);
  if (m > EXACT_MAX) {
    const k = Math.max(24, Math.min(96, Math.floor(5e6 / m)));
    const sparse = sparseTerms(local, m, k, Math.floor(next() * m));
    const X = planar(pivotMds(sparse.pivots, m), flat);
    sgd(X, sparse.terms, schedule(sparse.terms.W), next, progress);
    return centre(X, local);
  }
  const terms = allPairs(local, m);
  const etas = schedule(terms.W);
  const tries = flat ? TRIES : 1;
  let best: { X: Float64Array; crossed: number } | null = null;
  for (let t = 0; t < tries && best?.crossed !== 0; t++) {
    const g = gaussian(next);
    const spread = flat ? Math.sqrt(m) : Math.cbrt(m);
    const X = planar(
      Float64Array.from({ length: 3 * m }, () => g() * spread),
      flat,
    );
    sgd(X, terms, etas, next, (f) => progress((t + f) / tries));
    const crossed = flat ? crossings(X, local) : 0;
    if (!best || crossed < best.crossed) best = { X, crossed };
  }
  return centre(best!.X, local);
}

/** In the plane every update moves a point along a difference with z = 0, so z stays 0. */
function planar(X: Float64Array, flat: boolean): Float64Array {
  if (flat) for (let i = 2; i < X.length; i += 3) X[i] = 0;
  return X;
}

function sgd(
  X: Float64Array,
  t: Terms,
  etas: number[],
  next: () => number,
  progress: Progress,
): void {
  const { I, J, D, W, both } = t;
  const order = Uint32Array.from(I.keys());
  for (let epoch = 0; epoch < etas.length; epoch++) {
    const eta = etas[epoch];
    shuffle(order, next);
    for (let n = 0; n < order.length; n++) {
      const k = order[n];
      const i = 3 * I[k];
      const j = 3 * J[k];
      const dx = X[i] - X[j];
      const dy = X[i + 1] - X[j + 1];
      const dz = X[i + 2] - X[j + 2];
      const L = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
      const mu = Math.min(W[k] * eta, 1);
      const r = ((both[k] ? 0.5 : 1) * mu * (L - D[k])) / L;
      X[i] -= r * dx;
      X[i + 1] -= r * dy;
      X[i + 2] -= r * dz;
      if (both[k]) {
        X[j] += r * dx;
        X[j + 1] += r * dy;
        X[j + 2] += r * dz;
      }
    }
    progress((epoch + 1) / etas.length);
  }
}

/** Step sizes decaying exponentially from 1/w_min to ε/w_max, then a few at the minimum. */
function schedule(W: Float64Array, eps = 0.1): number[] {
  let wmin = Infinity;
  let wmax = 0;
  for (const w of W) {
    if (w < wmin) wmin = w;
    if (w > wmax) wmax = w;
  }
  const [emax, emin] = [1 / wmin, eps / wmax];
  const lambda = Math.log(emax / emin) / (EPOCHS - 1);
  const decay = Array.from({ length: EPOCHS }, (_, k) => emax * Math.exp(-lambda * k));
  return [...decay, ...Array<number>(Math.floor(EPOCHS / 3)).fill(emin)];
}

/** Classical MDS from the pivot distances (Brandes, Pich 2007): top 3 directions. */
function pivotMds(P: Int32Array[], m: number): Float64Array {
  const k = P.length;
  const C = P.map((row) => Float64Array.from(row, (d) => d * d));
  const rowMean = C.map((row) => row.reduce((s, x) => s + x, 0) / m);
  const colMean = new Float64Array(m);
  C.forEach((row) => row.forEach((x, i) => (colMean[i] += x / k)));
  const mean = rowMean.reduce((s, x) => s + x, 0) / k;
  C.forEach((row, t) =>
    row.forEach((x, i) => (row[i] = -0.5 * (x - rowMean[t] - colMean[i] + mean))),
  );
  const CCt = C.map((a) => C.map((b) => a.reduce((s, x, i) => s + x * b[i], 0)));
  const { vectors } = symmetricEigen(CCt);
  const X = new Float64Array(3 * m);
  for (let a = 0; a < 3; a++) {
    const u = vectors[k - 1 - a];
    for (let i = 0; i < m; i++) {
      let s = 0;
      for (let t = 0; t < k; t++) s += C[t][i] * u[t];
      X[3 * i + a] = s;
    }
  }
  return X;
}

/** Centre at the origin and scale to mean edge length 1. */
function centre(X: Float64Array, adj: Adjacency): Float64Array {
  const m = X.length / 3;
  for (let a = 0; a < 3; a++) {
    let s = 0;
    for (let i = 0; i < m; i++) s += X[3 * i + a];
    for (let i = 0; i < m; i++) X[3 * i + a] -= s / m;
  }
  let [sum, n] = [0, 0];
  for (let v = 0; v < m; v++) {
    for (let p = adj.start[v]; p < adj.start[v + 1]; p++) {
      const u = 3 * adj.list[p];
      sum += Math.hypot(X[3 * v] - X[u], X[3 * v + 1] - X[u + 1], X[3 * v + 2] - X[u + 2]);
      n++;
    }
  }
  const s = n ? n / sum : 1;
  return X.map((x) => x * s);
}

function radius(X: Float64Array): number {
  let r = 0;
  for (let i = 0; i < X.length; i += 3) r = Math.max(r, Math.hypot(X[i], X[i + 1], X[i + 2]));
  return r;
}

function components(adj: Adjacency, count: number): number[][] {
  const dist = new Int32Array(count);
  const queue = new Int32Array(count);
  const seen = new Uint8Array(count);
  const out: number[][] = [];
  for (let s = 0; s < count; s++) {
    if (seen[s]) continue;
    bfs(adj, s, dist, queue);
    const comp: number[] = [];
    for (let v = 0; v < count; v++) {
      if (dist[v] < 0) continue;
      comp.push(v);
      seen[v] = 1;
    }
    out.push(comp);
  }
  return out;
}

/** Adjacency of the subgraph on `comp`, renumbered 0..m−1. */
function restrict(adj: Adjacency, comp: number[]): Adjacency {
  const index = new Map(comp.map((v, i) => [v, i]));
  const start = new Int32Array(comp.length + 1);
  const list: number[] = [];
  comp.forEach((v, i) => {
    for (let p = adj.start[v]; p < adj.start[v + 1]; p++) list.push(index.get(adj.list[p])!);
    start[i + 1] = list.length;
  });
  return { start, list: Int32Array.from(list) };
}
