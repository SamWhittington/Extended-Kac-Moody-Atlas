import type { AlgebraKind, AlgebraSpec, Family } from './engine/api';

export const FAMILIES: readonly Family[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export const MAX_RANK = 12;
export const MAX_EXT = 10;

/** Admissible ranks of each family (B2 and C2 are both allowed, as in the paper). */
export function rankRange(family: Family): [number, number] {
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

export function validateSpec(spec: AlgebraSpec): void {
  const [lo, hi] = rankRange(spec.family);
  if (!Number.isInteger(spec.rank) || spec.rank < lo || spec.rank > hi) {
    throw new RangeError(`${spec.family}${spec.rank} is not available (rank ${lo}–${hi})`);
  }
  if (spec.ext !== null && (!Number.isInteger(spec.ext) || spec.ext < 0 || spec.ext > MAX_EXT)) {
    throw new RangeError(`extension ${spec.ext} is not available (0–${MAX_EXT})`);
  }
}

export function kindOf(spec: AlgebraSpec): AlgebraKind {
  return spec.ext === null ? 'finite' : spec.ext === 0 ? 'affine' : 'lorentzian';
}

/** 'E8' (finite), 'E8+0' (affine), 'E8+1'. */
export function specName(spec: AlgebraSpec): string {
  return `${spec.family}${spec.rank}${spec.ext === null ? '' : `+${spec.ext}`}`;
}

export function parseSpec(name: string): AlgebraSpec | null {
  const m = /^([A-G])(\d+)(?:\+(\d+))?$/.exec(name);
  if (!m) return null;
  const spec: AlgebraSpec = {
    family: m[1] as Family,
    rank: Number(m[2]),
    ext: m[3] === undefined ? null : Number(m[3]),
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
