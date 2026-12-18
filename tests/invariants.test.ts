import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing, simpleConjugate } from '../src/engine/algebra/algebra';
import { coxeterMatrix, coxeterOrder } from '../src/engine/algebra/coxeter';
import { finiteData } from '../src/engine/algebra/finite';
import { positiveRoots } from '../src/engine/roots/enumerate';
import { coxeterProjection } from '../src/engine/roots/projection';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;

group('Coxeter projections', () => {
  // w acts on the plane as a rotation by its angle φ (the sign depends on the frame).
  it.each(['A4', 'B3', 'D5', 'E6', 'F4', 'G2', 'E8', 'A3+1', 'E8+1', 'G2+2', 'C3+1', 'E7+0'])(
    '%s: P(wβ) is P(β) turned by the angle of the plane',
    (name) => {
      const alg = buildAlgebra(spec(name));
      const w = coxeterMatrix(alg.cartan, coxeterOrder(alg.cartan).order);
      const angles = engine.describe(spec(name)).coxeter.planeAngles;
      const set = positiveRoots(alg.cartan, alg.orbits, { depth: 6, maxRoots: 1e5 });
      angles.forEach((phi, k) => {
        const P = coxeterProjection(alg, k);
        const at = (c: number[]) => P.map((row) => row.reduce((s, x, i) => s + x * c[i], 0));
        const turns = new Set<number>();
        for (let v = 0; v < set.count; v++) {
          const c = Array.from(set.coords.subarray(v * alg.size, (v + 1) * alg.size));
          const [x, y] = at(c);
          const [u, t] = at(w.map((row) => row.reduce((s, a, j) => s + a * c[j], 0)));
          const scale = Math.hypot(x, y);
          // A whole w-orbit can lie in the complement of the plane: it projects to the centre.
          if (scale < 1e-9) {
            continue;
          }
          for (const sign of [1, -1]) {
            const [cs, sn] = [Math.cos(sign * phi), Math.sin(sign * phi)];
            if (
              Math.hypot(u - (cs * x - sn * y), t - (sn * x + cs * y)) <=
              1e-9 * Math.max(1, scale)
            )
              turns.add(sign);
          }
        }
        // One consistent direction of rotation for every root.
        expect([...turns].length).toBe(1);
      });
    },
  );
});

group('Poincaré ball', () => {
  it.each(['G2+1', 'A1+2', 'C2+1', 'E8+1', 'A3+2'])(
    '%s: every circle is the mirror of a real root',
    (name) => {
      const alg = buildAlgebra(spec(name));
      const group = engine.subgroups(spec(name), 4)[0];
      const G = group.roots.map((a) => group.roots.map((b) => pairing(alg.gram, a, b)));
      const cartan = G.map((row, i) => row.map((g) => (2 * g) / G[i][i]));
      const sub = positiveRoots(cartan, group.orbits, { depth: 10, maxRoots: 1e5 });
      const scene = engine.ballScene(spec(name), group.roots, { depth: 10, minAngle: 0 });
      expect(scene.count).toBe(sub.count);
      for (let v = 0; v < sub.count; v++) {
        // The root Σ c_j β_j of g^{+n}.
        const beta = alg.gram.map((_, i) =>
          group.roots.reduce((s, r, j) => s + sub.coords[4 * v + j] * r[i], 0),
        );
        const simple = simpleConjugate(alg.cartan, beta);
        expect(pairing(alg.gram, beta, beta)).toBe(alg.gram[simple][simple]);
        expect(alg.orbits[simple]).toBe(sub.orbit[v]);
      }
    },
  );
});

it.each([
  ['A', 5],
  ['B', 4],
  ['C', 4],
  ['D', 6],
  ['E', 6],
  ['E', 7],
  ['E', 8],
  ['F', 4],
  ['G', 2],
] as const)('%s%i: the marks are the highest root', (family, rank) => {
  const { cartan, marks } = finiteData(family, rank);
  const roots = positiveRoots(
    cartan,
    cartan.map(() => 0),
    { depth: Infinity, maxRoots: 1e6 },
  );
  const height = (v: number) =>
    roots.coords.subarray(v * rank, (v + 1) * rank).reduce((s, c) => s + c, 0);
  const top = [...Array(roots.count).keys()].reduce((a, b) => (height(b) > height(a) ? b : a));
  expect(Array.from(roots.coords.subarray(top * rank, (top + 1) * rank))).toEqual(marks);
});
