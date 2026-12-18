import type { ChamberGraph, ChamberQuery } from '../api';
import { apply, identity, mul, type Mat, type Vec } from '../../math/forms';
import { rank2Cells } from '../roots/cells';
import { pairing, type Algebra } from '../algebra/algebra';
import { realiseTriangle, type Triangle } from './disk';
import { coxeterM, type RootGram } from './gram';

const MAX_ROOTS = 60_000;

/**
 * The orbit of a root β under the subgroup, drawn exactly (see ChamberGraph): β is generator
 * q.base, or any real root q.root of the algebra (a free orbit is the whole Cayley graph, as
 * the sheets of Prop. 4.2). Roots are taken up to sign, as in the paper's graph 𝒢, and reflected
 * exactly in the coordinates of the algebra. A root γ = u β reached from β by the reflections
 * s_{i_1}, …, s_{i_k} (in that order) is w⁻¹β with w = s_{i_1} ⋯ s_{i_k}, drawn at
 * w·p = R_{i_1} ⋯ R_{i_k} p; breadth-first search makes w shortest.
 */
export function chamberGraph(
  alg: Algebra,
  roots: number[][],
  g: RootGram,
  q: ChamberQuery,
): ChamberGraph {
  const t = realiseTriangle(g);
  const corners = outline(t);
  const R = [0, 1, 2].map((i) => reflection(t, i));
  const reflect = (j: number, x: number[]) => {
    const c = Math.round((2 * pairing(alg.gram, x, roots[j])) / g.gram[j][j]);
    return x.map((xi, k) => xi - c * roots[j][k]);
  };
  // ±γ as the positive one.
  const positive = (x: number[]) => (x.some((c) => c > 0) ? x : x.map((c) => -c + 0));
  const key = (x: number[]) => x.join();

  // Breadth-first from β within distance q.depth: the roots, the matrix of w, and the tree.
  const start = positive(q.root ?? roots[q.base]);
  const index = new Map([[key(start), 0]]);
  const found = [start];
  const M: Mat[] = [identity(3)];
  const dist = [0];
  const parent = [-1];
  const parentGen = [0];
  const pairs: number[] = [];
  const gens: number[] = [];
  for (let k = 0; k < found.length && found.length < MAX_ROOTS; k++) {
    for (let i = 0; i < 3; i++) {
      const y = positive(reflect(i, found[k]));
      const known = index.get(key(y));
      if (known === k) continue; // s_i fixes ±γ
      if (known !== undefined) {
        // Each edge once, from its later end; only between adjacent chambers, M_b = M_a R_i.
        // Others cross the boundary of the domain.
        if (known < k && close(M[k], mul(M[known], R[i]))) {
          pairs.push(known, k);
          gens.push(i);
        }
        continue;
      }
      if (dist[k] === q.depth) continue;
      index.set(key(y), found.length);
      found.push(y);
      M.push(mul(M[k], R[i]));
      dist.push(dist[k] + 1);
      parent.push(k);
      parentGen.push(i);
    }
  }
  const edges = Uint32Array.from(pairs);
  const edgeGen = Uint8Array.from(gens);
  const size = alg.size;
  const coords = Int32Array.from(found.flat());
  return {
    size,
    count: found.length,
    coords,
    depth: Uint16Array.from(dist),
    positions: Float32Array.from(M.flatMap((w) => apply(w, [1, 0, 0]))),
    chambers: Float32Array.from(M.flatMap((w) => corners.flatMap((v) => apply(w, v)))),
    corners: corners.length,
    parent: Int32Array.from(parent),
    parentGen: Uint8Array.from(parentGen),
    edges,
    edgeGen,
    cells: rank2Cells(found.length, edges, edgeGen, 3, (i, j) => coxeterM(g, i, j)),
    depthReached: dist.reduce((m, d) => Math.max(m, d), 0),
  };
}

/** Points on the circle at infinity sampling the arc of a chamber with a hyperideal vertex. */
const ARC = 96;

/**
 * The chamber's outline: its vertices, unless one is hyperideal. Then the chamber reaches the
 * circle at infinity, and its outline is the disk (a polygon inscribed in the circle, in the
 * Klein model x0 = 1) cut by the three walls.
 */
export function outline(t: Triangle): Vec[] {
  const hyperideal = t.vertices.some(
    (v) =>
      -v[0] * v[0] + v[1] * v[1] + v[2] * v[2] > 1e-9 * (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]),
  );
  if (t.geometry !== 'hyperbolic' || !hyperideal) return t.vertices;
  let ring: Vec[] = Array.from({ length: ARC }, (_, k) => {
    const a = (2 * Math.PI * k) / ARC;
    return [1, Math.cos(a), Math.sin(a)];
  });
  for (const c of t.covectors) {
    const f = (p: Vec) => c[0] * p[0] + c[1] * p[1] + c[2] * p[2];
    ring = ring.flatMap((p, k) => {
      const q = ring[(k + 1) % ring.length];
      const [fp, fq] = [f(p), f(q)];
      const out: Vec[] = fp >= 0 ? [p] : [];
      if (fp * fq < 0) out.push(p.map((x, i) => x + ((q[i] - x) * fp) / (fp - fq)));
      return out;
    });
  }
  return ring;
}

/** The reflection in wall i: x ↦ x − 2 (cov_i · x) vec_i. */
function reflection(t: Triangle, i: number): Mat {
  return t.vectors[i].map((v, a) => t.covectors[i].map((c, b) => (a === b ? 1 : 0) - 2 * v * c));
}

function close(a: Mat, b: Mat): boolean {
  const scale = 1 + Math.max(...a.flat().map(Math.abs));
  return a.every((row, i) => row.every((x, j) => Math.abs(x - b[i][j]) < 1e-7 * scale));
}
