/**
 * The engine against published mathematics (not against other code):
 *   Bourbaki, Lie groups and Lie algebras IV–VI, plates I–IX;
 *   Kac, Infinite-dimensional Lie algebras, 3rd ed., Prop. 5.10 and 6.3;
 *   McMullen, Coxeter groups, Salem numbers and the Hilbert metric (2002);
 *   Gross, Hironaka, McMullen, Cyclotomic factors of Coxeter polynomials (2009);
 *   Lannér (1950), the compact hyperbolic Coxeter simplices;
 * and the tables of the paper that cite them.
 */
import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing, type Algebra } from '../src/engine/algebra/algebra';
import { coxeterMatrix, coxeterOrder } from '../src/engine/algebra/coxeter';
import { symmetricEigen } from '../src/engine/linalg/eigen';
import { determinant } from '../src/engine/linalg/exact';
import { positiveRoots } from '../src/engine/roots/enumerate';
import { withNegatives } from '../src/engine/roots/graph';
import { parseSpec } from '../src/spec';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);

/** Bourbaki: det of the Cartan matrix, exponents, dimension. */
const PLATES: [string, number, number[], number][] = [
  ['A1', 2, [1], 3],
  ['A4', 5, [1, 2, 3, 4], 24],
  ['A7', 8, range(1, 7), 63],
  ['B2', 2, [1, 3], 10],
  ['B5', 2, [1, 3, 5, 7, 9], 55],
  ['C3', 2, [1, 3, 5], 21],
  ['C6', 2, [1, 3, 5, 7, 9, 11], 78],
  ['D4', 4, [1, 3, 3, 5], 28],
  ['D7', 4, [1, 3, 5, 6, 7, 9, 11], 91],
  ['E6', 3, [1, 4, 5, 7, 8, 11], 78],
  ['E7', 2, [1, 5, 7, 9, 11, 13, 17], 133],
  ['E8', 1, [1, 7, 11, 13, 17, 19, 23, 29], 248],
  ['F4', 1, [1, 5, 7, 11], 52],
  ['G2', 1, [1, 5], 14],
];

/** Coefficients, highest first, of ∏ (t − e^{2πi m/h}) over the exponents m. */
function polyFromExponents(exponents: number[], h: number): number[] {
  let re = [1];
  let im = [0];
  for (const m of exponents) {
    const [cr, ci] = [Math.cos((2 * Math.PI * m) / h), Math.sin((2 * Math.PI * m) / h)];
    const nr = [...re, 0];
    const ni = [...im, 0];
    for (let k = 0; k < re.length; k++) {
      nr[k + 1] -= cr * re[k] - ci * im[k];
      ni[k + 1] -= cr * im[k] + ci * re[k];
    }
    [re, im] = [nr, ni];
  }
  im.forEach((x) => expect(Math.abs(x)).toBeLessThan(1e-9));
  return re.map((x) => Math.round(x) + 0); // + 0 turns −0 into 0
}

group('finite types (Bourbaki, plates I–IX)', () => {
  it.each(PLATES)('%s: det A = %i, exponents %j, dimension %i', (name, det, exponents, dim) => {
    const alg = buildAlgebra(spec(name));
    const info = engine.describe(spec(name));
    const h = Math.max(...exponents) + 1;
    expect(Number(determinant(alg.cartan))).toBe(det);
    expect(info.finite).toEqual({
      coxeterNumber: h,
      positiveRoots: (alg.r * h) / 2,
      dimension: dim,
    });
    expect(info.coxeter.polynomial).toEqual(polyFromExponents(exponents, h));
  });

  // Kostant (Bourbaki V §6.2): every orbit of a Coxeter element on Φ has exactly h roots.
  it.each(PLATES.map(([name]) => [name]))(
    '%s: the Coxeter element has r orbits of h roots',
    (name) => {
      const alg = buildAlgebra(spec(name));
      const h = engine.describe(spec(name)).finite!.coxeterNumber;
      const w = coxeterMatrix(alg.cartan, coxeterOrder(alg.cartan).order);
      const set = withNegatives(
        positiveRoots(alg.cartan, alg.orbits, { depth: Infinity, maxRoots: 1e6 }),
      );
      const key = (c: ArrayLike<number>) => Array.from(c).join();
      const roots = new Set(
        Array.from({ length: set.count }, (_, v) =>
          key(set.coords.subarray(v * alg.r, (v + 1) * alg.r)),
        ),
      );
      const seen = new Set<string>();
      let orbits = 0;
      for (const start of roots) {
        if (seen.has(start)) continue;
        orbits++;
        let c = start.split(',').map(Number);
        let size = 0;
        do {
          seen.add(key(c));
          expect(roots.has(key(c))).toBe(true);
          c = w.map((row) => row.reduce((s, a, j) => s + a * c[j], 0));
          size++;
        } while (key(c) !== start);
        expect(size).toBe(h);
      }
      expect(orbits).toBe(alg.r);
    },
  );
});

/** Positive roots of height ≤ H, as strings. */
function rootsUpTo(alg: Algebra, H: number): Set<string> {
  const set = positiveRoots(alg.cartan, alg.orbits, { depth: H, maxRoots: 1e7 });
  const out = new Set<string>();
  for (let v = 0; v < set.count; v++) {
    const c = set.coords.subarray(v * alg.size, (v + 1) * alg.size);
    if (c.reduce((s, x) => s + x, 0) <= H) out.add(Array.from(c).join());
  }
  return out;
}

group('affine types (Kac, Prop. 6.3)', () => {
  it.each(['A1', 'A3', 'B3', 'C2', 'C4', 'D4', 'D5', 'E6', 'E7', 'E8', 'F4', 'G2'])(
    '%s(1): δ spans the kernel and the real roots are Φ(g) + ℤδ',
    (name) => {
      const finite = buildAlgebra(spec(name));
      const alg = buildAlgebra(spec(`${name}+0`));
      const delta = [...alg.marks, 1];
      alg.cartan.forEach((row) => expect(row.reduce((s, a, j) => s + a * delta[j], 0)).toBe(0));
      const h = delta.reduce((s, x) => s + x, 0); // the height of δ is the Coxeter number
      const H = 3 * h + 2;
      const fin = withNegatives(
        positiveRoots(finite.cartan, finite.orbits, { depth: Infinity, maxRoots: 1e6 }),
      );
      const expected = new Set<string>();
      for (let v = 0; v < fin.count; v++) {
        const a = Array.from(fin.coords.subarray(v * alg.r, (v + 1) * alg.r));
        for (let n = 0; n * h <= H + h; n++) {
          const c = [...a.map((x, i) => x + n * alg.marks[i]), n];
          if (c.every((x) => x >= 0) && c.some((x) => x > 0) && c.reduce((s, x) => s + x, 0) <= H)
            expected.add(c.join());
        }
      }
      expect(rootsUpTo(alg, H)).toEqual(expected);
    },
  );
});

/** Every proper connected subdiagram is of finite or affine type (Kac §4.10). */
function isHyperbolic(alg: Algebra): boolean {
  const N = alg.size;
  for (let mask = 1; mask < (1 << N) - 1; mask++) {
    const S = [...Array(N).keys()].filter((i) => mask & (1 << i));
    const reached = new Set([S[0]]);
    for (const i of reached) for (const j of S) if (alg.cartan[i][j] !== 0) reached.add(j);
    if (reached.size !== S.length) continue;
    const { values } = symmetricEigen(S.map((i) => S.map((j) => alg.gram[i][j])));
    const zeros = values.filter((x) => Math.abs(x) < 1e-9).length;
    if (values[0] < -1e-9 || zeros > 1) return false;
  }
  return true;
}

/** Nonzero vectors with nonnegative integer entries summing to at most H. */
function* lattice(N: number, H: number, prefix: number[] = []): Generator<number[]> {
  if (prefix.length === N) {
    if (prefix.some((x) => x)) yield prefix;
    return;
  }
  const used = prefix.reduce((s, x) => s + x, 0);
  for (let k = 0; k <= H - used; k++) yield* lattice(N, H, [...prefix, k]);
}

const HEIGHT_FOR_SIZE: Record<number, number> = {
  3: 40,
  4: 30,
  5: 22,
  6: 17,
  7: 14,
  8: 12,
  9: 11,
  10: 10,
};

group('real roots as lattice vectors (Kac, Prop. 5.10)', () => {
  // For finite, affine and hyperbolic types the real roots are the α = Σ k_i α_i of the root
  // lattice with |α|² > 0 and k_i |α_i|² / |α|² ∈ ℤ for every i: a description with no
  // reflections at all, compared here with the breadth-first enumeration.
  const algebras = [
    'A3',
    'B4',
    'C3',
    'G2',
    'F4',
    'A2+0',
    'B3+0',
    'C2+0',
    'G2+0',
    'F4+0',
    'D4+0',
    'A1+1',
    'A2+1',
    'A3+1',
    'A4+1',
    'B2+1',
    'B3+1',
    'C2+1',
    'C3+1',
    'C4+1',
    'D4+1',
    'D5+1',
    'G2+1',
    'F4+1',
    'E6+1',
    'E7+1',
    'E8+1',
  ];
  it.each(algebras)('%s', (name) => {
    const alg = buildAlgebra(spec(name));
    if (alg.spec.ext !== null && alg.spec.ext > 0) expect(isHyperbolic(alg)).toBe(true);
    const H = HEIGHT_FOR_SIZE[alg.size];
    const expected = new Set<string>();
    for (const k of lattice(alg.size, H)) {
      const norm = pairing(alg.gram, k, k);
      if (norm > 0 && k.every((x, i) => (x * alg.gram[i][i]) % norm === 0)) expected.add(k.join());
    }
    expect(rootsUpTo(alg, H)).toEqual(expected);
  });

  it('the over-extensions beyond rank 10, and g^{+2} over A1, are not hyperbolic', () => {
    expect(isHyperbolic(buildAlgebra(spec('A9+1')))).toBe(false);
    expect(isHyperbolic(buildAlgebra(spec('A1+2')))).toBe(false);
  });
});

group('Weyl orbits on the real roots (paper, Table 2)', () => {
  it.each([
    ['A1', 2],
    ['A4', 1],
    ['D5', 1],
    ['E6', 1],
    ['E7', 1],
    ['E8', 1],
    ['B2', 3],
    ['C2', 3],
    ['B4', 2],
    ['C3', 3],
    ['C5', 3],
    ['F4', 2],
    ['G2', 2],
  ] as [string, number][])('%s tower: %i orbits for every n', (name, count) => {
    for (const n of [0, 1, 3])
      expect(new Set(buildAlgebra(spec(`${name}+${n}`)).orbits).size).toBe(count);
  });
});

group('Coxeter polynomials and Salem numbers', () => {
  // McMullen (2002), Gross–Hironaka–McMullen (2009): for the tree E_n = Y_{2,3,n−3},
  // (x − 1) E_n(x) = x^{n−2}(x³ − x − 1) + x³ + x² − 1. The E8 tower is E8^{+n} = E_{n+9}.
  it.each([[null, 8], [0, 9], ...range(1, 10).map((n) => [n, n + 9])] as [number | null, number][])(
    'E8 with extension %s is E%i',
    (ext, n) => {
      const numerator = Array<number>(n + 2).fill(0); // coefficients of x^{n+1} … x^0
      const add = (power: number, c: number) => (numerator[n + 1 - power] += c);
      add(n + 1, 1);
      add(n - 1, -1);
      add(n - 2, -1);
      add(3, 1);
      add(2, 1);
      add(0, -1);
      // Synthetic division by (x − 1): the quotient's coefficients are the running sums.
      const quotient: number[] = [];
      let carry = 0;
      for (const c of numerator.slice(0, -1)) quotient.push((carry += c));
      expect(engine.describe({ family: 'E', rank: 8, ext }).coxeter.polynomial).toEqual(quotient);
    },
  );

  // Paper, Table 6 (from GHM): λ_n of the E8 tower and its degree as an algebraic number.
  it.each([
    [1, 1.17628, 10],
    [2, 1.23039, 10],
    [3, 1.26123, 10],
    [4, 1.28063, 8],
    [5, 1.29348, 10],
    [6, 1.30226, 12],
    [7, 1.3084, 16],
    [8, 1.31277, 16],
    [9, 1.31591, 12],
  ])('E8+%i: λ = %f, of degree %i', (n, lambda, degree) => {
    const c = engine.describe(spec(`E8+${n}`)).coxeter;
    expect(Math.floor(c.spectralRadius * 1e5) / 1e5).toBeCloseTo(lambda, 5);
    expect(salemFactorDegree(c.factorisation)).toBe(degree);
  });

  // Paper, Table 5 (McMullen 2002, Table 5): λ_1 and its minimal polynomial for g^{+1}.
  it.each([
    ['A1+1', 2.61803, 'x² − 3x + 1'],
    ['A2+1', 2.3692, 'x⁴ − x³ − 3x² − x + 1'],
    ['A3+1', 2.08101, 'x⁴ − x³ − 2x² − x + 1'],
    ['B2+1', 2.08101, 'x⁴ − x³ − 2x² − x + 1'],
    ['C2+1', 2.08101, 'x⁴ − x³ − 2x² − x + 1'],
    ['A4+1', 2.26844, 'x⁶ − x⁵ − 2x⁴ − x³ − 2x² − x + 1'],
    ['B3+1', 1.72208, 'x⁴ − x³ − x² − x + 1'],
    ['D4+1', 1.72208, 'x⁴ − x³ − x² − x + 1'],
    ['G2+1', 1.72208, 'x⁴ − x³ − x² − x + 1'],
    ['C3+1', 1.8832, 'x⁴ − 2x³ + x² − 2x + 1'],
    ['B4+1', 1.58234, 'x⁶ − x⁴ − 2x³ − x² + 1'],
    ['D5+1', 1.58234, 'x⁶ − x⁴ − 2x³ − x² + 1'],
    ['C4+1', 1.78164, 'x⁶ − x⁵ − x⁴ − x² − x + 1'],
    ['E6+1', 1.40126, 'x⁶ − x⁴ − x³ − x² + 1'],
    ['F4+1', 1.40126, 'x⁶ − x⁴ − x³ − x² + 1'],
    ['E7+1', 1.28063, 'x⁸ − x⁵ − x⁴ − x³ + 1'],
  ])('%s: λ₁ = %f with minimal polynomial %s', (name, lambda, minimal) => {
    const c = engine.describe(spec(name)).coxeter;
    expect(Math.floor(c.spectralRadius * 1e5) / 1e5).toBeCloseTo(lambda, 5);
    expect(c.factorisation.replace(/t/g, 'x')).toContain(minimal);
  });
});

/** Degree of the non-cyclotomic factor in a factorisation such as 'Φ₁ Φ₂ (t¹⁰ + …)'. */
function salemFactorDegree(text: string): number {
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const rest = text.includes('(') ? text.slice(text.indexOf('(')) : text;
  const lead = /t([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(rest)![1];
  return Number([...lead].map((c) => SUP.indexOf(c)).join(''));
}

group('hyperbolic Coxeter tetrahedra (Lannér 1950)', () => {
  // The nine compact ones are [3,5,3], [5,3,5], [4,3,5], [5,3^{1,1}], [(3³,4)], [(3³,5)],
  // [(3,4,3,4)], [(3,4,3,5)], [(3,5,3,5)]; with labels in {2, 3, 4, 6} only two remain.
  it('every compact tetrahedral group found is [(3,3,3,4)] or [(3,4,3,4)]', () => {
    const found = new Set<string>();
    for (const name of ['B3+1', 'C3+1', 'C4+2', 'B4+1', 'A3+1', 'F4+1', 'C12+10', 'G2+3']) {
      for (const g of engine.subgroups(spec(name), 4)) {
        if (g.volume === 'compact') found.add(normaliseCycle(coxeterSymbol(g.cartan)));
      }
    }
    expect(found.size).toBeGreaterThan(0);
    for (const symbol of found) expect(['[(3, 3, 3, 4)]', '[(3, 4, 3, 4)]']).toContain(symbol);
  }, 30_000);
});

/** A cyclic symbol up to rotation and reflection, e.g. [(4, 3, 3, 3)] → [(3, 3, 3, 4)]. */
function normaliseCycle(symbol: string): string {
  const m = /^\[\((.*)\)\]$/.exec(symbol);
  if (!m) return symbol;
  const labels = m[1].split(', ');
  const variants = labels.flatMap((_, k) => {
    const turned = [...labels.slice(k), ...labels.slice(0, k)];
    return [turned, [...turned].reverse()];
  });
  return `[(${variants.map((v) => v.join(', ')).sort()[0]})]`;
}
