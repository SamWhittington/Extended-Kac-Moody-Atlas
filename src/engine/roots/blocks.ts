import type { BlockQuery, BlockTree } from '../api';
import type { Algebra } from '../algebra/algebra';
import { positiveRoots } from './enumerate';
import { prune } from './graph';

const MAX_ROOTS = 60_000;

/**
 * The tree of blocks of the orbit of α_1 for the A_1 towers (Prop. 4.4 of the paper). With
 * S_1 the nodes other than α_0 and S_2 those other than α_1, the blocks are the orbits of
 * W_{S_1} = W(A_1 × A_n) and of W_{S_2} = W(A_{n+1}) in the reflection graph, joined by the
 * orbits of W_{S_1 ∩ S_2} = W(A_n) they share. W is the amalgam of the two over the third, so
 * the block graph is a tree; here it is built from the graph and checked.
 */
export function blockTree(alg: Algebra, q: BlockQuery): BlockTree {
  if (alg.spec.family !== 'A' || alg.spec.rank !== 1 || alg.spec.twist || !alg.spec.ext)
    throw new RangeError('blocks are drawn for the towers over A1');
  let set = positiveRoots(alg.cartan, alg.orbits, { depth: q.depth, maxRoots: MAX_ROOTS });
  if (q.prune) set = prune(set);
  // α_1 is index 0 of the set, α_0 index 1; the tail follows.
  const components = (allowed: (gen: number) => boolean) => {
    const parent = Array.from({ length: set.count }, (_, v) => v);
    const find = (v: number): number => (parent[v] === v ? v : (parent[v] = find(parent[v])));
    for (let e = 0; e < set.edgeGen.length; e++) {
      if (allowed(set.edgeGen[e])) parent[find(set.edges[2 * e])] = find(set.edges[2 * e + 1]);
    }
    return Array.from({ length: set.count }, (_, v) => find(v));
  };
  const orbit = components(() => true);
  const inOrbit = (v: number) => orbit[v] === orbit[0];
  const [s1, s2, s12] = [
    components((gen) => gen !== 1),
    components((gen) => gen !== 0),
    components((gen) => gen > 1),
  ];
  const ids = new Map<string, number>();
  const kind: number[] = [];
  const size: number[] = [];
  const block = (k: number, c: number) => {
    const key = `${k}:${c}`;
    if (!ids.has(key)) {
      ids.set(key, kind.length);
      kind.push(k);
      size.push(0);
    }
    return ids.get(key)!;
  };
  const joins = new Map<number, [number, number]>();
  let roots = 0;
  for (let v = 0; v < set.count; v++) {
    if (!inOrbit(v)) continue;
    roots++;
    const [a, b] = [block(0, s1[v]), block(1, s2[v])];
    size[a]++;
    size[b]++;
    joins.set(s12[v], [a, b]);
  }
  const edges = [...joins.values()].flat();
  return {
    kind: Uint8Array.from(kind),
    size: Uint32Array.from(size),
    edges: Uint32Array.from(edges),
    root: block(0, s1[0]),
    roots,
    tree: joins.size === kind.length - 1 && connected(kind.length, edges),
  };
}

function connected(count: number, edges: number[]): boolean {
  const parent = Array.from({ length: count }, (_, v) => v);
  const find = (v: number): number => (parent[v] === v ? v : (parent[v] = find(parent[v])));
  for (let e = 0; e < edges.length; e += 2) parent[find(edges[e])] = find(edges[e + 1]);
  return parent.every((_, v) => find(v) === find(0));
}
