import type { AlgebraSpec, Family } from '../../engine/api';
import { buildAlgebra } from '../../engine/algebra/algebra';
import { symmetricEigen } from '../../engine/linalg/eigen';
import { determinant } from '../../engine/linalg/exact';
import { FAMILIES, MAX_EXT, rankRange, specName, twists } from '../../spec';

/** −cartan[i][j] and −cartan[j][i], for i < j. */
export type Bond = [number, number];
/** Bonds by the pair "i,j" of their nodes, i < j. */
export type Bonds = Record<string, Bond>;

export const bondsOf = (bonds: Bonds) =>
  Object.entries(bonds).map(([key, bond]) => {
    const [i, j] = key.split(',').map(Number);
    return { i, j, bond };
  });

export function cartanOf(size: number, bonds: Bonds): number[][] {
  const a = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j): number => (i === j ? 2 : 0)),
  );
  for (const { i, j, bond } of bondsOf(bonds)) [a[i][j], a[j][i]] = [-bond[0], -bond[1]];
  return a;
}

export interface Kind {
  /** The name in the atlas, where it has this algebra. */
  name: string | null;
  /** What to call it otherwise. */
  label?: string;
  text: string;
  /** Positive, negative and zero directions of the invariant form. */
  signature?: [number, number, number];
  determinant?: number;
}

/** What kind of algebra a diagram belongs to (Kac's trichotomy), and which one in the atlas. */
export function classify(size: number, bonds: Bonds): Kind {
  if (!size) return { name: null, label: 'Empty', text: 'Click on the sheet to place a node.' };
  const a = cartanOf(size, bonds);
  if (!connected(a))
    return {
      name: null,
      label: 'In pieces',
      text: 'Each connected piece is an algebra by itself, and they ignore one another.',
    };
  const lengths = squaredLengths(a);
  if (!lengths)
    return {
      name: null,
      label: 'Not symmetrisable',
      text: 'Round the cycle the ratios of the lengths do not agree, so no choice of lengths gives an invariant form.',
    };
  // The form on unit vectors: (α_i, α_j) = |α_i|² a_ij / 2.
  const form = a.map((row, i) => row.map((x, j) => (x * Math.sqrt(lengths[i] / lengths[j])) / 2));
  const { values } = symmetricEigen(form);
  const zero = values.filter((v) => Math.abs(v) < 1e-9).length;
  const negative = values.filter((v) => v <= -1e-9).length;
  const signature: Kind['signature'] = [size - zero - negative, negative, zero];
  const text = negative
    ? negative === 1 && !zero
      ? 'Lorentzian: one direction of time. The algebra is infinite and grows exponentially.'
      : 'Indefinite, and not of the Lorentzian kind.'
    : zero
      ? 'Affine: one direction has no length. Infinite, but tame.'
      : 'Finite: every direction has positive length, and there are finitely many roots.';
  const name = nameOf(a);
  return {
    name,
    label: negative ? 'No name here' : undefined,
    text,
    signature,
    determinant: Number(determinant(a)),
  };
}

const neighbours = (a: number[][], i: number) =>
  a.flatMap((_, j) => (j !== i && a[i][j] ? [j] : []));

function connected(a: number[][]): boolean {
  const seen = new Set([0]);
  for (const i of seen) neighbours(a, i).forEach((j) => seen.add(j));
  return seen.size === a.length;
}

/** The squares of the lengths of the simple roots, or null where they contradict one another. */
function squaredLengths(a: number[][]): number[] | null {
  const lengths = a.map(() => 0);
  lengths[0] = 1;
  const queue = [0];
  for (const i of queue)
    for (const j of neighbours(a, i)) {
      const wanted = (lengths[i] * a[i][j]) / a[j][i];
      if (!lengths[j]) {
        lengths[j] = wanted;
        queue.push(j);
      } else if (Math.abs(lengths[j] - wanted) > 1e-9) return null;
    }
  return lengths;
}

/** The algebras of the atlas with so many simple roots. */
function catalogue(size: number): AlgebraSpec[] {
  const out: AlgebraSpec[] = [];
  const add = (family: Family, twist?: 2 | 3) => {
    const [lo, hi] = rankRange(family, twist);
    for (let rank = lo; rank <= hi; rank++) {
      if (!twist) out.push({ family, rank, ext: null });
      for (let ext = 0; ext <= MAX_EXT; ext++)
        out.push({ family, rank, ext, ...(twist && { twist }) });
    }
  };
  FAMILIES.forEach((f) => [undefined, ...twists(f)].forEach((t) => add(f, t)));
  return out.filter((s) => buildAlgebra(s).size === size);
}

const known = new Map<number, { name: string; cartan: number[][] }[]>();

function nameOf(a: number[][]): string | null {
  if (!known.has(a.length))
    known.set(
      a.length,
      catalogue(a.length).map((s) => ({ name: specName(s), cartan: buildAlgebra(s).cartan })),
    );
  return known.get(a.length)!.find(({ cartan }) => same(a, cartan))?.name ?? null;
}

/** Whether two Cartan matrices differ only in the order of the simple roots. */
function same(a: number[][], b: number[][]): boolean {
  const shape = (m: number[][]) =>
    m.map((row, i) =>
      row
        .map((x, j) => `${x},${m[j][i]}`)
        .sort()
        .join(';'),
    );
  const [sa, sb] = [shape(a), shape(b)];
  if ([...sa].sort().join('|') !== [...sb].sort().join('|')) return false;
  const image: number[] = [];
  const place = (i: number): boolean =>
    i === a.length ||
    b.some((_, k) => {
      if (image.includes(k) || sa[i] !== sb[k]) return false;
      if (image.some((l, j) => a[i][j] !== b[k][l] || a[j][i] !== b[l][k])) return false;
      image.push(k);
      if (place(i + 1)) return true;
      image.pop();
      return false;
    });
  return place(0);
}
