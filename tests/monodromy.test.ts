import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Monodromy } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { finiteData } from '../src/engine/algebra/finite';
import { charpoly } from '../src/engine/linalg/exact';
import { apply, mul } from '../src/math/forms';
import { frameOf, opening, pagePoints, project } from '../src/render/monodromy/opening';
import { FAMILIES, parseSpec, rankRange, specName, twists } from '../src/spec';
import { describeSurface, linkName, rootSum, whose } from '../src/ui/views/monodromy/text';

const engine = createEngine();
const cache = new Map<string, Monodromy>();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const show = (name: string): Monodromy => {
  if (!cache.has(name)) cache.set(name, engine.monodromy(spec(name)));
  return cache.get(name)!;
};
const range = (n: number, from = 0) => Array.from({ length: n }, (_, i) => i + from);
const cartanOf = (m: Monodromy) => finiteData(m.diagram.family, m.diagram.rank).cartan;

const SIMPLY_LACED = [
  ...range(12, 1).map((n) => `A${n}`),
  ...range(9, 4).map((n) => `D${n}`),
  ...['E6', 'E7', 'E8'],
];

/** The exponents and Coxeter numbers of the Bourbaki plates. */
function plate(name: string): { h: number; exponents: number[] } {
  const n = Number(name.slice(1));
  if (name[0] === 'A') return { h: n + 1, exponents: range(n, 1) };
  if (name[0] === 'D')
    return { h: 2 * n - 2, exponents: [...range(n - 1).map((i) => 2 * i + 1), n - 1] };
  return {
    E6: { h: 12, exponents: [1, 4, 5, 7, 8, 11] },
    E7: { h: 18, exponents: [1, 5, 7, 9, 11, 13, 17] },
    E8: { h: 30, exponents: [1, 7, 11, 13, 17, 19, 23, 29] },
  }[name]!;
}

type Complex = [number, number];
const times = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
const power = (z: Complex, n: number): Complex =>
  range(n).reduce<Complex>((p) => times(p, z), [1, 0]);

/** f = xᵃyᶜ + yᵇ, multiplied out. */
function value({ exponents: [a, c, b] }: Monodromy, z: number[]): Complex {
  const [x, y]: Complex[] = [
    [z[0], z[1]],
    [z[2], z[3]],
  ];
  const [p, q] = [times(power(x, a), power(y, c)), power(y, b)];
  return [p[0] + q[0], p[1] + q[1]];
}

/** The point carried along to the page of another angle. */
function carried({ weights }: Monodromy, z: number[], angle: number): number[] {
  const [c, d, e, f] = weights.flatMap((w) => [Math.cos(w * angle), Math.sin(w * angle)]);
  return [...times([c, d], [z[0], z[1]]), ...times([e, f], [z[2], z[3]])];
}

const rows = (data: Float32Array) =>
  range(data.length / 9).map((i) => Array.from(data.subarray(9 * i, 9 * i + 9)));
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

/** The linking number of two closed curves in space: half the crossings, counted with signs. */
function linking(a: number[][], b: number[][]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const p = a[i];
    const r = a[(i + 1) % a.length].map((x, k) => x - p[k]);
    for (let j = 0; j < b.length; j++) {
      const q = b[j];
      const u = b[(j + 1) % b.length];
      const [ux, uy] = [u[0] - q[0], u[1] - q[1]];
      const [wx, wy] = [q[0] - p[0], q[1] - p[1]];
      const d = r[0] * uy - r[1] * ux;
      const s = (wx * uy - wy * ux) / d;
      const t = (wx * r[1] - wy * r[0]) / d;
      if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
      const above = p[2] + s * r[2] > q[2] + t * (u[2] - q[2]);
      sum += (d > 0 ? 1 : -1) * (above ? 1 : -1);
    }
  }
  return sum / 2;
}

/** Seen from no special direction. */
const TILT = [
  [0.36, 0.48, -0.8],
  [-0.8, 0.6, 0],
  [0.48, 0.64, 0.6],
];
const inSpace = (m: Monodromy, curve: number[][]) =>
  curve.map((z) => apply(TILT, project(apply(opening(m), z.slice(0, 4)))));

/** The Seifert form of the loops, one of them carried on to the page at the angle π + 2πk. */
function seifert(m: Monodromy, turn = 0): number[][] {
  const loops = m.loops.map(rows);
  const here = loops.map((curve) => inSpace(m, curve));
  const there = loops.map((curve) =>
    inSpace(
      m,
      curve.map((z) => carried(m, z, (2 * turn + 1) * Math.PI)),
    ),
  );
  return here.map((a) => there.map((b) => linking(a, b)));
}

group('the page', () => {
  it.each(SIMPLY_LACED)('%s: lies on the 3-sphere where f is positive', (name) => {
    const m = show(name);
    // The most by which the vertices miss each condition.
    const off = { sphere: 0, unit: 0, across: 0, page: 0, size: 0, turned: 0 };
    let [least, forwards] = [Infinity, Infinity];
    const note = (key: keyof typeof off, x: number) => (off[key] = Math.max(off[key], Math.abs(x)));
    for (const row of rows(m.tile)) {
      const [z, normal] = [row.slice(0, 4), row.slice(4, 8)];
      const [re, im] = value(m, z);
      note('sphere', Math.hypot(...z) - 1);
      note('unit', Math.hypot(...normal) - 1);
      note('across', dot(z, normal));
      note('page', im);
      note('size', re - row[8]);
      least = Math.min(least, re);
      // The angle of f grows along the normal, and with the weights of x and y.
      const beside = z.map((x, i) => x + 1e-3 * normal[i]);
      forwards = Math.min(forwards, value(m, beside)[1]);
      const [p, q] = value(m, carried(m, z, 1.234));
      note('turned', Math.hypot(p - re * Math.cos(1.234), q - re * Math.sin(1.234)));
    }
    for (const [key, x] of Object.entries(off)) expect(x, key).toBeLessThan(1e-5);
    expect(least).toBeGreaterThan(-1e-6);
    expect(forwards).toBeGreaterThan(0);
  });

  /** The numbers of branches of the simple singularities, and so of the components of the link. */
  const branches = (name: string) => {
    const n = Number(name.slice(1));
    if (name[0] === 'A') return n % 2 ? 2 : 1;
    if (name[0] === 'D') return n % 2 ? 2 : 3;
    return n === 7 ? 2 : 1;
  };

  it.each([...SIMPLY_LACED, 'B12', 'C12'])('%s: is one surface of the right genus', (name) => {
    const m = show(name);
    // Weld the pieces along their edges, and count.
    const ids = new Map<string, number>();
    const [height, width] = m.grid;
    const tile = rows(m.tile);
    const [faces, edges] = [[] as number[][], new Map<string, number>()];
    for (let s = 0; s < m.sheets.length; s += 3) {
      const [x, y, mirror] = m.sheets.subarray(s, s + 3);
      const id = tile.map((z) => {
        const p = [
          ...times([Math.cos(x), Math.sin(x)], [z[0], mirror * z[1]]),
          ...times([Math.cos(y), Math.sin(y)], [z[2], mirror * z[3]]),
        ];
        // Points that agree but for rounding may fall on either side of a border: try both.
        const near = range(16).map((k) =>
          p.map((e, i) => Math.floor(e * 2e4 + ((k >> i) & 1) / 2)).join(),
        );
        const found = near.map((key, k) => ids.get(`${k}:${key}`)).find((v) => v !== undefined);
        const own = found ?? ids.size;
        near.forEach((key, k) => ids.has(`${k}:${key}`) || ids.set(`${k}:${key}`, own));
        return own;
      });
      for (let i = 0; i + 1 < height; i++)
        for (let j = 0; j + 1 < width; j++) {
          const at = (di: number, dj: number) => id[(i + di) * width + j + dj];
          faces.push([...new Set([at(0, 0), at(0, 1), at(1, 1), at(1, 0)])]);
        }
    }
    const parent = new Map<number, number>();
    const root = (v: number): number => {
      let top = v;
      while ((parent.get(top) ?? top) !== top) top = parent.get(top)!;
      parent.set(v, top);
      return top;
    };
    for (const face of faces)
      face.forEach((v, k) => {
        const w = face[(k + 1) % face.length];
        const key = [Math.min(v, w), Math.max(v, w)].join();
        edges.set(key, (edges.get(key) ?? 0) + 1);
        parent.set(root(v), root(w));
      });
    const vertices = new Set(faces.flat());
    expect(new Set([...vertices].map(root)).size).toBe(1);
    expect(new Set(edges.values())).toEqual(new Set([1, 2]));
    const rank = m.diagram.rank;
    expect(vertices.size - edges.size + faces.length).toBe(1 - rank);
    // The edges with a face on one side only make circles, as many as the link has components.
    const rim = [...edges].filter(([, n]) => n === 1).map(([key]) => key.split(',').map(Number));
    parent.clear();
    for (const [v, w] of rim) parent.set(root(v), root(w));
    const circles = new Set(rim.flat().map(root)).size;
    expect(circles).toBe(branches(specName(m.diagram)));
    expect(circles).toBe(m.link.length);
  });
});

group('the link', () => {
  /** Orientated as complex curves its components are linked by their intersection numbers. */
  it.each([
    ['A1', [1]],
    ['A3', [2]],
    ['A11', [6]],
    ['D4', [1, 1, 1]],
    ['D5', [2]],
    ['D8', [3, 1, 1]],
    ['E7', [3]],
  ] as [string, number[]][])('%s', (name, numbers) => {
    const m = show(name);
    const link = m.link.map((curve) => inSpace(m, rows(curve)));
    const found = link.flatMap((a, i) => link.slice(i + 1).map((b) => linking(a, b)));
    expect(found).toEqual(numbers);
    const values = m.link.flatMap(rows).map((row) => Math.hypot(...value(m, row)));
    expect(Math.max(...values)).toBeLessThan(1e-5);
  });
});

group('the loops', () => {
  it.each([...SIMPLY_LACED, 'B12', 'C12'])('%s: are the simple roots', (name) => {
    const m = show(name);
    const cartan = cartanOf(m);
    expect(m.loops).toHaveLength(m.diagram.rank);
    const values = m.loops.flatMap(rows).map((row) => value(m, row));
    expect(Math.max(...values.map(([, im]) => Math.abs(im)))).toBeLessThan(1e-5);
    // Well inside the page.
    expect(Math.min(...values.map(([re]) => re))).toBeGreaterThan(0.05);
    const form = seifert(m);
    // The lattice of the curve is negative definite.
    expect(form.map((row, i) => row.map((x, j) => 0 - x - form[j][i]))).toEqual(cartan);
    form.forEach((row, i) => row.forEach((x, j) => i > j && expect(x).toBeCloseTo(0, 9)));
  });

  it.each(SIMPLY_LACED)('%s: meet once where the diagram joins them', (name) => {
    const m = show(name);
    const cartan = cartanOf(m);
    const loops = m.loops.map((l) => rows(l).map((row) => row.slice(0, 4)));
    const away = (p: number[], curve: number[][]) =>
      Math.min(...curve.map((q) => Math.hypot(...p.map((x, k) => x - q[k]))));
    loops.forEach((a, i) =>
      loops.slice(0, i).forEach((b, j) => {
        const close = a.map((p) => away(p, b) < 0.035);
        const meetings = close.filter((x, k) => x && !close[(k + 1) % close.length]).length;
        expect(meetings, `${i + 1}, ${j + 1}`).toBe(Math.abs(cartan[i][j]));
      }),
    );
  });

  it.each([...SIMPLY_LACED, 'B12'])('%s: a turn carries them as is said', (name) => {
    const m = show(name);
    // lk(αᵢ, αⱼ carried on by a whole turn more) is the Seifert form of αᵢ and the image of αⱼ.
    const once = m.turns[1 % m.turns.length];
    expect(seifert(m, 1)).toEqual(mul(seifert(m), once).map((row) => row.map((x) => x + 0)));
    m.turns.forEach((turn, k) =>
      expect(mul(once, turn)).toEqual(m.turns[(k + 1) % m.turns.length]),
    );
  });
});

group('the monodromy', () => {
  it.each(SIMPLY_LACED)('%s: is a Coxeter element but for the sign', (name) => {
    const m = show(name);
    const { h, exponents } = plate(name);
    const once = m.turns[1 % m.turns.length];
    // Π (t − e^{2πim/h}) over the exponents m, multiplied out.
    const roots = exponents.map((e): Complex => [
      Math.cos((2 * Math.PI * e) / h),
      Math.sin((2 * Math.PI * e) / h),
    ]);
    const product = roots.reduce<Complex[]>(
      (poly, root) =>
        range(poly.length + 1).map((i) => {
          const [a, b] = [poly[i] ?? [0, 0], i ? times(poly[i - 1], root) : [0, 0]];
          return [a[0] - b[0], a[1] - b[1]];
        }),
      [[1, 0]],
    );
    const minus = charpoly(once.map((row) => row.map((x) => -x))).map(Number);
    minus.forEach((c, i) => expect(product[i][0]).toBeCloseTo(c, 6));
    // The eigenvalues of the monodromy itself, from the monomials xⁱyʲ of the Milnor algebra.
    const [a, c, b] = m.exponents;
    const [u, v] = m.weights;
    const monomials = range(a).flatMap((i) =>
      range(b).flatMap((j) => (i < a - 1 || (c && j === 0) ? [[i, j]] : [])),
    );
    const basis = c ? monomials : monomials.filter(([, j]) => j < b - 1);
    const angles = basis.map(([i, j]) => ((((i + 1) * u + (j + 1) * v) % 1) + 1) % 1);
    const known = exponents.map((e) => (e / h + 0.5) % 1);
    const sorted = (x: number[]) => x.map((e) => e.toFixed(6)).sort();
    expect(sorted(angles)).toEqual(sorted(known));
  });

  it('comes back after h, h/2 or 2h turns', () => {
    for (const name of SIMPLY_LACED) {
      const { h } = plate(name);
      const n = Number(name.slice(1));
      const half = name === 'E7' || name === 'E8' || (name[0] === 'D' && n % 2 === 0);
      const turns = name === 'A1' ? 1 : half ? h / 2 : name[0] === 'A' && n % 2 === 0 ? 2 * h : h;
      expect(show(name).turns, name).toHaveLength(turns);
    }
  });
});

group('algebras with roots of two lengths', () => {
  /** The simple roots of g are the means over the orbits of a symmetry of the larger diagram. */
  const FOLDS: [string, string, number[][]][] = [
    ['B2', 'A3', [[2], [1, 3]]],
    ['B5', 'D6', [[1], [2], [3], [4], [5, 6]]],
    ['C2', 'A3', [[1, 3], [2]]],
    ['C4', 'A7', [[1, 7], [2, 6], [3, 5], [4]]],
    ['F4', 'E6', [[2], [4], [3, 5], [1, 6]]],
    ['G2', 'D4', [[1, 3, 4], [2]]],
  ];
  it.each(FOLDS)('%s is folded from %s', (name, whole, orbits) => {
    const m = show(name);
    expect(specName(m.diagram)).toBe(whole);
    const larger = cartanOf(m);
    const product = (p: number[], q: number[]) =>
      p.reduce((s, i) => s + q.reduce((t, j) => t + larger[i - 1][j - 1], 0), 0) /
      (p.length * q.length);
    const folded = orbits.map((p) => orbits.map((q) => (2 * product(p, q)) / product(p, p)));
    expect(folded).toEqual(engine.describe(spec(name)).cartan);
    expect(plate(whole).h).toBe(engine.describe(spec(name)).finite!.coxeterNumber);
  });
});

group('the picture', () => {
  it.each(['A1', 'A4', 'D4', 'D12', 'E6', 'E7', 'E8'])(
    '%s: fits the ball, seen from the page opposite',
    (name) => {
      const m = show(name);
      const [re, im] = value(m, m.pole);
      expect(re).toBeLessThan(0);
      expect(im).toBeCloseTo(0, 5);
      const home = opening(m);
      expect(apply(home, m.pole).map((x) => x + 0)[3]).toBeCloseTo(1, 6);
      const points = pagePoints(m);
      const frame = frameOf(points, home);
      const away = points.map((z) => Math.hypot(...project(apply(home, z), frame)));
      expect(Math.max(...away)).toBeLessThan(1.01);
    },
  );
});

group('what it says', () => {
  it('names the links', () => {
    for (const [name, text] of [
      ['A1', '2 circles, linked once'],
      ['A2', 'the trefoil'],
      ['A3', '2 circles, linked twice'],
      ['A4', 'the (2, 5) torus knot'],
      ['D4', '3 circles, any two linked once'],
      ['D5', 'the trefoil and a circle round which it winds twice'],
      ['D6', 'the (2, 4) torus link and a circle linked once with each part'],
      ['E6', 'the (3, 4) torus knot'],
      ['E7', 'the trefoil and a circle round which it winds 3 times'],
      ['E8', 'the (3, 5) torus knot'],
    ])
      expect(linkName(show(name)), name).toBe(text);
  });

  it('writes sums of roots short', () => {
    expect(rootSum([1, 0, -1])).toBe('α₁ − α₃');
    expect(rootSum([-1, -1, -1])).toBe('−α₁ − α₂ − α₃');
    expect(rootSum([1, 2, 2, 2, 2, 1])).toBe('α₁ + 2α₂ + … + 2α₅ + α₆');
  });

  it('says which surface it is, and what a turn does', () => {
    const e8 = show('E8');
    expect(describeSurface(e8, 7, 0)).toEqual([
      'One turn makes the loop of α₈ into −α₇',
      'The surface of E₈: x³ + y⁵, genus 4, its edge the (3, 5) torus knot',
      'Its closed curves are sums of 8 loops, one for each simple root',
    ]);
    expect(describeSurface(e8, -1, 3)).toHaveLength(2);
    expect(describeSurface(show('A1'), 0, 0)[0]).toBe('One turn makes the loop of α₁ into itself');
    expect(whose(spec('E8'), e8.diagram)).toEqual([]);
    expect(whose(spec('E8+1'), e8.diagram)).toEqual(['The finite part of E₈⁺¹ is E₈']);
    expect(whose(spec('D4(3)+1'), show('D4(3)+1').diagram)).toEqual([
      'The finite part of D₄⁽³⁾⁺¹ is G₂',
      'G₂ is the part of D₄ fixed by a symmetry of the diagram of D₄',
    ]);
  });

  it('has a surface for every algebra', () => {
    const names = FAMILIES.flatMap((family) => {
      const [low, high] = rankRange(family);
      return [
        ...range(high - low + 1, low).map((r) => `${family}${r}`),
        `${family}${low}+0`,
        ...twists(family).map((k) => `${family}${rankRange(family, k)[0]}(${k})+2`),
      ];
    });
    for (const name of names) {
      const m = show(name);
      expect(m.loops, name).toHaveLength(m.diagram.rank);
      expect(describeSurface(m, 0, 1), name).toHaveLength(3);
    }
  });
});
