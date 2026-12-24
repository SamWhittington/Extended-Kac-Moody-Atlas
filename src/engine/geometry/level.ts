import type { Subgroup } from '../api';
import type { Algebra } from '../algebra/algebra';
import { symmetricEigen } from '../linalg/eigen';
import { far, type Pool, type Realisation } from './slices';
import { describeGroup, findSubgroups, rootPool } from './subgroups';

/**
 * Reflection groups of level 2 among the roots of a Lorentzian algebra: groups of signature (n, 1)
 * for which deleting any two nodes of the diagram leaves finite and affine diagrams only, while
 * deleting some one node leaves an indefinite one. Exactly for these the images of the spacelike
 * fundamental weights are balls that do not overlap (G. Maxwell 1982; H. Chen and J.-P. Labbé
 * 2015). Rank 5 packs balls in space and comes first; rank 4 packs disks on a sphere.
 */
export function levelTwoGroups(alg: Algebra): Subgroup[] {
  if (!alg.spec.ext || alg.size < 4) return [];
  // Four mirrors of which no two are ultraparallel leave, two by two, finite and affine pairs.
  const disks = findSubgroups(alg, 4).filter((g) => g.volume === 'infinite' && !far(g.cartan));
  return [...(alg.size >= 5 ? fives(alg) : []), ...disks];
}

/** Lowest roots tried, and how many sets of each type are carried on to the next size. */
const POOL = 72;
const CARRIED = 10;
const MAX_FIVES = 32;

interface Partial {
  idx: number[];
  signs: number[];
  cost: number;
}

/**
 * Sets of five, grown from connected sets of three and four whose every three roots span a
 * positive semidefinite space. Only the cheapest few of each type are extended.
 */
function fives(alg: Algebra): Subgroup[] {
  const pool = rootPool(alg, POOL);
  const P = pool.roots.length;
  let sets: Partial[] = pool.roots.map((_, i) => ({
    idx: [i],
    signs: [1],
    cost: pool.height[i],
  }));
  for (let size = 2; size <= 5; size++) {
    const types = new Map<string, Partial[]>();
    const seen = new Set<string>();
    for (const set of sets) {
      for (let j = 0; j < P; j++) {
        const next = extend(pool, set, j);
        if (!next) continue;
        const name = [...next.idx].sort((a, b) => a - b).join();
        if (seen.has(name)) continue;
        seen.add(name);
        const cartan = cartanOf(pool, next);
        if (size === 5 && !packs(pool, next)) continue;
        const key = typeOf(cartan);
        const same = types.get(key) ?? [];
        same.push(next);
        same.sort((a, b) => a.cost - b.cost);
        if (same.length > (size === 5 ? 1 : CARRIED)) same.pop();
        types.set(key, same);
      }
    }
    sets = [...types.values()].flat();
  }
  const groups = sets.map((s) => {
    const r: Realisation = {
      ...s,
      gram: gramOf(pool, s),
      cartan: cartanOf(pool, s),
      geometry: 'hyperbolic',
    };
    return { group: { ...describeGroup(pool, r), volume: 'infinite' as const }, cost: s.cost };
  });
  // The algebra's own simple roots first, then the lowest.
  return groups
    .sort((a, b) => Number(b.group.standard) - Number(a.group.standard) || a.cost - b.cost)
    .slice(0, MAX_FIVES)
    .map((x) => x.group);
}

/**
 * The set with root j, signed so that all inner products are non-positive; null unless j joins
 * it, no two mirrors are ultraparallel and every three roots with j are semidefinite.
 */
function extend(pool: Pool, set: Partial, j: number): Partial | null {
  if (set.idx.includes(j)) return null;
  const P = pool.roots.length;
  const G = pool.gram;
  const gjj = G[j * P + j];
  let sign = 0;
  for (let k = 0; k < set.idx.length; k++) {
    const i = set.idx[k];
    const g = G[i * P + j];
    if (g === 0) continue;
    if (g * g > G[i * P + i] * gjj) return null;
    const s = g > 0 ? -set.signs[k] : set.signs[k];
    if (sign && s !== sign) return null;
    sign = s;
  }
  if (!sign) return null;
  for (let a = 0; a < set.idx.length; a++) {
    for (let b = a + 1; b < set.idx.length; b++) {
      const [x, y] = [set.idx[a], set.idx[b]];
      const [xx, yy, xy] = [G[x * P + x], G[y * P + y], G[x * P + y]];
      const [xj, yj] = [G[x * P + j], G[y * P + j]];
      const det = xx * (yy * gjj - yj * yj) - xy * (xy * gjj - yj * xj) + xj * (xy * yj - yy * xj);
      if (det < 0) return null;
    }
  }
  return {
    idx: [...set.idx, j],
    signs: [...set.signs, sign],
    cost: set.cost + pool.height[j],
  };
}

const gramOf = (pool: Pool, { idx, signs }: Partial) =>
  idx.map((i, x) =>
    idx.map((j, y) => signs[x] * signs[y] * pool.gram[i * pool.roots.length + j] + 0),
  );

const cartanOf = (pool: Pool, set: Partial) =>
  gramOf(pool, set).map((row, i) => row.map((g) => Math.round((2 * g) / row[i]) + 0));

/** Whether five roots span a Lorentzian space and some four of them one too. */
function packs(pool: Pool, set: Partial): boolean {
  const gram = gramOf(pool, set);
  const scale = Math.max(...gram.map((row, i) => row[i]));
  const { values } = symmetricEigen(gram);
  if (!(values[0] < -1e-9 * scale && values[1] > 1e-9 * scale)) return false;
  return gram.some((_, k) => {
    const rest = [0, 1, 2, 3, 4].filter((i) => i !== k);
    const least = symmetricEigen(rest.map((i) => rest.map((j) => gram[i][j]))).values[0];
    return least < -1e-9 * scale;
  });
}

const ORDERS = new Map<number, number[][]>();

function orders(n: number): number[][] {
  if (n === 1) return [[0]];
  let all = ORDERS.get(n);
  if (!all) {
    all = orders(n - 1).flatMap((p) =>
      Array.from({ length: n }, (_, k) => [...p.slice(0, k), n - 1, ...p.slice(k)]),
    );
    ORDERS.set(n, all);
  }
  return all;
}

/** The Cartan matrix up to reordering: the least of its codes, base 5 as no entry is below −4. */
function typeOf(cartan: number[][]): string {
  const n = cartan.length;
  let best = Infinity;
  for (const p of orders(n)) {
    let code = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) if (i !== j) code = 5 * code - cartan[p[i]][p[j]];
    if (code < best) best = code;
  }
  return `${n}:${best}`;
}
