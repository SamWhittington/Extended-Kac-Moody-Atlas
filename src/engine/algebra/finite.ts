import type { AlgebraSpec, Family } from '../api';

/**
 * A finite simple Lie algebra in Bourbaki numbering. The Gram matrix is exact as
 * (α_i, α_j) = sym[i] · cartan[i][j] / den, with long roots of squared length 2.
 */
export interface FiniteData {
  cartan: number[][];
  sym: number[];
  den: number;
  /** Coefficients of the highest root θ. */
  marks: number[];
}

function path(r: number): number[][] {
  return Array.from({ length: r }, (_, i) =>
    Array.from({ length: r }, (_, j) => (i === j ? 2 : Math.abs(i - j) === 1 ? -1 : 0)),
  );
}

const fill = (n: number, v: number): number[] => Array<number>(n).fill(v);

export function finiteData(family: Family, r: number): FiniteData {
  const A = path(r);
  switch (family) {
    case 'A':
      return { cartan: A, sym: fill(r, 1), den: 1, marks: fill(r, 1) };
    case 'B': // α_r short
      A[r - 1][r - 2] = -2;
      return { cartan: A, sym: [...fill(r - 1, 2), 1], den: 2, marks: [1, ...fill(r - 1, 2)] };
    case 'C': // α_r long
      A[r - 2][r - 1] = -2;
      return { cartan: A, sym: [...fill(r - 1, 1), 2], den: 2, marks: [...fill(r - 1, 2), 1] };
    case 'D': // α_{r-1}, α_r both attached to α_{r-2}
      A[r - 2][r - 1] = A[r - 1][r - 2] = 0;
      A[r - 3][r - 1] = A[r - 1][r - 3] = -1;
      return { cartan: A, sym: fill(r, 1), den: 1, marks: [1, ...fill(r - 3, 2), 1, 1] };
    case 'E':
      return { cartan: eCartan(r), sym: fill(r, 1), den: 1, marks: E_MARKS[r] };
    case 'F': // α_1, α_2 long
      A[2][1] = -2;
      return { cartan: A, sym: [2, 2, 1, 1], den: 2, marks: [2, 3, 4, 2] };
    case 'G': // α_1 short
      return {
        cartan: [
          [2, -3],
          [-1, 2],
        ],
        sym: [1, 3],
        den: 3,
        marks: [3, 2],
      };
  }
}

const E_MARKS: Record<number, number[]> = {
  6: [1, 2, 2, 3, 2, 1],
  7: [2, 2, 3, 4, 3, 2, 1],
  8: [2, 3, 4, 6, 5, 4, 3, 2],
};

/** Chain α_1 – α_3 – α_4 – … – α_r with α_2 attached to α_4. */
function eCartan(r: number): number[][] {
  const A: number[][] = Array.from({ length: r }, (_, i) =>
    Array.from({ length: r }, (_, j) => (i === j ? 2 : 0)),
  );
  const chain = [1, 3, 4, 5, 6, 7, 8].slice(0, r - 1);
  const bond = (a: number, b: number) => (A[a - 1][b - 1] = A[b - 1][a - 1] = -1);
  chain.slice(1).forEach((b, k) => bond(chain[k], b));
  bond(2, 4);
  return A;
}

/**
 * The finite head of an affine type and the coefficients of δ − α_0 over it, normalised so that
 * α_0, the node where the tail attaches, has squared length 2. Untwisted: g and θ. The duals
 * A_{2ℓ−1}^{(2)}, D_{ℓ+1}^{(2)}, E_6^{(2)}, D_4^{(3)} of B̂_ℓ, Ĉ_ℓ, F̂_4, Ĝ_2 transpose the Cartan
 * matrix (Sect. 9), which inverts the root lengths and turns the marks into comarks: the highest
 * short root. A_{2ℓ}^{(2)} attaches its tail at the node of mark 1; the rest is B_ℓ with squared
 * lengths 1 and 1/2, and δ − α_0 = 2(α_1 + … + α_ℓ), twice a short root.
 */
export function headData(spec: AlgebraSpec): FiniteData {
  const { family, rank, twist } = spec;
  if (!twist) return finiteData(family, rank);
  if (family === 'A' && rank % 2 === 0) {
    const l = rank / 2;
    const b = l === 1 ? { cartan: [[2]], sym: [1] } : finiteData('B', l);
    return { cartan: b.cartan, sym: b.sym, den: 4, marks: fill(l, 2) };
  }
  const partner: [Family, number] =
    family === 'A'
      ? ['B', (rank + 1) / 2]
      : family === 'E'
        ? ['F', 4]
        : twist === 3
          ? ['G', 2]
          : ['C', rank - 1];
  const f = finiteData(...partner);
  const top = Math.max(...f.sym);
  return {
    cartan: f.cartan.map((row, i) => row.map((_, j) => f.cartan[j][i])),
    sym: f.sym.map((s) => top / s),
    den: 1,
    marks: f.marks.map((m, i) => (m * f.sym[i]) / top),
  };
}
