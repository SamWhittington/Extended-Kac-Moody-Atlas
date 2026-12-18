import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { form } from '../src/math/forms';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const unit = (n: number, i: number) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
const A1P1 = [0, 1, 2].map((i) => unit(3, i));

group('the exact reflection graph in the disk (Fig. 2a)', () => {
  // Paper, Fig. 2a: the orbit of α1 of A1+1 within depth 22 has 1894 roots; the graph is the
  // adjacency graph of their chambers, with squares and hexagons as its cells.
  it('A1+1, orbit of α1, depth 22: 1894 roots, every edge between adjacent chambers', () => {
    const g = engine.chamberGraph(spec('A1+1'), A1P1, { base: 0, depth: 22 });
    expect(g.count).toBe(1894);
    const alg = buildAlgebra(spec('A1+1'));
    let all = 0;
    // Every reflection edge between two roots of the orbit is drawn.
    const keys = new Map<string, number>();
    for (let v = 0; v < g.count; v++)
      keys.set(Array.from(g.coords.subarray(3 * v, 3 * v + 3)).join(), v);
    for (let v = 0; v < g.count; v++) {
      const c = Array.from(g.coords.subarray(3 * v, 3 * v + 3));
      for (let i = 0; i < 3; i++) {
        const k = alg.cartan[i].reduce((s, a, j) => s + a * c[j], 0);
        if (k === 0 || (k === 2 && c.join() === unit(3, i).join())) continue;
        const image = c.map((x, j) => (j === i ? x - k : x));
        if (keys.has(image.join())) all++;
      }
    }
    // Counted from both ends above; edges hold two indices each.
    expect(g.edges.length).toBe(all);
    expect(new Set(g.cells.m)).toEqual(new Set([2, 3]));
  });

  it('positions are distinct points of the hyperbolic plane, one per chamber', () => {
    const g = engine.chamberGraph(spec('A1+1'), A1P1, { base: 0, depth: 14 });
    const seen = new Set<string>();
    for (let v = 0; v < g.count; v++) {
      const p = Array.from(g.positions.subarray(3 * v, 3 * v + 3));
      // Single precision: relative to the size of the coordinates.
      expect(Math.abs(form([-1, 1, 1], p, p) + 1)).toBeLessThan(1e-6 * p[0] * p[0]);
      seen.add(p.map((x) => x.toFixed(5)).join());
    }
    expect(seen.size).toBe(g.count);
  });

  it('the tree gives each root its word: following it back reaches β', () => {
    const alg = buildAlgebra(spec('G2+1'));
    const sub = engine.subgroups(spec('G2+1'), 3)[0];
    const g = engine.chamberGraph(spec('G2+1'), sub.roots, { base: 1, depth: 10 });
    const at = (v: number) => Array.from(g.coords.subarray(v * g.size, (v + 1) * g.size));
    for (let v = 1; v < g.count; v++) {
      // The root is the reflection of its parent in the generator: s_β(γ) = γ − 2(γ, β)/(β, β) β.
      const [gamma, b] = [at(g.parent[v]), sub.roots[g.parentGen[v]]];
      const k = (2 * pairing(alg.gram, gamma, b)) / pairing(alg.gram, b, b);
      expect(at(v)).toEqual(gamma.map((x, i) => x - k * b[i]));
    }
    expect(at(0)).toEqual(sub.roots[1]);
  });
});

group('chambers with a hyperideal vertex', () => {
  it('outline the part of the chamber inside the disk, closed by an arc at infinity', () => {
    const name = 'C3+1';
    const far = engine.subgroups(spec(name), 3).find((g) => g.volume === 'infinite')!;
    const scene = engine.diskScene(spec(name), far.roots);
    const g = engine.chamberGraph(spec(name), far.roots, { base: 0, depth: 6 });
    expect(g.corners).toBeGreaterThan(3);
    const walls = [0, 1, 2].map((i) => Array.from(scene.covectors.subarray(3 * i, 3 * i + 3)));
    const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
    // The chamber of β itself (depth 0, identity): inside the walls and the closed disk.
    const ring = Array.from({ length: g.corners }, (_, k) =>
      Array.from(g.chambers.subarray(3 * k, 3 * k + 3)),
    );
    let onCircle = 0;
    for (const p of ring) {
      const q = form([-1, 1, 1], p, p) / (p[0] * p[0]);
      // Float32 coordinates: points on the circle are within rounding of it.
      expect(q).toBeLessThan(1e-6);
      if (Math.abs(q) < 1e-6) onCircle++;
      for (const c of walls) expect(dot(c, p) / p[0]).toBeGreaterThan(-1e-6);
    }
    expect(onCircle).toBeGreaterThan(3);
    // Every chamber's outline is the image of this one: same count, all inside the disk.
    for (let v = 0; v < g.count; v++) {
      for (let k = 0; k < g.corners; k++) {
        const p = Array.from(
          g.chambers.subarray(3 * (g.corners * v + k), 3 * (g.corners * v + k) + 3),
        );
        expect(form([-1, 1, 1], p, p) / (p[0] * p[0])).toBeLessThan(1e-6);
      }
    }
  });
});

group('sheets: free orbits of the affine Weyl group (Prop. 4, Fig. cells b)', () => {
  const g2 = buildAlgebra(spec('G2+1'));
  const affine = engine.subgroups(spec('G2+1'), 3).find((s) => s.sheet)!;

  it('the lowest free root of G2+1 is the paper’s β = 12α1 + 9α2 + 7α0 + 6α−1, of level 6', () => {
    expect(affine.roots).toEqual([unit(4, 0), unit(4, 1), unit(4, 2)]);
    expect(affine.sheet).toEqual([12, 9, 7, 6]);
    // (β, γ) over the positive roots γ of G2 (α1 short): −1, −1, −2, −3, −4, −5, none in 6Z.
    const gammas = [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
      [3, 2],
    ].map(([a, b]) => [a, b, 0, 0]);
    const values = gammas
      .map((gm) => pairing(g2.gram, affine.sheet!, gm) / g2.den)
      .sort((a, b) => a - b);
    expect(values).toEqual([-5, -4, -3, -2, -1, -1]);
  });

  it('its orbit is free and forms the tiling 4.6.12: one square, hexagon and dodecagon at each root', () => {
    const depth = 12;
    const graph = engine.chamberGraph(spec('G2+1'), affine.roots, {
      base: 0,
      root: affine.sheet!,
      depth,
    });
    const degree = new Uint8Array(graph.count);
    for (const v of graph.edges) degree[v]++;
    const cellsAt = Array.from({ length: graph.count }, () => [] as number[]);
    for (let k = 0; k < graph.cells.m.length; k++)
      for (let p = graph.cells.offsets[k]; p < graph.cells.offsets[k + 1]; p++)
        cellsAt[graph.cells.vertices[p]].push(graph.cells.m[k]);
    let interior = 0;
    for (let v = 0; v < graph.count; v++) {
      if (graph.depth[v] > depth - 6) continue; // away from the cut, every cell is complete
      interior++;
      expect(degree[v]).toBe(3);
      expect(cellsAt[v].sort()).toEqual([2, 3, 6]);
    }
    expect(interior).toBeGreaterThan(20);
  });

  it('the other rank-2 heads: hexagons for A2 (6.6.6), squares and octagons for B2, C2 (4.8.8)', () => {
    for (const [name, ms] of [
      ['A2+1', [3]],
      ['B2+1', [2, 4]],
      ['C2+1', [2, 4]],
    ] as const) {
      const g = engine.subgroups(spec(name), 3).find((s) => s.sheet)!;
      const graph = engine.chamberGraph(spec(name), g.roots, {
        base: 0,
        root: g.sheet!,
        depth: 10,
      });
      expect([...new Set(graph.cells.m)].sort()).toEqual(ms);
    }
  });
});
