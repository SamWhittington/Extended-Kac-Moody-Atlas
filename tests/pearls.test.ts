import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Pearls, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { lobachevsky } from '../src/engine/geometry/cuspVolume';
import { scales } from '../src/engine/geometry/pearls';
import { apply, form, type Vec } from '../src/math/forms';
import { breathAt, cornerOf, meetLayer, placeOf, sizeAt } from '../src/render/pearls/setting';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';
import { cuspNames, DENSEST, describe, nullRoot } from '../src/ui/views/pearls/text';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const ETA = [-1, 1, 1, 1];

/** The group of the algebra with the given symbol, and its pearls. */
function find(name: string, symbol: string): { g: Subgroup; p: Pearls } {
  const g = engine.cuspGroups(spec(name)).find((x) => coxeterSymbol(x.cartan) === symbol)!;
  expect(g, `${name} ${symbol}`).toBeDefined();
  return { g, p: engine.pearls(spec(name), g.roots) };
}
/** The null vector of a pearl. */
const vector = (p: Pearls, i: number): Vec => Array.from(p.orbit.balls.subarray(5 * i, 5 * i + 4));
const times = (a: Vec, b: Vec) => -form(ETA, a, b);

group('volumes of the chambers', () => {
  it('Lobachevsky’s function: Λ(π/4) is half of Catalan’s constant, 3Λ(π/3) the ideal simplex', () => {
    expect(lobachevsky(Math.PI / 4)).toBeCloseTo(0.915965594177219 / 2, 13);
    expect(3 * lobachevsky(Math.PI / 3)).toBeCloseTo(1.014941606409653, 13);
    // Λ(2θ) = 2Λ(θ) + 2Λ(θ + π/2).
    for (const t of [0.1, 0.7, 1.3])
      expect(2 * lobachevsky(t) + 2 * lobachevsky(t + Math.PI / 2)).toBeCloseTo(
        lobachevsky(2 * t),
        12,
      );
  });

  it.each([
    // Johnson, Kellerhals, Ratcliffe and Tschantz, The size of a hyperbolic Coxeter simplex (1999).
    ['G2+1', '[3, 3, 6]', 0.0422892336],
    ['C2+1', '[3, 4, 4]', 0.0763304662],
    ['A2+1', '{2, 2, 3, 3, 3, 3}', 0.0845784672],
    ['C2+1', '{2, 2, 2, 3, 4, 4}', 0.1526609324],
    ['G2+1', '[3, 6, 3]', 0.1691569344],
    ['G2+1', '{2, 2, 2, 3, 3, 6}', 0.211446168],
    ['C2+1', '[4, 4, 4]', 0.2289913985],
    ['G2+1', '[6, 3, 6]', 0.2537354016],
    ['C2+1', '[(3, 3, 4, 4)]', 0.3053218647],
    ['A2+1', '{2, 3, 3, 3, 3, 3}', 0.422892336],
    ['C2+1', '{2, 2, 2, 4, 4, 4}', 0.4579827971],
    ['G2+1', '{2, 2, 3, 3, 3, 6}', 0.5074708032],
    ['A2+1', '{3, 3, 3, 3, 3, 3}', 1.0149416064],
  ])('%s, %s: %f', (name, symbol, volume) => {
    expect(find(name, symbol).p.volume).toBeCloseTo(volume, 9);
  });
});

group('densities', () => {
  it('horoballs fill 85.33% of space at the most, as those of [3, 3, 6] do (Böröczky)', () => {
    // 1/density = 1 + 1/2² − 1/4² − 1/5² + 1/7² + 1/8² − …
    let sum = 0;
    for (let k = 0; k < 200_000; k++)
      sum += (k % 2 ? -1 : 1) * ((3 * k + 1) ** -2 + (3 * k + 2) ** -2);
    expect(find('G2+1', '[3, 3, 6]').p.density).toBeCloseTo(1 / sum, 9);
    expect(DENSEST.packing).toBeCloseTo(1 / sum, 7);
    // Six horoballs at the vertices of the regular ideal octahedron, of volume 8Λ(π/4).
    expect(find('C2+1', '[3, 4, 4]').p.density).toBeCloseTo(3 / (8 * lobachevsky(Math.PI / 4)), 9);
    let met = 0;
    for (const name of ['G2+1', 'A2+1', 'C2+1', 'F4+1', 'E8+1', 'A2(2)+2'])
      for (const g of engine.cuspGroups(spec(name)).filter((x) => x.volume === 'cusped')) {
        const { density } = engine.pearls(spec(name), g.roots);
        expect(density, `${name} ${coxeterSymbol(g.cartan)}`).toBeLessThan(1 / sum + 1e-9);
        expect(density).toBeGreaterThan(0.5);
        met++;
      }
    expect(met).toBeGreaterThan(20);
  });

  it('horodiscs fill 3/π of the plane at the most, as the Ford circles do', () => {
    const { p } = find('A1+1', '(2, 3, ∞)');
    expect(p.kind).toBe('necklace');
    expect(p.volume).toBeCloseTo(Math.PI / 6, 12);
    expect(p.density).toBeCloseTo(3 / Math.PI, 12);
    for (const g of engine.cuspGroups(spec('A1+1')).filter((x) => x.volume === 'cusped'))
      expect(engine.pearls(spec('A1+1'), g.roots).density).toBeLessThan(3 / Math.PI + 1e-9);
  });
});

/**
 * Seen from the first pearl, put at infinity at height 1, another has the diameter 2/(−⟨n, n′⟩) and
 * stands at a point of the plane, known here modulo the translations. For each product up to a
 * bound, half of it with the number of such points.
 */
function standing(p: Pearls, bound: number): Map<number, number> {
  const [{ translations }] = p.cusps;
  const first = vector(p, 0);
  const points = new Map<number, number[][]>();
  const apart = (x: number, y: number) => Math.abs(x - y - Math.round(x - y));
  for (let i = 1; i < p.orbit.count; i++) {
    const n = vector(p, i);
    const product = times(first, n) / 2;
    if (product > bound + 0.5) continue;
    const half = Math.round(product);
    expect(product, `pearl ${i}`).toBeCloseTo(half, 2);
    const at = translations.map(({ b }) => form(ETA, n, b) / form(ETA, n, first));
    const known = points.get(half) ?? [];
    points.set(half, known);
    if (!known.some((q) => q.every((x, k) => apart(x, at[k]) < 2e-3))) known.push(at);
  }
  return new Map([...points].sort((a, b) => a[0] - b[0]).map(([k, s]) => [k, s.length]));
}

group('Ford circles and spheres', () => {
  it('AE3: circles of radius 1/2q² at the fractions, φ(q) of them in each period', () => {
    const phi = (q: number) =>
      Array.from({ length: q }, (_, a) => a + 1).filter((a) => gcd(a, q) === 1).length;
    const found = standing(find('A1+1', '(2, 3, ∞)').p, 100);
    expect([...found.keys()]).toEqual([1, 4, 9, 16, 25, 36, 49, 64, 81, 100]);
    for (const [square, many] of found) expect(many, `q² = ${square}`).toBe(phi(Math.sqrt(square)));
  });

  it('[3, 4, 4]: spheres of radius 1/2|c|² at the Gaussian fractions', () => {
    // For each norm the sum of φ(c) over the c in ℤ[i], up to units.
    expect([...standing(find('C2+1', '[3, 4, 4]').p, 13)]).toEqual([
      [1, 1],
      [2, 1],
      [4, 2],
      [5, 8],
      [8, 4],
      [9, 8],
      [10, 8],
      [13, 24],
    ]);
  });

  it('[3, 3, 6]: at the fractions of Eisenstein’s integers', () => {
    expect([...standing(find('G2+1', '[3, 3, 6]').p, 13)]).toEqual([
      [1, 1],
      [3, 2],
      [4, 3],
      [7, 12],
      [9, 6],
      [12, 6],
      [13, 24],
    ]);
  });
});

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

group('the null roots', () => {
  it.each([
    ['G2+1', '[3, 3, 6]'],
    ['A2+1', '{2, 3, 3, 3, 3, 3}'],
    ['C2+1', '[4, 4, 4]'],
    ['A1+2', '[∞, ∞, ∞]'],
    ['F4+1', '{2, 2, 3, 3, 3, 4}'],
    ['A1+1', '(2, 3, ∞)'],
  ])(
    '%s, %s: null, positive, primitive, and touching at the least product, exactly',
    (name, symbol) => {
      const { g, p } = find(name, symbol);
      const n = p.orbit.rank;
      // Symmetrise the Cartan matrix: (β_i, β_j) = d_i a_ij.
      const info = engine.describe(spec(name));
      const norm = (r: number[]) =>
        r.reduce(
          (s, x, i) => s + x * r.reduce((t, y, j) => t + y * info.cartan[i][j], 0) * info.norms[i],
          0,
        ) / 2;
      const d = g.roots.map((r) => Math.round(6 * norm(r)));
      const inner = (u: number[], v: number[]) =>
        u.reduce((s, x, i) => s + x * d[i] * v.reduce((t, y, j) => t + y * g.cartan[i][j], 0), 0) /
        2;
      const many = Math.min(p.orbit.count, 1200);
      const nulls = Array.from({ length: many }, (_, i) =>
        Array.from(p.nulls.subarray(n * i, n * i + n)),
      );
      nulls.forEach((v, i) => {
        expect(inner(v, v), `norm of ${v}`).toBe(0);
        expect(v.every((x) => x >= 0)).toBe(true);
        expect(v.reduce(gcd, 0), `${v}`).toBe(1);
        expect(p.orbit.balls[5 * i + 4]).toBe(-1);
      });
      let touching = 0;
      for (let i = 0; i < 300; i++)
        for (let j = i + 1; j < many; j++) {
          const x = times(vector(p, i), vector(p, j));
          expect(x).toBeGreaterThan(2 - 1e-3 * vector(p, j)[0]);
          if (Math.abs(x - 2) < 1e-4) touching++;
        }
      expect(touching).toBeGreaterThan(20);
      // The two products agree up to a factor for each pair of kinds.
      const factor = inner(nulls[0], nulls[1]) / times(vector(p, 0), vector(p, 1));
      const same = nulls.findIndex((_, i) => i > 1 && p.orbit.node[i] === p.orbit.node[1]);
      expect(
        inner(nulls[0], nulls[same]) / times(vector(p, 0), vector(p, same)) / factor,
      ).toBeCloseTo(1, 4);
    },
  );

  it('are named over the simple roots: δ, and its image under the reflection in α₋₁', () => {
    const { g, p } = find('G2+1', '[3, 3, 6]');
    const info = engine.describe(spec('G2+1'));
    expect(nullRoot(p, g, info, 0)).toBe('3α₁ + 2α₂ + α₀');
    expect(nullRoot(p, g, info, 1)).toBe('3α₁ + 2α₂ + α₀ + α₋₁');
    expect(describe(p, g, info, 100)[2]).toBe(
      'The pearls fill 85.33% of space, the most that horoballs can',
    );
    expect(describe(p, g, info, 50)[2]).toBe('The pearls fill 21.33% of space');
  });

  it('several kinds swell alike, and those that touch stop', () => {
    expect(scales([[0]])).toEqual([1]);
    // Two kinds that would overlap give way alike; a third far from both grows till it meets itself.
    const [a, b, c] = scales([
      [0, 0.5, 8],
      [0.5, 0, 8],
      [8, 8, 0],
    ]);
    expect([a, b]).toEqual([2, 2]);
    expect(c).toBeCloseTo(1, 12);
    expect(cuspNames(find('E8+1', '{3, 3, 3, 3, 3, 3}').p.cusps)).toEqual([
      'Â₂',
      'Â₂′',
      'Â₂′′',
      'Â₂′′′',
    ]);
  });
});

group('the pictures', () => {
  it('a cusp of the kind looked from lies at (0, 0, 1), and its mirrors go through the line there', () => {
    for (const [name, symbol] of [
      ['G2+1', '[6, 3, 6]'],
      ['A1+2', '[3, 3, ∞]'],
      ['A1+1', '(2, ∞, ∞)'],
      ['C2+0', '(2, 4, 4)'],
    ]) {
      const { p } = find(name, symbol);
      for (const shell of p.orbit.shells) {
        const map = [0, 1, 2, 3, 4].map((i) => shell.frame.slice(5 * i, 5 * i + 5));
        const { centre, radius } = placeOf(map, shell.ball);
        [0, 0, 1 - radius].forEach((x, i) => expect(centre[i], name).toBeCloseTo(x, 9));
        for (const i of shell.fixing) {
          const wall = apply(map, Array.from(p.orbit.mirrors.subarray(5 * i, 5 * i + 5)));
          // A plane through the centre that holds the third axis.
          [wall[0], wall[3], wall[4]].forEach((x) => expect(x).toBeCloseTo(0, 9));
        }
      }
    }
  });

  it('the translations keep the pearl and take pearls to pearls', () => {
    for (const [name, symbol, many] of [
      ['G2+1', '[3, 3, 6]', 2],
      ['C2+1', '[4, 4, 4]', 2],
      ['A1+2', '[3, 3, ∞]', 1],
    ] as const) {
      const { p } = find(name, symbol);
      const known = new Set(
        Array.from({ length: p.orbit.count }, (_, i) =>
          vector(p, i)
            .map((x) => Math.round(x * 50) + 0)
            .join(),
        ),
      );
      p.cusps.forEach(({ translations }, k) => {
        expect(translations).toHaveLength(many);
        const n = p.orbit.shells[k].ball.slice(0, 4);
        translations.forEach(({ a }, i) => {
          expect(form(ETA, a, n)).toBeCloseTo(0, 9);
          translations.forEach(({ b }, j) =>
            expect(form(ETA, a, b)).toBeCloseTo(Number(i === j), 9),
          );
          const move = (x: Vec) => {
            const [xn, xa] = [form(ETA, x, n), form(ETA, x, a)];
            return x.map((v, c) => v + xn * a[c] - (xa + (form(ETA, a, a) / 2) * xn) * n[c]);
          };
          expect(move(n).every((x, c) => Math.abs(x - n[c]) < 1e-9)).toBe(true);
          let checked = 0;
          for (let j = 0; j < 400; j++) {
            const image = move(vector(p, j));
            if (image[0] > 25) continue;
            expect(
              [-1, 0, 1].some((e) =>
                known.has(image.map((x) => Math.round(x * 50 + 0.3 * e) + 0).join()),
              ),
              `${name}: pearl ${j}`,
            ).toBe(true);
            checked++;
          }
          expect(checked).toBeGreaterThan(20);
        });
      });
    }
  });

  it('a ray meets a pearl that is cut open where small steps along it do', () => {
    const { p } = find('G2+0', '(2, 3, 6)');
    const { frame, ball } = p.orbit.shells[0];
    const map = [0, 1, 2, 3, 4].map((i) => frame.slice(5 * i, 5 * i + 5));
    const place = placeOf(map, ball);
    const corner = cornerOf(place, 0.6);
    const o = [0.3, 0.4, 4.6];
    let faces = 0;
    for (let k = 0; k < 60; k++) {
      const to = [0.5 * Math.sin(k), 0.5 * Math.cos(1.7 * k), 0.3];
      const size = Math.hypot(...to.map((x, i) => x - o[i]));
      const d = to.map((x, i) => (x - o[i]) / size);
      let first: number | null = null;
      for (let t = 2.5; t < 7 && first === null; t += 0.0005) {
        const x = o.map((c, i) => c + t * d[i]);
        const solid = Math.hypot(...x.map((c, i) => c - place.centre[i])) <= place.radius;
        if (solid && x.some((c, i) => c < corner[i])) first = t;
      }
      const t = meetLayer(apply(map, ball), corner, o, d);
      expect(t === null).toBe(first === null);
      if (t === null) continue;
      expect(t).toBeCloseTo(first!, 2);
      const x = o.map((c, i) => c + t * d[i]);
      if (Math.hypot(...x.map((c, i) => c - place.centre[i])) < place.radius - 0.01) faces++;
    }
    expect(faces).toBeGreaterThan(5);
  });

  it('breathing goes on from the size it finds', () => {
    for (const size of [0.12, 0.3, 0.77, 1]) expect(sizeAt(breathAt(size))).toBeCloseTo(size, 9);
    expect(sizeAt(breathAt(1.6))).toBeCloseTo(1, 9);
  });
});

group('affine algebras', () => {
  it.each([
    // The marks of Kac’s tables, for α₁, … and α₀ last.
    ['G2+0', [3, 2, 1], [2, 3, 6]],
    ['C2+0', [2, 1, 1], [2, 4, 4]],
    ['A2+0', [1, 1, 1], [3, 3, 3]],
    ['D4(3)+0', [1, 2, 1], [2, 3, 6]],
    ['A4(2)+0', [2, 2, 1], [2, 4, 4]],
    ['A1+0', [1, 1], [0]],
    ['A2(2)+0', [2, 1], [0]],
  ])('%s has the one pearl of δ = %j', (name, marks, m) => {
    const s = spec(name);
    const [g] = engine.cuspGroups(s);
    const p = engine.pearls(s, g.roots);
    expect(p.kind).toBe('single');
    expect(p.cusps[0].m).toEqual(m);
    const n = marks.length;
    expect(Array.from(p.nulls.subarray(0, n))).toEqual(marks);
    expect(Array.from(p.nulls.subarray(n))).toEqual(marks.map((x) => 3 * x));
    // The horoball of 3δ lies within that of δ, and touches the sphere at the same point.
    const [a, b] = [vector(p, 0), vector(p, 1)];
    a.forEach((x, i) => expect(b[i]).toBeCloseTo(3 * x, 5));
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: pearls to look at', (name, s) => {
  const list = engine.cuspGroups(s);
  if (s.ext === null) return expect(list).toEqual([]);
  expect(list.length).toBeGreaterThan(0);
  const info = engine.describe(s);
  for (const k of new Set([0, 1, Math.floor(list.length / 2), list.length - 1])) {
    if (!list[k]) continue;
    const p = engine.pearls(s, list[k].roots);
    const symbol = `${name} ${coxeterSymbol(list[k].cartan)}`;
    expect(p.kind).toBe(s.ext === 0 ? 'single' : info.cartan.length === 3 ? 'necklace' : 'packing');
    expect(p.orbit.count, symbol).toBeGreaterThan(p.kind === 'single' ? 1 : 10);
    expect(p.orbit.count, symbol).toBeLessThan(40_000);
    for (const numbers of [p.orbit.balls, p.orbit.inverse, p.orbit.mirrors])
      expect(numbers.every(Number.isFinite), symbol).toBe(true);
    expect(p.orbit.shells).toHaveLength(p.cusps.length);
    expect(new Set(cuspNames(p.cusps)).size).toBe(p.cusps.length);
    for (const c of p.cusps) expect(c.translations.length, symbol).toBeGreaterThan(0);
    expect(p.density !== null, symbol).toBe(list[k].volume === 'cusped');
    expect(describe(p, list[k], info, 100).every((x) => !x.includes('NaN'))).toBe(true);
    expect(nullRoot(p, list[k], info, 0)).toContain('α');
  }
});
