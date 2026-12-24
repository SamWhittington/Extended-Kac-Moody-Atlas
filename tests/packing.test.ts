import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, LatticePacking, OrbitPacking, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { ETA, inverseOf, partOf, rotationAbout, similarity } from '../src/render/marbles/moebius';
import { apply, identity, mul, type Mat } from '../src/math/forms';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const orbitOf = (name: string, g: Subgroup, balls = 3000) =>
  engine.packing(spec(name), g.roots, { balls }).orbit!;
const latticeOf = (name: string) => engine.packing(spec(name), [], { balls: 0 }).lattice!;

/** Determinant and adjugate of an integer matrix, exactly. */
function adjugate(m: number[][]): { det: bigint; adj: bigint[][] } {
  const det = (a: bigint[][]): bigint =>
    a.length === 0
      ? 1n
      : a[0].reduce(
          (s, x, j) =>
            s + (j % 2 ? -1n : 1n) * x * det(a.slice(1).map((r) => r.filter((_, k) => k !== j))),
          0n,
        );
  const big = m.map((r) => r.map(BigInt));
  const minor = (i: number, j: number) =>
    det(big.filter((_, a) => a !== i).map((r) => r.filter((_, b) => b !== j)));
  return {
    det: det(big),
    adj: big.map((_, i) => big.map((_, j) => ((i + j) % 2 ? -1n : 1n) * minor(j, i))),
  };
}

/** The first weights of the orbits of the spacelike ω_k, met breadth first, over the ω_i. */
function weights(cartan: number[][], spacelike: number[], limit: number): [number, number[]][] {
  return spacelike.flatMap((k) => {
    const start = cartan.map((_, i): number => (i === k ? 1 : 0));
    const seen = new Set([start.join()]);
    const queue = [start];
    for (const c of queue) {
      if (queue.length >= limit) break;
      for (let i = 0; i < c.length; i++) {
        const next = c.map((x, j) => x - c[i] * cartan[j][i]);
        if (!seen.has(next.join())) {
          seen.add(next.join());
          queue.push(next);
        }
      }
    }
    return queue.map((c) => [k, c] as [number, number[]]);
  });
}

group('Boyd–Maxwell packings', () => {
  it.each(['G2+2', 'A2+2', 'C2+2', 'E8+2', 'E8+1', 'A3+1', 'A1+2', 'A2(2)+2', 'G2+1'])(
    '%s: no two balls overlap, and some touch, in exact arithmetic',
    (name) => {
      let touching = 0;
      for (const g of engine.packings(spec(name)).slice(0, 5)) {
        // Symmetrise the Cartan matrix: (β_i, β_j) = d_i a_ij with integers d_i.
        const n = g.cartan.length;
        const d = Array<number>(n).fill(0);
        d[0] = 12 ** 4;
        for (let pass = 0; pass < n; pass++)
          for (let i = 0; i < n; i++)
            for (let j = 0; j < n; j++)
              if (d[i] && !d[j] && g.cartan[i][j]) d[j] = (d[i] * g.cartan[i][j]) / g.cartan[j][i];
        const gram = g.cartan.map((r, i) => r.map((a) => d[i] * a));
        expect(gram.flat().every(Number.isInteger)).toBe(true);
        const { det, adj } = adjugate(gram);
        expect(det < 0n).toBe(true);
        // ⟨ω_i, ω_j⟩ = d_i d_j (gram⁻¹)_ij: up to a positive factor, −adj_ij d_i d_j.
        const form = adj.map((r, i) => r.map((x, j) => -x * BigInt(d[i]) * BigInt(d[j])));
        const pair = (a: number[], b: number[]) =>
          form.reduce(
            (s, r, i) => s + BigInt(a[i]) * r.reduce((t, x, j) => t + x * BigInt(b[j]), 0n),
            0n,
          );
        const spacelike = form.flatMap((r, i) => (r[i] > 0n ? [i] : []));
        expect(orbitOf(name, g, 200).shells.map((s) => s.node)).toEqual(spacelike);
        const list = weights(g.cartan, spacelike, 60);
        list.forEach(([j, a], x) =>
          list.slice(0, x).forEach(([k, b]) => {
            // Unit vectors pair to at most −1: p < 0 and p² ≥ |ω_j|² |ω_k|².
            const p = pair(a, b);
            const square = form[j][j] * form[k][k];
            expect(p < 0n && p * p >= square, `${coxeterSymbol(g.cartan)} ${a} ${b}`).toBe(true);
            if (p * p === square) touching++;
          }),
        );
      }
      expect(touching).toBeGreaterThan(0);
    },
  );

  it('fills the shell: the volumes of the balls add up towards that of the unit ball', () => {
    const g = engine.packings(spec('G2+2'))[0];
    const volume = (balls: number) => {
      const p = orbitOf('G2+2', g, balls);
      return seen(p, p.shells[0].frame).reduce((s, { k }) => s + (k > 0 ? k ** -3 : 0), 0);
    };
    const [some, more] = [volume(2000), volume(26000)];
    expect(more).toBeGreaterThan(some);
    expect(more).toBeGreaterThan(0.88);
    expect(more).toBeLessThan(1);
  });

  it('fills the sphere with disks', () => {
    const g = engine.packings(spec('A1+2'))[0];
    const p = orbitOf('A1+2', g, 40000);
    // A disk of angular radius θ, cot θ = v0, covers (1 − cos θ)/2 of the sphere.
    let area = 0;
    for (let i = 0; i < p.count; i++) {
      const v = p.balls[5 * i];
      area += (1 - v / Math.sqrt(1 + v * v)) / 2;
    }
    expect(area).toBeGreaterThan(0.99);
    expect(area).toBeLessThan(1.00001);
  });

  it('is the Apollonian gasket for six parallel pairs: Descartes’ circle theorem', () => {
    const list = engine.packings(spec('A2(2)+2'));
    const g = list.find((x) => coxeterSymbol(x.cartan) === '{∞, ∞, ∞, ∞, ∞, ∞}')!;
    const p = orbitOf('A2(2)+2', g, 4000);
    const fours = tangent(p, 4, 60);
    expect(fours.length).toBeGreaterThan(10);
    // Seen in a plane: the curvatures of the circles are pairings with a null vector.
    for (const four of fours) {
      const k = four.map(
        (i) => p.balls[5 * i] - (0.6 * p.balls[5 * i + 1] + 0.8 * p.balls[5 * i + 2]),
      );
      const [sum, squares] = [k.reduce((s, x) => s + x, 0), k.reduce((s, x) => s + x * x, 0)];
      expect(Math.abs(sum ** 2 - 2 * squares)).toBeLessThan(1e-3 * Math.max(1, squares));
    }
  });

  it('obeys the Soddy–Gosset theorem where five balls touch each other', () => {
    const found = engine.packings(spec('A2+2')).flatMap((g) => {
      if (g.roots.length < 5) return [];
      const p = orbitOf('A2+2', g, 3000);
      const balls = seen(p, p.shells[0].frame);
      return tangent(p, 5, 60).map((five) => five.map((i) => balls[i].k));
    });
    expect(found.length).toBeGreaterThan(0);
    for (const k of found) {
      const [sum, squares] = [k.reduce((s, x) => s + x, 0), k.reduce((s, x) => s + x * x, 0)];
      expect(Math.abs(sum ** 2 - 3 * squares)).toBeLessThan(1e-3 * Math.max(1, squares));
    }
  });

  it('is found for the simple roots of g⁺² over the rank-2 g and of A1⁺², not for hyperbolic groups', () => {
    for (const name of ['A2+2', 'B2+2', 'C2+2', 'G2+2', 'A1+2', 'D4(3)+2'])
      expect(engine.packings(spec(name))[0].standard, name).toBe(true);
    // A3⁺¹ = AE6 and G2⁺¹ are hyperbolic, of level 1: their fundamental weights are not spacelike.
    for (const name of ['A3+1', 'B3+1', 'C3+1', 'G2+1', 'A2+1'])
      expect(
        engine.packings(spec(name)).some((g) => g.standard),
        name,
      ).toBe(false);
  });

  it('the inverse word takes each ball to its weight, and the frame shows the shell outside', () => {
    const g = engine.packings(spec('C2+2'))[1];
    const p = orbitOf('C2+2', g);
    expect(p.shells.length).toBe(2);
    for (let i = 0; i < p.count; i += 37) {
      const w = rows(p.inverse.subarray(25 * i, 25 * i + 25));
      const back = apply(w, Array.from(p.balls.subarray(5 * i, 5 * i + 5)));
      const { ball } = p.shells.find((s) => s.node === p.node[i])!;
      back.forEach((x, k) => expect(x).toBeCloseTo(ball[k], 2));
    }
    for (const s of p.shells) {
      const image = apply(rows(s.frame), s.ball);
      [0, 0, 0, 0, 1].forEach((x, k) => expect(image[k]).toBeCloseTo(x, 9));
      // Every other ball lies within the unit ball.
      for (const { k, c } of seen(p, s.frame))
        if (k > 0) expect(Math.hypot(...c) + 1 / k).toBeLessThan(1 + 1e-4);
    }
  });
});

group('the lattice of translations', () => {
  it.each([
    ['A1', 2, 2],
    ['A2+0', 6, 6],
    ['G2+0', 6, 6],
    ['A3', 12, 12],
    ['B3+0', 12, 12],
    ['D4', 24, 12],
    ['F4+0', 24, 12],
    ['E6+0', 72, 12],
    ['E7', 126, 12],
    ['E8', 240, 12],
    ['A12+0', 156, 12],
    ['D12+0', 264, 12],
    ['C12+0', 24, 6],
    ['E6(2)+0', 24, 12],
    ['D4(3)+0', 6, 6],
  ])('%s: each ball touches %i others, %i of them in the slice', (name, all, some) => {
    const l = latticeOf(name);
    expect([l.kissing, l.kissingInSpan]).toEqual([all, some]);
  });

  it('A3 is cubic close packing: 1, 12, 6, 24, 12, 24, 8, 48, 6, 36 … spheres by distance', () => {
    const l = latticeOf('A3+0');
    const shells = Array.from({ length: 10 }, (_, k) => l.shell.filter((x) => x === k).length);
    expect(shells).toEqual([1, 12, 6, 24, 12, 24, 8, 48, 6, 36]);
  });

  it('the balls that the moving space meets never overlap, and come back after a period', () => {
    for (const name of ['D4+0', 'E6', 'E8', 'A12', 'C12']) {
      const l = latticeOf(name);
      for (const share of [0, 0.21, 0.5, 0.83, 1]) {
        const balls = slice(l, share);
        balls.forEach((a, i) =>
          balls.slice(0, i).forEach((b) => {
            const d = Math.hypot(...a.c.map((x, k) => x - b.c[k]));
            expect(d).toBeGreaterThan(a.r + b.r - 1e-4);
          }),
        );
      }
      const full = (share: number) => slice(l, share).filter((b) => Math.hypot(...b.c) < 2);
      for (const share of [0, 1])
        expect(full(share).every((b) => Math.abs(b.r - l.radius) < 1e-3)).toBe(true);
    }
  });
});

group('Möbius maps as matrices', () => {
  const close = (a: Mat, b: Mat, digits = 9) =>
    a.forEach((r, i) => r.forEach((x, j) => expect(x).toBeCloseTo(b[i][j], digits)));
  const R = mul(rotationAbout([0.6, 0, 0.8], 0.7), rotationAbout([0, 1, 0], 2.1));

  it('a similarity moves the centre and the radius of a ball', () => {
    const [c, r] = [[0.3, -0.2, 0.5], 0.4];
    const k = 1 / r;
    const l = k * (c.reduce((s, x) => s + x * x, 0) - r * r);
    const v = apply(similarity(R, 1.7, [0.1, 0.2, -0.3]), [
      (k + l) / 2,
      ...c.map((x) => k * x),
      (l - k) / 2,
    ]);
    const image = v[0] - v[4];
    expect(1 / image).toBeCloseTo(1.7 * r, 12);
    const expected = apply(R, c).map((x, i) => 1.7 * x + [0.1, 0.2, -0.3][i]);
    expected.forEach((x, i) => expect(v[i + 1] / image).toBeCloseTo(x, 12));
  });

  it('a path runs from the identity to its end through isometries', () => {
    const boost = identity(5);
    boost[0][0] = boost[2][2] = Math.cosh(1.4);
    boost[0][2] = boost[2][0] = Math.sinh(1.4);
    const far = mul(mul(similarity(R, 0.3, [1, 0, 2]), boost), similarity(R, 2, [0, -1, 0]));
    const path = partOf(far);
    close(path(0), identity(5));
    close(path(1), far, 6);
    for (const s of [0.2, 0.5, 0.9]) close(mul(path(s), inverseOf(path(s))), identity(5));
    // Evenly: the middle point is as far from both ends.
    const half = path(0.5)[0][0];
    expect(Math.acosh(half) * 2).toBeCloseTo(Math.acosh(far[0][0]), 9);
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: marbles to show', (_, s) => {
  if (!s.ext) {
    const l = engine.packing(s, [], { balls: 0 }).lattice!;
    expect(l.count).toBeGreaterThan(2);
    expect([...l.centres, ...l.offsets].every(Number.isFinite)).toBe(true);
    expect(l.mirrors.length).toBeLessThanOrEqual(9);
    expect(l.period > 0).toBe(l.dimension > 3);
    return;
  }
  const rank = engine.describe(s).cartan.length;
  const list = engine.packings(s);
  expect(list.length > 0).toBe(rank >= 4);
  for (const g of list.filter((_, k) => k % 12 === 0)) {
    const p = engine.packing(s, g.roots, { balls: 2000 }).orbit!;
    expect(p.count).toBeGreaterThan(200);
    expect(p.shells.length).toBeGreaterThan(0);
    expect(p.balls.every(Number.isFinite) && p.inverse.every(Number.isFinite)).toBe(true);
    for (const x of p.shells) {
      const f = rows(x.frame);
      mul(f, inverseOf(f)).forEach((r, i) =>
        r.forEach((y, j) => expect(y).toBeCloseTo(i === j ? 1 : 0, 6)),
      );
    }
  }
});

function rows(m: ArrayLike<number>): Mat {
  return [0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3, 4].map((j) => m[5 * i + j]));
}

/** Curvature and centre of every ball in a picture. */
function seen(p: OrbitPacking, frame: number[]) {
  const m = rows(frame);
  return Array.from({ length: p.count }, (_, i) => {
    const v = apply(m, Array.from(p.balls.subarray(5 * i, 5 * i + 5)));
    const k = v[0] - v[4];
    return { k: Math.abs(k) < 1e-6 ? 0 : k, c: v.slice(1, 4).map((x) => x / k) };
  });
}

/** Sets of n balls that touch each other, among the first few. */
function tangent(p: OrbitPacking, n: number, among: number): number[][] {
  const touch = (i: number, j: number) =>
    Math.abs(ETA.reduce((s, e, k) => s + e * p.balls[5 * i + k] * p.balls[5 * j + k], 0) + 1) <
    1e-3;
  let sets = Array.from({ length: Math.min(among, p.count) }, (_, i) => [i]);
  for (let size = 1; size < n; size++)
    sets = sets.flatMap((s) =>
      Array.from({ length: Math.min(among, p.count) }, (_, j) => j)
        .filter((j) => j > s[s.length - 1] && s.every((i) => touch(i, j)))
        .map((j) => [...s, j]),
    );
  return sets;
}

/** The balls of a lattice that the moving space meets, near the middle. */
function slice(l: LatticePacking, share: number): { c: number[]; r: number }[] {
  const s = share * l.period;
  return Array.from({ length: l.count }, (_, i) => ({
    c: Array.from(l.centres.subarray(3 * i, 3 * i + 3)),
    square: l.radius ** 2 - l.offsets[2 * i] + 2 * s * l.offsets[2 * i + 1] - s * s,
  }))
    .filter((b) => b.square > 1e-6 && Math.hypot(...b.c) < 2.6)
    .map((b) => ({ c: b.c, r: Math.sqrt(b.square) }));
}
