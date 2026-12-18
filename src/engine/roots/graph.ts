import type { RootSet } from './enumerate';

/** Induced subgraph on the vertices with keep[v] = 1, renumbered in order. */
export function subset(set: RootSet, keep: Uint8Array): RootSet {
  const index = new Int32Array(set.count).fill(-1);
  let count = 0;
  for (let v = 0; v < set.count; v++) if (keep[v]) index[v] = count++;
  const N = set.size;
  const coords = new Int32Array(count * N);
  const depth = new Uint16Array(count);
  const orbit = new Uint8Array(count);
  const full = new Uint8Array(count);
  for (let v = 0; v < set.count; v++) {
    const w = index[v];
    if (w < 0) continue;
    coords.set(set.coords.subarray(v * N, v * N + N), w * N);
    depth[w] = set.depth[v];
    orbit[w] = set.orbit[v];
    full[w] = set.full[v];
  }
  const pairs: number[] = [];
  const gens: number[] = [];
  for (let e = 0; e < set.edgeGen.length; e++) {
    const a = index[set.edges[2 * e]];
    const b = index[set.edges[2 * e + 1]];
    if (a < 0 || b < 0) continue;
    pairs.push(a, b);
    gens.push(set.edgeGen[e]);
  }
  return {
    ...set,
    count,
    coords,
    depth,
    orbit,
    full,
    edges: Uint32Array.from(pairs),
    edgeGen: Uint8Array.from(gens),
  };
}

export function degrees(count: number, edges: Uint32Array): Int32Array {
  const deg = new Int32Array(count);
  for (const v of edges) deg[v]++;
  return deg;
}

/**
 * Remove, repeatedly, the vertices with at most one neighbour left although they have more in
 * the infinite graph. What remains has all its cells closed, which keeps layouts from fraying.
 */
export function prune(set: RootSet): RootSet {
  const deg = degrees(set.count, set.edges);
  const alive = new Uint8Array(set.count).fill(1);
  const nbrs = adjacency(set.count, set.edges);
  const stack: number[] = [];
  const dead = (v: number) => alive[v] && set.depth[v] > 0 && deg[v] <= 1 && deg[v] < set.full[v];
  for (let v = 0; v < set.count; v++) if (dead(v)) stack.push(v);
  while (stack.length) {
    const v = stack.pop()!;
    if (!dead(v)) continue;
    alive[v] = 0;
    for (let p = nbrs.start[v]; p < nbrs.start[v + 1]; p++) {
      const u = nbrs.list[p];
      deg[u]--;
      if (dead(u)) stack.push(u);
    }
  }
  return subset(set, alive);
}

/** The signed root system: −β for every β, edges s_i(−β) = −s_i β and α_i — −α_i. */
export function withNegatives(set: RootSet): RootSet {
  const { count, size: N } = set;
  const coords = new Int32Array(2 * count * N);
  coords.set(set.coords);
  for (let k = 0; k < count * N; k++) coords[count * N + k] = -set.coords[k];
  const E = set.edgeGen.length;
  const edges = new Uint32Array(4 * E + 2 * N);
  const edgeGen = new Uint8Array(E + E + N);
  edges.set(set.edges);
  for (let k = 0; k < 2 * E; k++) edges[2 * E + k] = set.edges[k] + count;
  edgeGen.set(set.edgeGen);
  edgeGen.set(set.edgeGen, E);
  for (let i = 0; i < N; i++) {
    edges.set([i, i + count], 4 * E + 2 * i);
    edgeGen[2 * E + i] = i;
  }
  const twice = <T extends Uint8Array | Uint16Array>(a: T, out: T): T => {
    out.set(a);
    out.set(a, count);
    return out;
  };
  return {
    ...set,
    count: 2 * count,
    coords,
    depth: twice(set.depth, new Uint16Array(2 * count)),
    orbit: twice(set.orbit, new Uint8Array(2 * count)),
    full: twice(set.full, new Uint8Array(2 * count)),
    edges,
    edgeGen,
  };
}

export interface Adjacency {
  start: Int32Array;
  list: Int32Array;
}

/** Compressed adjacency lists of an undirected graph given as vertex pairs. */
export function adjacency(count: number, edges: Uint32Array): Adjacency {
  const start = new Int32Array(count + 1);
  for (const v of edges) start[v + 1]++;
  for (let v = 0; v < count; v++) start[v + 1] += start[v];
  const fill = start.slice(0, count);
  const list = new Int32Array(edges.length);
  for (let e = 0; e < edges.length; e += 2) {
    const [a, b] = [edges[e], edges[e + 1]];
    list[fill[a]++] = b;
    list[fill[b]++] = a;
  }
  return { start, list };
}
