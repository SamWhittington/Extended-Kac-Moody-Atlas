import type { OrbitPacking, Packing, PackingQuery, PackingShell, Subgroup } from '../api';
import type { Algebra } from '../algebra/algebra';
import { inverse } from '../linalg/eigen';
import { form, identity, mul, type Mat, type Vec } from '../../math/forms';
import { realiseChamber } from './chamber';
import { cartanOf, cosineMatrix, coxeterM, rootGram, type RootGram } from './gram';
import { complement, groupOrder } from './honeycomb';
import { latticePacking } from './latticePacking';
import { levelTwoGroups } from './level';

/** The groups whose spacelike weights pack balls, or disks on a sphere: see levelTwoGroups. */
export function packings(alg: Algebra): Subgroup[] {
  return levelTwoGroups(alg);
}

/** The packing of a group of level 2, or without one that of the lattice of ĝ. */
export function packing(alg: Algebra, roots: number[][], q: PackingQuery): Packing {
  return roots.length
    ? { orbit: orbitPacking(rootGram(alg, roots), q.balls), lattice: null }
    : { orbit: null, lattice: latticePacking(alg) };
}

const TOL = 1e-9;
/** Balls smaller than about 1/REACH_MOST are never listed; only disks on a sphere are so few. */
const REACH_MOST = 1500;

/** The fundamental weights of a group in the model of its chamber. */
export interface Weights {
  eta: Vec;
  normals: Vec[];
  /** ω_i with ⟨ω_i, n_j⟩ = δ_ij, and as long as the weight dual to the coroots 2β_j/⟨β_j, β_j⟩. */
  weights: Vec[];
}

export function weightsOf(g: RootGram): Weights {
  const { eta, normals } = realiseChamber(cosineMatrix(g));
  const dual = inverse(normals.map((row) => row.map((x, k) => eta[k] * x)));
  const lengths = g.gram.map((row, i) => Math.sqrt(row[i]));
  const weights = normals.map((_, i) => dual.map((row) => row[i] * lengths[i]));
  return { eta, normals, weights };
}

/** The orbit of the spacelike fundamental weights, scaled to unit vectors. */
export function orbitPacking(g: RootGram, balls: number): OrbitPacking {
  const at = weightsOf(g);
  const { eta, normals, weights } = at;
  const norms = weights.map((w) => form(eta, w, w));
  const spacelike = weights.flatMap((_, i) => (norms[i] > TOL ? [i] : []));
  const seeds = spacelike.map((k) => ({ node: k, scale: 1 / Math.sqrt(norms[k]) }));
  return {
    ...orbits(g, at, seeds, balls).list,
    shells: spacelike.map((k) =>
      shellAt(
        g,
        eta,
        normals,
        weights[k].map((x) => x / Math.sqrt(norms[k])),
        k,
      ),
    ),
  };
}

/** What is told of an image v = scale Σ c_i ω_i: the c_i, a word that leads to it, and whose image it is. */
type Visit = (c: number[], word: number[], node: number, scale: number) => void;

/**
 * Walks the orbits of some fundamental weights, each times its scale, as far as v0 ≤ reach, which is
 * chosen so that they have about `wanted` members.
 * A weight is Σ c_i ω_i with integers c_i = ⟨v, β_i^∨⟩, and s_i takes c_j to c_j − c_i a_ji. Each v other than a
 * dominant one is s_i u for the least i with c_i(v) < 0, and u has c_i(u) > 0: so the orbit is a tree,
 * walked without remembering what has been met. Since e_0 lies in the chamber, v0 grows from
 * u to s_i u, and a branch ends where it passes the reach.
 */
export function orbitWalk(
  g: RootGram,
  weights: Vec[],
  seeds: { node: number; scale: number }[],
  wanted: number,
): { reach: number; walk: (visit: Visit) => void } {
  const nodes = g.gram.map((_, i) => i);
  const cartan = cartanOf(g);
  const walk = (reach: number, visit: Visit) => {
    for (const { node: k, scale } of seeds) {
      const time = weights.map((w) => w[0] * scale);
      const word: number[] = [];
      const step = (c: number[]) => {
        visit(c, word, k, scale);
        for (const i of nodes) {
          if (c[i] <= 0) continue;
          const next = c.map((x, j) => x - c[i] * cartan[j][i]);
          if (next.findIndex((x) => x < 0) !== i) continue;
          if (next.reduce((s, x, j) => s + x * time[j], 0) > reach) continue;
          word.push(i);
          step(next);
          word.pop();
        }
      };
      step(nodes.map((i) => (i === k ? 1 : 0)));
    }
  };
  const reach = reachFor(wanted, (r) => {
    let total = 0;
    walk(r, () => total++);
    return total;
  });
  return { reach, walk: (visit) => walk(reach, visit) };
}

/** The orbits of some fundamental weights, listed: of each member v the labels c_i come besides. */
export function orbits(
  g: RootGram,
  { eta, normals, weights }: Weights,
  seeds: { node: number; scale: number }[],
  balls: number,
): { list: Omit<OrbitPacking, 'shells'>; labels: Int32Array } {
  const n = g.gram.length;
  const nodes = g.gram.map((_, i) => i);
  const { reach, walk } = orbitWalk(g, weights, seeds, balls);

  const mirrors = nodes.map((i) => reflection(eta, normals[i]));
  const found: { v: Vec; c: number[]; node: number; word: number[] }[] = [];
  walk((c, word, node, scale) => {
    const v = eta.map((_, a) => scale * c.reduce((s, x, i) => s + x * weights[i][a], 0));
    found.push({ v, c, node, word: [...word] });
  });
  found.sort((a, b) => a.v[0] - b.v[0]);
  const out = {
    rank: n,
    count: found.length,
    balls: new Float32Array(5 * found.length),
    node: Uint8Array.from(found, (f) => f.node),
    length: Uint16Array.from(found, (f) => f.word.length),
    inverse: new Float32Array(25 * found.length),
    reach,
    mirrors: Float64Array.from(normals.flatMap((x) => pad(x))),
  };
  // v = s_{i1} … s_{il} ω for the word read backwards, so w⁻¹ takes its letters from the last.
  const known = new Map<string, Mat>([['', identity(n)]]);
  const inverseOf = (word: number[]): Mat => {
    const key = word.join('');
    let m = known.get(key);
    if (!m) {
      m = mul(inverseOf(word.slice(0, -1)), mirrors[word[word.length - 1]]);
      known.set(key, m);
    }
    return m;
  };
  found.forEach(({ v, word }, b) => {
    out.balls.set(v, 5 * b);
    const m = inverseOf(word);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++)
        out.inverse[25 * b + 5 * i + j] = i < n && j < n ? m[i][j] : i === j ? 1 : 0;
  });
  return { list: out, labels: Int32Array.from(found.flatMap((f) => f.c)) };
}

export const pad = (v: Vec) => [...v, ...Array<number>(5 - v.length).fill(0)];

function reflection(eta: Vec, n: Vec): Mat {
  return n.map((x, i) => n.map((y, j) => (i === j ? 1 : 0) - 2 * x * eta[j] * y));
}

/** The reach at which about `wanted` balls are listed, which grow as a power of it. */
function reachFor(wanted: number, count: (reach: number) => number): number {
  let [low, high] = [4, 8];
  let [some, more] = [count(low), count(high)];
  while (more < wanted && high < REACH_MOST) {
    [low, some] = [high, more];
    high = Math.min(2 * high, REACH_MOST);
    more = count(high);
  }
  if (more <= wanted) return high;
  const power = Math.log(more / Math.max(some, 1)) / Math.log(high / low);
  return power > 0.1 ? Math.min(high, low * (wanted / Math.max(some, 1)) ** (1 / power)) : low;
}

/**
 * The view of the packing from the ball ω_k. Three further mirrors that generate a finite group
 * meet its boundary, a hyperbolic space, in a point: seen from there the picture has that group
 * for symmetries, and the largest is taken. On a sphere of disks it is a vertex of the chamber.
 */
function shellAt(g: RootGram, eta: Vec, normals: Vec[], ball: Vec, node: number): PackingShell {
  const n = normals.length;
  const nodes = normals.map((_, i) => i);
  const m = nodes.map((i) => nodes.map((j) => (i === j ? 1 : coxeterM(g, i, j))));
  const triples = nodes.flatMap((a) =>
    nodes.flatMap((b) => nodes.flatMap((c) => (a < b && b < c ? [[a, b, c]] : []))),
  );
  const finite = triples
    .filter((J) => n === 4 || !J.includes(node))
    .map((J) => ({ J, order: groupOrder(m, J) }))
    .filter(({ order }) => Number.isFinite(order))
    .sort((a, b) => b.order - a.order);
  const across = n === 5 ? [ball] : [];
  const e0 = eta.map((_, i) => (i === 0 ? 1 : 0));
  let centre: Vec | null = null;
  for (const { J } of finite) {
    const point = complement1(eta, [...J.map((i) => normals[i]), ...across]);
    // Outward from e_0, the point must be in the space and in the chamber.
    if (point && normals.every((x) => form(eta, x, point) > -1e-7)) {
      centre = point;
      break;
    }
  }
  const J = centre
    ? finite.find(({ J }) => J.every((i) => onMirror(eta, normals[i], centre!)))
    : null;
  if (!centre) {
    // The point of the boundary nearest e_0.
    const p = across.reduce((x, v) => {
      const k = form(eta, v, x);
      return x.map((c, i) => c - k * v[i]);
    }, e0);
    centre = p.map((c) => c / Math.sqrt(-form(eta, p, p)));
  }
  const frame = [centre, ...complement(eta, [centre, ...across]), ...across];
  const rows = frame.map((f, i) => pad(f.map((x, k) => (i === 0 ? -1 : 1) * eta[k] * x)));
  while (rows.length < 5) rows.push([0, 0, 0, 0, 1]);
  return {
    node,
    ball: pad(ball),
    frame: rows.flat(),
    symmetry: J?.order ?? 1,
    fixing: J?.J ?? [],
  };
}

const onMirror = (eta: Vec, n: Vec, p: Vec) => Math.abs(form(eta, n, p)) < 1e-7;

/** The unit timelike vector orthogonal to n − 1 others, future pointing; null if it is not timelike. */
function complement1(eta: Vec, vs: Vec[]): Vec | null {
  // Its covector is the generalised cross product: the cofactors along a further row.
  const n = eta.length;
  const cofactor = (k: number) => determinant(vs.map((v) => v.filter((_, i) => i !== k)));
  const x = eta.map((e, k) => (e * (k % 2 ? -1 : 1) * cofactor(k)) as number);
  const q = form(eta, x, x);
  if (n - 1 !== vs.length || q > -1e-9) return null;
  const s = Math.sign(x[0]) / Math.sqrt(-q);
  return x.map((c) => c * s);
}

export function determinant(m: Mat): number {
  const a = m.map((row) => [...row]);
  let det = 1;
  for (let c = 0; c < a.length; c++) {
    let p = c;
    for (let r = c + 1; r < a.length; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (a[p][c] === 0) return 0;
    if (p !== c) [a[p], a[c], det] = [a[c], a[p], -det];
    det *= a[c][c];
    for (let r = c + 1; r < a.length; r++) {
      const f = a[r][c] / a[c][c];
      for (let k = c; k < a.length; k++) a[r][k] -= f * a[c][k];
    }
  }
  return det;
}
