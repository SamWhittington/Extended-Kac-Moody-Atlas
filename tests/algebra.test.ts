import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Family } from '../src/engine/api';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { describe } from '../src/engine/algebra/describe';
import { finiteData } from '../src/engine/algebra/finite';
import { parseSpec, specName } from '../src/spec';
import { determinant } from '../src/engine/linalg/exact';
import { positiveRoots } from '../src/engine/roots/enumerate';

const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const info = (name: string) => describe(buildAlgebra(spec(name)));

const FINITE: [string, number, number][] = [
  // name, positive roots, Coxeter number
  ['A1', 1, 2],
  ['A5', 15, 6],
  ['B2', 4, 4],
  ['B4', 16, 8],
  ['C3', 9, 6],
  ['D4', 12, 6],
  ['D7', 42, 12],
  ['E6', 36, 12],
  ['E7', 63, 18],
  ['E8', 120, 30],
  ['F4', 24, 12],
  ['G2', 6, 6],
];

group('finite algebras', () => {
  it.each(FINITE)('%s has %i positive roots and Coxeter number %i', (name, roots, h) => {
    const f = info(name).finite!;
    expect(f.positiveRoots).toBe(roots);
    expect(f.coxeterNumber).toBe(h);
  });

  it.each(FINITE)('%s: the highest root is a dominant long root', (name) => {
    const { family, rank } = spec(name);
    const { cartan, sym, den, marks } = finiteData(family, rank);
    const gram = cartan.map((row, i) => row.map((a) => sym[i] * a));
    expect(pairing(gram, marks, marks) / den).toBe(2);
    gram.forEach((row) =>
      expect(row.reduce((s, g, j) => s + g * marks[j], 0)).toBeGreaterThanOrEqual(0),
    );
  });

  it('uses Bourbaki numbering for G2 (α1 short)', () => {
    const g = info('G2');
    expect(g.cartan).toEqual([
      [2, -3],
      [-1, 2],
    ]);
    expect(g.norms[0]).toBeCloseTo(2 / 3);
    expect(g.norms[1]).toBe(2);
  });

  it('labels the basis as in the paper', () => {
    expect(info('C3+2').labels).toEqual(['1', '2', '3', '0', '-1', '-2']);
  });
});

const ALL: [Family, number][] = [
  ['A', 1],
  ['A', 2],
  ['A', 4],
  ['B', 3],
  ['C', 2],
  ['C', 4],
  ['D', 4],
  ['D', 6],
  ['E', 6],
  ['E', 7],
  ['E', 8],
  ['F', 4],
  ['G', 2],
];

group('towers', () => {
  it.each(ALL)('%s%i: affine Gram matrix has corank one', (family, rank) => {
    expect(info(specName({ family, rank, ext: 0 })).signature).toEqual([rank, 0, 1]);
  });

  it.each(ALL)('%s%i: det B_n = −n det B(g), Lorentzian signature', (family, rank) => {
    const det = (ext: number | null) => {
      const a = buildAlgebra({ family, rank, ext });
      return Number(determinant(a.gram)) / a.den ** a.size;
    };
    for (let n = 1; n <= 4; n++) {
      expect(det(n)).toBeCloseTo(-n * det(null), 9);
      expect(info(specName({ family, rank, ext: n })).signature).toEqual([rank + n, 1, 0]);
    }
  });

  // Positive real roots within reflection depth d, from the README of handover/fig2_variants.
  it.each([
    ['A1+1', 15, 610],
    ['A1+1', 20, 2507],
    ['A1+2', 15, 2148],
    ['A1+3', 15, 3787],
    ['A2+1', 15, 1308],
    ['A3+1', 15, 1353],
    ['B3+1', 15, 500],
    ['C2+1', 15, 1012],
    ['C3+1', 15, 917],
    ['D4+1', 15, 526],
    ['G2+1', 15, 340],
    ['G2+1', 20, 1181],
    ['F4+1', 15, 203],
    ['E6+1', 15, 225],
    ['E8+1', 15, 167],
    ['E8+1', 35, 705],
  ] as const)('%s has %i… roots within depth %i', (name, depth, count) => {
    const a = buildAlgebra(spec(name));
    expect(positiveRoots(a.cartan, a.orbits, { depth, maxRoots: 1e7 }).count).toBe(count);
  });
});

group('Coxeter elements', () => {
  it("E10: Lehmer's polynomial and Lehmer's number", () => {
    const c = info('E8+1').coxeter;
    expect(c.polynomial).toEqual([1, 1, 0, -1, -1, -1, -1, -1, 0, 1, 1]);
    expect(c.factorisation).toBe('t¹⁰ + t⁹ − t⁷ − t⁶ − t⁵ − t⁴ − t³ + t + 1');
    expect(c.spectralRadius).toBeCloseTo(1.17628081826, 9);
  });

  it('finite Coxeter polynomials are products of cyclotomic polynomials', () => {
    expect(info('E8').coxeter.factorisation).toBe('Φ₃₀');
    expect(info('A3').coxeter.factorisation).toBe('Φ₂ Φ₄');
  });

  it('affine Coxeter elements are quasi-unipotent, Lorentzian ones are not', () => {
    expect(info('E8+0').coxeter.spectralRadius).toBeCloseTo(1, 6);
    expect(info('G2+1').coxeter.spectralRadius).toBeCloseTo(1.722084, 5);
  });

  it('rotation planes of finite types start at 2π/h', () => {
    expect(info('E8').coxeter.planeAngles[0]).toBeCloseTo((2 * Math.PI) / 30, 9);
    expect(info('E8').coxeter.planeAngles).toHaveLength(4);
  });
});

group('affine Coxeter elements', () => {
  it.each(['A1+0', 'A4+0', 'E8+0', 'G2+0', 'C3+0'])(
    '%s: ρ(w) = 1 exactly, no spurious planes',
    (name) => {
      const c = info(name).coxeter;
      expect(c.spectralRadius).toBe(1);
      c.planeAngles.forEach((a) => expect(a).toBeGreaterThan(0.1));
    },
  );
});
