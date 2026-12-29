import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Blowup, BlowupPlane } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { charpoly } from '../src/engine/linalg/exact';
import {
  E_SERIES,
  FAMILIES,
  MAX_EXT,
  parseSpec,
  rankRange,
  seriesIndex,
  specName,
  twists,
} from '../src/spec';
import { inkAt, spotOf } from '../src/ui/options/lehmer';

type Point = number[];

const engine = createEngine();
const member = (m: number) => engine.blowup(E_SERIES[m - 4]);
const members = E_SERIES.map((_, i) => i + 4);
const finite = [4, 5, 6, 7, 8];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** f(x, y) = (a + c y, b + d y/x), written out for homogeneous coordinates. */
const f = ({ a, b, c, d }: BlowupPlane, [x, y, z]: Point): Point => [
  x * (a * z + c * y),
  z * (b * x + d * y),
  x * z,
];

const cross = (p: Point, q: Point): Point => [
  p[1] * q[2] - p[2] * q[1],
  p[2] * q[0] - p[0] * q[2],
  p[0] * q[1] - p[1] * q[0],
];
/** The sine of the angle between two lines through 0: 0 for one point of the plane. */
const apart = (p: Point, q: Point) =>
  Math.hypot(...cross(p, q)) / (Math.hypot(...p) * Math.hypot(...q));
const volume = (p: Point, q: Point, r: Point) =>
  cross(p, q).reduce((s, x, i) => s + x * r[i], 0) /
  (Math.hypot(...p) * Math.hypot(...q) * Math.hypot(...r));
const between = (p: Point, q: Point, t: number) => p.map((x, i) => x + t * q[i]);
const near = (p: Point, q: Point, digits = 7) => expect(apart(p, q)).toBeCloseTo(0, digits);

const PROBES = [
  [0.31, -0.72, 1],
  [-1.4, 0.55, 1],
  [2.3, 1.9, 1],
];
/** The image of a point after so many steps, from the first plane on. */
const after = ({ planes }: Blowup, p: Point, steps: number) =>
  range(steps).reduce((q, k) => {
    const image = f(planes[k % planes.length], q);
    return image.map((x) => x / Math.hypot(...image));
  }, p);

group('the series E_m', () => {
  it('is that of the diagrams T_{2,3,m−3}, of determinant 9 − m', () => {
    for (const m of members) {
      const { cartan, determinant } = engine.describe(E_SERIES[m - 4]);
      expect(cartan).toHaveLength(m);
      expect(determinant).toBe(String(9 - m));
      const bonds = cartan.map((row) => row.filter((x) => x === -1).length);
      // E_4 has no third arm.
      expect(bonds.filter((n) => n === 3)).toHaveLength(m > 4 ? 1 : 0);
      expect(bonds.filter((n) => n === 1)).toHaveLength(m > 4 ? 3 : 2);
    }
  });

  it('has the Coxeter numbers of the plates, and the Salem numbers of McMullen’s table', () => {
    expect(finite.map((m) => member(m).order)).toEqual([5, 8, 12, 18, 30]);
    expect(member(9)).toMatchObject({ order: null, radius: 1, degree: 0 });
    const lehmer = member(10);
    expect(lehmer.radius).toBeCloseTo(1.176280818259918, 14);
    expect(lehmer.degree).toBe(10);
    expect(member(11).radius).toBeCloseTo(1.230391434407225, 13);
    expect(member(12).radius).toBeCloseTo(1.26123096113714, 13);
    // They grow to the smallest Pisot number, the root of t³ = t + 1.
    const plastic = 1.324717957244746;
    const gaps = members.filter((m) => m > 9).map((m) => plastic - member(m).radius);
    gaps.forEach((gap, i) => expect(gap).toBeLessThan(i ? gaps[i - 1] : 0.15));
    expect(gaps.at(-1)).toBeGreaterThan(0);
  });
});

group('the map', () => {
  it('has the a and b that McMullen gives for Lehmer’s number', () => {
    const [plane] = member(10).planes;
    expect(plane.a).toBeCloseTo(0.499497, 6);
    expect(plane.b).toBeCloseTo(-0.0837358, 7);
    for (const m of members.filter((k) => k > 8)) {
      expect(member(m).planes[0].c).toBeCloseTo(1, 9);
      expect(member(m).planes[0].d).toBeCloseTo(1, 9);
    }
  });

  it.each(members)('E_%i: crushes three lines, and leads the points round', (m) => {
    const { planes } = member(m);
    planes.forEach((plane, k) => {
      const p = plane.points;
      const next = planes[(k + 1) % planes.length].points;
      expect(p).toHaveLength(m);
      for (const t of [0.7, -1.9]) {
        near(f(plane, between(p[0], p[1], t)), next[3]);
        near(f(plane, between(p[0], p[2], t)), next[2]);
        near(f(plane, between(p[1], p[2], t)), next[1]);
        // Close to p_1, p_2 and p_3 it opens them into lines.
        const [q1, q2, q3] = [0, 1, 2].map((i) =>
          f(
            plane,
            p[i].map((x, j) => x + 1e-7 * PROBES[0][j] * t),
          ),
        );
        expect(volume(q1, next[2], next[3])).toBeCloseTo(0, 5);
        expect(volume(q2, next[1], next[3])).toBeCloseTo(0, 5);
        expect(volume(q3, next[1], next[2])).toBeCloseTo(0, 5);
      }
      for (let i = 3; i < m; i++) {
        // In E_9 two points are directions at others, which their neighbours lead to and from.
        if (m === 9 && [4, 5, 6, 7].includes(i)) continue;
        near(f(plane, p[i]), next[(i + 1) % m], 6);
      }
    });
  });

  it.each(finite)('E_%i: all points come back after h steps, and no sooner', (m) => {
    const map = member(m);
    const h = map.order!;
    expect(h % map.planes.length).toBe(0);
    for (const p of PROBES) near(after(map, p, h), p, 4);
    for (let k = map.planes.length; k < h; k += map.planes.length)
      expect(Math.max(...PROBES.map((p) => apart(after(map, p, k), p)))).toBeGreaterThan(0.01);
  });

  it('acts on the classes of curves as the Coxeter element, by its characteristic polynomial', () => {
    for (const m of members) {
      // H, E_1 … E_m. The rules above: H − E_1 − E_2 ↦ E_4, H − E_1 − E_3 ↦ E_3, H − E_2 − E_3 ↦ E_2.
      const e = (i: number) => range(m + 1).map((j) => (i === j ? 1 : 0));
      const add = (...terms: [number, number[]][]) =>
        range(m + 1).map((j) => terms.reduce((s, [c, v]) => s + c * v[j], 0));
      const line = (i: number, j: number) => add([1, e(0)], [-1, e(i)], [-1, e(j)]);
      const images = [
        add([2, e(0)], [-1, e(2)], [-1, e(3)], [-1, e(4)]),
        line(3, 4),
        line(2, 4),
        line(2, 3),
        ...range(m - 3).map((k) => e(k + 5 > m ? 1 : k + 5)),
      ];
      const on = (v: number[]) => add(...v.map((c, i): [number, number[]] => [c, images[i]]));
      expect(on(line(1, 2))).toEqual(e(4));
      expect(on(line(1, 3))).toEqual(e(3));
      expect(on(line(2, 3))).toEqual(e(2));
      const canonical = range(m + 1).map((j) => (j ? 1 : -3));
      expect(on(canonical)).toEqual(canonical);
      const product = (u: number[], v: number[]) =>
        u.reduce((s, x, i) => s + (i ? -1 : 1) * x * v[i], 0);
      images.forEach((u, i) =>
        images.forEach((v, j) => expect(product(u, v)).toBe(product(e(i), e(j)))),
      );
      const own = charpoly(range(m + 1).map((i) => images.map((v) => v[i]))).map(Number);
      const { polynomial } = engine.describe(E_SERIES[m - 4]).coxeter;
      // The canonical class stays: a factor t − 1 more than for the roots.
      expect(own).toEqual([...polynomial, 0].map((c, i) => c - (i ? polynomial[i - 1] : 0)));
    }
  });

  it('E₉: is Lyness’ map, and takes each cubic of a pencil to itself', () => {
    const [plane] = member(9).planes;
    const { a, b, points } = plane;
    expect(a + b).toBeCloseTo(0, 12);
    const affine = ([x, y, z]: Point) => [x / z, y / z];
    for (const p of PROBES) {
      const [[x0, y0], [x1, y1], [x2]] = [0, 1, 2].map((k) => affine(after(member(9), p, k)));
      expect(x2 * x0).toBeCloseTo(x1 - a, 9);
      const cubic = (x: number, y: number) => ((1 + x) * (1 + a + y) * (x + y)) / (x * (a + y));
      expect(cubic(x1, y1)).toBeCloseTo(cubic(x0, y0), 7);
    }
    near(points[5], points[2]);
    near(points[7], points[1]);
  });

  it('keeps the points apart, and no three on a line, where all are real by choice', () => {
    for (const m of finite)
      for (const { points } of member(m).planes)
        for (const i of range(m))
          for (const j of range(i))
            for (const k of range(j))
              expect(Math.abs(volume(points[i], points[j], points[k])), `E${m}`).toBeGreaterThan(
                1e-8,
              );
  });

  it('leads from cubic to cubic through all the points', () => {
    const on = (plane: BlowupPlane, p: Point) =>
      plane.cubic!.map((row) => row.reduce((s, x, i) => s + x * p[i], 0));
    /** How far a point is off the cubic v³ = u²w, against the size of its terms. */
    const off = ([u, v, w]: Point) => (v ** 3 - u * u * w) / Math.hypot(u, v, w) ** 3;
    expect(member(4).planes[0].cubic).toBeNull();
    for (const m of members.slice(1)) {
      const { planes } = member(m);
      planes.forEach((plane, k) => {
        for (const p of plane.points) expect(off(on(plane, p))).toBeCloseTo(0, 9);
        const next = planes[(k + 1) % planes.length];
        const [[a, b, c], ...rest] = plane.cubic!;
        // The point (1 : s : s³) of the cubic, by Cramer's rule.
        for (const s of [0.37, -2.1]) {
          const rows = [[a, b, c], ...rest];
          const target = [1, s, s ** 3];
          const point = range(3).map((j) =>
            volumeOf(rows.map((row, i) => row.map((x, l) => (l === j ? target[i] : x)))),
          );
          expect(off(on(next, f(plane, point)))).toBeCloseTo(0, 6);
        }
      });
    }
  });
});

const volumeOf = ([p, q, r]: number[][]) => cross(p, q).reduce((s, x, i) => s + x * r[i], 0);

const CATALOGUE: AlgebraSpec[] = FAMILIES.flatMap((family) => [
  ...[...new Set(rankRange(family))].flatMap((rank) =>
    [null, 0, 1, MAX_EXT].map((ext) => ({ family, rank, ext })),
  ),
  ...twists(family).flatMap((twist) =>
    [...new Set(rankRange(family, twist))].flatMap((rank) =>
      [0, 1, MAX_EXT].map((ext) => ({ family, rank, ext, twist })),
    ),
  ),
]);

it('gives every other algebra the map of E₁₀, and none of the series', () => {
  for (const spec of CATALOGUE) {
    const own = seriesIndex(spec);
    expect(own !== null, specName(spec)).toBe(E_SERIES.some((s) => specName(s) === specName(spec)));
    expect(engine.blowup(spec).m, specName(spec)).toBe(own ?? 10);
  }
  expect(seriesIndex(parseSpec('E7+1')!)).toBeNull();
  expect(seriesIndex(parseSpec('D5')!)).toBe(5);
});

it('writes a point of the globe down to a tenth of a degree, the same as its antipode', () => {
  expect(spotOf(0)).toBeNull();
  for (const p of [...PROBES, [0, 0, 1], [1, 0, 0], [-1, -1e-9, 0], [0.2, -0.9, -0.4]]) {
    const unit = p.map((x) => x / Math.hypot(...p));
    const spot = spotOf(inkAt(unit))!;
    expect(Math.hypot(...spot)).toBeCloseTo(1, 12);
    expect(apart(spot, unit)).toBeLessThan(0.0013);
    expect(inkAt(unit.map((x) => -x)) === inkAt(unit) || Math.abs(unit[2]) < 1e-3).toBe(true);
    expect(inkAt(spot)).toBe(inkAt(unit));
  }
});
