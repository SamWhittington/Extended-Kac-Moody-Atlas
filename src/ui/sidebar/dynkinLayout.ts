/**
 * Grid positions for a Dynkin diagram. Trees: the longest path on one row, its nodes of g in
 * Bourbaki order from left to right, the other nodes hanging below the node they attach to (a
 * second branch at the same node goes above). The only cycle, of A_r^(1), r ≥ 2, is drawn with α_0 above the middle of α_1..α_r
 * and the tail continuing to its right.
 */
export interface DynkinLayout {
  x: number[];
  y: number[];
}

export function dynkinLayout(cartan: number[][], rank: number): DynkinLayout {
  const n = cartan.length;
  const nbrs = cartan.map((row, i) => row.flatMap((a, j) => (a !== 0 && i !== j ? [j] : [])));
  const edges = nbrs.reduce((s, l) => s + l.length, 0) / 2;
  if (edges >= n) return cycleLayout(n, rank);

  const far = (s: number) => {
    const dist = bfs(nbrs, s);
    return dist.reduce((best, d, v) => (d > dist[best] ? v : best), s);
  };
  const a = far(0);
  let path = pathBetween(nbrs, a, far(a));
  const finite = path.filter((v) => v < rank);
  const backwards = finite.length > 1 ? finite[0] > finite.at(-1)! : path[0] > rank;
  if (backwards) path = path.reverse();

  const x = Array<number>(n).fill(0);
  const y = Array<number>(n).fill(0);
  path.forEach((v, k) => (x[v] = k));
  const placed = new Set(path);
  const branches = new Map<number, number>();
  const queue = [...path];
  while (queue.length) {
    const v = queue.shift()!;
    for (const u of nbrs[v]) {
      if (placed.has(u)) continue;
      placed.add(u);
      x[u] = x[v];
      if (y[v] !== 0) y[u] = y[v] + Math.sign(y[v]);
      else {
        const count = branches.get(v) ?? 0;
        branches.set(v, count + 1);
        y[u] = count === 0 ? 1 : -1;
      }
      queue.push(u);
    }
  }
  return { x, y };
}

function cycleLayout(n: number, rank: number): DynkinLayout {
  const x = Array<number>(n).fill(0);
  const y = Array<number>(n).fill(0);
  for (let i = 0; i < rank; i++) x[i] = i;
  const mid = (rank - 1) / 2;
  for (let k = rank; k < n; k++) {
    x[k] = mid + (k - rank);
    y[k] = -1;
  }
  return { x, y };
}

function bfs(nbrs: number[][], s: number): number[] {
  const dist = nbrs.map(() => -1);
  dist[s] = 0;
  const queue = [s];
  while (queue.length) {
    const v = queue.shift()!;
    for (const u of nbrs[v]) {
      if (dist[u] >= 0) continue;
      dist[u] = dist[v] + 1;
      queue.push(u);
    }
  }
  return dist;
}

function pathBetween(nbrs: number[][], a: number, b: number): number[] {
  const prev = nbrs.map(() => -1);
  const queue = [a];
  prev[a] = a;
  while (queue.length) {
    const v = queue.shift()!;
    for (const u of nbrs[v]) {
      if (prev[u] >= 0) continue;
      prev[u] = v;
      queue.push(u);
    }
  }
  const path = [b];
  while (path[0] !== a) path.unshift(prev[path[0]]);
  return path;
}
