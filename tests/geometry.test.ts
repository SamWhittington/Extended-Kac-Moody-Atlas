import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, DiskScene } from '../src/engine/api';
import { parseSpec } from '../src/spec';
import { createEngine } from '../src/engine';
import { apply, form, mul, transvection } from '../src/math/forms';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const unit = (n: number, i: number) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));

group('transvections', () => {
  it.each([
    [
      [-1, 1, 1],
      [Math.cosh(1), Math.sinh(1), 0],
      [Math.cosh(2), 0, Math.sinh(2)],
    ],
    [
      [1, 1, 1],
      [1, 0, 0],
      [0.6, 0.8, 0],
    ],
  ])('η = %j: an isometry taking a to b', (eta, a, b) => {
    const T = transvection(eta, a, b);
    apply(T, a).forEach((x, i) => expect(x).toBeCloseTo(b[i], 12));
    const E = eta.map((e, i) => eta.map((_, j) => (i === j ? e : 0)));
    const TtET = mul(
      mul(
        T[0].map((_, j) => T.map((r) => r[j])),
        E,
      ),
      T,
    );
    TtET.forEach((row, i) => row.forEach((x, j) => expect(x).toBeCloseTo(E[i][j], 12)));
  });
});

/** Walls of a disk scene: ⟨cov_i, vec_j⟩ = −cos(π/m_ij), and the origin lies inside. */
/** Walls with cosines −√(a_ij a_ji)/2 (−cos π/m, −1 if parallel, −cosh d if apart), from the Cartan matrix or m. */
function checkWalls(s: DiskScene, cartan?: number[][]) {
  const cov = (i: number) => Array.from(s.covectors.subarray(3 * i, 3 * i + 3));
  const vec = (i: number) => Array.from(s.vectors.subarray(3 * i, 3 * i + 3));
  const cosine = (i: number, j: number) => {
    if (cartan) return -Math.sqrt(cartan[i][j] * cartan[j][i]) / 2;
    const m = s.m[3 - i - j];
    return m === 0 ? -1 : -Math.cos(Math.PI / m);
  };
  for (let i = 0; i < 3; i++) {
    expect(form([1, 1, 1], cov(i), vec(i))).toBeCloseTo(1, 9);
    expect(cov(i)[0]).toBeGreaterThan(0); // the origin (1, 0, 0) is inside
    for (let j = 0; j < i; j++)
      expect(form([1, 1, 1], cov(i), vec(j))).toBeCloseTo(cosine(i, j), 9);
  }
}

group('disk scenes', () => {
  it('A1+1 is the (2,3,∞) triangle group', () => {
    const s = engine.diskScene(
      spec('A1+1'),
      [0, 1, 2].map((i) => unit(3, i)),
    );
    expect(s.geometry).toBe('hyperbolic');
    expect([...s.m].sort()).toEqual([0, 2, 3]);
    expect(s.orbits).toEqual([0, 1, 1]);
    checkWalls(s);
  });

  it('affine G2 is the Euclidean (2,3,6) group', () => {
    const s = engine.diskScene(
      spec('G2+0'),
      [0, 1, 2].map((i) => unit(3, i)),
    );
    expect(s.geometry).toBe('euclidean');
    expect([...s.m].sort()).toEqual([2, 3, 6]);
    checkWalls(s);
  });

  it('A1 x A1^(1) is the Euclidean strip (2,2,∞)', () => {
    const s = engine.diskScene(spec('A1+2'), [unit(4, 0), unit(4, 1), unit(4, 3)]);
    expect(s.geometry).toBe('euclidean');
    checkWalls(s);
  });

  it('B3 is the spherical (2,3,4) group', () => {
    const s = engine.diskScene(
      spec('B3'),
      [0, 1, 2].map((i) => unit(3, i)),
    );
    expect(s.geometry).toBe('spherical');
    expect([...s.m].sort()).toEqual([2, 3, 4]);
    checkWalls(s);
  });

  it('rejects roots that do not bound a chamber', () => {
    expect(() =>
      engine.diskScene(spec('A2'), [
        [1, 0],
        [0, 1],
        [1, 1],
      ]),
    ).toThrow();
  });
});

group('subgroups', () => {
  const types = (name: string, size: 3 | 4) =>
    engine.subgroups(spec(name), size).map((g) => `${g.geometry} ${g.coxeter.flat().join('')}`);

  it.each(['A1+1', 'C3+1', 'E8+1', 'G2+3'])('%s contains a (2,3,∞) triangle group', (name) => {
    const found = engine.subgroups(spec(name), 3).some((g) => {
      const m = [g.coxeter[0][1], g.coxeter[0][2], g.coxeter[1][2]].sort().join();
      return g.geometry === 'hyperbolic' && m === '0,2,3';
    });
    expect(found).toBe(true);
  });

  it('the G2 tower contains the compact (2,6,6) triangle group', () => {
    const found = engine.subgroups(spec('G2+1'), 3).some((g) => {
      const m = [g.coxeter[0][1], g.coxeter[0][2], g.coxeter[1][2]].sort().join();
      return m === '2,6,6' && g.volume === 'compact';
    });
    expect(found).toBe(true);
  });

  it('every generator set is a valid triangle: disk scenes build for all of them', () => {
    for (const name of ['G2+1', 'B3+1', 'A2+1', 'E6', 'C2+0']) {
      for (const g of engine.subgroups(spec(name), 3))
        checkWalls(engine.diskScene(spec(name), g.roots), g.cartan);
    }
  });

  it('A1+2 is a hyperbolic tetrahedral group of infinite volume', () => {
    const first = engine.subgroups(spec('A1+2'), 4)[0];
    expect(first.standard).toBe(true);
    expect(first.volume).toBe('infinite');
  });

  it('finite and affine algebras have no hyperbolic tetrahedra', () => {
    expect(types('E8', 4)).toEqual([]);
    expect(types('E8+0', 4)).toEqual([]);
  });
});

group('ball scenes', () => {
  it('stops at the last depth whose roots have coefficients that fit', () => {
    const { roots: four } = engine.subgroups(spec('A1+2'), 4)[16];
    const at = (depth: number) => engine.ballScene(spec('A1+2'), four, { depth, minAngle: 0.012 });
    const { depthReached, circles } = at(14);
    expect(depthReached).toBe(13);
    expect(circles).toEqual(at(13).circles);
  });

  it('G2+1: mirrors are circles on the unit sphere, generators included', () => {
    const roots = [0, 1, 2, 3].map((i) => unit(4, i));
    const s = engine.ballScene(spec('G2+1'), roots, { depth: 12, minAngle: 0 });
    expect(s.count).toBeGreaterThan(100);
    for (let k = 0; k < s.count; k++) {
      const [x, y, z, r] = s.circles.subarray(4 * k, 4 * k + 4);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
      expect(r).toBeGreaterThan(0);
      expect(r).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
    }
  });
});
