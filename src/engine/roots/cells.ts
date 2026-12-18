import type { Cells } from '../api';
import { adjacency } from './graph';

/**
 * The rank-2 cells of a reflection graph (Prop. 4.1 of the paper): the orbits of ⟨s_i, s_j⟩,
 * m_ij < ∞, on which the group acts freely. Each is a cycle of 2 m_ij vertices joined
 * alternately by i- and j-edges; it is complete when every vertex has both edges in the graph.
 * `m(i, j)` gives m_ij, 0 for ∞.
 */
export function rank2Cells(
  count: number,
  edges: Uint32Array,
  edgeGen: Uint8Array,
  generators: number,
  m: (i: number, j: number) => number,
): Cells {
  const offsets = [0];
  const vertices: number[] = [];
  const ms: number[] = [];
  for (let i = 0; i < generators; i++) {
    for (let j = i + 1; j < generators; j++) {
      const mij = m(i, j);
      if (mij === 0) continue;
      const pairs: number[] = [];
      for (let e = 0; e < edgeGen.length; e++) {
        if (edgeGen[e] === i || edgeGen[e] === j) pairs.push(edges[2 * e], edges[2 * e + 1]);
      }
      for (const cycle of cycles(count, Uint32Array.from(pairs), 2 * mij)) {
        vertices.push(...cycle);
        offsets.push(vertices.length);
        ms.push(mij);
      }
    }
  }
  return {
    offsets: Uint32Array.from(offsets),
    vertices: Uint32Array.from(vertices),
    m: Uint8Array.from(ms),
  };
}

/** The components of the graph that are cycles of the given length, each listed in order. */
function cycles(count: number, edges: Uint32Array, length: number): number[][] {
  const adj = adjacency(count, edges);
  const two = (v: number) => adj.start[v + 1] - adj.start[v] === 2;
  const seen = new Uint8Array(count);
  const out: number[][] = [];
  for (let s = 0; s < count; s++) {
    // A vertex of a cell has exactly its two edges; walk on until the walk closes up or fails.
    if (seen[s] || !two(s)) continue;
    const cycle = [s];
    seen[s] = 1;
    let [prev, cur, closed] = [-1, s, false];
    for (;;) {
      const a = adj.list[adj.start[cur]];
      const next = a !== prev ? a : adj.list[adj.start[cur] + 1];
      if (next === s) {
        closed = true;
        break;
      }
      if (seen[next] || !two(next)) break;
      cycle.push(next);
      seen[next] = 1;
      [prev, cur] = [cur, next];
    }
    if (closed && cycle.length === length) out.push(cycle);
  }
  return out;
}
