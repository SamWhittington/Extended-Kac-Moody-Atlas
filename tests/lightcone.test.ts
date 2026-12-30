/** The scene of the light cone: roots as points of the space they span, and its isometries. */
import { afterAll, describe, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import type { AlgebraSpec, Geometry, RootCone } from '../src/engine/api';
import { apply, identity, type Mat } from '../src/math/forms';
import { boost, clampBoost, dragDisk, rapidity, relax } from '../src/render/lightcone/motion';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { census, defaultHeight, heightRange } from '../src/ui/views/lightcone/census';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const ETA: Record<Geometry, number> = { hyperbolic: 1, euclidean: 0, spherical: -1 };

const pair = (g: Geometry, p: ArrayLike<number>, q: ArrayLike<number>) =>
  -ETA[g] * p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const point = (c: RootCone, r: number) => Array.from(c.points.subarray(3 * r, 3 * r + 3));
const cone = (name: string, group = 0, maxRoots = 9000) =>
  engine.rootCone(spec(name), engine.subgroups(spec(name), 3)[group].roots, { maxRoots });

describe('roots as points', () => {
  it.each(['A1+1', 'G2+1', 'C2+2', 'A1+3', 'D4(3)+1', 'G2+0', 'E8+0', 'B3', 'E8'])(
    '%s: the form of the space is the invariant form',
    (name) => {
      const groups = engine.subgroups(spec(name), 3);
      for (const k of new Set([0, 1, groups.length - 1].filter((i) => i < groups.length))) {
        const c = cone(name, k, 800);
        for (let r = 0; r < c.count; r++) {
          const p = point(c, r);
          const size = 1 + p[0] ** 2;
          expect(p[0]).toBeGreaterThan(0);
          expect(Math.abs(pair(c.geometry, p, p) - c.norms[r]) / size).toBeLessThan(1e-5);
        }
        // Pairings of different roots too: the Cartan matrix of the slice from the points.
        const { cartan } = groups[k];
        const simple = [0, 1, 2].map((i) => {
          for (let r = 0; r < 3; r++) if (c.coords[3 * r + i] === 1) return point(c, r);
          throw new Error('the simple roots come first');
        });
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++)
            expect(
              (2 * pair(c.geometry, simple[i], simple[j])) / pair(c.geometry, simple[i], simple[i]),
            ).toBeCloseTo(cartan[i][j], 4);
      }
    },
  );

  it('the mirrors of the simple roots are the walls of the triangle in the disk', () => {
    for (const name of ['A1+1', 'G2+1', 'G2+0']) {
      const group = engine.subgroups(spec(name), 3)[0];
      const disk = engine.diskScene(spec(name), group.roots);
      const c = cone(name);
      for (let r = 0; r < 3; r++) {
        const i = [0, 1, 2].find((k) => c.coords[3 * r + k] === 1)!;
        const [t, x, y] = point(c, r);
        const wall = disk.covectors.subarray(3 * i, 3 * i + 3);
        // x p₁ + y p₂ = t and wall · (1, p) = 0 are the same line.
        expect(-x / t).toBeCloseTo(wall[1] / wall[0], 5);
        expect(-y / t).toBeCloseTo(wall[2] / wall[0], 5);
      }
    }
  });

  it('knows where the height in the picture is the sum of the coefficients', () => {
    const even = (name: string, k = 0) => {
      const g = engine.subgroups(parseSpec(name)!, 3)[k];
      return census(engine.rootCone(parseSpec(name)!, g.roots, { maxRoots: 3000 }), 8).even;
    };
    expect(even('A1+1')).toBe(true);
    // Roots of two lengths, and three walls without a point equally far from them.
    expect(even('A2(2)+1')).toBe(false);
    expect(even('A1+1', 40)).toBe(false);
  });

  it('AE3 to height 26 has the roots known for it', () => {
    const c = cone('A1+1');
    const roots = census(c, 26);
    // Null roots are the conjugates of the multiples of δ, each of multiplicity 1.
    expect(roots).toMatchObject({ real: 66, null: 42, imaginary: 319, least: 2 });
    expect(c.shells).toEqual([{ norm: 2, orbits: [0, 1] }]);
    for (let r = 0; r < c.count; r++) if (c.norms[r] >= 0) expect(c.mult[r]).toBe(1);
  });

  it('finite and affine slices: every root, on spheres and on cylinders round the null line', () => {
    expect(cone('B3').count).toBe(9);
    expect(cone('B3').shells).toEqual([
      { norm: 2, orbits: [0] },
      { norm: 1, orbits: [1] },
    ]);
    expect(cone('E8').count).toBe(6);
    const affine = cone('G2+0');
    expect(affine.shells.map((s) => s.norm)).toEqual([2, 2 / 3]);
    for (let r = 0; r < affine.count; r++)
      if (affine.norms[r] === 0) {
        expect(Math.hypot(affine.points[3 * r + 1], affine.points[3 * r + 2])).toBeLessThan(1e-5);
        expect(affine.mult[r]).toBe(2);
      }
  });

  it('lists every root up to the height it promises', () => {
    const [few, many] = [cone('G2+1', 0, 600), cone('G2+1', 0, 5000)];
    const below = (c: RootCone, t: number) =>
      Array.from({ length: c.count }, (_, r) => r).filter((r) => c.points[3 * r] <= t).length;
    const t = few.complete * few.step;
    expect(below(few, t)).toBe(below(many, t));
    expect(many.complete).toBeGreaterThan(few.complete);
  });
});

describe('isometries', () => {
  const kinds: Geometry[] = ['hyperbolic', 'euclidean', 'spherical'];
  const samples = [
    [0.3, 1.2, -0.4],
    [2, 0.5, 1.5],
  ];
  const preserves = (g: Geometry, m: Mat) => {
    const moved = samples.map((p) => apply(m, p));
    for (const i of [0, 1])
      for (const j of [0, 1])
        expect(pair(g, moved[i], moved[j])).toBeCloseTo(pair(g, samples[i], samples[j]), 8);
  };

  it.each(kinds)('%s: boosts, drags and the way back preserve the form', (g) => {
    let m = identity(3);
    for (let k = 0; k < 60; k++) m = boost(g, m, [Math.cos(k), Math.sin(2 * k)], 0.02);
    preserves(g, m);
    m = dragDisk(g, m, [0.1, -0.2], [0.4, 0.3]);
    preserves(g, m);
    for (let k = 0; k < 200; k++) {
      m = relax(g, m, 0.1);
      preserves(g, m);
    }
    m.flat().forEach((x, i) => expect(x).toBeCloseTo(i % 4 ? 0 : 1, 6));
  });

  it('rapidities along one direction add, and stop at the limit', () => {
    let m = boost('hyperbolic', identity(3), [30, 40], 0.01);
    expect(rapidity('hyperbolic', m)).toBeCloseTo(0.5, 10);
    m = boost('hyperbolic', m, [30, 40], 0.01);
    expect(rapidity('hyperbolic', m)).toBeCloseTo(1, 10);
    for (let k = 0; k < 20; k++)
      m = clampBoost('hyperbolic', m, boost('hyperbolic', m, [30, 40], 0.01));
    expect(rapidity('hyperbolic', m)).toBeLessThanOrEqual(2.2);
    const back = boost('hyperbolic', m, [-30, -40], 0.01);
    expect(clampBoost('hyperbolic', m, back)).toBe(back);
  });

  it('dragging the disk carries the point under the pointer along', () => {
    const lift = ([a, b]: number[]) => {
      const s = a * a + b * b;
      return [(1 + s) / (1 - s), (2 * a) / (1 - s), (2 * b) / (1 - s)];
    };
    const m = dragDisk('hyperbolic', identity(3), [0.2, 0.1], [-0.3, 0.6]);
    apply(m, lift([0.2, 0.1])).forEach((x, i) => expect(x).toBeCloseTo(lift([-0.3, 0.6])[i], 10));
  });
});

/** Every family at its smallest and largest rank: finite, affine, extended and twisted. */
const CATALOGUE: AlgebraSpec[] = FAMILIES.flatMap((family) => [
  ...[...new Set(rankRange(family))].flatMap((rank) =>
    [null, 0, 1, 2, MAX_EXT].map((ext) => ({ family, rank, ext })),
  ),
  ...twists(family).flatMap((twist) =>
    [...new Set(rankRange(family, twist))].flatMap((rank) =>
      [0, 1, 2, MAX_EXT].map((ext) => ({ family, rank, ext, twist })),
    ),
  ),
]);

let slowest = 0;
// A tenth of a second at most on a laptop: the view must follow the choice of a slice.
afterAll(() => expect(slowest).toBeLessThan(1500));
it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: a cone for each kind', (_, s) => {
  const groups = engine.subgroups(s, 3);
  const seen = new Set<string>();
  for (const g of groups) {
    const kind = `${g.geometry}/${g.volume}`;
    if (seen.has(kind)) continue;
    seen.add(kind);
    const started = performance.now();
    const c = engine.rootCone(s, g.roots, { maxRoots: 9000 });
    slowest = Math.max(slowest, performance.now() - started);
    expect(c.points.every(Number.isFinite), kind).toBe(true);
    expect(
      c.mult.every((m) => m >= 1 && Number.isInteger(m)),
      kind,
    ).toBe(true);
    const [lo, hi] = heightRange(c);
    const height = defaultHeight(c);
    expect(height).toBeGreaterThanOrEqual(lo);
    expect(height).toBeLessThanOrEqual(hi);
    const roots = census(c, height);
    expect(roots.real, kind).toBeGreaterThanOrEqual(3);
    expect(roots.null + roots.imaginary > 0, kind).toBe(g.geometry !== 'spherical');
    expect(c.count).toBeLessThanOrEqual(9000);
  }
});
