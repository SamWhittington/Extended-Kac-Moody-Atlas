import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Geode, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { apply, mul, type Mat, type Vec } from '../src/math/forms';
import { Crystal } from '../src/render/geode/crystal';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';
import { cellNames } from '../src/ui/views/geode/names';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;

const listOf = (s: AlgebraSpec) => {
  const four = engine.honeycombs(s);
  return four.length ? four : engine.subgroups(s, 3);
};

/** The group of the algebra with the given symbol, and its geode. */
function find(name: string, symbol: string): { g: Subgroup; d: Geode; c: Crystal } {
  const g = listOf(spec(name)).find((x) => coxeterSymbol(x.cartan) === symbol)!;
  expect(g, `${name} ${symbol}`).toBeDefined();
  const d = engine.geode(spec(name), g.roots);
  return { g, d, c: new Crystal(d) };
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  Array.from(a).reduce((s, x, i) => s + x * b[i], 0);

/** Lobachevsky's function Λ(θ) = ½ Σ sin(2nθ)/n², summed with the tail of its period. */
function lobachevsky(theta: number): number {
  let sum = 0;
  for (let n = 400_000; n > 0; n--) sum += Math.sin(2 * n * theta) / (n * n);
  return sum / 2;
}

it('gives cells that a symmetry of the diagram exchanges the same share of the volume', () => {
  for (const x of find('C2+1', '[(4, 4, 4, 4)]').d.cellShares) expect(x).toBeCloseTo(1 / 4, 6);
  const shares = [...find('G2+1', '[3, 6, 3]').d.cellShares].sort();
  expect(shares[0]).toBeCloseTo(shares[1], 6);
  expect(shares[2]).toBeCloseTo(shares[3], 6);
});

it('a ring of mirrors has one name, wherever one begins', () => {
  const ring = (bonds: number[]) =>
    bonds.map((_, i) =>
      bonds.map((_, j) =>
        i === j ? 2 : (j + 4 - i) % 4 === 1 ? -bonds[i] : (i + 4 - j) % 4 === 1 ? -1 : 0,
      ),
    );
  for (const bonds of [
    [1, 2, 1, 2],
    [2, 1, 2, 1],
  ])
    expect(coxeterSymbol(ring(bonds))).toBe('[(3, 4, 3, 4)]');
  for (const bonds of [
    [1, 1, 2, 2],
    [2, 1, 1, 2],
    [2, 2, 1, 1],
  ])
    expect(coxeterSymbol(ring(bonds))).toBe('[(3, 3, 4, 4)]');
});

group('volumes of the chambers', () => {
  // Johnson, Kellerhals, Ratcliffe and Tschantz, The size of a hyperbolic Coxeter simplex (1999).
  const [third, quarter] = [lobachevsky(Math.PI / 3), lobachevsky(Math.PI / 4)];
  it.each([
    ['G2+1', '[3, 3, 6]', third / 8],
    ['C2+1', '[3, 4, 4]', quarter / 6],
    ['A2+1', '{2, 2, 3, 3, 3, 3}', third / 4],
    ['G2+1', '[3, 6, 3]', third / 2],
    ['C2+1', '[4, 4, 4]', quarter / 2],
    ['G2+1', '[6, 3, 6]', (3 * third) / 4],
    ['A2+1', '{3, 3, 3, 3, 3, 3}', 3 * third],
    ['C2+1', '[(4, 4, 4, 4)]', 2 * quarter],
  ])('%s %s', (name, symbol, volume) => {
    expect(find(name, symbol).d.volume).toBeCloseTo(volume, 9);
  });

  it('are those of the paper for compact and other tetrahedra', () => {
    expect(find('F4+1', '[(3, 4, 3, 4)]').d.volume).toBeCloseTo(0.222228732, 8);
    expect(find('C2+1', '[(3, 3, 4, 4)]').d.volume).toBeCloseTo(0.3053218647, 9);
    expect(find('C2+1', '{2, 2, 2, 3, 4, 4}').d.volume).toBeCloseTo(0.1526609324, 9);
  });

  it('go into the 3-sphere as often as the group has elements', () => {
    for (const [name, symbol, order] of [
      ['A4', '[3, 3, 3]', 120],
      ['B4', '[3, 3, 4]', 384],
      ['D4', '{2, 2, 2, 3, 3, 3}', 192],
      ['F4', '[3, 4, 3]', 1152],
    ] as const)
      expect((2 * Math.PI ** 2) / find(name, symbol).d.volume!, name).toBeCloseTo(order, 6);
  });
});

/** How many chambers there are at each length of word, by listing the images of a point. */
function lengths(c: Crystal, d: Geode, most: number): number[] {
  const n = d.orbits.length;
  // A point in general position by its values on the walls, as unlike each other as may be.
  const start = [1, 1.13, 0.94, 1.05].slice(0, n);
  const key = (x: Vec) => x.map((v) => Math.round(v * 1e6) + 0).join();
  let layer = [start];
  let before = new Set<string>();
  const counts = [1];
  for (let k = 1; k <= most; k++) {
    const next = new Map<string, Vec>();
    for (const x of layer)
      for (let w = 0; w < n; w++) {
        const y = x.map((v, i) => v - 2 * x[w] * c.gram[i][w]);
        const at = key(y);
        if (!before.has(at)) next.set(at, y);
      }
    before = new Set(layer.map(key));
    layer = [...next.values()];
    counts.push(layer.length);
    // Folding takes as many reflections as the word has letters.
    for (const x of layer.slice(0, 40)) {
      let [y, folds] = [x, 0];
      for (let m = Math.min(...y); m < 0; m = Math.min(...y), folds++) {
        const [w, value] = [y.indexOf(m), m];
        y = y.map((v, i) => v - 2 * value * c.gram[i][w]);
      }
      expect(folds).toBe(k);
      y.forEach((v, i) => expect(v).toBeCloseTo(start[i], 5));
    }
  }
  return counts;
}

/** The first coefficients of a product of polynomials (1 + t + … + t^{d−1}), and of a quotient. */
const product = (ds: number[], size: number) =>
  ds.reduce(
    (p, d) => p.map((_, k) => p.slice(Math.max(0, k - d + 1), k + 1).reduce((s, x) => s + x, 0)),
    Array.from({ length: size }, (_, k): number => (k ? 0 : 1)),
  );

group('the chambers by the length of their words', () => {
  it('finite groups: the product of [d] over the degrees (Chevalley, Solomon)', () => {
    for (const [name, symbol, degrees] of [
      ['A4', '[3, 3, 3]', [2, 3, 4, 5]],
      ['B4', '[3, 3, 4]', [2, 4, 6, 8]],
      ['D4', '{2, 2, 2, 3, 3, 3}', [2, 4, 4, 6]],
      ['F4', '[3, 4, 3]', [2, 6, 8, 12]],
      ['B3', '(2, 3, 4)', [2, 4, 6]],
    ] as const) {
      const { d, c } = find(name, symbol);
      expect(lengths(c, d, 9), name).toEqual(product([...degrees], 10));
    }
  });

  it('affine groups: Bott’s formula ∏ [d] / (1 − t^{d−1})', () => {
    for (const [name, symbol, degrees] of [
      ['A3+0', '[(3, 3, 3, 3)]', [2, 3, 4]],
      ['C3+0', '[4, 3, 4]', [2, 4, 6]],
      ['G2+0', '(2, 3, 6)', [2, 6]],
    ] as const) {
      const { d, c } = find(name, symbol);
      const series = degrees.reduce(
        (p, e) => {
          const out = [...p];
          for (let k = e - 1; k < out.length; k++) out[k] += out[k - e + 1];
          return out;
        },
        product([...degrees], 13),
      );
      expect(lengths(c, d, 12), name).toEqual(series);
    }
  });

  it('[3, 3, 6] grows by 1.2965, the least of all hyperbolic groups with cusps (Kellerhals)', () => {
    const { d, c } = find('G2+1', '[3, 3, 6]');
    const counts = lengths(c, d, 26);
    expect((counts[26] / counts[20]) ** (1 / 6)).toBeCloseTo(1.2965, 2);
  });
});

/** The vertices of the omnitruncated honeycomb about vertex k: the images of P by its group. */
function corners(d: Geode, c: Crystal, k: number): Vec[] {
  const P = d.orbits.map((_, w) => dot(d.covectors.subarray(4 * w, 4 * w + 4), [1, 0, 0, 0]));
  const orbit = [P];
  for (const x of orbit)
    for (let w = 0; w < 4; w++) {
      if (w === k) continue;
      const y = x.map((v, i) => v - 2 * x[w] * c.gram[i][w]);
      if (!orbit.some((o) => o.every((v, i) => Math.abs(v - y[i]) < 1e-7))) orbit.push(y);
    }
  return orbit;
}

group('the cells of the omnitruncated honeycomb', () => {
  it('are the convex hulls of the images of the point P', () => {
    for (const [name, symbol] of [
      ['C2+1', '[3, 4, 4]'],
      ['F4', '[3, 4, 3]'],
      ['A3+0', '[(3, 3, 3, 3)]'],
    ] as const) {
      const { d, c } = find(name, symbol);
      d.vertices.forEach(({ place, order }, k) => {
        if (place !== 'finite') return;
        const hull = corners(d, c, k);
        expect(hull.length).toBe(order);
        const faces = facets(hull);
        // Points of the chamber by their values on the walls, which are weights at its vertices.
        for (let n = 0; n < 400; n++) {
          const x = [0.7548777, 0.5698403, 0.4301597, 0.3247179].map((a) => ((n + 1) * a) % 1);
          const depth = Math.min(...faces.map((f) => dot(f, x)));
          if (Math.abs(depth) < 1e-6) continue;
          const near = apply(c.byCell, x);
          expect(near.indexOf(Math.max(...near)) === k, `${name} cell ${k}`).toBe(depth > 0);
        }
      });
    }
  });

  it('have layers of agate that measure the distance from their faces', () => {
    // From the middle of a truncated octahedron with edges of length 2 to its hexagons and squares.
    const { d, c } = find('A3+0', '[(3, 3, 3, 3)]');
    const covectors = [0, 1, 2, 3].map((k) => Array.from(d.cells.subarray(4 * k, 4 * k + 4)));
    for (let k = 0; k < 4; k++) {
      const middle = covectors[k];
      const depths = [1, 2, 3]
        .map((i) => (k + i) % 4)
        .map((l) => (dot(covectors[k], middle) - dot(covectors[l], middle)) * c.apart[k][l])
        .sort((a, b) => a - b);
      expect(depths[0]).toBeCloseTo(Math.sqrt(6), 9);
      expect(depths[1]).toBeCloseTo(Math.sqrt(6), 9);
      expect(depths[2]).toBeCloseTo(2 * Math.sqrt(2), 9);
    }
    // Elsewhere the plane between two cells has a unit normal, so that its product with a point is
    // the sine of the distance, or its hyperbolic sine.
    for (const [name, symbol, kappa] of [
      ['F4', '[3, 4, 3]', 1],
      ['G2+1', '[3, 3, 6]', -1],
      ['A1+1', '(2, 3, ∞)', -1],
    ] as const) {
      const { d, c } = find(name, symbol);
      const cell = (k: number) => Array.from(d.cells.subarray(4 * k, 4 * k + 4));
      const n = d.cells.length / 4;
      for (let k = 0; k < n; k++)
        for (let l = 0; l < n; l++) {
          if (k === l) continue;
          const normal = cell(k).map((x, i) => (x - cell(l)[i]) * c.apart[k][l]);
          expect(kappa * normal[0] ** 2 + dot(normal.slice(1), normal.slice(1))).toBeCloseTo(1, 9);
        }
    }
  });

  it('are the known ones, as many as there should be', () => {
    const cells = (name: string, symbol: string) => {
      const { g, d } = find(name, symbol);
      return cellNames(g, d)
        .map((c) => c.many)
        .sort();
    };
    // The omnitruncated 5-cell, tesseract and 24-cell, and the truncated 24-cell (Conway,
    // Burgiel and Goodman-Strauss, The Symmetries of Things).
    expect(cells('A4', '[3, 3, 3]')).toEqual(
      [
        '5 truncated octahedra',
        '5 truncated octahedra',
        '10 hexagonal prisms',
        '10 hexagonal prisms',
      ].sort(),
    );
    expect(cells('B4', '[3, 3, 4]')).toEqual(
      [
        '8 truncated cuboctahedra',
        '16 truncated octahedra',
        '24 octagonal prisms',
        '32 hexagonal prisms',
      ].sort(),
    );
    expect(cells('F4', '[3, 4, 3]')).toEqual(
      [
        '24 truncated cuboctahedra',
        '24 truncated cuboctahedra',
        '96 hexagonal prisms',
        '96 hexagonal prisms',
      ].sort(),
    );
    expect(cells('D4', '{2, 2, 2, 3, 3, 3}')).toEqual(
      [
        '24 cubes',
        '8 truncated octahedra',
        '8 truncated octahedra',
        '8 truncated octahedra',
      ].sort(),
    );
    // Kelvin's foam, and the cells of the cubic and of the order-4 octahedral honeycomb.
    expect(new Set(cells('A3+0', '[(3, 3, 3, 3)]'))).toEqual(new Set(['truncated octahedra']));
    expect(cells('C3+0', '[4, 3, 4]')).toEqual([
      'octagonal prisms',
      'octagonal prisms',
      'truncated cuboctahedra',
      'truncated cuboctahedra',
    ]);
    expect(cells('C2+1', '[3, 4, 4]')).toEqual([
      'hexagonal prisms',
      'octagonal prisms',
      'truncated cuboctahedra',
      'truncated square tilings',
    ]);
    expect(cells('G2+0', '(2, 3, 6)')).toEqual([
      'dodecagonal columns',
      'hexagonal columns',
      'square columns',
    ]);
  });
});

/** Covectors of the faces of a convex cone given by the points that span it, positive inside. */
function facets(points: Vec[]): Vec[] {
  const found: Vec[] = [];
  const middle = points[0].map((_, i) => points.reduce((s, p) => s + p[i], 0));
  for (let a = 0; a < points.length; a++)
    for (let b = a + 1; b < points.length; b++)
      for (let c = b + 1; c < points.length; c++) {
        let f = across(points[a], points[b], points[c]);
        const size = Math.hypot(...f);
        if (size < 1e-9) continue;
        const sign = Math.sign(dot(f, middle)) / size;
        f = f.map((x) => x * sign);
        if (points.some((p) => dot(f, p) < -1e-9)) continue;
        if (!found.some((o) => o.every((x, i) => Math.abs(x - f[i]) < 1e-7))) found.push(f);
      }
  return found;
}

/** The covector that vanishes on three vectors of 4-space. */
function across(a: Vec, b: Vec, c: Vec): Vec {
  const det = (i: number, j: number, k: number) =>
    a[i] * (b[j] * c[k] - b[k] * c[j]) -
    a[j] * (b[i] * c[k] - b[k] * c[i]) +
    a[k] * (b[i] * c[j] - b[j] * c[i]);
  return [det(1, 2, 3), -det(0, 2, 3), det(0, 1, 3), -det(0, 1, 2)];
}

group('moving through the crystal', () => {
  it('leaves every point in its cell when the group brings the ball back', () => {
    for (const [name, symbol] of [
      ['C2+1', '[3, 4, 4]'],
      ['A3+0', '[(3, 3, 3, 3)]'],
      ['F4', '[3, 4, 3]'],
      ['A1+1', '(2, 3, ∞)'],
      ['A3', '(2, 3, 3)'],
    ] as const) {
      const { c } = find(name, symbol);
      const { radius, deep } = c.ball(0.6);
      let free = c.home;
      let folded = c.home;
      for (let step = 0; step < 12; step++) {
        const by = c.shift([0.11, 0.07, -0.05].map((x) => 2 * deep * x));
        free = mul(free, by);
        folded = c.fold(mul(folded, by));
        // The number of mirrors between two points does not depend on where the ball is said to be.
        const probe = [0.31, -0.22, 0.4].map((x) => x * radius * deep);
        const [a, b] = [c.find(free, probe), c.find(folded, probe)];
        expect(b.cell, name).toBe(a.cell);
        const odd = c.find(free, [0, 0, 0]).word.length + a.word.length + b.word.length;
        const at = c.find(folded, [0, 0, 0]).word.length;
        expect((odd + at) % 2, name).toBe(0);
      }
    }
  });

  it('is led back from the parts of the space without end, and only from there', () => {
    const steps = (name: string, symbol: string, size: number) => {
      const { c } = find(name, symbol);
      return c.astray(c.fold(mul(c.home, c.shift([size, 0.3 * size, -0.5 * size]))));
    };
    for (const [name, symbol] of [
      ['E8', '[3, 3, 3]'],
      ['A3+0', '[(3, 3, 3, 3)]'],
      ['G2+0', '(2, 3, 6)'],
    ]) {
      expect(steps(name, symbol, 0.8).away, name).toBe(0);
      expect(steps(name, symbol, 0.8).back.every(Number.isFinite)).toBe(true);
    }
    // Two units out into the funnel of a group of infinite volume, or from the plane of AE3.
    expect(steps('A1+1', '(2, 3, ∞)', 3).away).toBe(1);
    const { c } = find('A1+1', '(2, 3, ∞)');
    const { back } = c.astray(mul(c.home, c.shift([0, 2.5, 0])));
    // The crystal is moved the same way on: what lies behind comes to the middle.
    expect(back[1]).toBeGreaterThan(0.9);
  });

  it('knows its mirror image, so that light and dark never change places', () => {
    const { c } = find('G2+1', '[3, 3, 6]');
    const probe = [0.3, 0.2, 0.1];
    const sign = (pose: Mat) => (-1) ** c.find(pose, probe).word.length;
    let free = c.home;
    let folded = c.home;
    for (let step = 0; step < 20; step++) {
      const by = c.shift([0.09, -0.04, 0.06]);
      free = mul(free, by);
      folded = c.fold(mul(folded, by));
      expect(c.parity(folded) * sign(folded)).toBe(sign(free));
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: a geode to cut', (_, s) => {
  const list = listOf(s);
  expect(list.length > 0).toBe(engine.describe(s).cartan.length >= 3);
  for (const g of list.filter((_, k) => k < 4 || k % 5 === 0)) {
    const d = engine.geode(s, g.roots);
    const n = g.roots.length;
    const numbers = [
      ...d.covectors,
      ...d.vectors,
      ...d.cells,
      ...d.home,
      ...d.cellShares,
      ...d.wallShares,
      d.extent,
      d.volume ?? 0,
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    expect(d.vertices).toHaveLength(n);
    expect(d.volume !== null).toBe(n === 4 && g.volume !== 'infinite');
    expect(d.cellShares.reduce((a, b) => a + b)).toBeCloseTo(1, 9);
    const c = new Crystal(d);
    // The picture begins in the chamber, and one sees chambers there.
    const at = [0, 1, 2, 3].map((i) => d.home[i]);
    for (let i = 0; i < n; i++)
      expect(dot(d.covectors.subarray(4 * i, 4 * i + 4), at)).toBeGreaterThan(-1e-7);
    expect(c.inradius).toBeGreaterThan(0);
    expect(c.depth).toBeGreaterThan(2);
    expect(c.depth).toBeLessThan(200);
    expect(cellNames(g, d).every((x) => !/undefined|NaN/.test(x.one + x.many + x.about))).toBe(
      true,
    );
  }
});
