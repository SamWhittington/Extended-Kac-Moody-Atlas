import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, CoxeterAxis } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing, simpleConjugate } from '../src/engine/algebra/algebra';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const simple = (n: number) =>
  Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0)));
const vec = (a: Float64Array, k: number, d: number) => Array.from(a.subarray(k * d, (k + 1) * d));
const lorentz = (x: number[], y: number[]) =>
  -x[0] * y[0] + x.slice(1).reduce((s, v, i) => s + v * y[i + 1], 0);

/** The Coxeter element as a function, rebuilt from the mirrors of the generators (k = 0 row is β only). */
function check(axis: CoxeterAxis, d: number) {
  const [plus, minus] = [vec(axis.ends, 0, d), vec(axis.ends, 1, d)];
  expect(Math.abs(lorentz(plus, plus))).toBeLessThan(1e-9);
  expect(Math.abs(lorentz(minus, minus))).toBeLessThan(1e-9);
  expect(plus[0]).toBeGreaterThan(0);
  expect(minus[0]).toBeGreaterThan(0);
  expect(axis.lambda).toBeGreaterThan(1);
}

group('the axis of the Coxeter element (Sect. 6.5)', () => {
  it('is found for every slice of AE3, however far its Coxeter element stretches', () => {
    const slices = engine.subgroups(spec('A1+1'), 3).filter((g) => g.geometry === 'hyperbolic');
    for (const g of slices) {
      const axis = engine.coxeterAxis(spec('A1+1'), g.roots, { base: 0, steps: 1 });
      check(axis, 3);
      // The eigenvalues are λ, 1/λ and −1, and the trace of w is a whole number.
      const sum = axis.lambda + 1 / axis.lambda;
      expect(sum).toBeCloseTo(Math.round(sum), 7);
    }
  });

  it.each([
    ['A1+1', 3],
    ['A1+2', 4],
    ['A2+1', 4],
    ['B2+1', 4],
    ['G2+1', 4],
  ] as const)(
    '%s: for the whole Weyl group λ is the spectral radius of its Coxeter element',
    (name, n) => {
      const axis = engine.coxeterAxis(spec(name), simple(n), { base: 0, steps: 4 });
      const info = engine.describe(spec(name));
      expect(axis.order).toEqual(info.coxeter.order);
      expect(axis.lambda).toBeCloseTo(info.coxeter.spectralRadius, 9);
      check(axis, n);
    },
  );

  it('G2+1: λ = 1.722083806 (Table 5), and A1+1: λ = φ²', () => {
    expect(engine.coxeterAxis(spec('G2+1'), simple(4), { base: 0, steps: 1 }).lambda).toBeCloseTo(
      1.722083806,
      9,
    );
    const phi = (1 + Math.sqrt(5)) / 2;
    expect(engine.coxeterAxis(spec('A1+1'), simple(3), { base: 0, steps: 1 }).lambda).toBeCloseTo(
      phi * phi,
      12,
    );
  });

  it.each(['A1+1', 'E8+1', 'G2+1', 'C3+2'])(
    '%s: the mirrors of w^k β cross the axis at points d(x, w^j x) = j log λ apart',
    (name) => {
      for (const g of engine
        .subgroups(spec(name), 3)
        .filter((s) => s.geometry === 'hyperbolic')
        .slice(0, 8)) {
        for (let base = 0; base < 3; base++) {
          const axis = engine.coxeterAxis(spec(name), g.roots, { base, steps: 4 });
          check(axis, 3);
          const points = Array.from(axis.k, (_, i) => vec(axis.crossings, i, 3));
          if (Number.isNaN(points[0][0])) continue; // this mirror misses the axis, and so do its images
          expect(points.every((p) => !Number.isNaN(p[0]))).toBe(true);
          // Each point lies on its own mirror and on the hyperboloid.
          points.forEach((p, i) => {
            const c = vec(axis.mirrors, i, 3);
            expect(
              Math.abs(c.reduce((s, x, k) => s + x * p[k], 0)) / Math.hypot(...p),
            ).toBeLessThan(1e-9);
            expect(Math.abs(lorentz(p, p) + 1) / (p[0] * p[0])).toBeLessThan(1e-12);
          });
          for (let i = 0; i < points.length; i++) {
            for (let j = i + 1; j < points.length; j++) {
              const steps = axis.k[j] - axis.k[i];
              const cosh = (axis.lambda ** steps + axis.lambda ** -steps) / 2;
              // Far along the axis the coordinates are large and their products cancel: the
              // error is relative to |x_i| |x_j|, not to cosh.
              const scale = Math.hypot(...points[i]) * Math.hypot(...points[j]);
              expect(Math.abs(-lorentz(points[i], points[j]) - cosh) / scale).toBeLessThan(1e-13);
            }
          }
        }
      }
    },
  );

  it('the Coxeter orbit consists of real roots of the algebra, of the length of β', () => {
    const alg = buildAlgebra(spec('E8+1'));
    const g = engine.subgroups(spec('E8+1'), 3)[0];
    const axis = engine.coxeterAxis(spec('E8+1'), g.roots, { base: 1, steps: 5 });
    const norm = pairing(alg.gram, g.roots[1], g.roots[1]);
    for (let i = 0; i < axis.k.length; i++) {
      const r = Array.from(axis.coords.subarray(i * alg.size, (i + 1) * alg.size));
      expect(pairing(alg.gram, r, r)).toBe(norm);
      expect(() => simpleConjugate(alg.cartan, r)).not.toThrow();
    }
    expect(Array.from(axis.k)).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
  });

  it('three reflections make a glide reflection; four a screw motion with e^{±iθ} on the polynomial', () => {
    const tri = engine.coxeterAxis(spec('A1+1'), simple(3), { base: 0, steps: 0 });
    expect(tri.turn).toBeNull();
    for (const name of ['A1+2', 'G2+1', 'A2+1', 'B2+1']) {
      const axis = engine.coxeterAxis(spec(name), simple(4), { base: 0, steps: 0 });
      const poly = engine.describe(spec(name)).coxeter.polynomial;
      // det(t − w) vanishes at e^{iθ}.
      const [re, im] = poly.reduce(
        ([a, b], c) => [
          a * Math.cos(axis.turn!) - b * Math.sin(axis.turn!) + c,
          a * Math.sin(axis.turn!) + b * Math.cos(axis.turn!),
        ],
        [0, 0],
      );
      expect(Math.hypot(re, im)).toBeLessThan(1e-9);
    }
  });

  it('Fig. 2a: four consecutive points of the Coxeter orbit of α1 lie in the orbit graph of depth 22', () => {
    const graph = engine.chamberGraph(spec('A1+1'), simple(3), { base: 0, depth: 22 });
    const axis = engine.coxeterAxis(spec('A1+1'), simple(3), { base: 0, steps: 8 });
    const inGraph = new Set(
      Array.from({ length: graph.count }, (_, v) => graph.coords.subarray(3 * v, 3 * v + 3).join()),
    );
    const present = Array.from(axis.k).filter((_, i) =>
      inGraph.has(axis.coords.subarray(3 * i, 3 * i + 3).join()),
    );
    // w^k α1 for k ≥ 0 are positive roots; four of them are within reflection distance 22.
    expect(present.filter((k) => k >= 0).slice(0, 4)).toEqual([0, 1, 2, 3]);
  });

  it('refuses groups that are not hyperbolic', () => {
    const affine = engine.subgroups(spec('A2+0'), 3)[0];
    expect(() => engine.coxeterAxis(spec('A2+0'), affine.roots, { base: 0, steps: 1 })).toThrow(
      RangeError,
    );
  });
});
