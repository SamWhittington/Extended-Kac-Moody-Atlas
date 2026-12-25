import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Knots } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra } from '../src/engine/algebra/algebra';
import { coxeterMatrix, coxeterOrder } from '../src/engine/algebra/coxeter';
import { flowParts, fraction } from '../src/engine/algebra/flow';
import { determinant } from '../src/engine/linalg/exact';
import { flowPoint } from '../src/math/flow';
import { apply } from '../src/math/forms';
import { opening } from '../src/render/knots/opening';
import { curveOf, pairOf, spanOf, strands } from '../src/render/knots/strands';
import { unroll } from '../src/render/sphere3/projection';
import { Turning } from '../src/render/sphere3/Turning';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const show = (name: string, pair = 0) => engine.knots(spec(name), { pair });
const PHI = (1 + Math.sqrt(5)) / 2;
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  Array.from(a).reduce((s, x, i) => s + x * b[i], 0);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

const bead = (k: Knots, b: number) =>
  flowPoint(pairOf(k), curveOf(k, k.beadCurve[b]), k.beadTime[b]);
const root = (k: Knots, i: number) => Array.from(k.roots.subarray(i * k.size, (i + 1) * k.size));

/** The exponents and Coxeter numbers of the Bourbaki plates. */
const EXPONENTS: [string, number, number[]][] = [
  ['A1', 2, [1]],
  ['A2', 3, [1, 2]],
  ['A4', 5, [1, 2, 3, 4]],
  ['A12', 13, range(12).map((i) => i + 1)],
  ['B2', 4, [1, 3]],
  ['B3', 6, [1, 3, 5]],
  ['C5', 10, [1, 3, 5, 7, 9]],
  ['D4', 6, [1, 3, 3, 5]],
  ['D7', 12, [1, 3, 5, 6, 7, 9, 11]],
  ['D12', 22, [1, 3, 5, 7, 9, 11, 11, 13, 15, 17, 19, 21]],
  ['E6', 12, [1, 4, 5, 7, 8, 11]],
  ['E7', 18, [1, 5, 7, 9, 11, 13, 17]],
  ['E8', 30, [1, 7, 11, 13, 17, 19, 23, 29]],
  ['F4', 12, [1, 5, 7, 11]],
  ['G2', 6, [1, 5]],
];

group('finite algebras', () => {
  it.each(EXPONENTS)('%s: w turns the parts by m/h for h = %i and the exponents', (name, h, ms) => {
    const { parts } = show(name);
    expect(parts.map((p) => p.turns * h)).toHaveLength(ms.length);
    parts.forEach((p, i) => expect(p.turns * h).toBeCloseTo(ms[i], 12));
  });

  it.each(EXPONENTS)(
    '%s: every orbit of w has h = %i roots, and there are r (Kostant)',
    (name, h, ms) => {
      const k = show(name);
      expect(k.orbit.length + k.hidden).toBe(h * ms.length);
      const orbits = new Map<number, number>();
      for (const s of k.rootSeed) orbits.set(s, (orbits.get(s) ?? 0) + 1);
      expect([...orbits.values()].every((n) => n === h)).toBe(true);
      if (!k.hidden) expect(orbits.size).toBe(ms.length);
    },
  );

  it.each(['A4', 'B4', 'D5', 'E6', 'F4', 'E8', 'A7'])(
    '%s: a strand through exponents m₁, m₂ closes as an (m₁, m₂)/gcd torus knot',
    (name) => {
      const [, h, ms] = EXPONENTS.find((e) => e[0] === name) ?? [name, 0, []];
      const { parts } = show(name);
      for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++) {
          const k = show(name, 100 * (i + 1) + j + 1);
          const number = h || engine.describe(spec(name)).finite!.coxeterNumber;
          const [m, n] = ms.length
            ? [ms[i], ms[j]]
            : [parts[i].turns * number, parts[j].turns * number].map(Math.round);
          expect(k.winding).toEqual([m / gcd(m, n), n / gcd(m, n)]);
          // Whole orbits: the curve comes back to its start, and not before.
          k.closed.forEach((c, at) => {
            expect(c).toBe(1);
            const [from, to] = spanOf(k, at);
            const [p, q] = [from, to].map((t) => flowPoint(pairOf(k), curveOf(k, at), t));
            expect(Math.hypot(...p.map((x, a) => x - q[a]))).toBeLessThan(1e-9);
            const half = flowPoint(pairOf(k), curveOf(k, at), from + (to - from) / 2);
            expect(Math.hypot(...p.map((x, a) => x - half[a]))).toBeGreaterThan(1e-3);
          });
        }
    },
  );

  /** How many points lie at each inner product from a given one, rounded to 6 places. */
  const shells = (points: number[][], from: number[]) => {
    const count = new Map<string, number>();
    for (const p of points) {
      const key = (Math.round(dot(p, from) * 1e6) / 1e6 + 0).toFixed(6);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    return [...count].sort((a, b) => Number(b[0]) - Number(a[0]));
  };

  it('E8 in the exponents 1 and 11 is the 600-cell twice, φ apart (Coxeter; Moody and Patera)', () => {
    const k = show('E8');
    expect(k.pair.map((i) => Math.round(30 * k.parts[i].turns))).toEqual([1, 11]);
    const points = k.beadTime.length;
    expect(points).toBe(120);
    const all = range(points).map((b) => bead(k, b));
    // The sections of the 600-cell from a vertex: Coxeter, Regular Polytopes, Table V(iii).
    const sections = [1, PHI / 2, 0.5, 1 / (2 * PHI), 0].map((c) => c.toFixed(6));
    const expected = [1, 12, 20, 12, 30].map((n, i) => [sections[i], n]);
    for (const p of all) {
      const found = shells(all, p);
      expect(found.slice(0, 5)).toEqual(expected);
      expect(found.map((s) => s[1])).toEqual([1, 12, 20, 12, 30, 12, 20, 12, 1]);
    }
    for (let i = 0; i < 240; i += 2) {
      expect(k.rootBead[i]).toBe(k.rootBead[i + 1]);
      expect(k.rootLength[i] / k.rootLength[i + 1]).toBeCloseTo(PHI, 6);
    }
  });

  it('D4 is the 24-cell, and F4 that and its dual', () => {
    const k = show('D4');
    const all = range(24).map((b) => bead(k, b));
    // Its sections from a vertex: 1, 8, 6, 8, 1.
    for (const p of all)
      expect(shells(all, p)).toEqual([
        ['1.000000', 1],
        ['0.500000', 8],
        ['0.000000', 6],
        ['-0.500000', 8],
        ['-1.000000', 1],
      ]);
    // Nothing is lost in four dimensions: every root keeps its length.
    k.rootLength.forEach((l) => expect(l).toBeCloseTo(Math.SQRT2, 6));
    const f = show('F4');
    expect(f.beadTime.length).toBe(48);
    const of = (orbit: number) =>
      range(48)
        .filter((b) => f.orbit[f.rootBead.indexOf(b)] === orbit)
        .map((b) => bead(f, b));
    for (const cell of [of(0), of(1)])
      expect(shells(cell, cell[0]).map((s) => s[1])).toEqual([1, 8, 6, 8, 1]);
    // The vertices of one are the centres of the 24 octahedra of the other, at 45° from 6 of them.
    expect(shells(of(1), of(0)[0])[0]).toEqual([Math.SQRT1_2.toFixed(6), 6]);
  });

  it('E6 in the exponents 1 and 5 folds onto F4: 24 long roots, and 24 pairs of short ones', () => {
    const k = show('E6');
    expect(k.beadTime.length).toBe(48);
    const per = range(48).map((b) => k.rootBead.filter((x) => x === b).length);
    expect([1, 2].map((n) => per.filter((x) => x === n).length)).toEqual([24, 24]);
    k.rootLength.forEach((l, i) =>
      expect(l).toBeCloseTo(per[k.rootBead[i]] === 1 ? Math.SQRT2 : 1, 6),
    );
  });
});

group('the flow', () => {
  const all = ['A1', 'A2', 'A5', 'B3', 'D6', 'E7', 'G2', 'A2+0', 'D5+0', 'E8+0', 'A4(2)+0'];
  const more = ['A1+1', 'A1+2', 'A2+1', 'C2+2', 'F4+1', 'E8+1', 'A12+10', 'D4(3)+1', 'A2(2)+1'];

  it.each([...all, ...more])('%s: after the time 1 it is w itself', (name) => {
    const alg = buildAlgebra(spec(name));
    const w = coxeterMatrix(alg.cartan, coxeterOrder(alg.cartan).order);
    for (const p of flowParts(alg)) {
      for (const [i] of alg.cartan.entries()) {
        const e = alg.cartan.map((_, j) => (i === j ? 1 : 0));
        const [x, y] = [p.x[i], p.y[i]];
        const image = apply(w, e);
        const [u, v] = [dot(p.x, image), dot(p.y, image)];
        const a = 2 * Math.PI * p.turns;
        const [f, g] =
          p.kind === 'turn'
            ? [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y]
            : p.kind === 'stretch'
              ? [Math.exp(p.rate) * x, Math.exp(-p.rate) * y]
              : [x, y + p.rate * x];
        expect(Math.hypot(u - f, v - g)).toBeLessThan(1e-8);
      }
    }
  });

  it.each([...all, ...more])('%s: the parts of a root make up its length (β, β)', (name) => {
    const alg = buildAlgebra(spec(name));
    const parts = flowParts(alg);
    // Every real plane occurs twice, as z and z̄, and an axis that w reverses once.
    const alone = parts.filter((p) => p.turns === 0.5).length % 2;
    alg.cartan.forEach((_, i) => {
      let square = 0;
      let halves = 0;
      for (const p of parts) {
        const [x, y] = [p.x[i], p.y[i]];
        if (p.kind === 'stretch') square -= 2 * x * y;
        else if (p.kind === 'shift') square += x * x;
        else if (p.turns < 0.5) square += x * x + y * y;
        else if (p.turns === 0.5) {
          halves++;
          const single = alone && halves === parts.filter((q) => q.turns === 0.5).length;
          square += (x * x + y * y) / (single ? 1 : 2);
        }
      }
      // Where w fixes an axis besides, that is the difference: none of these algebras has one.
      expect(square).toBeCloseTo(alg.gram[i][i] / alg.den, 8);
    });
  });

  /** The arms of the diagram less its branching node (Dlab and Ringel): w turns by j/p. */
  it.each([
    ['D4+0', [2, 2, 2]],
    ['D7+0', [2, 2, 5]],
    ['E6+0', [2, 3, 3]],
    ['E7+0', [2, 3, 4]],
    ['E8+0', [2, 3, 5]],
    ['A5+0', [3, 3]],
    ['B6+0', [2, 5]],
    ['C5+0', [5]],
    ['F4+0', [2, 3]],
    ['G2+0', [2]],
  ] as [string, number[]][])(
    '%s: the affine Coxeter element has the periods %j',
    (name, periods) => {
      const { parts } = show(name);
      const expected = periods
        .flatMap((p) => range(p - 1).map((j) => (j + 1) / p))
        .sort((a, b) => a - b);
      const turns = parts.filter((p) => p.kind === 'turn').map((p) => p.turns);
      expect(turns).toHaveLength(expected.length);
      turns.forEach((t, i) => expect(t).toBeCloseTo(expected[i], 12));
    },
  );

  it('stretches by the Salem numbers known: Lehmer’s for E10, φ² for AE3', () => {
    const lambda = (name: string) => Math.exp(show(name).parts.at(-1)!.rate);
    expect(lambda('E8+1')).toBeCloseTo(1.17628081825991, 10);
    expect(lambda('A1+1')).toBeCloseTo(PHI ** 2, 10);
    // The least Salem number of degree four, a root of t⁴ − t³ − t² − t + 1.
    expect(lambda('G2+1')).toBeCloseTo(1.72208380573904, 10);
  });

  it('recognises fractions, and leaves other angles alone', () => {
    expect(fraction(11 / 30)).toEqual([11, 30]);
    expect(fraction(0.5)).toEqual([1, 2]);
    expect(fraction(0.1745)).toBeNull();
  });
});

/** Strand c of a picture as a closed polygon in the ball, seen from a direction in general position. */
function polygon(k: Knots, c: number, points = 900): number[][] {
  const turn = opening(k);
  const [from, to] = spanOf(k, c);
  return range(points).map((i) => {
    const p = flowPoint(pairOf(k), curveOf(k, c), from + ((to - from) * i) / points);
    const [x, y, z] = unroll(apply(turn, p));
    return [x + 0.137 * z, y - 0.211 * z, z];
  });
}

interface Crossing {
  /** Where on either polygon, as edge + share of it, and which way the upper strand crosses. */
  over: number;
  under: number;
  sign: number;
}

/** Where polygon a passes over polygon b, seen along the third axis. */
function crossings(a: number[][], b: number[][]): Crossing[] {
  const found: Crossing[] = [];
  const next = (p: number[][], i: number) => p[(i + 1) % p.length];
  a.forEach((p, i) => {
    const q = next(a, i);
    b.forEach((r, j) => {
      if (a === b && (i === j || (i + 1) % a.length === j || (j + 1) % a.length === i)) return;
      const s = next(b, j);
      const [ux, uy, vx, vy] = [q[0] - p[0], q[1] - p[1], s[0] - r[0], s[1] - r[1]];
      const det = ux * vy - uy * vx;
      const [wx, wy] = [r[0] - p[0], r[1] - p[1]];
      const [t, m] = [(wx * vy - wy * vx) / det, (wx * uy - wy * ux) / det];
      if (!(t >= 0 && t < 1 && m >= 0 && m < 1)) return;
      if (p[2] + t * (q[2] - p[2]) > r[2] + m * (s[2] - r[2]))
        found.push({ over: i + t, under: j + m, sign: Math.sign(det) });
    });
  });
  return found;
}

/** The linking number: the signed count of the places where one passes over the other. */
const linking = (a: number[][], b: number[][]) =>
  Math.abs(crossings(a, b).reduce((s, c) => s + c.sign, 0));

/** The Alexander polynomial at t = 2, up to a power of 2, from the crossings of a diagram. */
function alexander(p: number[][]): number {
  const all = crossings(p, p).sort((a, b) => a.under - b.under);
  const n = all.length;
  if (n < 2) return 1;
  // Arc k runs from the crossing k − 1, where it comes up, to the crossing k, where it goes under.
  const arc = (at: number) => {
    const k = all.findIndex((c) => at < c.under);
    return k < 0 ? 0 : k;
  };
  const rows = all.map((c, k) => {
    const row = Array<number>(n).fill(0);
    const [before, after] = c.sign > 0 ? [k, (k + 1) % n] : [(k + 1) % n, k];
    row[arc(c.over)] += 1 - 2;
    row[before] += 2;
    row[after] -= 1;
    return row;
  });
  let d = determinant(rows.slice(1).map((r) => r.slice(1)));
  if (d < 0n) d = -d;
  while (d && d % 2n === 0n) d /= 2n;
  return Number(d);
}

group('knots and links', () => {
  /** Δ(t) = (t^{pq} − 1)(t − 1)/((t^p − 1)(t^q − 1)) for the torus knot (p, q), at t = 2. */
  const torus = (p: number, q: number) => (2 ** (p * q) - 1) / ((2 ** p - 1) * (2 ** q - 1));

  it('the formula gives the tabulated polynomials of 3₁, 5₁ and 8₁₉', () => {
    expect(torus(2, 3)).toBe(4 - 2 + 1);
    expect(torus(2, 5)).toBe(16 - 8 + 4 - 2 + 1);
    expect(torus(3, 4)).toBe(64 - 32 + 8 - 2 + 1);
  });

  it.each([
    ['A2', 0, 1, 2],
    ['A4', 203, 2, 3],
    ['E6+0', 0, 2, 3],
    ['E7+0', 0, 3, 4],
    ['E8+0', 0, 3, 5],
    ['B3', 203, 3, 5],
    ['F4', 0, 1, 5],
    ['E8', 0, 1, 11],
  ])(
    '%s, pair %i: the strands as drawn are (%i, %i) torus knots, linked pq times',
    (name, pair, p, q) => {
      const k = show(name, pair);
      const [least, most] = [...k.winding!].sort((a, b) => a - b);
      expect([least, most]).toEqual([p, q]);
      // The circles where one coordinate vanishes are not such knots.
      const knots = range(k.closed.length)
        .filter((c) => {
          const s = curveOf(k, c);
          return Math.hypot(s[0], s[1]) > 1e-6 && Math.hypot(s[2], s[3]) > 1e-6;
        })
        .map((c) => polygon(k, c));
      expect(knots.length).toBeGreaterThan(1);
      for (const a of knots.slice(0, 2)) expect(alexander(a)).toBe(torus(p, q));
      knots.forEach((a, i) => knots.slice(i + 1).forEach((b) => expect(linking(a, b)).toBe(p * q)));
    },
  );
});

group('the picture', () => {
  it('unrolls the 3-sphere: distances from −e₄ are true, and great circles through it straight', () => {
    const at = (d: number, u: number[]) => unroll([...u.map((x) => x * Math.sin(d)), -Math.cos(d)]);
    const u = [2 / 7, -3 / 7, 6 / 7];
    for (const d of [0.01, 0.7, 1.9, 3.1])
      at(d, u).forEach((x, i) => expect(x).toBeCloseTo((d / Math.PI) * u[i], 12));
    expect(unroll([0, 0, 0, -1])).toEqual([0, 0, 0]);
  });

  it('turns the 3-sphere by rotations, and moves its centre as the hand does', () => {
    const t = new Turning();
    t.move([0.1, 0, 0]);
    // What was at the centre has moved to the right.
    const p = unroll(apply(t.matrix, [0, 0, 0, -1]));
    expect(p[0]).toBeCloseTo(0.1 / Math.PI, 12);
    for (let i = 0; i < 3000; i++) t.move([0.03, -0.02, 0.05]);
    const m = t.matrix;
    m.forEach((r, i) => m.forEach((s, j) => expect(dot(r, s)).toBeCloseTo(i === j ? 1 : 0, 12)));
  });

  it.each(['E8', 'A1', 'G2+0', 'E8+1'])(
    '%s: points evenly along the strands, with a frame',
    (name) => {
      const k = show(name);
      const s = strands(k, k.torus);
      const texels = s.texture.image.data as unknown as Float32Array;
      const read = (i: number, j: number) => texels.subarray(16 * i + 4 * j, 16 * i + 4 * j + 4);
      for (let c = 0; c < k.closed.length; c++) {
        let [least, most] = [Infinity, 0];
        for (let i = s.starts[c]; i < s.starts[c + 1]; i++) {
          const [p, n, t] = [0, 1, 2].map((j) => read(i, j));
          for (const [a, b, x] of [
            [p, p, 1],
            [n, n, 1],
            [t, t, 1],
            [p, n, 0],
            [p, t, 0],
            [n, t, 0],
          ] as const)
            expect(dot(a, b)).toBeCloseTo(x, 5);
          if (i + 1 === s.starts[c + 1]) continue;
          const q = read(i + 1, 0);
          const way = Math.hypot(...Array.from(p).map((x, j) => x - q[j]));
          [least, most] = [Math.min(least, way), Math.max(most, way)];
        }
        expect(most / least).toBeLessThan(1.2);
        expect(most).toBeLessThan(0.05);
      }
    },
  );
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s has a picture', (_, s) => {
  const k = engine.knots(s, { pair: 0 });
  const alg = buildAlgebra(s);
  const rows = k.pair.flatMap((i) => {
    const p = flowParts(alg)[i];
    return p ? [p.x, p.y] : [];
  });
  const curves = k.closed.length;
  expect(curves).toBeGreaterThan(0);
  expect(curves).toBeLessThanOrEqual(120);
  expect(k.beadTime.length).toBeGreaterThan(1);
  expect(k.beadTime.length).toBeLessThan(2500);
  for (const a of [k.curves, k.spans, k.beadTime, k.rootLength])
    expect(a.every(Number.isFinite)).toBe(true);
  // Every root lies where its bead is.
  for (let i = 0; i < k.orbit.length; i++) {
    const at = rows.map((r) => dot(r, root(k, i)));
    const size = Math.hypot(...at);
    const b = bead(k, k.rootBead[i]);
    expect(Math.hypot(...b.map((x, j) => x - (at[j] ?? 0) / size))).toBeLessThan(1e-4);
  }
  k.beadTime.forEach((t, b) => {
    const [from, to] = spanOf(k, k.beadCurve[b]);
    expect(t).toBeGreaterThanOrEqual(from - 1e-6);
    expect(t).toBeLessThanOrEqual(to + 1e-6);
  });
});
