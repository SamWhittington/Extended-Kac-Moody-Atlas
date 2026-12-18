import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { buildAlgebra } from '../src/engine/algebra/algebra';
import { invariantFactors } from '../src/engine/algebra/lattice';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const info = (name: string) => engine.describe(parseSpec(name)!);
const HEADS = ['A1', 'A2', 'A5', 'B2', 'B4', 'C3', 'C5', 'D4', 'D6', 'E6', 'E7', 'E8', 'F4', 'G2'];

/** Gram of g (long roots of norm 2) beside the Cartan matrix of A_{n−1}. */
function blockDiagonal(head: string, n: number): number[][] {
  const g = buildAlgebra(parseSpec(head)!);
  const size = g.size + n - 1;
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => {
      if (i < g.size && j < g.size) return g.gram[i][j] / g.den;
      if (i < g.size || j < g.size) return 0;
      return i === j ? 2 : Math.abs(i - j) === 1 ? -1 : 0;
    }),
  );
}

group('the root lattice (Sect. 3)', () => {
  it('L_n ≅ Q(g) ⊕ Π¹·¹ ⊕ A_{n−1}, checked in the basis of the splitting, for every head and n', () => {
    for (const head of HEADS)
      for (let n = 1; n <= 10; n++) expect(info(`${head}+${n}`).lattice.split).toBe(true);
    expect(info('E8').lattice.split).toBeNull();
    expect(info('E8+0').lattice.split).toBeNull();
  });

  it('det A(g⁺ⁿ) = −n det A(g)', () => {
    for (const head of HEADS) {
      for (let n = 1; n <= 10; n++) {
        const l = info(`${head}+${n}`).lattice;
        expect(l.cartanDeterminant).toBe(-n * l.finiteCartanDeterminant);
      }
    }
    // |det A(g)| is the index of the root lattice in the weight lattice.
    expect(info('E8').lattice.cartanDeterminant).toBe(1);
    expect(info('A4').lattice.cartanDeterminant).toBe(5);
    expect(info('D5').lattice.cartanDeterminant).toBe(4);
    expect(info('E6').lattice.cartanDeterminant).toBe(3);
  });

  it('the discriminant group is D(Q(g)) ⊕ Z/n for the integral types A, B, D and E', () => {
    for (const head of ['A1', 'A2', 'A5', 'B2', 'B4', 'D4', 'D6', 'E6', 'E7', 'E8']) {
      for (let n = 1; n <= 8; n++) {
        const l = info(`${head}+${n}`).lattice;
        expect(l.discriminant).toEqual(invariantFactors(blockDiagonal(head, n)));
      }
    }
    for (const head of ['C3', 'F4', 'G2'])
      expect(info(`${head}+2`).lattice.discriminant).toBeNull();
  });

  it('known values: E10 is unimodular, E11 has Z/2, Q(D4) has (Z/2)², Q(A_r) has Z/(r + 1)', () => {
    expect(info('E8+1').lattice.discriminant).toEqual([]);
    expect(info('E8+2').lattice.discriminant).toEqual([2]);
    expect(info('E8+6').lattice.discriminant).toEqual([6]);
    expect(info('D4').lattice.discriminant).toEqual([2, 2]);
    for (let r = 1; r <= 8; r++)
      expect(info(`A${r}`).lattice.discriminant).toEqual(r === 0 ? [] : [r + 1]);
    // D(Q(A3)) ⊕ Z/2 at n = 2: invariant factors 2 | 4.
    expect(info('A3+2').lattice.discriminant).toEqual([2, 4]);
  });
});
