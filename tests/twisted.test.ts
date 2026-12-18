import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { headOf, parseSpec, specName } from '../src/spec';

const engine = createEngine();
const alg = (name: string) => buildAlgebra(parseSpec(name)!);
const info = (name: string) => engine.describe(parseSpec(name)!);
const tower = (name: string) => engine.spectrum(parseSpec(name)!, { order: 'default', upTo: 6 });
const transpose = (m: number[][]) => m.map((row, i) => row.map((_, j) => m[j][i]));

/** The duals of the untwisted affine algebras (Sect. 9), with Kac's marks a_0, a_1, … */
const DUALS: [string, string, number[]][] = [
  ['A3(2)', 'B2', [1, 1, 1]],
  ['A5(2)', 'B3', [1, 1, 2, 1]],
  ['A9(2)', 'B5', [1, 1, 2, 2, 2, 1]],
  ['D3(2)', 'C2', [1, 1, 1]],
  ['D6(2)', 'C5', [1, 1, 1, 1, 1, 1]],
  ['E6(2)', 'F4', [1, 2, 3, 2, 1]],
  ['D4(3)', 'G2', [1, 2, 1]],
];
/** A_{2ℓ}^{(2)} and the untwisted tower with its spectra: A_1 for ℓ = 1, C_ℓ otherwise. */
const SELF_DUAL: [string, string][] = [
  ['A2(2)', 'A1'],
  ['A4(2)', 'C2'],
  ['A6(2)', 'C3'],
  ['A10(2)', 'C5'],
];

group('the twisted towers (Sect. 9)', () => {
  it('names round-trip, and only Kac’s twisted types exist', () => {
    for (const name of ['A2(2)+0', 'A5(2)+3', 'D4(3)+1', 'E6(2)+2', 'D3(2)+0'])
      expect(specName(parseSpec(name)!)).toBe(name);
    for (const name of ['A1(2)+0', 'A5(2)', 'B3(2)+1', 'D5(3)+0', 'E7(2)+0', 'A4(3)+0'])
      expect(parseSpec(name)).toBeNull();
  });

  it('the dual of an untwisted tower is its transpose, at every level', () => {
    for (const [twisted, untwisted] of DUALS)
      for (let n = 0; n <= 4; n++)
        expect(alg(`${twisted}+${n}`).cartan).toEqual(transpose(alg(`${untwisted}+${n}`).cartan));
  });

  it('δ with Kac’s marks is null, and the attachment node has mark 1', () => {
    const marks: [string, number[]][] = [
      ...DUALS.map(([t, , a]) => [t, a] as [string, number[]]),
      ['A2(2)', [2, 1]],
      ['A4(2)', [2, 2, 1]],
      ['A8(2)', [2, 2, 2, 2, 1]],
    ];
    for (const [name, a] of marks) {
      const g = alg(`${name}+0`);
      const delta = [...g.marks, 1];
      // The marks as a multiset, and δ orthogonal to every simple root.
      expect([...delta].sort()).toEqual([...a].sort());
      for (let i = 0; i < g.size; i++)
        expect(
          pairing(
            g.gram,
            delta,
            delta.map((_, k) => +(k === i)),
          ),
        ).toBe(0);
      expect(info(`${name}+0`).signature).toEqual([g.r, 0, 1]);
      expect(g.gram[g.r][g.r] / g.den).toBe(2);
    }
  });

  it('A_{2ℓ}^{(2)}: a path with products (2, 1, …, 1, 2), 4 for ℓ = 1, the tail at an end', () => {
    for (const [name] of SELF_DUAL) {
      const g = alg(`${name}+2`);
      const l = g.r;
      // Along the diagram α_ℓ … α_1, α_0, α_{-1}, α_{-2} (basis indices ℓ − 1 … 0, ℓ, ℓ + 1, ℓ + 2).
      const path = [...Array.from({ length: l }, (_, k) => l - 1 - k), l, l + 1, l + 2];
      const products = path.slice(1).map((v, k) => g.cartan[path[k]][v] * g.cartan[v][path[k]]);
      expect(products).toEqual(l === 1 ? [4, 1, 1] : [2, ...Array(l - 2).fill(1), 2, 1, 1]);
      const bonds = g.cartan.flat().filter((a, k) => a !== 0 && k % (g.size + 1) !== 0).length;
      expect(bonds / 2).toBe(g.size - 1);
    }
    expect(alg('A2(2)+0').cartan).toEqual([
      [2, -4],
      [-1, 2],
    ]);
  });

  it('A_{2ℓ}^{(2)} has three root lengths for ℓ ≥ 2, det A_n = −2n, and 2, 3, 3 orbits', () => {
    expect([...new Set(info('A2(2)+1').norms)].sort()).toEqual([0.5, 2]);
    for (const name of ['A4(2)+1', 'A6(2)+3'])
      expect([...new Set(info(name).norms)].sort()).toEqual([0.5, 1, 2]);
    for (const [name] of SELF_DUAL)
      for (let n = 1; n <= 6; n++)
        expect(info(`${name}+${n}`).lattice.cartanDeterminant).toBe(-2 * n);
    const orbits = (name: string) => new Set(info(name).orbits).size;
    expect(['A2(2)+1', 'A4(2)+1', 'A6(2)+1'].map(orbits)).toEqual([2, 3, 3]);
    expect(['A1+1', 'C2+1', 'C3+1'].map(orbits)).toEqual([2, 3, 3]);
  });

  it('every member has the Coxeter polynomial of its untwisted partner', () => {
    for (const [twisted, untwisted] of [...DUALS, ...SELF_DUAL]) {
      const [a, b] = [tower(`${twisted}+0`), tower(`${untwisted}+0`)];
      expect(a.members.map((m) => m.polynomial)).toEqual(b.members.map((m) => m.polynomial));
      expect(a.finite.polynomial).toEqual(b.finite.polynomial);
      expect(a.fused).toContain(untwisted);
    }
  });

  it('A_{2ℓ}^{(2)}: the leading factors of χ_1 and the limits of the paper', () => {
    const limits: [string, number[], (x: number) => number][] = [
      ['A2(2)', [1, -3, 1], (x) => x - 3],
      ['A4(2)', [1, -1, -2, -1, 1], (x) => x - 1 - Math.SQRT2],
      ['A6(2)', [1, -2, 1, -2, 1], (x) => x ** 3 - 2 * x ** 2 - 1],
    ];
    for (const [name, factor, vanishes] of limits) {
      const t = tower(`${name}+1`);
      expect(t.members[1].minimal).toEqual(factor);
      expect(vanishes(t.limit.value)).toBeCloseTo(0, 9);
    }
  });

  it('the census fuses each twisted tower with its partner', () => {
    expect(tower('C3+1').fused).toEqual(expect.arrayContaining(['D4(2)', 'A6(2)']));
    expect(tower('B3+1').fused).toContain('A5(2)');
    expect(tower('F4+1').fused).toContain('E6(2)');
    expect(tower('G2+1').fused).toContain('D4(3)');
    expect(tower('A1+1').fused).toContain('A2(2)');
  });

  it('the lattice splits over the head; parity, winding and blocks are untwisted only', () => {
    for (const name of ['A2(2)', 'A5(2)', 'A8(2)', 'D5(2)', 'E6(2)', 'D4(3)'])
      for (let n = 1; n <= 4; n++) {
        const i = info(`${name}+${n}`);
        expect(i.lattice.split).toBe(true);
        expect(i.parity).toBeNull();
        expect(i.winding).toBeNull();
      }
    expect(headOf(parseSpec('A5(2)+1')!)).toEqual({ family: 'C', rank: 3, ext: null });
    expect(headOf(parseSpec('A2(2)+1')!)).toEqual({ family: 'A', rank: 1, ext: null });
    expect(() => engine.blockTree(parseSpec('A2(2)+1')!, { depth: 6, prune: true })).toThrow();
  });

  it('duality does not preserve the lattice: E6(2)+1 and F4+1 have different discriminants', () => {
    // The transposed head has its root lengths inverted, so its Gram form is integral.
    expect(info('E6(2)+1').lattice.discriminant).not.toEqual(info('F4+1').lattice.discriminant);
  });
});
