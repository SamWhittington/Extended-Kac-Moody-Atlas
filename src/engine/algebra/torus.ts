import type { SliceFactor } from '../api';
import type { Mat, Vec } from '../../math/forms';
import { headOf } from '../../spec';
import { finitePart, type Algebra } from './algebra';
import { weightTheory, type WeightTheory } from './weights';

/**
 * A positive definite lattice by its simple roots, of three kinds: those of g (or of another root
 * system on the same diagram), those of the lattice A_{n−1} of a tail, and those of as many sl₂ as
 * it takes to make three dimensions.
 */
export interface RootBasis {
  gram: number[][];
  from: SliceFactor['from'][];
  /** The root system of the part from g. */
  system: WeightTheory;
  /** What two of its roots of different lengths at 45° are called: B₂ and C₂ are the same. */
  pair: 'B2' | 'C2';
}

/** The simple roots of the finite algebra, with fillers. */
export const finiteBasis = (alg: Algebra): RootBasis => basis(alg, () => 1, 1, 0);

/**
 * The lattice of the theta functions of an algebra. For an affine one it is the lattice M of the
 * translations in its Weyl group (Kac, Prop. 6.5): spanned by multiples of the simple roots, which
 * are the coroots 2α/(α, α) for an untwisted type, 2α for A_{2ℓ}^{(2)} and α for the others. For
 * g^{+n} it is the positive definite part Q(g) ⊕ A_{n−1} of the root lattice, with its form scaled
 * so that the shortest vectors have norm 2.
 */
export function thetaBasis(alg: Algebra): RootBasis {
  const { spec, gram, den, r } = alg;
  const norm = (i: number) => gram[i][i] / den;
  if (spec.ext === 0) {
    const even = spec.twist && spec.family === 'A' && spec.rank % 2 === 0;
    return basis(alg, (i) => (spec.twist ? (even ? 2 : 1) : 2 / norm(i)), 1, 0);
  }
  const scale = 2 / Math.min(...Array.from({ length: r }, (_, i) => norm(i)));
  return basis(alg, () => 1, scale, spec.ext! - 1);
}

function basis(
  alg: Algebra,
  multiple: (i: number) => number,
  scale: number,
  tail: number,
): RootBasis {
  const g = finitePart(alg);
  const inner = g.gram.map((row, i) =>
    row.map((x, j) => Math.round((x * multiple(i) * multiple(j) * scale * 6) / g.den) / 6),
  );
  const cartan = inner.map((row, i) => row.map((x) => Math.round((2 * x) / inner[i][i]) + 0));
  const from: SliceFactor['from'][] = [
    ...inner.map(() => 'algebra' as const),
    ...Array<'tail'>(tail).fill('tail'),
  ];
  while (from.length < 3) from.push('filler');
  const gram = from.map((a, i) =>
    from.map((b, j) => {
      if (a !== b) return 0;
      if (a === 'algebra') return inner[i][j];
      if (i === j) return a === 'tail' ? 2 * scale : 2;
      return a === 'tail' && Math.abs(i - j) === 1 ? -scale : 0;
    }),
  );
  // The lattice of an untwisted affine type has the coroots, and those of C_r are the roots of B_r.
  const coroots = alg.spec.ext === 0 && !alg.spec.twist;
  const pair = headOf(alg.spec).family === (coroots ? 'B' : 'C') ? 'C2' : 'B2';
  return { gram, from, pair, system: weightTheory({ ...g, cartan, gram: inner }) };
}

export interface Slice {
  /** Three simple roots, the factors one after another. */
  chosen: number[];
  factors: SliceFactor[];
}

/**
 * Three simple roots in every way that makes a difference. Two choices within g are alike when they
 * are of the same type and the roots of g have the same lengths when projected to them, as they
 * have when the Weyl group takes one to the other. Of a lattice with a tail those are listed that
 * mix the two, and one of each alone.
 */
export function slices(b: RootBasis): Slice[] {
  const n = b.gram.length;
  const found = new Map<string, Slice & { rank: number }>();
  const inTail = (c: number[]) => c.filter((i) => b.from[i] === 'tail').length;
  const mixed = b.from.includes('tail');
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const c = [i, j, k];
        // A filler is taken only where there is nothing else, and then all of them.
        if (b.from.some((f, x) => f === 'filler' && !c.includes(x))) continue;
        const factors = factorsOf(b, c);
        const slice = {
          chosen: factors.flatMap((f) => f.nodes.map((x) => x + offset(b, f.from))),
          factors,
        };
        const parts = slice.factors.length;
        const tail = inTail(c);
        // With a tail, what is taken from each kind is to be linked.
        if (mixed && parts > new Set(c.map((x) => b.from[x])).size) continue;
        const key = [
          ...slice.factors.map((f) => `${f.type}${f.short}${f.from}`),
          ...shadow(b, c),
        ].join();
        if (found.has(key)) continue;
        // Mixed ones first, then the more linked and the more laced.
        const laced = Math.max(
          ...c.flatMap((x) => c.map((y) => (x === y ? 0 : bond(b.gram, x, y)))),
        );
        const rank = 20 * parts - laced + [100, 0, 10, 160][tail];
        found.set(key, { ...slice, rank });
      }
  return [...found.values()]
    .sort((x, y) => x.rank - y.rank)
    .map(({ chosen, factors }) => ({ chosen, factors }));
}

const offset = (b: RootBasis, from: SliceFactor['from']) => b.from.indexOf(from);

/** a_ij a_ji: 0, 1, 2 or 3. */
const bond = (gram: number[][], i: number, j: number) =>
  Math.round((4 * gram[i][j] ** 2) / (gram[i][i] * gram[j][j]));

/** The squared lengths of the roots of g projected to the span of the chosen ones, counted. */
function shadow(b: RootBasis, chosen: number[]): string[] {
  const own = chosen.filter((i) => b.from[i] === 'algebra');
  const place = placed(own.map((i) => own.map((j) => b.gram[i][j])));
  const counts = new Map<string, number>();
  for (const { labels } of b.system.roots) {
    // The projection has the inner products (β, β_s) = label · (β_s, β_s)/2 with the chosen roots.
    const p = solve(
      place,
      own.map((s) => (labels[s] * b.gram[s][s]) / 2),
    );
    const key = p.reduce((s, x) => s + x * x, 0).toFixed(4);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([k, c]) => `${k}x${c}`).sort();
}

/** The connected parts of three simple roots, the larger first, each in the order of its chain. */
function factorsOf(b: RootBasis, chosen: number[]): SliceFactor[] {
  const linked = (i: number, j: number) => i !== j && b.gram[i][j] !== 0;
  const longest = Math.max(...b.gram.map((row, i) => (b.from[i] === 'algebra' ? row[i] : 0)));
  const rest = new Set(chosen);
  const parts: number[][] = [];
  for (const start of chosen) {
    if (!rest.delete(start)) continue;
    const part = [start];
    for (const i of part)
      for (const j of [...rest]) if (linked(i, j) && rest.delete(j)) part.push(j);
    const degree = (i: number) => part.filter((j) => linked(i, j)).length;
    // A chain from one end to the other; the roots of another length last.
    const norm = (i: number) => b.gram[i][i];
    const lone =
      part.length === 3
        ? part.find((i) => part.filter((j) => norm(j) === norm(i)).length === 1)
        : undefined;
    const ends = part.filter((i) => degree(i) < 2);
    const chain = [ends.find((i) => i !== lone)!];
    while (chain.length < part.length)
      chain.push(part.find((i) => !chain.includes(i) && linked(i, chain[chain.length - 1]))!);
    parts.push(chain);
  }
  return parts
    .sort((x, y) => y.length - x.length)
    .map((part) => {
      const from = b.from[part[0]];
      const norms = part.map((i) => b.gram[i][i]);
      const bonds = part.slice(1).map((i, k) => bond(b.gram, part[k], i));
      const letter = bonds.includes(3)
        ? 'G'
        : bonds.includes(2)
          ? part.length === 3 && norms[2] > norms[0]
            ? 'C'
            : 'B'
          : 'A';
      return {
        type: part.length === 2 && letter === 'B' ? b.pair : `${letter}${part.length}`,
        short: from === 'algebra' && norms.every((x) => x < longest),
        from,
        nodes: part.map((i) => i - offset(b, from)),
      };
    });
}

/**
 * The chosen roots as vectors of ℝ³ (rows), on the axes of their symmetry: a chain of three as
 * e₂ − e₃, e₁ − e₂, e₂ + e₃, or as e₁ − e₂, e₂ − e₃ and e₃ or 2e₃; a pair in the plane of the first and the third axis,
 * with a root apart from it on the second; three roots apart on the three axes.
 */
export function placement(b: RootBasis, { chosen, factors }: Slice): Mat {
  const norm = chosen.map((i) => b.gram[i][i]);
  if (factors.length === 1) {
    const [s, t] = [Math.sqrt(norm[0] / 2), Math.sqrt(norm[2])];
    // The middle root of a chain with equal lengths is linked to both the others.
    if (norm[2] === norm[0])
      return [
        [0, s, -s],
        [s, -s, 0],
        [0, s, s],
      ];
    return [
      [s, -s, 0],
      [0, s, -s],
      [0, 0, t],
    ];
  }
  if (factors.length === 2) {
    const a = Math.sqrt(norm[0]);
    const d = b.gram[chosen[0]][chosen[1]] / a;
    return [
      [a, 0, 0],
      [d, 0, Math.sqrt(norm[1] - d * d)],
      [0, Math.sqrt(norm[2]), 0],
    ];
  }
  return [
    [Math.sqrt(norm[0]), 0, 0],
    [0, Math.sqrt(norm[1]), 0],
    [0, 0, Math.sqrt(norm[2])],
  ];
}

/** A lower triangular matrix whose rows have the given inner products. */
function placed(gram: number[][]): Mat {
  const rows: Mat = [];
  gram.forEach((row, i) => {
    const v = Array<number>(gram.length).fill(0);
    for (let j = 0; j < i; j++) {
      const known = rows[j].reduce((s, x, k) => s + x * v[k], 0);
      v[j] = (row[j] - known) / rows[j][j];
    }
    v[i] = Math.sqrt(row[i] - v.reduce((s, x) => s + x * x, 0));
    rows.push(v);
  });
  return rows;
}

/** The vector p with (row, p) = value for the rows of a lower triangular matrix. */
function solve(rows: Mat, values: Vec): Vec {
  const p: Vec = [];
  rows.forEach((row, i) => p.push((values[i] - p.reduce((s, x, k) => s + x * row[k], 0)) / row[i]));
  return p;
}
