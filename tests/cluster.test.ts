/**
 * The g-vector fan against what is known of cluster algebras: the number of clusters and of
 * cluster variables in finite type, denominators that are real roots, walls that lie on mirrors,
 * and cones that never overlap.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import type { AlgebraSpec, ClusterFan, Subgroup } from '../src/engine/api';
import { simpleConjugate } from '../src/engine/algebra/algebra';
import { fromHash, reducer } from '../src/ui/state';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const slices = (name: string) => engine.subgroups(spec(name), 3);
const fan = (name: string, group = 0, orientation = 0, maxCones = 4000) =>
  engine.clusterFan(spec(name), slices(name)[group].roots, { orientation, maxCones });

/** Orientations of a diagram without a directed cycle. */
const acyclic = (g: Subgroup) =>
  [0, 1, 2, 3, 4, 5, 6, 7].filter(
    (o) => !(g.cartan.every((row) => !row.includes(0)) && (o === 0b010 || o === 0b101)),
  );

const row = (a: ArrayLike<number>, v: number, k: number) =>
  [0, 1, 2].map((x) => a[9 * v + 3 * k + x]);
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a: number[], b: number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const area = (f: ClusterFan, v: number) => {
  const [a, b, c] = [0, 1, 2].map((k) => row(f.rays, v, k));
  return 2 * Math.atan2(Math.abs(dot(a, cross(b, c))), 1 + dot(a, b) + dot(b, c) + dot(c, a));
};
const covered = (f: ClusterFan) =>
  Array.from({ length: f.count }, (_, v) => area(f, v)).reduce((s, x) => s + x, 0) / (4 * Math.PI);

describe('finite types', () => {
  // Fomin and Zelevinsky: Π (e_i + h + 1)/(e_i + 1) clusters, on the positive roots and three more.
  it.each([
    ['A3', 14, 9],
    ['B3', 20, 12],
    ['C3', 20, 12],
  ])(
    '%s has %i clusters on %i variables, whatever the orientation',
    (name, clusters, variables) => {
      for (const o of acyclic(slices(name)[0])) {
        const f = fan(name, 0, o);
        expect(f.count).toBe(clusters);
        expect(f.complete).toBe(true);
        expect(covered(f)).toBeCloseTo(1, 5);
        for (const vectors of [f.gVectors, f.denominators]) {
          const distinct = new Set<string>();
          for (let v = 0; v < f.count; v++)
            for (let k = 0; k < 3; k++) distinct.add(row(vectors, v, k).join());
          expect(distinct.size).toBe(variables);
        }
      }
    },
  );
});

const CASES: [string, number][] = [
  ['A3', 0],
  ['B3', 0],
  ['C3', 0],
  ['A2+0', 0],
  ['G2+0', 0],
  ['D4(3)+0', 0],
  ['A1+1', 0],
  ['A1+1', 3],
  ['G2+1', 0],
  ['C2+2', 3],
  ['A1+3', 6],
];

describe.each(CASES)('%s, slice %i', (name, group) => {
  const g = slices(name)[group];
  const { cartan } = g;
  const dual = cartan.map((_, i) => cartan.map((r) => r[i]));

  it('denominators are real roots, and every wall is the mirror of one', () => {
    for (const o of acyclic(g)) {
      const f = fan(name, group, o, 700);
      for (let v = 0; v < f.count; v++) {
        const G = [0, 1, 2].map((k) => row(f.gVectors, v, k).map(BigInt));
        const minors = [0, 1, 2].map((k) => {
          const [a, b] = [G[(k + 1) % 3], G[(k + 2) % 3]];
          return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        });
        const det = G[0].reduce((s, x, i) => s + x * minors[0][i], 0n);
        expect(det === 1n || det === -1n).toBe(true);
        for (let k = 0; k < 3; k++) {
          // The functional Σ_i n_i ⟨·, α_i^∨⟩ that vanishes on the wall: a real coroot.
          const n = minors[k].map((x) => Number(x * det));
          expect(n.every((x) => x >= 0) || n.every((x) => x <= 0)).toBe(true);
          expect(() => simpleConjugate(dual, n)).not.toThrow();
          const d = row(f.denominators, v, k);
          const negativeSimple = d.join() === cartan.map((_, i) => (i === dn(d) ? -1 : 0)).join();
          expect(negativeSimple || d.every((x) => x >= 0), d.join()).toBe(true);
          expect(() => simpleConjugate(cartan, d)).not.toThrow();
        }
      }
    }
  });

  it('neighbours share two rays, and walls hold them', () => {
    const f = fan(name, group);
    for (let v = 0; v < f.count; v++) {
      const mine = [0, 1, 2].map((k) => row(f.gVectors, v, k).join());
      for (let k = 0; k < 3; k++) {
        const wall = row(f.walls, v, k);
        for (const j of [0, 1, 2]) {
          const height = dot(wall, row(f.rays, v, j));
          if (j === k) expect(height).toBeGreaterThan(-1e-6);
          else expect(Math.abs(height)).toBeLessThan(1e-5);
        }
        const u = f.neighbours[3 * v + k];
        if (u < 0) continue;
        expect([0, 1, 2].map((j) => f.neighbours[3 * u + j])).toContain(v);
        const theirs = [0, 1, 2].map((j) => row(f.gVectors, u, j).join());
        expect(mine.filter((ray) => !theirs.includes(ray))).toEqual([mine[k]]);
        expect(Math.abs(f.steps[u] - f.steps[v])).toBeLessThanOrEqual(1);
      }
    }
  });

  it('no direction lies in two cones', () => {
    const f = fan(name, group);
    let missed = 0;
    for (let s = 0; s < 500; s++) {
      const z = 1 - (2 * s + 1) / 500;
      const r = Math.sqrt(1 - z * z);
      const x = [r * Math.cos(2.4 * s + 0.3), r * Math.sin(2.4 * s + 0.3), z];
      let inside = 0;
      for (let v = 0; v < f.count; v++)
        if ([0, 1, 2].every((k) => dot(row(f.walls, v, k), x) > 1e-6)) inside++;
      expect(inside).toBeLessThanOrEqual(1);
      if (!inside) missed++;
    }
    // Finite and affine fans are dense in the sphere; the others leave an open part of it.
    if (g.geometry === 'hyperbolic') expect(missed).toBeGreaterThan(5);
    else expect(missed).toBeLessThanOrEqual(5);
  });
});

/** The node where d is −1, if any. */
const dn = (d: number[]) => d.indexOf(-1);

it('AE3: the exchange matrix of the first seed is the Cartan matrix with signs', () => {
  const g = slices('A1+1')[0];
  const f = fan('A1+1');
  const b = [0, 1, 2].map((i) => row(f.exchange, 0, i));
  b.forEach((r, i) =>
    r.forEach((x, j) => {
      expect(Math.abs(x)).toBe(i === j ? 0 : Math.abs(g.cartan[i][j]));
      expect(Math.sign(x)).toBe(-Math.sign(b[j][i]) + 0);
    }),
  );
  expect(f.coxeter).toHaveLength(3);
  expect(f.steps[0]).toBe(0);
});

it('refuses an orientation with a directed cycle', () => {
  const k = slices('A2+0').findIndex((g) => g.cartan.every((r) => !r.includes(0)));
  expect(() => fan('A2+0', k, 0b010)).toThrow(/cycle/);
});

it('a seed in a link is kept, and another algebra starts from its first', () => {
  const state = fromHash('#G2+1/cluster?seed=7&orientation=1&group=2');
  expect(state.cluster).toMatchObject({ seed: 7, orientation: 1, group: 2 });
  const next = reducer(state, { type: 'spec', spec: spec('F4+1') });
  expect(next.cluster).toMatchObject({ seed: 0, group: 0 });
});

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
// Some hundredths of a second on a laptop: flipping an arrow must feel immediate.
afterAll(() => expect(slowest).toBeLessThan(1000));
it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: a fan for each kind', (_, s) => {
  const seen = new Set<string>();
  for (const g of engine.subgroups(s, 3)) {
    const kind = `${g.geometry}/${g.volume}`;
    if (seen.has(kind)) continue;
    seen.add(kind);
    const started = performance.now();
    const f = engine.clusterFan(s, g.roots, { orientation: 0, maxCones: 12000 });
    slowest = Math.max(slowest, performance.now() - started);
    expect(f.complete, kind).toBe(g.geometry === 'spherical');
    expect(f.count, kind).toBeGreaterThanOrEqual(14);
    for (const a of [f.rays, f.walls, f.focus]) expect(a.every(Number.isFinite), kind).toBe(true);
    if (g.geometry !== 'hyperbolic') expect(covered(f), kind).toBeCloseTo(1, 2);
    else expect(covered(f), kind).toBeLessThan(0.999);
  }
});
