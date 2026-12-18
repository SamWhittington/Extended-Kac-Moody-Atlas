import type { LatticeInfo } from '../api';
import { determinant } from '../linalg/exact';
import { finitePart, pairing, type Algebra } from './algebra';

/**
 * The root lattice L_n spanned by the simple roots (Sect. 3 of the paper; for a twisted type
 * g is the head and θ is δ − α_0, Sect. 9). In the basis
 * α_1 … α_r, δ, k̄, γ, α_{-3} … α_{-n}, with δ = α_0 + θ, k̄ = −α_{-1} − δ and γ = α_{-2} − δ (a
 * unimodular change), the Gram matrix is block diagonal: L_n ≅ Q(g) ⊕ Π^{1,1} ⊕ A_{n−1}. Hence
 * det A(g^{+n}) = −n det A(g), and for integral Gram forms the discriminant group is
 * D(Q(g)) ⊕ Z/n. All three are computed here, not assumed.
 */
export function latticeInfo(alg: Algebra): LatticeInfo {
  const n = alg.spec.ext;
  return {
    split: n !== null && n >= 1 ? splits(alg, n) : null,
    cartanDeterminant: Number(determinant(alg.cartan)),
    finiteCartanDeterminant: Number(determinant(finitePart(alg).cartan)),
    discriminant:
      integral(alg) && determinant(alg.gram) !== 0n ? invariantFactors(integerGram(alg)) : null,
  };
}

/** Whether the Gram matrix in the basis of the splitting is Q(g) ⊕ Π^{1,1} ⊕ A_{n−1}. */
function splits(alg: Algebra, n: number): boolean {
  const { r, size, marks, den } = alg;
  const unit = (i: number) => Array.from({ length: size }, (_, k) => (k === i ? 1 : 0));
  const delta = Array.from({ length: size }, (_, k) => (k < r ? marks[k] : k === r ? 1 : 0));
  const minus = (a: number[], b: number[]) => a.map((x, k) => x - b[k]);
  const kBar = delta.map((x, k) => -x - (k === r + 1 ? 1 : 0));
  const basis = [
    ...Array.from({ length: r }, (_, i) => unit(i)),
    delta,
    kBar,
    ...(n >= 2 ? [minus(unit(r + 2), delta)] : []),
    ...Array.from({ length: Math.max(0, n - 2) }, (_, j) => unit(r + 3 + j)),
  ];
  const G = basis.map((u) => basis.map((v) => pairing(alg.gram, u, v)));
  // The expected blocks, times den: Gram of g; [[0, 1], [1, 0]]; den × Cartan of A_{n−1}.
  return G.every((row, i) =>
    row.every((g, j) => {
      if (i < r && j < r) return g === alg.gram[i][j];
      if (i < r || j < r) return g === 0;
      const [a, b] = [i - r, j - r];
      if (a < 2 && b < 2) return g === (a === b ? 0 : den);
      if (a < 2 || b < 2) return g === 0;
      return g === (a === b ? 2 * den : Math.abs(a - b) === 1 ? -den : 0);
    }),
  );
}

/** The Gram form with long roots of norm 2 is integral (types A, B, D, E). */
function integral(alg: Algebra): boolean {
  return alg.gram.every((row) => row.every((g) => g % alg.den === 0));
}

function integerGram(alg: Algebra): number[][] {
  return alg.gram.map((row) => row.map((g) => g / alg.den));
}

/**
 * The invariant factors d_1 | d_2 | … greater than 1 of an integer matrix of non-zero
 * determinant (Smith normal form): its cokernel, here L^∗/L, is ⊕ Z/d_i.
 */
export function invariantFactors(matrix: number[][]): number[] {
  const m = matrix.map((row) => row.map(BigInt));
  const n = m.length;
  for (let k = 0; k < n; k++) {
    for (;;) {
      // Bring the smallest non-zero entry of the remaining block to (k, k).
      let [pi, pj] = [-1, -1];
      for (let i = k; i < n; i++)
        for (let j = k; j < n; j++)
          if (m[i][j] !== 0n && (pi < 0 || abs(m[i][j]) < abs(m[pi][pj]))) [pi, pj] = [i, j];
      if (pi < 0) return [];
      [m[k], m[pi]] = [m[pi], m[k]];
      for (const row of m) [row[k], row[pj]] = [row[pj], row[k]];
      const p = m[k][k];
      let clean = true;
      for (let i = k + 1; i < n; i++) {
        const q = m[i][k] / p;
        for (let j = k; j < n; j++) m[i][j] -= q * m[k][j];
        if (m[i][k] !== 0n) clean = false;
      }
      for (let j = k + 1; j < n; j++) {
        const q = m[k][j] / p;
        for (let i = k; i < n; i++) m[i][j] -= q * m[i][k];
        if (m[k][j] !== 0n) clean = false;
      }
      if (!clean) continue;
      // The pivot must divide the rest of the block; if not, add a row and go round again.
      const bad = m.findIndex((row, i) => i > k && row.some((x, j) => j > k && x % p !== 0n));
      if (bad < 0) break;
      for (let j = k; j < n; j++) m[k][j] += m[bad][j];
    }
  }
  return m
    .map((row, i) => abs(row[i]))
    .filter((d) => d > 1n)
    .map(Number);
}

const abs = (x: bigint) => (x < 0n ? -x : x);
