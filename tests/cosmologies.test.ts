import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, ModularKnot } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra } from '../src/engine/algebra/algebra';
import { modularFrame } from '../src/engine/geometry/billiard';
import { realiseTriangle } from '../src/engine/geometry/disk';
import { rootGram } from '../src/engine/geometry/gram';
import { erasOf, latticePoint } from '../src/engine/geometry/modularKnots';
import { isRealRoot } from '../src/engine/geometry/subgroups';
import { apply, type Vec } from '../src/math/forms';
import { HOME, mirrored, placeOf, trefoil } from '../src/render/cosmologies/setting';
import { ballAt, eraAt } from '../src/render/cosmologies/table';
import { FAMILIES, MAX_EXT, rankRange, specName, twists } from '../src/spec';
import { unitText } from '../src/ui/views/cosmologies/text';
import { erasOf as digitsOf } from '../src/ui/options/cosmologies';
import { alexander, linking } from './links';

const engine = createEngine();
const AE3: AlgebraSpec = { family: 'A', rank: 1, ext: 1 };
const knot = (...eras: number[]) => engine.cosmology(AE3, eras);
const { shortest } = engine.cosmologies(AE3);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0);
const PHI = (1 + Math.sqrt(5)) / 2;

/** Sequences of all kinds: long eras, many eras, glides. */
const SAMPLES: number[][] = [
  [1, 2],
  [2, 1],
  [2, 2, 1, 1],
  [2, 1, 1, 1],
  [3, 1, 1, 2],
  [1, 1, 2],
  [9, 1],
  [1, 1, 1, 2, 1, 2],
  [9, 9, 9, 9, 9, 9, 9, 8],
  [1, 2, 3, 4, 5],
];

/** For it.each, which would spread the eras. */
const each = (list: number[][]) => list.map((eras) => [eras] as const);

type Matrix = [number, number, number, number];
const times = ([a, b, c, d]: Matrix, [e, f, g, h]: Matrix): Matrix => [
  a * e + b * g,
  a * f + b * h,
  c * e + d * g,
  c * f + d * h,
];

/** The product L^a₁ R^a₂ L^a₃ … in SL₂(ℤ), of two rounds for a glide. */
function word(eras: number[]): Matrix {
  const rounds = eras.length % 2 ? [...eras, ...eras] : eras;
  return rounds
    .map((a, i): Matrix => (i % 2 ? [1, 0, a, 1] : [1, a, 0, 1]))
    .reduce(times, [1, 0, 0, 1]);
}

const period = (k: ModularKnot) => k.times[k.times.length - 1];
const pointsOf = (k: ModularKnot) =>
  range(k.times.length).map((i) => Array.from(k.points.subarray(4 * i, 4 * i + 4)));

group('lengths', () => {
  it.each(each(SAMPLES.slice(0, 8)))('eras %j: the knot closes after 2 arccosh(tr/2)', (eras) => {
    const k = knot(...eras);
    const [a, , , d] = word(eras);
    expect(period(k)).toBeCloseTo(2 * Math.acosh((a + d) / 2), 5);
    expect(k.length * (eras.length % 2 ? 2 : 1)).toBeCloseTo(2 * Math.acosh((a + d) / 2), 9);
  });

  it('single eras are the metallic means, the golden one the systole of the paper', () => {
    for (const n of range(9).map((i) => i + 1))
      expect(knot(n).length).toBeCloseTo(2 * Math.log((n + Math.sqrt(n * n + 4)) / 2), 12);
    expect(shortest[0].eras).toEqual([1]);
    expect(shortest[0].length).toBeCloseTo(0.96242365, 8);
    expect(knot(2).length).toBeCloseTo(2 * Math.log(1 + Math.SQRT2), 12);
    expect(knot(4).length).toBeCloseTo(3 * knot(1).length, 12);
  });

  /** Classes of forms ax² + bxy + cy² of discriminant D: the cycles of Gauss's reduced ones. */
  function classes(D: number): number {
    const root = Math.sqrt(D);
    const left = new Set<string>();
    for (let b = 1; b < root; b++)
      for (let a = -D; a <= D; a++) {
        if (!a || (b * b - D) % (4 * a)) continue;
        if (Math.abs(root - 2 * Math.abs(a)) < b) left.add([a, b, (b * b - D) / (4 * a)].join());
      }
    let cycles = 0;
    for (const first of left) {
      cycles++;
      for (let form = first; left.delete(form);) {
        const [, b, c] = form.split(',').map(Number);
        // The reduced form (c, b′, c′) with b′ ≡ −b mod 2c.
        const next = range(4 * Math.abs(c) + 2 * Math.ceil(root))
          .map((i) => i - 2 * Math.abs(c) - Math.ceil(root))
          .find((x) => (x + b) % (2 * c) === 0 && left.has([c, x, (x * x - D) / (4 * c)].join()));
        if (next === undefined) break;
        form = [c, next, (next * next - D) / (4 * c)].join();
      }
    }
    return cycles;
  }

  it('there are as many of each trace as the paper says, and as classes of quadratic forms', () => {
    const glides = shortest.filter((k) => k.eras.length % 2);
    // A glide counts again as its odd powers: 1, 1, 1 has the trace 4.
    const odd = (s: number) =>
      glides.filter((k) => k.trace === s || k.trace ** 3 + 3 * k.trace === s).length;
    expect(range(6).map((i) => odd(i + 1))).toEqual([1, 1, 1, 2, 1, 2]);
    // The others count twice, with their mirror images; a glide counts by its even powers.
    const square = (s: number) => s * s + 2;
    const even = (t: number) =>
      2 * shortest.filter((k) => k.eras.length % 2 === 0 && k.trace === t).length +
      glides.filter((k) => square(k.trace) === t || square(k.trace) ** 2 - 2 === t).length;
    const traces = range(6).map((i) => i + 3);
    expect(traces.map(even)).toEqual([1, 2, 2, 3, 3, 4]);
    expect(traces.map((t) => classes(t * t - 4))).toEqual(traces.map(even));
  });
});

group('points of the 3-sphere', () => {
  it('are the invariants g₂ and g₃ of the lattice, stretched and squeezed by the flow', () => {
    const [era] = erasOf([2, 1, 1, 1]);
    const [u, v] = [era.centre + era.radius, era.radius - era.centre];
    for (const t of [-0.6, -0.2, 0, 0.3, 0.7]) {
      // The lattice of (1, −1) and (u, v), after the time t.
      const [e, f] = [Math.exp(t), Math.exp(-t)].map((x) => x / Math.sqrt(u + v));
      const [w1, w2] = [
        [e, -f],
        [e * u, f * v],
      ];
      // Σ 1/w⁴ and Σ 1/w⁶ over the points of a large disc, which has the symmetry to help.
      const [g2, g3] = [
        [0, 0],
        [0, 0],
      ];
      for (let m = -260; m <= 260; m++)
        for (let n = -260; n <= 260; n++) {
          const [x, y] = [m * w1[0] + n * w2[0], m * w1[1] + n * w2[1]];
          const r = x * x + y * y;
          if (!r || r > 3600) continue;
          const angle = Math.atan2(y, x);
          g2[0] += Math.cos(4 * angle) / r ** 2;
          g2[1] -= Math.sin(4 * angle) / r ** 2;
          g3[0] += Math.cos(6 * angle) / r ** 3;
          g3[1] -= Math.sin(6 * angle) / r ** 3;
        }
      const [X, Y] = [g2.map((x) => 20 * x), g3.map((x) => 140 * x)];
      // Scale to |X|² + |Y|² = 1, by bisection.
      let [low, high] = [1e-3, 1e3];
      const size = (s: number) =>
        Math.hypot(...X.map((x) => x * s ** 2), ...Y.map((y) => y * s ** 3));
      for (let k = 0; k < 100; k++) {
        const middle = Math.sqrt(low * high);
        if (size(middle) > 1) high = middle;
        else low = middle;
      }
      const d = w1[0] ** 2 + w1[1] ** 2;
      const tau: [number, number] = [
        (w2[0] * w1[0] + w2[1] * w1[1]) / d,
        (w2[1] * w1[0] - w2[0] * w1[1]) / d,
      ];
      const [dx, dy] = [era.centre - tau[0], -tau[1]];
      const eta: [number, number] = [-dy / era.radius, dx / era.radius];
      expect(Math.hypot(dx, dy)).toBeCloseTo(era.radius, 9);
      const expected = [...X.map((x) => x * low ** 2), ...Y.map((y) => y * low ** 3)];
      latticePoint(tau, eta).forEach((x, i) =>
        expect(Math.abs(x - expected[i])).toBeLessThan(2e-3),
      );
    }
  });

  it.each(each([...SAMPLES, [1], [9]]))('eras %j: a closed curve off the trefoil', (eras) => {
    const points = pointsOf(knot(...eras));
    points.at(-1)!.forEach((x, i) => expect(x).toBeCloseTo(points[0][i], 5));
    const gold = trefoil().points;
    points.forEach((p, i) => {
      expect(Math.hypot(...p)).toBeCloseTo(1, 5);
      if (i) expect(Math.hypot(...p.map((x, k) => x - points[i - 1][k]))).toBeLessThan(0.03);
    });
    let nearest = Infinity;
    for (let i = 0; i < points.length; i += 5)
      for (let j = 0; j < gold.length; j += 4)
        nearest = Math.min(nearest, Math.hypot(...points[i].map((x, k) => x - gold[j + k])));
    expect(nearest).toBeGreaterThan(0.08);
  });
});

group('links and knots', () => {
  const places = (points: Vec[]) =>
    points.map((p) => {
      const [x, y, z] = placeOf(apply(HOME, p));
      return [x + 0.137 * z, y - 0.211 * z, z];
    });
  const polygon = (k: ModularKnot) =>
    places(
      pointsOf(k)
        .slice(0, -1)
        .filter((_, i) => i % 2 === 0),
    );
  const { points: gold } = trefoil();
  const golden = places(range(300).map((i) => range(4).map((k) => gold[4 * 3 * i + k])));

  /** The winding number of X³ − Y² round 0: how often the curve links X³ = Y² (Milnor). */
  function winding(k: ModularKnot): number {
    const angles = pointsOf(k).map(([a, b, c, d]) =>
      Math.atan2(3 * a * a * b - b ** 3 - 2 * c * d, a ** 3 - 3 * a * b * b - c * c + d * d),
    );
    const steps = angles.slice(1).map((x, i) => {
      const step = (x - angles[i]) / (2 * Math.PI);
      return step - Math.round(step);
    });
    return steps.reduce((s, x) => s + x, 0);
  }

  /** The Rademacher function of a matrix, from a Dedekind sum. */
  function rademacher([a, , c, d]: Matrix): number {
    const saw = (x: number) => (Number.isInteger(x) ? 0 : x - Math.floor(x) - 0.5);
    const sum = range(c).reduce((s, n) => s + saw(n / c) * saw((n * d) / c), 0);
    return (a + d) / c - 12 * sum - 3 * Math.sign(c * (a + d));
  }

  it('the golden curve is a trefoil', () => expect(alexander(golden)).toBe(4 - 2 + 1));

  it.each(each([...SAMPLES.slice(0, 8), ...shortest.map((k) => k.eras)]))(
    'eras %j: the linking number, by three independent counts (Ghys)',
    (eras) => {
      const k = knot(...eras);
      expect(winding(k)).toBeCloseTo(k.linking, 6);
      expect(rademacher(word(eras))).toBeCloseTo(k.linking, 6);
      expect(linking(polygon(k), golden)).toBe(k.linking);
    },
  );

  it.each(each([[1], [9], [9, 9, 1, 1], ...SAMPLES.slice(0, 8)]))(
    'eras %j: the genus is half the degree of the Alexander polynomial (Birman and Williams)',
    (eras) => {
      const k = knot(...eras);
      // It is monic, so that at a large t it is about t to its degree.
      const t = 4096;
      const degree = Math.log(alexander(polygon(k), t)) / Math.log(t);
      expect(Math.round(degree)).toBe(2 * k.genus);
      expect(Math.abs(degree - 2 * k.genus)).toBeLessThan(0.01);
      if (k.genus === 1) expect(alexander(polygon(k))).toBe(3);
    },
  );

  it('the mirror image begins with the next era', () => {
    const [image, other] = [mirrored(knot(3, 1, 1, 2)), knot(1, 1, 2, 3)];
    expect([image.eras, image.linking]).toEqual([other.eras, other.linking]);
    const [a, b] = [image, other].map(pointsOf);
    for (const p of a) {
      const near = Math.min(...b.map((q) => Math.hypot(...p.map((x, k) => x - q[k]))));
      expect(near).toBeLessThan(0.011);
    }
  });
});

group('the ball in the triangle', () => {
  const t = realiseTriangle(rootGram(buildAlgebra(AE3), engine.cosmologies(AE3).roots));
  const { right, third, coordinate } = modularFrame(t);
  const place = (k: { folded: Float64Array }, i: number) =>
    Array.from(k.folded.subarray(3 * i, 3 * i + 3));

  it('the golden trajectory is the one on the axis of the Coxeter element', () => {
    const k = knot(1);
    const roots = engine.cosmologies(AE3).roots;
    const axis = engine.billiard(AE3, roots, { start: 'axis', angle: 0, bounces: 12, base: 0 });
    for (let i = 0; i < k.bounces.length; i++) {
      const same = range(12).filter(
        (j) => Math.hypot(...place(k, i).map((x, c) => x - axis.folded[3 * j + c])) < 1e-7,
      );
      expect(same.length).toBeGreaterThan(0);
      for (const j of same) expect(k.walls[i] & (1 << axis.walls[j])).toBeTruthy();
    }
  });

  /**
   * A ball sent from the centre towards [a₁; a₂, …] comes ever closer to the periodic trajectory with
   * these eras: after a while it hits the same walls at the same places and times.
   */
  it.each(
    each([
      [3, 1, 1, 2],
      [2, 1, 1, 1],
      [1, 3],
      [2, 5],
      [4, 1, 2],
      [1, 2, 3, 4],
    ]),
  )('eras %j: the bounces are those of the Billiard view', (eras) => {
    const [{ centre, radius }] = erasOf(eras);
    const end = (angle: number) =>
      coordinate([1, Math.cos(angle), Math.sin(angle)]) - centre - radius;
    const steps = range(720).map((i) => (Math.PI * i) / 360);
    const at = steps.findIndex(
      (a, i) => i && end(steps[i - 1]) * end(a) < 0 && Math.abs(end(a)) < 1,
    );
    let [low, high] = [steps[at - 1], steps[at]];
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (end(low) * end(middle) < 0) high = middle;
      else low = middle;
    }
    const roots = engine.cosmologies(AE3).roots;
    const ball = engine.billiard(AE3, roots, { start: 'centre', angle: low, bounces: 60, base: 0 });
    const k = knot(...eras);
    const count = k.walls.length;
    const [first, last] = [6, 14].map((x) =>
      range(60).find((i) => Math.acosh(ball.unfolded[3 * i]) > x)!,
    );
    expect(last - first).toBeGreaterThan(5);
    const near = (i: number, j: number) =>
      Math.hypot(...place(k, i).map((x, c) => x - ball.folded[3 * j + c]));
    // The trajectory may come by a place twice, in either direction: look at a few bounces.
    const off = (i: number) => range(4).reduce((s, d) => s + near((i + d) % count, first + d), 0);
    let i = range(count).reduce((a, b) => (off(b) < off(a) ? b : a));
    for (let j = first; j < last; j++, i = (i + 1) % count) {
      expect(near(i, j)).toBeLessThan(0.02);
      expect(k.walls[i]).toBe(1 << ball.walls[j]);
      const [x, y] = [j, j + 1].map((b) => Array.from(ball.unfolded.subarray(3 * b, 3 * b + 3)));
      const way = Math.acosh(x[0] * y[0] - x[1] * y[1] - x[2] * y[2]);
      const next = (i + 1) % count;
      expect(k.bounces[next] + (next ? 0 : k.length) - k.bounces[i]).toBeCloseTo(way, 1);
    }
  });

  it.each(each([...SAMPLES, [1], [9]]))('eras %j: it is reflected at every bounce', (eras) => {
    const k = knot(...eras);
    const count = k.walls.length;
    const form = (a: Vec, b: Vec) => -a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    /** The direction in which a geodesic leaves a towards b. */
    const towards = (a: Vec, b: Vec) => {
      const v = b.map((x, i) => x + form(a, b) * a[i]);
      const size = Math.sqrt(form(v, v));
      return v.map((x) => x / size);
    };
    range(count).forEach((i) => {
      const time = (j: number) => k.bounces[j % count] + k.length * Math.floor(j / count);
      // Between bounces that all but coincide in a corner no direction can be read.
      if (time(i + count) - time(i + count - 1) < 1e-3 || time(i + 1) - time(i) < 1e-3) return;
      const [before, here, after] = [i + count - 1, i, i + 1].map((j) => place(k, j % count));
      expect(form(here, here)).toBeCloseTo(-1, 9);
      const [come, go] = [towards(here, before), towards(here, after)];
      const walls = [0, 1, 2].filter((w) => k.walls[i] & (1 << w));
      t.covectors.forEach((c, w) => {
        if (walls.includes(w)) expect(dot(c, here)).toBeCloseTo(0, 7);
        else expect(dot(c, here)).toBeGreaterThan(0);
      });
      // In a corner of angle π/m the reflections alternate, m of them.
      const m = walls.length === 2 ? t.m[3 - walls[0] - walls[1]] : 1;
      let v = come.map((x) => -x);
      for (const r of range(m)) {
        const w = walls[r % walls.length];
        const size = 2 * dot(t.covectors[w], v);
        v = v.map((x, j) => x - size * t.vectors[w][j]);
      }
      v.forEach((x, j) => expect(x).toBeCloseTo(go[j], 5));
    });
    // Series: the wall x = 0, whose images are the Farey tessellation, is hit once for each epoch.
    const hits = Array.from(k.walls).filter((w) => w & (1 << right)).length;
    expect(hits).toBe(eras.reduce((s, a) => s + a, 0));
    expect(Array.from(k.walls).some((w) => w & (1 << third))).toBe(true);
  });

  it('the ball of the card is on the wall it lights, and in the era counted', () => {
    const k = knot(3, 1, 1, 2);
    k.bounces.forEach((time, i) => {
      const { at, lit } = ballAt(k, time);
      const [x, y, z] = place(k, i);
      expect(at[0]).toBeCloseTo(y / (1 + x), 9);
      expect(at[1]).toBeCloseTo(-z / (1 + x), 9);
      lit.forEach((l, w) => k.walls[i] & (1 << w) && expect(l).toBeCloseTo(1, 9));
    });
    expect(Array.from(k.starts, (s) => eraAt(k, s + 0.01))).toEqual([0, 1, 2, 3]);
    expect(eraAt(knot(2), knot(2).length + 0.1)).toBe(1);
  });
});

/** As in catalogue.test.ts. */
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))(
  '%s: a slice (2, 3, ∞) of real roots, the whole billiard where there are only three',
  (_, spec) => {
    const { algebra, roots, whole, mirrors } = engine.cosmologies(spec);
    expect(algebra).toEqual({ ...spec, ext: spec.ext || 1 });
    const alg = buildAlgebra(algebra);
    expect(roots.every((r) => isRealRoot(alg, r))).toBe(true);
    expect([...realiseTriangle(rootGram(alg, roots)).m].sort()).toEqual([0, 2, 3]);
    expect(whole).toBe(alg.size === 3);
    if (whole) expect(roots.map(String).sort()).toEqual(['0,0,1', '0,1,0', '1,0,0']);
    for (let i = 0; i < mirrors.length; i += 3)
      expect(-(mirrors[i] ** 2) + mirrors[i + 1] ** 2 + mirrors[i + 2] ** 2).toBeCloseTo(1, 6);
    expect(engine.cosmology(spec, [1, 2]).walls.length).toBe(6);
  },
);

group('words', () => {
  it('writes lengths by the units they come from', () => {
    expect([1, 2, 3, 4].map((s) => unitText(s, true))).toEqual([
      '(1 + √5)/2',
      '1 + √2',
      '(3 + √13)/2',
      '2 + √5',
    ]);
    expect([3, 4, 6, 7].map((t) => unitText(t, false))).toEqual([
      '(3 + √5)/2',
      '2 + √3',
      '3 + 2√2',
      '(7 + 3√5)/2',
    ]);
    expect((7 + 3 * Math.sqrt(5)) / 2).toBeCloseTo(PHI ** 4, 9);
  });

  it('reads the eras as digits, and a sequence that repeats as its period', () => {
    const digits = (eras: number) => digitsOf({ eras, others: 0, speed: 100 });
    expect(digits(3112)).toEqual([3, 1, 1, 2]);
    expect(digits(1020)).toEqual([1, 2]);
    expect(digits(0)).toEqual([1]);
    expect(digits(1234567891)).toHaveLength(8);
    expect(knot(1, 2, 1, 2).eras).toEqual([1, 2]);
    expect(knot(2, 2).eras).toEqual([2]);
  });
});
