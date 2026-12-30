import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Honeycomb, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { headOf, FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';
import { honeycombName } from '../src/ui/views/honeycomb/names';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;

/** The group of the algebra with the given symbol, and its scene. */
function find(name: string, symbol: string): { g: Subgroup; h: Honeycomb } {
  const g = engine.honeycombs(spec(name)).find((x) => coxeterSymbol(x.cartan) === symbol)!;
  expect(g, `${name} ${symbol}`).toBeDefined();
  return { g, h: engine.honeycomb(spec(name), g.roots) };
}

/** Vertices, edges and valence of the honeycomb with the given extended Schläfli symbol. */
function counts(name: string, symbol: string, schlafli: string) {
  const { g, h } = find(name, symbol);
  const u = h.uniform.find((x) => honeycombName(g.cartan, x.ring)?.split(', the ')[0] === schlafli);
  return [u?.vertices, u?.edgeCount, u?.valence];
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  Array.from(a).reduce((s, x, i) => s + x * b[i], 0);
const wall = (h: Honeycomb, i: number) => h.covectors.subarray(4 * i, 4 * i + 4);

group('the uniform polytopes on the 3-sphere (Coxeter, Regular Polytopes)', () => {
  it.each([
    ['A4', '[3, 3, 3]', '{3, 3, 3}', 5, 10, 4],
    ['A4', '[3, 3, 3]', 'r{3, 3, 3}', 10, 30, 6],
    ['A4', '[3, 3, 3]', '2t{3, 3, 3}', 30, 60, 4],
    ['A4', '[3, 3, 3]', 't₀₁₂₃{3, 3, 3}', 120, 240, 4],
    ['B4', '[3, 3, 4]', '{4, 3, 3}', 16, 32, 4],
    ['B4', '[3, 3, 4]', '{3, 3, 4}', 8, 24, 6],
    ['C4', '[3, 3, 4]', 'r{4, 3, 3}', 32, 96, 6],
    ['C4', '[3, 3, 4]', 'r{3, 3, 4}', 24, 96, 8],
    ['F4', '[3, 4, 3]', '{3, 4, 3}', 24, 96, 8],
    ['F4', '[3, 4, 3]', 'r{3, 4, 3}', 96, 288, 6],
    ['F4', '[3, 4, 3]', 't₀₁₂₃{3, 4, 3}', 1152, 2304, 4],
  ])('%s %s: %s has %i vertices and %i edges', (name, symbol, schlafli, V, E, valence) => {
    expect(counts(name, symbol, schlafli)).toEqual([V, E, valence]);
  });

  it('D4 with its branching node ringed is the 24-cell, and with an end the 16-cell', () => {
    const { g, h } = find('D4', '{2, 2, 2, 3, 3, 3}');
    const centre = g.coxeter.findIndex((row) => row.filter((m) => m === 3).length === 3);
    const of = (ring: number) => h.uniform.find((u) => u.ring === ring)!;
    expect([of(1 << centre).vertices, of(1 << centre).edgeCount]).toEqual([24, 96]);
    const end = (centre + 1) % 4;
    expect([of(1 << end).vertices, of(1 << end).edgeCount]).toEqual([8, 24]);
  });

  it('the edges of the regular ones subtend the angles of Coxeter’s Table I', () => {
    const angle = (name: string, symbol: string, schlafli: string) => {
      const { g, h } = find(name, symbol);
      const u = h.uniform.find((x) => honeycombName(g.cartan, x.ring)!.startsWith(schlafli))!;
      return 2 * Math.asin(u.edges[0].reach);
    };
    expect(angle('A4', '[3, 3, 3]', '{3, 3, 3}')).toBeCloseTo(Math.acos(-1 / 4), 10);
    expect(angle('B4', '[3, 3, 4]', '{4, 3, 3}')).toBeCloseTo(Math.PI / 3, 10);
    expect(angle('F4', '[3, 4, 3]', '{3, 4, 3}')).toBeCloseTo(Math.PI / 3, 10);
    expect(angle('B4', '[3, 3, 4]', '{3, 3, 4}')).toBeCloseTo(Math.PI / 2, 10);
  });
});

group('honeycombs of hyperbolic and Euclidean 3-space', () => {
  it('{6, 3, 3} of G2+1: four edges at a vertex, of length ln 2', () => {
    const { h } = find('G2+1', '[3, 3, 6]');
    const u = h.uniform[h.first];
    expect(u.valence).toBe(4);
    // Edges ℓ at a vertex make the tetrahedral angle, cos θ = −1/3, and a hexagon of them lies on
    // a horosphere, where chords 2 sinh(d/2) obey plane geometry: the short diagonal is √3 sides.
    const edge = 2 * Math.asinh(u.edges[0].reach);
    const diagonal = Math.acosh(Math.cosh(edge) ** 2 + Math.sinh(edge) ** 2 / 3);
    expect(Math.sinh(diagonal / 2) / Math.sinh(edge / 2)).toBeCloseTo(Math.sqrt(3), 10);
    expect(edge).toBeCloseTo(Math.LN2, 12);
  });

  it('the vertices of {3, 3, 6} and {4, 4, 4} are at infinity where the vertex figure is flat', () => {
    const { g, h } = find('G2+1', '[3, 3, 6]');
    const other = h.uniform.find((u) => honeycombName(g.cartan, u.ring)!.startsWith('{3, 3, 6}'))!;
    expect(other.place).toBe('ideal');
    expect(other.valence).toBeNull();
    const all = find('C2+1', '[4, 4, 4]').h.uniform;
    expect(all.filter((u) => u.place === 'ideal')).toHaveLength(2);
  });

  it('the cubic honeycomb has 6 edges at a vertex, that of tetrahedra and octahedra 12', () => {
    const cubic = find('C3+0', '[4, 3, 4]').h;
    expect([cubic.geometry, cubic.uniform[cubic.first].valence]).toEqual(['euclidean', 6]);
    // One end of B̂3's fork ringed: the alternated cubic honeycomb. Both: the rectified one, 8.
    const { g, h } = find('B3+0', '{2, 2, 2, 3, 3, 4}');
    const centre = g.coxeter.findIndex((row) => row.filter((m) => m > 2).length === 3);
    const fork = [0, 1, 2, 3].filter((i) => i !== centre && g.coxeter[i][centre] === 3);
    expect(h.uniform.find((u) => u.ring === 1 << fork[0])!.valence).toBe(12);
    expect(h.uniform.find((u) => u.ring === (1 << fork[0]) + (1 << fork[1]))!.valence).toBe(8);
    const end = [0, 1, 2, 3].find((i) => i !== centre && !fork.includes(i))!;
    expect(h.uniform.find((u) => u.ring === 1 << end)!.valence).toBe(6);
  });

  it('the whole Weyl group leads the list when it acts on 3-space', () => {
    for (const name of ['G2+1', 'A2+1', 'A1+2', 'F4', 'A3+0'])
      expect(engine.honeycombs(spec(name))[0].standard, name).toBe(true);
  });
});

it('a flat ride has a frame at right angles, and turns by half a turn exactly for F4', () => {
  const { ride } = engine.honeycomb(spec('F4+0'), engine.honeycombs(spec('F4+0'))[0].roots);
  const [right, up, forward] = [1, 2, 3].map((k) => ride.frame.slice(4 * k, 4 * k + 4));
  const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
  for (const [a, b] of [
    [right, up],
    [right, forward],
    [up, forward],
  ])
    expect(dot(a, b)).toBeCloseTo(0, 12);
  expect(Math.abs(ride.turn)).toBeCloseTo(Math.PI, 6);
});

group('the ride along the axis of the Coxeter element', () => {
  it('turns the 3-sphere by the exponents: angles 2π m₁/h and 2π m₂/h', () => {
    // Exponents 1, 2, 3, 4 (h = 5); 1, 3, 5, 7 (h = 8); 1, 5, 7, 11 (h = 12); 1, 3, 3, 5 (h = 6).
    const cases: [string, number, number][] = [
      ['A4', 5, 2],
      ['B4', 8, 3],
      ['F4', 12, 5],
      ['D4', 6, 3],
    ];
    for (const [name, h, m] of cases) {
      const g = engine.honeycombs(spec(name))[0];
      const { length, turn } = engine.honeycomb(spec(name), g.roots).ride;
      expect(length, name).toBeCloseTo((2 * Math.PI) / h, 9);
      expect(Math.abs(turn), name).toBeCloseTo((2 * Math.PI * m) / h, 9);
    }
  });

  it('has the length and turn of the axis drawn in the ball', () => {
    for (const name of ['G2+1', 'A2+1', 'C2+1', 'A1+2', 'E8+1']) {
      for (const g of engine.subgroups(spec(name), 4).slice(0, 6)) {
        const { ride } = engine.honeycomb(spec(name), g.roots);
        const axis = engine.coxeterAxis(spec(name), g.roots, { base: 0, steps: 1 });
        expect(ride.length).toBeCloseTo(Math.log(axis.lambda), 9);
        expect(Math.abs(ride.turn)).toBeCloseTo(axis.turn!, 7);
      }
    }
  });

  it('is a motion of the honeycomb: w moves the frame along and round itself', () => {
    for (const name of ['G2+1', 'C3+0', 'A3+0', 'F4', 'D4']) {
      const g = engine.honeycombs(spec(name))[0];
      const h = engine.honeycomb(spec(name), g.roots);
      const [at, right, up, forward] = [0, 1, 2, 3].map((k) =>
        h.ride.frame.slice(4 * k, 4 * k + 4),
      );
      const reflect = (x: number[], i: number) => {
        const c = 2 * dot(wall(h, i), x);
        return x.map((v, k) => v - c * h.vectors[4 * i + k]);
      };
      const w = (x: number[]) => [...h.ride.order].reverse().reduce(reflect, x);
      const κ = { hyperbolic: -1, euclidean: 0, spherical: 1 }[h.geometry];
      const [C, S] =
        κ < 0
          ? [Math.cosh(h.ride.length), Math.sinh(h.ride.length)]
          : κ > 0
            ? [Math.cos(h.ride.length), Math.sin(h.ride.length)]
            : [1, h.ride.length];
      w(at).forEach((v, k) => expect(v).toBeCloseTo(C * at[k] + S * forward[k], 8));
      w(right).forEach((v, k) =>
        expect(v).toBeCloseTo(Math.cos(h.ride.turn) * right[k] + Math.sin(h.ride.turn) * up[k], 8),
      );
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: honeycombs to enter', (_, s) => {
  const list = engine.honeycombs(s);
  const head = headOf(s).rank;
  const enough = s.ext === null ? head >= 4 : head + 1 + s.ext >= 4;
  expect(list.length > 0).toBe(enough);
  for (const g of list.filter((_, k) => k % 7 === 0)) {
    const h = engine.honeycomb(s, g.roots);
    expect(h.geometry).toBe(g.geometry);
    expect(h.first).toBeGreaterThanOrEqual(0);
    for (const u of h.uniform) {
      expect([...u.vertex, ...u.view.from, ...u.view.to].every(Number.isFinite)).toBe(true);
      // The vertex lies on the mirrors not ringed, and each edge passes through it.
      for (let i = 0; i < 4; i++)
        if (!(u.ring & (1 << i))) expect(dot(wall(h, i), u.vertex)).toBeCloseTo(0, 6);
      for (const e of u.edges) {
        expect(dot(e.frame.slice(0, 4), u.vertex)).toBeCloseTo(0, 6);
        expect(dot(e.frame.slice(4), u.vertex)).toBeCloseTo(0, 6);
        if (u.place === 'finite') expect(dot(wall(h, e.node), u.vertex)).toBeCloseTo(e.reach, 6);
      }
      // One looks from inside the chamber.
      for (let i = 0; i < 4; i++) expect(dot(wall(h, i), u.view.from)).toBeGreaterThan(0);
    }
  }
});
