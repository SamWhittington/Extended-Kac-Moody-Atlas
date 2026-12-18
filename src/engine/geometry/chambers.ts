import type { ChamberGraph, ChamberQuery } from '../api';
import { apply, identity, mul, type Mat } from '../../math/forms';
import { rank2Cells } from '../roots/cells';
import { positiveRoots } from '../roots/enumerate';
import { realiseTriangle, type Triangle } from './disk';
import { coxeterM, type RootGram } from './gram';

const MAX_ROOTS = 60_000;

/**
 * The orbit of generator q.base drawn exactly (see ChamberGraph). The subgroup is the Weyl group
 * of the integral Cartan matrix 2(β_i, β_j)/(β_i, β_i), so its roots are enumerated as such.
 * A root γ = u β reached from β by the reflections s_{i_1}, …, s_{i_k} (in that order) is
 * w⁻¹β with w = s_{i_1} ⋯ s_{i_k}, drawn at w·p = R_{i_1} ⋯ R_{i_k} p. Breadth-first search
 * makes w shortest: a shortest path from β never leaves the roots of depth at most its length.
 */
export function chamberGraph(roots: number[][], g: RootGram, q: ChamberQuery): ChamberGraph {
  const t = realiseTriangle(g);
  const R = [0, 1, 2].map((i) => reflection(t, i));
  const cartan = g.gram.map((row, i) => row.map((x) => (2 * x) / g.gram[i][i]));
  const set = positiveRoots(cartan, g.orbits, { depth: q.depth, maxRoots: MAX_ROOTS });
  const nbrs: [number, number][][] = Array.from({ length: set.count }, () => []);
  for (let e = 0; e < set.edgeGen.length; e++) {
    const [a, b, i] = [set.edges[2 * e], set.edges[2 * e + 1], set.edgeGen[e]];
    nbrs[a].push([b, i]);
    nbrs[b].push([a, i]);
  }
  nbrs.forEach((l) => l.sort((x, y) => x[1] - y[1]));

  // Breadth-first from β within distance q.depth: the matrix of w, and the tree.
  const index = new Int32Array(set.count).fill(-1);
  const order = [q.base];
  const M: Mat[] = [identity(3)];
  const dist = [0];
  const parent = [-1];
  const parentGen = [0];
  index[q.base] = 0;
  for (let k = 0; k < order.length; k++) {
    if (dist[k] === q.depth) continue;
    for (const [u, i] of nbrs[order[k]]) {
      if (index[u] >= 0) continue;
      index[u] = order.length;
      order.push(u);
      M.push(mul(M[k], R[i]));
      dist.push(dist[k] + 1);
      parent.push(k);
      parentGen.push(i);
    }
  }

  // Edges between adjacent chambers: M_b = M_a R_i. Others cross the boundary of the domain.
  const pairs: number[] = [];
  const gens: number[] = [];
  for (let e = 0; e < set.edgeGen.length; e++) {
    const [a, b, i] = [index[set.edges[2 * e]], index[set.edges[2 * e + 1]], set.edgeGen[e]];
    if (a < 0 || b < 0 || !close(M[b], mul(M[a], R[i]))) continue;
    pairs.push(a, b);
    gens.push(i);
  }
  const edges = Uint32Array.from(pairs);
  const edgeGen = Uint8Array.from(gens);
  const size = roots[0].length;
  const coords = new Int32Array(order.length * size);
  order.forEach((v, k) => {
    for (let i = 0; i < size; i++) {
      coords[k * size + i] = roots.reduce((s, r, j) => s + set.coords[3 * v + j] * r[i], 0);
    }
  });
  return {
    size,
    count: order.length,
    coords,
    depth: Uint16Array.from(dist),
    positions: Float32Array.from(M.flatMap((w) => apply(w, [1, 0, 0]))),
    chambers: Float32Array.from(M.flatMap((w) => t.vertices.flatMap((v) => apply(w, v)))),
    parent: Int32Array.from(parent),
    parentGen: Uint8Array.from(parentGen),
    edges,
    edgeGen,
    cells: rank2Cells(order.length, edges, edgeGen, 3, (i, j) => coxeterM(g, i, j)),
    depthReached: dist.reduce((m, d) => Math.max(m, d), 0),
  };
}

/** The reflection in wall i: x ↦ x − 2 (cov_i · x) vec_i. */
function reflection(t: Triangle, i: number): Mat {
  return t.vectors[i].map((v, a) => t.covectors[i].map((c, b) => (a === b ? 1 : 0) - 2 * v * c));
}

function close(a: Mat, b: Mat): boolean {
  const scale = 1 + Math.max(...a.flat().map(Math.abs));
  return a.every((row, i) => row.every((x, j) => Math.abs(x - b[i][j]) < 1e-7 * scale));
}
