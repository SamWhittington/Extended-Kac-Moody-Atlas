import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing, simpleConjugate } from '../src/engine/algebra/algebra';
import { positiveRoots } from '../src/engine/roots/enumerate';
import { parseSpec } from '../src/spec';

const engine = createEngine();

group('Weyl orbits on real roots (Sect. 4.1)', () => {
  it.each([
    // Table 3: N(ĝ), the same for every n ≥ 0.
    ['A1', 2],
    ['A2', 1],
    ['A5', 1],
    ['D4', 1],
    ['D7', 1],
    ['E6', 1],
    ['E7', 1],
    ['E8', 1],
    ['B2', 3],
    ['C2', 3],
    ['B3', 2],
    ['B6', 2],
    ['C3', 3],
    ['C6', 3],
    ['F4', 2],
    ['G2', 2],
  ] as const)('%s: %i orbits at every level n = 0 … 6', (head, count) => {
    for (let n = 0; n <= 6; n++) {
      const orbits = engine.describe(parseSpec(`${head}+${n}`)!).orbits;
      expect(new Set(orbits).size).toBe(count);
    }
  });

  it.each(['A1', 'B2', 'C3', 'C4'])(
    '%s: the parity of the α_L^∨-coefficient of β^∨ separates the two orbits of long roots',
    (head) => {
      for (const n of [0, 1, 2, 3]) {
        const spec = parseSpec(`${head}+${n}`)!;
        const info = engine.describe(spec);
        const L = info.parity!;
        const alg = buildAlgebra(spec);
        const set = positiveRoots(alg.cartan, alg.orbits, { depth: 9, maxRoots: 4000 });
        const longNorm = 2 * alg.den;
        let [odd, even] = [0, 0];
        for (let v = 0; v < set.count; v++) {
          const beta = Array.from(set.coords.subarray(v * alg.size, (v + 1) * alg.size));
          const norm = pairing(alg.gram, beta, beta);
          if (norm !== longNorm) continue;
          // β^∨ = 2β/(β, β): its α_L^∨-coefficient is c_L (α_L, α_L)/(β, β).
          const coefficient = (beta[L] * alg.gram[L][L]) / norm;
          expect(Number.isInteger(coefficient)).toBe(true);
          const orbit = alg.orbits[simpleConjugate(alg.cartan, beta)];
          if (Math.abs(coefficient) % 2 === 1) {
            odd++;
            expect(orbit).toBe(alg.orbits[L]);
          } else {
            even++;
            expect(orbit).not.toBe(alg.orbits[L]);
          }
        }
        expect(odd).toBeGreaterThan(0);
        expect(even).toBeGreaterThan(0);
      }
    },
  );

  it('no parity where the long roots form one orbit, nor for finite g', () => {
    for (const name of ['A2+1', 'B3+1', 'D4+2', 'E8+1', 'F4+1', 'G2+1', 'A1', 'C3'])
      expect(engine.describe(parseSpec(name)!).parity).toBeNull();
  });
});
