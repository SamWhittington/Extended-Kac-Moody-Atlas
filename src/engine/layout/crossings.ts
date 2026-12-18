import type { Adjacency } from '../roots/graph';

/** Number of pairs of edges without a common end that cross, for a planar layout (x, y of X). */
export function crossings(X: Float64Array, adj: Adjacency): number {
  const edges: [number, number][] = [];
  for (let v = 0; v + 1 < adj.start.length; v++) {
    for (let p = adj.start[v]; p < adj.start[v + 1]; p++)
      if (adj.list[p] > v) edges.push([v, adj.list[p]]);
  }
  let count = 0;
  for (let e = 0; e < edges.length; e++) {
    const [a, b] = edges[e];
    for (let f = e + 1; f < edges.length; f++) {
      const [c, d] = edges[f];
      if (a === c || a === d || b === c || b === d) continue;
      if (side(X, a, b, c) * side(X, a, b, d) < 0 && side(X, c, d, a) * side(X, c, d, b) < 0)
        count++;
    }
  }
  return count;
}

/** Orientation of point r against the line from p to q. */
function side(X: Float64Array, p: number, q: number, r: number): number {
  const [px, py, qx, qy, rx, ry] = [
    X[3 * p],
    X[3 * p + 1],
    X[3 * q],
    X[3 * q + 1],
    X[3 * r],
    X[3 * r + 1],
  ];
  return (qx - px) * (ry - py) - (qy - py) * (rx - px);
}
