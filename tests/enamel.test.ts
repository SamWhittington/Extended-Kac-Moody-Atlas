import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Enamel, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { apply, form, mul, type Vec } from '../src/math/forms';
import { boost, Sphere } from '../src/render/enamel/sphere';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';
import { limitText } from '../src/ui/views/enamel/text';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const ETA = [-1, 1, 1, 1];

/** The groups that the view lists: of three roots, and those of four of infinite volume. */
function listOf(s: AlgebraSpec): Pick<Subgroup, 'roots' | 'cartan'>[] {
  const three = engine.subgroups(s, 3);
  const four = s.ext ? engine.subgroups(s, 4).filter((g) => g.volume === 'infinite') : [];
  const { cartan } = engine.describe(s);
  const whole = { roots: cartan.map((r, i) => r.map((_, j) => (i === j ? 1 : 0))), cartan };
  return three.length ? [...four, ...three] : [whole];
}

function find(name: string, symbol?: string): { d: Enamel; s: Sphere; normals: Vec[] } {
  const list = listOf(spec(name));
  const g = symbol ? list.find((x) => coxeterSymbol(x.cartan) === symbol)! : list[0];
  expect(g, `${name} ${symbol}`).toBeDefined();
  const d = engine.enamel(spec(name), g.roots);
  const normals = Array.from({ length: d.count }, (_, i) =>
    Array.from(d.vectors.subarray(4 * i, 4 * i + 4)),
  );
  return { d, s: new Sphere(d), normals };
}

/** Points spread evenly over the sphere. */
const spread = (n: number): Vec[] =>
  Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * i + 1) / n;
    const r = Math.sqrt(1 - z * z);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return [r * Math.cos(angle), r * Math.sin(angle), z];
  });

const reflect = (n: Vec, x: Vec) => {
  const k = 2 * form(ETA, n, x);
  return x.map((v, a) => v - k * n[a]);
};

group('panels of finite groups', () => {
  it.each([
    ['A1', undefined, 2, 1],
    ['A2', undefined, 6, 3],
    ['B2', undefined, 8, 4],
    ['G2', undefined, 12, 6],
    ['A3', '(2, 3, 3)', 24, 6],
    ['B3', '(2, 3, 4)', 48, 9],
    ['E8', '(2, 3, 3)', 24, 6],
  ])('%s: as many as the group has elements', (name, symbol, order, longest) => {
    const { d, s } = find(name, symbol);
    expect([d.limit, d.order, d.longest]).toEqual(['empty', order, longest]);
    // Count them on the sphere, each by the element that takes it to the first.
    const seen = new Map<string, number>();
    for (const u of spread(20_000)) {
      const panel = s.find(s.start, u, 1e-6)!;
      const at = apply(s.start, [1, 0, 0, 0]);
      const image = [0.3, 0.5, 0.7].map((c, i) => c + 0.01 * i);
      let x = [at[0], ...image];
      for (const i of [...panel.word].reverse())
        x = reflect(Array.from(d.vectors.subarray(4 * i, 4 * i + 4)), x);
      const key = x.map((c) => Math.round(c * 1e6) + 0).join();
      seen.set(key, Math.max(seen.get(key) ?? 0, panel.word.length));
    }
    expect(seen.size).toBe(order);
    expect(Math.max(...seen.values())).toBe(longest);
  });
});

group('limit sets', () => {
  it('an affine group has one limit point, fixed by all its mirrors', () => {
    for (const name of ['A1+0', 'A2+0', 'C2+0', 'G2+0', 'A2(2)+0', 'D4(3)+0']) {
      const { d, normals } = find(name);
      expect(d.limit, name).toBe('point');
      for (const n of normals) expect(form(ETA, n, [1, 0, 0, 1])).toBeCloseTo(0, 12);
      // Every orbit runs there.
      let x: Vec = [1, 0.6, 0, -0.8];
      for (let k = 0; k < 6000; k++) x = reflect(normals[k % normals.length], x);
      expect(x[3] / x[0]).toBeGreaterThan(0.999);
    }
  });

  it('three roots of a Lorentzian algebra: all limit points lie on one circle', () => {
    for (const [name, symbol, kind] of [
      ['A1+1', '(2, 3, ∞)', 'circle'],
      ['G2+1', '(2, 6, 6)', 'circle'],
      ['G2+1', '(2, 3, ‖1.32)', 'dust'],
    ] as const) {
      const { d, normals } = find(name, symbol);
      expect(d.limit).toBe(kind);
      const axis = d.home.slice(12, 16);
      for (const n of normals) expect(form(ETA, n, axis)).toBeCloseTo(0, 9);
      // The dive ends on the circle, at a point that w fixes.
      const f = d.dive!.frame;
      const end = [0, 1, 2, 3].map((a) => f[a] + f[12 + a]);
      expect(form(ETA, end, end)).toBeCloseTo(0, 9);
      expect(form(ETA, end, axis)).toBeCloseTo(0, 9);
    }
  });

  it('[3, 3, ∞] of E10 leaves the Apollonian gasket: Descartes’ theorem', () => {
    const { d, normals } = find('E8+1', '[3, 3, ∞]');
    expect(d.parts).toHaveLength(1);
    expect(d.parts[0].disc!.tiled).toBe(true);
    // The discs as unit spacelike vectors, listed as the orbit of the one of the chamber.
    const disc = d.parts[0].disc!.inside.map((c, a) => ETA[a] * c);
    expect(form(ETA, disc, disc)).toBeCloseTo(1, 10);
    const orbit = [disc];
    const keys = new Set([disc.map((c) => c.toFixed(5)).join()]);
    for (const v of orbit) {
      if (orbit.length > 1500) break;
      for (const n of normals) {
        const w = reflect(n, v);
        const key = w.map((c) => (c + 0).toFixed(5)).join();
        if (keys.has(key)) continue;
        keys.add(key);
        orbit.push(w);
      }
    }
    // No two overlap: the products are −1 for discs that touch and less for others.
    for (const v of orbit.slice(0, 60))
      for (const w of orbit) if (v !== w) expect(form(ETA, v, w)).toBeLessThan(-1 + 1e-6);
    // Four that touch each other, and Descartes: 2 Σ κ² = (Σ κ)², for the curvatures κ = v₀ − v₃.
    const touch = (v: Vec, w: Vec) => Math.abs(form(ETA, v, w) + 1) < 1e-6;
    const four = [orbit[0]];
    for (const v of orbit) if (four.length < 4 && four.every((w) => touch(v, w))) four.push(v);
    expect(four).toHaveLength(4);
    const κ = four.map((v) => v[0] - v[3]);
    const sum = κ.reduce((s, k) => s + k, 0);
    expect(2 * κ.reduce((s, k) => s + k * k, 0)).toBeCloseTo(sum * sum, 6);
  });
});

group('moving over the sphere', () => {
  it('a step of w in the gasket is Coxeter’s: φ + √φ times larger, turned by arccos(−1/φ)', () => {
    // Loxodromic sequences of tangent spheres (1968): the ratio of the sizes of successive circles.
    const { length, turn } = find('E8+1', '[3, 3, ∞]').d.dive!;
    const φ = (1 + Math.sqrt(5)) / 2;
    expect(Math.exp(length)).toBeCloseTo(φ + Math.sqrt(φ), 9);
    expect(Math.cos(turn)).toBeCloseTo(-1 / φ, 9);
  });

  it('the picture is the same after a step of the dive', () => {
    for (const [name, symbol] of [
      ['E8+1', '[3, 3, ∞]'],
      ['G2+1', '[3, 6, ∞]'],
      ['A1+1', '(2, 3, ∞)'],
    ]) {
      const { s } = find(name, symbol);
      const [from, to] = [s.fold(s.onAxis(0, 1)), s.fold(s.onAxis(1, 1))];
      from.flat().forEach((x, i) => expect(to.flat()[i], name).toBeCloseTo(x, 6));
    }
  });

  it('a panel keeps its size and place when the group brings the picture back', () => {
    const { s } = find('E8+1', '{2, 2, 2, 3, 3, ∞}');
    let free = s.start;
    for (let k = 0; k < 8; k++) free = mul(free, boost([0.3, 0.2 - 0.05 * k, 0.4]));
    const folded = s.fold(free);
    for (const u of spread(60)) {
      const [a, b] = [s.find(free, u, 1e-5), s.find(folded, u, 1e-5)];
      expect(b?.part).toBe(a?.part);
    }
    const start = s.fold(s.start);
    expect(s.astray(start)).toBe(false);
  });

  it('there is an end to zooming into a panel, and none at a limit point', () => {
    const { s } = find('E8+1', '[3, 3, ∞]');
    const along = (u: Vec) => {
      let pose = s.start;
      for (let k = 0; k < 60; k++) pose = s.fold(mul(pose, boost(u.map((c) => 0.25 * c))));
      return pose;
    };
    const inPanel = spread(40).find((u) => (s.find(s.start, u, 0.02)?.word.length ?? 99) < 4)!;
    expect(s.astray(along(inPanel))).toBe(true);
    let pose = s.onAxis(0, 1);
    for (let k = 0; k < 200; k++) {
      pose = s.fold(mul(pose, boost([0, 0, 0.2])));
      expect(s.astray(pose)).toBe(false);
    }
  });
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

const KINDS = { finite: ['empty'], affine: ['point', 'empty'], lorentzian: null };

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: a jewel to turn', (_, s) => {
  const list = listOf(s);
  const { kind } = engine.describe(s);
  for (const g of list.filter((_, k) => k < 3 || k % 6 === 0 || k === list.length - 1)) {
    const d = engine.enamel(s, g.roots);
    expect(d.count).toBe(g.roots.length);
    const numbers = [
      ...d.walls,
      ...d.vectors,
      ...d.centre,
      ...d.home,
      ...d.parts.flatMap(({ round }) => round.flat()),
      ...(d.dive?.frame ?? []),
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    expect(d.inradius).toBeGreaterThan(0.01);
    expect(d.crown).toBeGreaterThan(0);
    expect(d.parts.length).toBeGreaterThan(0);
    if (KINDS[kind]) expect(KINDS[kind]).toContain(d.limit);
    // The mirrors have the angles of the roots, and the middle is on their positive side.
    const sphere = new Sphere(d);
    for (let i = 0; i < d.count; i++) {
      const n = Array.from(d.vectors.subarray(4 * i, 4 * i + 4));
      expect(form(ETA, n, d.centre)).toBeGreaterThan(0);
      for (let j = 0; j < d.count; j++) {
        const m = Array.from(d.vectors.subarray(4 * j, 4 * j + 4));
        const p = i === j ? 4 : g.cartan[i][j] * g.cartan[j][i];
        expect(form(ETA, n, m)).toBeCloseTo(((i === j ? 1 : -1) * Math.sqrt(p)) / 2, 8);
      }
    }
    // The picture is a place of hyperbolic space with three directions.
    const columns = [0, 1, 2, 3].map((k) => sphere.start.map((row) => row[k]));
    columns.forEach((a, i) =>
      columns.forEach((b, j) => expect(form(ETA, a, b)).toBeCloseTo(i === j ? ETA[i] : 0, 8)),
    );
    // Some panels are large enough to be seen, and all have a colour.
    const panels = spread(300).map((u) => sphere.find(sphere.start, u, 0.003));
    expect(panels.filter(Boolean).length).toBeGreaterThan(20);
    expect(limitText(g.cartan, d, null)).not.toMatch(/undefined|NaN/);
  }
});
