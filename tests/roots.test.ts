import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, RootQuery } from '../src/engine/api';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { parseSpec } from '../src/spec';
import { createEngine } from '../src/engine';
import { positiveRoots } from '../src/engine/roots/enumerate';
import { prune, withNegatives } from '../src/engine/roots/graph';
import { coxeterMatrix, coxeterOrder } from '../src/engine/algebra/coxeter';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const query = (q: Partial<RootQuery>): RootQuery => ({
  depth: 8,
  signed: false,
  prune: false,
  layout: 'coxeter',
  plane: 0,
  edges: 'reflections',
  ...q,
});

group('reflection graph', () => {
  it('edges join roots differing by a multiple of a simple root, of equal norm', () => {
    const a = buildAlgebra(spec('G2+1'));
    const set = positiveRoots(a.cartan, a.orbits, { depth: 10, maxRoots: 1e6 });
    for (let e = 0; e < set.edgeGen.length; e++) {
      const [u, v] = [set.edges[2 * e], set.edges[2 * e + 1]];
      const cu = set.coords.subarray(u * 4, u * 4 + 4);
      const cv = set.coords.subarray(v * 4, v * 4 + 4);
      const diff = [...cu].map((x, i) => x - cv[i]);
      expect(diff.filter((x, i) => x !== 0 && i !== set.edgeGen[e])).toEqual([]);
      expect(pairing(a.gram, cu, cu)).toBe(pairing(a.gram, cv, cv));
    }
  });

  it('signed root systems are closed under negation, with α_i — −α_i edges', () => {
    const a = buildAlgebra(spec('B3'));
    const set = withNegatives(
      positiveRoots(a.cartan, a.orbits, { depth: Infinity, maxRoots: 1e6 }),
    );
    expect(set.count).toBe(18);
    const E = set.edgeGen.length;
    expect(set.edges.length).toBe(2 * E);
    for (let i = 0; i < 3; i++)
      expect([set.edges[2 * (E - 3 + i)], set.edges[2 * (E - 3 + i) + 1]]).toEqual([i, i + 9]);
  });

  it('pruning keeps the simple roots and leaves no dangling vertices', () => {
    const a = buildAlgebra(spec('A1+1'));
    const set = prune(positiveRoots(a.cartan, a.orbits, { depth: 12, maxRoots: 1e6 }));
    const deg = new Int32Array(set.count);
    for (const v of set.edges) deg[v]++;
    for (let v = 0; v < set.count; v++) {
      if (set.depth[v] > 0) expect(deg[v] >= 2 || deg[v] === set.full[v]).toBe(true);
    }
    expect([...set.depth.subarray(0, 3)]).toEqual([0, 0, 0]);
  });
});

group('root scenes', () => {
  it('E8 in its Coxeter plane: 240 roots on 8 rings of 30', () => {
    const s = engine.rootScene(spec('E8'), query({ signed: true, edges: 'nearest' }));
    expect(s.count).toBe(240);
    expect(s.edges.length / 2).toBe(6720);
    const radii = new Map<string, number>();
    for (let v = 0; v < s.count; v++) {
      const r = Math.hypot(s.positions[3 * v], s.positions[3 * v + 1]).toFixed(4);
      radii.set(r, (radii.get(r) ?? 0) + 1);
    }
    expect([...radii.values()]).toEqual(Array(8).fill(30));
  });

  it('Coxeter orbits of a Lorentzian algebra lie on circles: |p(wβ)| = |p(β)| (Fig. 7)', () => {
    for (const name of ['E8+1', 'G2+1', 'D4+2', 'A4(2)+1']) {
      const a = buildAlgebra(spec(name));
      const w = coxeterMatrix(a.cartan, coxeterOrder(a.cartan).order);
      const s = engine.rootScene(spec(name), query({ depth: 14, edges: 'coxeter' }));
      const N = s.size;
      const at = new Map(
        Array.from({ length: s.count }, (_, v) => [s.coords.subarray(v * N, v * N + N).join(), v]),
      );
      const r = (v: number) => Math.hypot(s.positions[3 * v], s.positions[3 * v + 1]);
      let pairs = 0;
      for (let v = 0; v < s.count; v++) {
        const beta = s.coords.subarray(v * N, v * N + N);
        const image = w.map((row) => row.reduce((t, x, k) => t + x * beta[k], 0));
        const u = at.get(image.join());
        if (u === undefined) continue;
        pairs++;
        expect(Math.abs(r(u) - r(v))).toBeLessThan(1e-5 * Math.max(r(v), 1e-3));
      }
      expect(pairs).toBeGreaterThan(100);
      // So the circles are drawn instead of chords: every root on one, the largest of radius 1.
      expect(s.edges.length).toBe(0);
      expect(s.rings.at(-1)).toBeCloseTo(1, 5);
      for (let v = 0; v < s.count; v++)
        if (r(v) > 1e-6)
          expect(Math.min(...Array.from(s.rings, (x) => Math.abs(x - r(v))))).toBeLessThan(
            1e-5 * r(v),
          );
    }
    // Finite types keep their chords: the orbits of w close into regular polygons.
    const e8 = engine.rootScene(spec('E8'), query({ edges: 'coxeter', signed: true }));
    expect(e8.rings.length).toBe(0);
    expect(e8.edges.length).toBeGreaterThan(0);
  });

  it('A3 in 3D is the cuboctahedron: 12 roots at one distance', () => {
    const s = engine.rootScene(spec('A3'), query({ signed: true, layout: 'coxeter3d' }));
    const r = Array.from({ length: s.count }, (_, v) =>
      Math.hypot(...s.positions.subarray(3 * v, 3 * v + 3)),
    );
    r.forEach((x) => expect(x).toBeCloseTo(r[0], 9));
    expect(s.dims).toBe(3);
  });

  it('affine roots stack by level', () => {
    const s = engine.rootScene(spec('A2+0'), query({ layout: 'affine3d', depth: 6 }));
    // α_1 = (1,0,0) and α_1 + δ = (2,1,1) share their finite part: same point of the plane.
    const at = (c: number[]) =>
      [...Array(s.count).keys()].find((v) => c.every((x, i) => s.coords[3 * v + i] === x))!;
    const [u, v] = [at([1, 0, 0]), at([2, 1, 1])];
    expect(s.positions[3 * u]).toBeCloseTo(s.positions[3 * v], 6);
    expect(s.positions[3 * u + 2]).toBeCloseTo(s.positions[3 * v + 2], 6);
    expect(s.positions[3 * v + 1]).toBeGreaterThan(s.positions[3 * u + 1]);
  });

  it('the force layout makes edges shorter than typical distances', () => {
    const s = engine.rootScene(spec('G2+1'), query({ layout: 'force', depth: 9, prune: true }));
    const d = (u: number, v: number) =>
      Math.hypot(...[0, 1, 2].map((a) => s.positions[3 * u + a] - s.positions[3 * v + a]));
    let edge = 0;
    for (let e = 0; e < s.edges.length; e += 2) edge += d(s.edges[e], s.edges[e + 1]);
    edge /= s.edges.length / 2;
    let pair = 0;
    for (let k = 0; k < 500; k++) pair += d((k * 7919) % s.count, (k * 104729 + 1) % s.count);
    expect(edge).toBeLessThan(pair / 500 / 3);
  });

  it('rejects layouts the algebra does not have', () => {
    expect(() => engine.rootScene(spec('A1+1'), query({}))).toThrow(/rotation plane/);
  });

  it('nearest edges beyond finite type join roots differing by the norm of a short root', () => {
    for (const [name, layout] of [
      ['G2+1', 'coxeter'],
      ['E8+1', 'coxeter'],
      ['C3+1', 'coxeter'],
      ['A1+1', 'force2d'],
      ['G2+0', 'affine3d'],
    ] as const) {
      const a = buildAlgebra(spec(name));
      const s = engine.rootScene(spec(name), query({ layout, signed: true, edges: 'nearest' }));
      const N = s.size;
      const norm = (v: number[]) => pairing(a.gram, v, v);
      const short = Math.min(...a.gram.map((_, i) => a.gram[i][i]));
      const roots = new Set<string>();
      for (let v = 0; v < s.count; v++) roots.add(s.coords.subarray(v * N, v * N + N).join());
      expect(s.edges.length).toBeGreaterThan(0);
      for (let e = 0; e < s.edges.length; e += 2) {
        const [u, v] = [s.edges[e], s.edges[e + 1]];
        const diff = [...s.coords.subarray(u * N, u * N + N)].map(
          (x, i) => x - s.coords[v * N + i],
        );
        expect(norm(diff)).toBe(short);
      }
    }
  });

  it('nearest edges in a Coxeter plane beyond finite type weigh less the longer they are', () => {
    const s = engine.rootScene(
      spec('E8+1'),
      query({ depth: 14, signed: true, prune: true, edges: 'nearest' }),
    );
    const E = s.edges.length / 2;
    expect(s.edgeWeights.length).toBe(E);
    const length = (e: number) => {
      const [a, b] = [3 * s.edges[2 * e], 3 * s.edges[2 * e + 1]];
      return Math.hypot(s.positions[a] - s.positions[b], s.positions[a + 1] - s.positions[b + 1]);
    };
    const byLength = Array.from({ length: E }, (_, e) => e).sort((a, b) => length(a) - length(b));
    for (let k = 0; k < E; k++) {
      const w = s.edgeWeights[byLength[k]];
      expect(w).toBeGreaterThan(0);
      expect(w).toBeLessThanOrEqual(1);
      if (k) expect(w).toBeLessThanOrEqual(s.edgeWeights[byLength[k - 1]] + 1e-6);
    }
    // The shortest edges are drawn nearly in full, the longest hardly at all.
    expect(s.edgeWeights[byLength[0]]).toBeGreaterThan(0.9);
    expect(s.edgeWeights[byLength[E - 1]]).toBeLessThan(0.05);
    // Finite types, where a nearest pair differs by a root of the picture, and other edges and
    // layouts are drawn alike.
    for (const [name, q] of [
      ['E8', { signed: true, edges: 'nearest' }],
      ['E8+1', { edges: 'reflections' }],
      ['A1+1', { layout: 'force2d', edges: 'nearest' }],
    ] as const)
      expect(engine.rootScene(spec(name), query(q)).edgeWeights.length).toBe(0);
  });

  it('nearest edges keep the picture readable: the depth is held back when they crowd', () => {
    for (const name of ['A4+2', 'E8+10', 'G2+1']) {
      const s = engine.rootScene(spec(name), query({ depth: 60, signed: true, edges: 'nearest' }));
      expect(s.truncated).toBe(true);
      expect(s.edges.length / 2).toBeLessThanOrEqual(60_000);
    }
    // Finite types are drawn whole: the 4_21 polytope of E8.
    expect(engine.rootScene(spec('E8'), query({ signed: true, edges: 'nearest' })).truncated).toBe(
      false,
    );
  }, 30_000);
});

group('Fig. 2b: the reflection graph in the plane', () => {
  // The figure of the paper: C3+1 within depth 12, pruned, orbits of 144, 64 and 112 roots,
  // with squares (m = 2), hexagons (m = 3) and octagons (m = 4) as cells.
  it('C3+1 at depth 12 has orbits of 144, 64 and 112 roots and cells of three kinds', () => {
    const s = engine.rootScene(
      spec('C3+1'),
      query({ layout: 'force2d', depth: 12, prune: true, cells: true }),
    );
    expect(s.dims).toBe(2);
    const parent = Array.from({ length: s.count }, (_, v) => v);
    const find = (v: number): number => (parent[v] === v ? v : (parent[v] = find(parent[v])));
    for (let e = 0; e < s.edges.length; e += 2) parent[find(s.edges[e])] = find(s.edges[e + 1]);
    const sizes = new Map<number, number>();
    for (let v = 0; v < s.count; v++) sizes.set(find(v), (sizes.get(find(v)) ?? 0) + 1);
    expect([...sizes.values()].sort((a, b) => a - b)).toEqual([64, 112, 144]);
    expect(new Set(s.cells.m)).toEqual(new Set([2, 3, 4]));
    for (let v = 0; v < s.count; v++) expect(s.positions[3 * v + 2]).toBe(0);
  });

  it('every cell is a cycle of 2m reflection edges alternating between two generators', () => {
    const s = engine.rootScene(spec('G2+1'), query({ layout: 'force2d', depth: 10, cells: true }));
    const gen = new Map<string, number>();
    for (let e = 0; e < s.edgeGen.length; e++) {
      const [a, b] = [s.edges[2 * e], s.edges[2 * e + 1]];
      gen.set(`${Math.min(a, b)},${Math.max(a, b)}`, s.edgeGen[e]);
    }
    for (let k = 0; k < s.cells.m.length; k++) {
      const ring = Array.from(
        s.cells.vertices.subarray(s.cells.offsets[k], s.cells.offsets[k + 1]),
      );
      expect(ring.length).toBe(2 * s.cells.m[k]);
      const gens = ring.map((v, i) => {
        const u = ring[(i + 1) % ring.length];
        return gen.get(`${Math.min(u, v)},${Math.max(u, v)}`);
      });
      expect(gens.every((g) => g !== undefined)).toBe(true);
      expect(new Set(gens).size).toBe(2);
      gens.forEach((g, i) => expect(g).not.toBe(gens[(i + 1) % gens.length]));
    }
  });
});
