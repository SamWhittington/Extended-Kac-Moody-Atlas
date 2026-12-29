import type { AlgebraKind, AlgebraSpec, Family } from './engine/api';

export const FAMILIES: readonly Family[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const MAX_RANK = 12;
export const MAX_EXT = 10;

/** Admissible ranks of each family (B2 and C2 are both allowed, as in the paper). */
export function rankRange(family: Family, twist?: 2 | 3): [number, number] {
  if (twist) {
    const range = TWISTED[`${family}${twist}`];
    if (!range) throw new RangeError(`there is no twisted ${family}⁽${twist}⁾`);
    return range;
  }
  switch (family) {
    case 'A':
      return [1, MAX_RANK];
    case 'B':
    case 'C':
      return [2, MAX_RANK];
    case 'D':
      return [4, MAX_RANK];
    case 'E':
      return [6, 8];
    case 'F':
      return [4, 4];
    case 'G':
      return [2, 2];
  }
}

/** Kac's twisted affine types X_N^{(k)}, by N, with heads of rank at most MAX_RANK. */
const TWISTED: Record<string, [number, number]> = {
  A2: [2, 2 * MAX_RANK],
  D2: [3, MAX_RANK + 1],
  E2: [6, 6],
  D3: [4, 4],
};

export const twists = (family: Family): (2 | 3)[] =>
  ([2, 3] as const).filter((k) => TWISTED[`${family}${k}`]);

export function validateSpec(spec: AlgebraSpec): void {
  const [lo, hi] = rankRange(spec.family, spec.twist);
  if (!Number.isInteger(spec.rank) || spec.rank < lo || spec.rank > hi) {
    throw new RangeError(`${specName(spec)} is not available (rank ${lo}–${hi})`);
  }
  if (spec.ext !== null && (!Number.isInteger(spec.ext) || spec.ext < 0 || spec.ext > MAX_EXT)) {
    throw new RangeError(`extension ${spec.ext} is not available (0–${MAX_EXT})`);
  }
  if (spec.twist && spec.ext === null) throw new RangeError('a twisted type is affine');
}

/**
 * The finite head: g itself, or for X_N^{(k)} the diagram with the node where the tail attaches
 * deleted (α_0 of Kac's tables; α_ℓ for A_{2ℓ}^{(2)}): C_ℓ for A_{2ℓ−1}^{(2)}, B_ℓ for
 * A_{2ℓ}^{(2)} (A_1 for ℓ = 1) and D_{ℓ+1}^{(2)}, F_4 for E_6^{(2)}, G_2 for D_4^{(3)}.
 */
export function headOf(spec: AlgebraSpec): AlgebraSpec {
  const { family, rank, twist } = spec;
  if (!twist) return { family, rank, ext: null };
  if (family === 'A') {
    const l = Math.ceil(rank / 2);
    if (rank % 2) return { family: 'C', rank: l, ext: null };
    return l === 1 ? { family: 'A', rank: 1, ext: null } : { family: 'B', rank: l, ext: null };
  }
  if (family === 'E') return { family: 'F', rank: 4, ext: null };
  return twist === 3
    ? { family: 'G', rank: 2, ext: null }
    : { family: 'B', rank: rank - 1, ext: null };
}

export function kindOf(spec: AlgebraSpec): AlgebraKind {
  return spec.ext === null ? 'finite' : spec.ext === 0 ? 'affine' : 'lorentzian';
}

/** 'E8' (finite), 'E8+0' (affine), 'E8+1'; twisted 'A5(2)+0', 'A5(2)+1'. */
export function specName(spec: AlgebraSpec): string {
  const twist = spec.twist ? `(${spec.twist})` : '';
  return `${spec.family}${spec.rank}${twist}${spec.ext === null ? '' : `+${spec.ext}`}`;
}

export function parseSpec(name: string): AlgebraSpec | null {
  const m = /^([A-G])(\d+)(?:\(([23])\))?(?:\+(\d+))?$/.exec(name);
  if (!m) return null;
  const spec: AlgebraSpec = {
    family: m[1] as Family,
    rank: Number(m[2]),
    ext: m[4] === undefined ? null : Number(m[4]),
    ...(m[3] ? { twist: Number(m[3]) as 2 | 3 } : {}),
  };
  try {
    validateSpec(spec);
  } catch {
    return null;
  }
  return spec;
}

/** Dynkin label of basis position i: '1'..'r' for g, '0' for the affine node, '-1'..'-n' for the tail. */
export function nodeLabel(i: number, rank: number): string {
  return i < rank ? String(i + 1) : String(rank - i);
}

/**
 * The series E_m, m = 4, 5, …, of the diagrams T_{2,3,m−3}: E_4 = A_4, E_5 = D_5, then E_6, E_7, E_8, the
 * affine E_9, and E_{9+n} = E_8^{+n}.
 */
export const E_SERIES: readonly AlgebraSpec[] = [
  ...['A4', 'D5', 'E6', 'E7', 'E8'],
  ...Array.from({ length: MAX_EXT + 1 }, (_, n) => `E8+${n}`),
].map((name) => parseSpec(name)!);

/** The m of an algebra E_m, or null for one outside the series. */
export function seriesIndex(spec: AlgebraSpec): number | null {
  const i = E_SERIES.findIndex((s) => specName(s) === specName(spec));
  return i < 0 ? null : i + 4;
}
