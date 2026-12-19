import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { makePool, realisedTypes } from '../src/engine/geometry/slices';
import { positiveRoots } from '../src/engine/roots/enumerate';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;

/** a_ij a_ji of each pair, sorted: the shape of a triangle (which matrix up to transposition). */
const products = (g: Subgroup) =>
  [
    [0, 1],
    [0, 2],
    [1, 2],
  ]
    .map(([i, j]) => g.cartan[i][j] * g.cartan[j][i])
    .sort((a, b) => a - b)
    .join();

/** The five hyperbolic triangles of A_1^{+1}, written by Cartan products: (2,3,∞) … (∞,∞,∞). */
const PERMS3 = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

const MODULAR_FAMILY = ['0,1,4', '0,4,4', '1,1,4', '1,4,4', '4,4,4'];

group('slices (Sect. 8 of the paper)', () => {
  it.each([
    ['G2+4', 3, 30, 93],
    ['A1+4', 4, 41, 2881],
  ] as const)(
    '%s: the mirrors within depth %i realise the paper’s count of rank-4 Lorentzian types',
    (name, depth, mirrors, types) => {
      const alg = buildAlgebra(spec(name));
      const set = positiveRoots(alg.cartan, alg.orbits, { depth, maxRoots: 1e5 });
      const roots = Array.from({ length: set.count }, (_, v) =>
        Array.from(set.coords.subarray(v * alg.size, (v + 1) * alg.size)),
      );
      expect(roots.length).toBe(mirrors);
      expect(realisedTypes(makePool(alg, roots), 4).size).toBe(types);
    },
  );

  it.each([
    'A1+1',
    'A2+1',
    'A4+2',
    'D4+1',
    'D5+2',
    'E6+1',
    'E7+1',
    'E8+1',
    'E8+2',
    'E8+3',
    'B3+1',
    'C3+2',
    'F4+1',
    'G2+1',
  ])('%s contains all five hyperbolic triangles of the modular slice A1+1', (name) => {
    const found = new Set(engine.subgroups(spec(name), 3).map(products));
    for (const t of MODULAR_FAMILY) expect(found).toContain(t);
  });

  it('simply-laced members have exactly these five hyperbolic types with meeting mirrors', () => {
    for (const name of ['E8+1', 'D4+1', 'A3+2']) {
      const meeting = engine
        .subgroups(spec(name), 3)
        .filter((g) => g.geometry === 'hyperbolic' && g.volume !== 'infinite');
      expect(meeting.map(products).sort()).toEqual(MODULAR_FAMILY);
    }
  });

  it('mirrors that never meet: a Cartan product above 4, a slice of infinite area', () => {
    const far = engine.subgroups(spec('E8+1'), 3).filter((g) => g.volume === 'infinite');
    expect(far.length).toBeGreaterThan(0);
    for (const g of far) {
      expect(g.geometry).toBe('hyperbolic');
      expect(
        products(g)
          .split(',')
          .some((p) => Number(p) > 4),
      ).toBe(true);
    }
  });

  it('every subgroup is a slice: signed roots with non-positive inner products, connected', () => {
    for (const name of ['E8+1', 'G2+2', 'C3+1', 'A1+3', 'B4+0', 'F4']) {
      const alg = buildAlgebra(spec(name));
      for (const size of [3, 4] as const) {
        for (const g of engine.subgroups(spec(name), size)) {
          const G = g.roots.map((a) => g.roots.map((b) => pairing(alg.gram, a, b)));
          G.forEach((row, i) =>
            row.forEach((x, j) => {
              if (i !== j) expect(x).toBeLessThanOrEqual(0);
              expect(g.cartan[i][j]).toBe((2 * x) / G[i][i]);
            }),
          );
        }
      }
    }
  });

  it.each([
    // Sect. 8.1: (2,6,6) and (2,6,∞) of G2+1 (α1 short), and the E10 slice from Coxeter orbits.
    [
      'G2+1',
      [
        [1, 0, 0, 0],
        [0, 1, 0, 0],
        [3, 3, 3, 1],
      ],
      [
        [2, -3, -3],
        [-1, 2, 0],
        [-1, 0, 2],
      ],
    ],
    [
      'G2+1',
      [
        [2, 1, 1, 0],
        [0, 1, 0, 0],
        [3, 1, 1, 1],
      ],
      null,
    ],
    [
      'E8+1',
      [
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [-1, 0, -1, -1, -1, -1, -1, -1, -1, -1],
        [-4, -5, -6, -9, -7, -5, -4, -3, -2, -1],
      ],
      [
        [2, -1, -2],
        [-1, 2, 0],
        [-2, 0, 2],
      ],
    ],
  ] as const)('%s: the paper’s slice %j is listed by type', (name, roots, cartan) => {
    const alg = buildAlgebra(spec(name));
    const G = roots.map((a) => roots.map((b) => pairing(alg.gram, a, b)));
    const A = G.map((row, i) => row.map((x) => (2 * x) / G[i][i]));
    if (cartan) expect(A).toEqual(cartan);
    const same = (B: number[][]) =>
      PERMS3.some((p) => p.every((x, i) => p.every((y, j) => B[x][y] === A[i][j])));
    expect(engine.subgroups(spec(name), 3).some((g) => same(g.cartan))).toBe(true);
  });

  it.each([
    // Sect. 8.2: the four members of rank 4, their chambers' dihedral labels and volumes.
    ['A1+2', '2,2,2,3,3,∞', 'infinite'],
    ['A2+1', '2,2,3,3,3,3', 'cusped'],
    ['B2+1', '2,2,2,3,4,4', 'cusped'],
    ['G2+1', '2,2,2,3,3,6', 'cusped'],
  ] as const)('%s: the chamber is {%s}, of %s volume', (name, labels, volume) => {
    const chamber = engine.subgroups(spec(name), 4).find((g) => g.standard)!;
    const m = chamber.coxeter.flatMap((row, i) => row.filter((_, j) => j > i));
    const order = (x: number) => (x === 0 ? Infinity : x);
    expect(
      m
        .sort((a, b) => order(a) - order(b))
        .map((x) => (x ? x : '∞'))
        .join(),
    ).toBe(labels);
    expect(chamber.volume).toBe(volume);
  });

  it('is fast enough to run on every change of algebra', () => {
    // Shared CI runners are several times slower than a laptop, so the budget is set locally.
    const budget = import.meta.env.CI ? 2000 : 400;
    for (const name of ['E8+3', 'C4+3', 'G2+4']) {
      for (const size of [3, 4] as const) {
        const t = performance.now();
        engine.subgroups(spec(name), size);
        expect(performance.now() - t).toBeLessThan(budget);
      }
    }
  });
});
