import type { Adjacency } from '../roots/graph';

/** Stress terms w (|x_i − x_j| − d)²; `both` = 0 moves only x_i (pivot terms). */
export interface Terms {
  I: Int32Array;
  J: Int32Array;
  D: Float64Array;
  W: Float64Array;
  both: Uint8Array;
}

export function bfs(adj: Adjacency, src: number, dist: Int32Array, queue: Int32Array): void {
  dist.fill(-1);
  dist[src] = 0;
  queue[0] = src;
  for (let h = 0, t = 1; h < t; h++) {
    const v = queue[h];
    for (let p = adj.start[v]; p < adj.start[v + 1]; p++) {
      const u = adj.list[p];
      if (dist[u] < 0) {
        dist[u] = dist[v] + 1;
        queue[t++] = u;
      }
    }
  }
}

/** Every pair, weighted 1/d² (Kamada–Kawai). */
export function allPairs(adj: Adjacency, m: number): Terms {
  const n = (m * (m - 1)) / 2;
  const terms = alloc(n);
  const dist = new Int32Array(m);
  const queue = new Int32Array(m);
  let k = 0;
  for (let i = 0; i < m; i++) {
    bfs(adj, i, dist, queue);
    for (let j = i + 1; j < m; j++, k++) {
      terms.I[k] = i;
      terms.J[k] = j;
      terms.D[k] = dist[j];
      terms.W[k] = 1 / (dist[j] * dist[j]);
      terms.both[k] = 1;
    }
  }
  return terms;
}

/**
 * The sparse stress model (Ortmann, Klimenta, Brandes 2016): exact terms for pairs at distance
 * ≤ 2, and terms towards farthest-point pivots weighted by the part of the graph they stand for.
 * Returns the terms and the pivot distances (k × m) for the initial layout.
 */
export function sparseTerms(
  adj: Adjacency,
  m: number,
  k: number,
  first: number,
): { terms: Terms; pivots: Int32Array[] } {
  const near = nearPairs(adj, m);
  const pivots: Int32Array[] = [];
  const minDist = new Int32Array(m).fill(1 << 30);
  const region = new Int32Array(m);
  const queue = new Int32Array(m);
  for (let t = 0, src = first; t < k; t++) {
    const d = new Int32Array(m);
    bfs(adj, src, d, queue);
    pivots.push(d);
    for (let i = 0; i < m; i++) {
      if (d[i] < minDist[i]) {
        minDist[i] = d[i];
        region[i] = t;
      }
    }
    src = argmax(minDist);
  }
  const far = new TermList();
  pivots.forEach((d, t) => {
    const members = Float64Array.from(d.filter((_, i) => region[i] === t)).sort();
    const pivot = d.indexOf(0);
    for (let i = 0; i < m; i++) {
      if (d[i] <= 2) continue;
      const share = Math.max(1, upperBound(members, d[i] / 2));
      far.add(i, pivot, d[i], share / (d[i] * d[i]));
    }
  });
  const terms = alloc(near.I.length + far.I.length);
  near.copyInto(terms, 0, 1);
  far.copyInto(terms, near.I.length, 0);
  return { terms, pivots };
}

/** Pairs i < j at graph distance 1 or 2. */
function nearPairs(adj: Adjacency, m: number): TermList {
  const near = new TermList();
  const stamp = new Int32Array(m).fill(-1);
  for (let v = 0; v < m; v++) {
    stamp[v] = v;
    const ring: number[] = [];
    for (let p = adj.start[v]; p < adj.start[v + 1]; p++) {
      const u = adj.list[p];
      if (stamp[u] === v) continue;
      stamp[u] = v;
      ring.push(u);
      if (u > v) near.add(v, u, 1, 1);
    }
    for (const u of ring) {
      for (let p = adj.start[u]; p < adj.start[u + 1]; p++) {
        const w = adj.list[p];
        if (stamp[w] === v) continue;
        stamp[w] = v;
        if (w > v) near.add(v, w, 2, 1 / 4);
      }
    }
  }
  return near;
}

class TermList {
  I: number[] = [];
  J: number[] = [];
  D: number[] = [];
  W: number[] = [];

  add(i: number, j: number, d: number, w: number): void {
    this.I.push(i);
    this.J.push(j);
    this.D.push(d);
    this.W.push(w);
  }

  copyInto(terms: Terms, at: number, both: number): void {
    terms.I.set(this.I, at);
    terms.J.set(this.J, at);
    terms.D.set(this.D, at);
    terms.W.set(this.W, at);
    terms.both.fill(both, at, at + this.I.length);
  }
}

function alloc(n: number): Terms {
  return {
    I: new Int32Array(n),
    J: new Int32Array(n),
    D: new Float64Array(n),
    W: new Float64Array(n),
    both: new Uint8Array(n),
  };
}

function argmax(a: Int32Array): number {
  let best = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i;
  return best;
}

/** Number of entries ≤ x in a sorted array. */
function upperBound(a: Float64Array, x: number): number {
  let [lo, hi] = [0, a.length];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
