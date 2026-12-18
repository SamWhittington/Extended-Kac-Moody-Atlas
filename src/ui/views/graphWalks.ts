import type { Billiard, ChamberGraph, CoxeterAxis } from '../../engine/api';

/** The vertex of the graph that carries a root, by its coefficients. */
function vertexOf(graph: ChamberGraph): (root: ArrayLike<number>) => number | undefined {
  const n = graph.size;
  const where = new Map(
    Array.from({ length: graph.count }, (_, v) => [
      graph.coords.subarray(v * n, (v + 1) * n).join(),
      v,
    ]),
  );
  return (root) => where.get(Array.from(root).join());
}

const position = (graph: ChamberGraph, v: number) =>
  Array.from(graph.positions.subarray(3 * v, 3 * v + 3));

/**
 * A closed walk of roots in the graph (the winding cycle): rings at its roots, and its steps
 * between adjacent chambers; null unless every root is in the graph.
 */
export function cycleInGraph(
  walk: number[][],
  graph: ChamberGraph,
): { segments: number[][][]; rings: number[][] } | null {
  const vertex = vertexOf(graph);
  const at = walk.map(vertex);
  if (at.some((v) => v === undefined)) return null;
  const edge = new Set<string>();
  for (let e = 0; e < graph.edges.length; e += 2) {
    edge
      .add(`${graph.edges[e]},${graph.edges[e + 1]}`)
      .add(`${graph.edges[e + 1]},${graph.edges[e]}`);
  }
  const segments = at.flatMap((v, k) => {
    const u = at[(k + 1) % at.length]!;
    return edge.has(`${v},${u}`) ? [[position(graph, v!), position(graph, u)]] : [];
  });
  return { segments, rings: at.map((v) => position(graph, v!)) };
}

/** Positions in the graph of the roots w_k⁻¹ β of the billiard's walk, while it stays there. */
export function walkInGraph(b: Billiard, graph: ChamberGraph): number[][] {
  const vertex = vertexOf(graph);
  const n = graph.size;
  const out: number[][] = [];
  for (let k = 0; k * n < b.roots.length; k++) {
    const v = vertex(b.roots.subarray(k * n, (k + 1) * n));
    if (v === undefined) break;
    const at = position(graph, v);
    if (!out.length || out.at(-1)!.some((x, i) => x !== at[i])) out.push(at);
  }
  return out;
}

/** The roots w^k β of the Coxeter orbit that the graph contains, with their positions. */
export function orbitInGraph(
  axis: CoxeterAxis,
  graph: ChamberGraph,
): { k: number; at: number[] }[] {
  const vertex = vertexOf(graph);
  const n = graph.size;
  return Array.from(axis.k, (k, i) => ({ k, v: vertex(axis.coords.subarray(i * n, (i + 1) * n)) }))
    .filter((x) => x.v !== undefined)
    .map(({ k, v }) => ({ k, at: position(graph, v!) }));
}
