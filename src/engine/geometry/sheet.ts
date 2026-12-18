import { pairing, type Algebra } from '../algebra/algebra';
import { positiveRoots } from '../roots/enumerate';

const SEARCH = 20_000;

/**
 * A root whose orbit under the affine Weyl group W(ĝ) is free (a sheet, Prop. 4.2(ii) of the
 * paper): of level ℓ ≠ 0, the coefficient of α_{-1}, and fixed by no reflection s_{γ+kδ},
 * which holds when (β, γ) ∉ ℓZ for every root γ of g. The free orbit is a copy of the Cayley
 * graph of W(ĝ), the omnitruncated tiling (4.6.12 for G2). The lowest such root, or null if
 * none is found, the algebra has no tail or is twisted (whose real roots γ + kδ are not all of
 * them, so the test above does not apply).
 */
export function freeSheetRoot(alg: Algebra): number[] | null {
  if (!alg.spec.ext || alg.spec.twist) return null;
  const { r, size } = alg;
  const delta = Array.from({ length: size }, (_, k) => (k < r ? alg.marks[k] : k === r ? 1 : 0));
  const finite = positiveRoots(
    alg.cartan.slice(0, r).map((row) => row.slice(0, r)),
    alg.orbits,
    {
      depth: Infinity,
      maxRoots: Infinity,
    },
  );
  const gamma = Array.from({ length: finite.count }, (_, v) =>
    Array.from({ length: size }, (_, k) => (k < r ? finite.coords[v * r + k] : 0)),
  );
  const set = positiveRoots(alg.cartan, alg.orbits, { depth: 60, maxRoots: SEARCH });
  let best: number[] | null = null;
  for (let v = 0; v < set.count; v++) {
    const beta = Array.from(set.coords.subarray(v * size, (v + 1) * size));
    // ℓ = −(β, δ), times den: s_{γ+kδ} fixes β exactly when (β, γ) = kℓ.
    const level = -pairing(alg.gram, beta, delta);
    if (level === 0) continue;
    if (gamma.some((g) => pairing(alg.gram, beta, g) % level === 0)) continue;
    const height = beta.reduce((s, c) => s + c, 0);
    if (!best || height < best.reduce((s, c) => s + c, 0)) best = beta;
  }
  return best;
}
