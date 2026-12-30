import { describe as group, expect, it } from 'vitest';
import type { ComplexTime, ComplexTimeQuery } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra } from '../src/engine/algebra/algebra';
import { symmetricEigen } from '../src/engine/linalg/eigen';
import { chainOf, recentre } from '../src/engine/time/series';
import { start } from '../src/engine/time/start';
import { Tiling } from '../src/engine/time/tiles';
import { valueAt } from '../src/math/complexTime';
import { over, times, type Complex } from '../src/math/theta';
import { drawnChanges, nearest } from '../src/render/time/bounds';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, twists } from '../src/spec';
import { complex, facts, lifetime, wallsInTurn } from '../src/ui/views/time/text';

const engine = createEngine();
const { PI, abs, cos, exp, hypot, log, sin, sqrt } = Math;

/** The picture at first, or another window of it. */
function plane(name: string, window = {}, more: Partial<ComplexTimeQuery> = {}): ComplexTime {
  return engine.complexTime(parseSpec(name)!, {
    seed: 0,
    speed: 1,
    rough: false,
    ...more,
    window: { x: 0, y: 0, w: 1.2, h: 1, least: 1 / 300, ...window },
  });
}

const initial = (name: string, seed = 0) => start(buildAlgebra(parseSpec(name)!), seed, 1);

/** The logarithms of all exponentials, up to turns, compared with the largest found by the engine. */
function agrees(data: ComplexTime, t: Complex, u: Complex[], what: string, digits = 3) {
  const found = valueAt(data, ...t, 0)!;
  expect(found, what).not.toBeNull();
  const largest = u.reduce((b, [re], j) => (re > u[b][0] ? j : b), 0);
  expect(found.wall, what).toBe(largest);
  expect(found.largest.log, what).toBeCloseTo(u[largest][0], digits);
  const turns = u[largest][1] / (2 * PI) - found.largest.phase;
  expect(turns - Math.round(turns), what).toBeCloseTo(0, digits);
}

/** The equation as the Lagrangian gives it, with the products of the roots, by Runge and Kutta. */
function integrate(name: string, end: Complex, seed = 0): Complex[] {
  const { gram, den } = buildAlgebra(parseSpec(name)!);
  const from = initial(name, seed);
  const pair = (x: Float64Array): Complex[] => gram.map((_, j) => [x[2 * j], x[2 * j + 1]]);
  const force = (u: Complex[]): Complex[] => {
    const e = u.map(([a, b], i): Complex => {
      const r = (-2 * exp(a) * den) / gram[i][i];
      return [r * cos(b), r * sin(b)];
    });
    return gram.map((_, j) =>
      e.reduce<Complex>(
        ([x, y], [a, b], i) => [x + (a * gram[i][j]) / den, y + (b * gram[i][j]) / den],
        [0, 0],
      ),
    );
  };
  const add = (x: Complex[], y: Complex[], h: Complex): Complex[] =>
    x.map((c, j) => {
      const [a, b] = times(y[j], h);
      return [c[0] + a, c[1] + b];
    });
  let [u, v] = [pair(from.u), pair(from.v)];
  const length = hypot(...end);
  for (let gone = 0; gone < length;) {
    const fast = Math.max(1, ...u.map(([a]) => exp(a / 2)), ...v.map((c) => hypot(...c)));
    const h = Math.min(0.012 / fast, length - gone + 1e-15);
    gone += h;
    const part = (k: number): Complex => [(k * h * end[0]) / length, (k * h * end[1]) / length];
    const [a1, b1] = [v, force(u)];
    const [a2, b2] = [add(v, b1, part(0.5)), force(add(u, a1, part(0.5)))];
    const [a3, b3] = [add(v, b2, part(0.5)), force(add(u, a2, part(0.5)))];
    const [a4, b4] = [add(v, b3, part(1)), force(add(u, a3, part(1)))];
    const mean = (a: Complex[], b: Complex[], c: Complex[], d: Complex[]) =>
      add(add(add(a, b, [2, 0]), c, [2, 0]), d, [1, 0]);
    [u, v] = [add(u, mean(a1, a2, a3, a4), part(1 / 6)), add(v, mean(b1, b2, b3, b4), part(1 / 6))];
  }
  return u;
}

group('the solution at complex times', () => {
  it.each([
    'A1',
    'B3',
    'C3',
    'G2',
    'E8',
    'F4+0',
    'A2(2)+0',
    'E6(2)+0',
    'A1+1',
    'E8+1',
    'G2+1',
    'C2+2',
    'A2(2)+1',
    'D4(3)+2',
    'A1+10',
    'D12+10',
  ])('%s: as integrated along a line from t = 0', (name) => {
    const data = plane(name);
    for (const t of [
      [0.6, 0.35],
      [-1.1, 0.8],
      [1.7, -1.3],
      [0.4, 2.6],
    ] as Complex[])
      agrees(data, t, integrate(name, t), `${name} at ${t}`);
  });

  it('Aₙ: sums of exponentials, by the matrix of Flaschka and the minors of its exponential', () => {
    for (const n of [1, 2, 4, 7]) {
      const { u, v } = initial(`A${n}`);
      // u_i = q_i − q_{i+1} with Σ q′ = 0; the matrix has −q_i′/2 on, e^{u_i/2}/2 off the diagonal.
      const p = [0];
      for (let i = 0; i < n; i++) p.push(p[i] - v[2 * i]);
      const mean = p.reduce((s, x) => s + x, 0) / (n + 1);
      const L = p.map((x, i) =>
        p.map((_, j) =>
          i === j ? -(x - mean) / 2 : abs(i - j) === 1 ? exp(u[2 * Math.min(i, j)] / 2) / 2 : 0,
        ),
      );
      const { values, vectors } = symmetricEigen(L);
      const data = plane(`A${n}`);
      for (const t of [
        [2.3, 0.7],
        [-4.1, 3.2],
        [5.5, -4.4],
      ] as Complex[]) {
        // τ_k = Σ over k eigenvalues of (minor of the eigenvectors)² e^{2t Σ λ}.
        const tau = p.concat(0).map((_, k) =>
          subsets(n + 1, k).reduce<Complex>(
            ([x, y], set) => {
              const m = minor(set.map((s) => vectors[s].slice(0, k))) ** 2;
              const rate = 2 * set.reduce((s, i) => s + values[i], 0);
              const r = m * exp(rate * t[0]);
              return [x + r * cos(rate * t[1]), y + r * sin(rate * t[1])];
            },
            [0, 0],
          ),
        );
        const solution = p.slice(1).map((_, i): Complex => {
          const [a, b] = over(times(tau[i], tau[i + 2]), times(tau[i + 1], tau[i + 1]));
          return [u[2 * i] + log(hypot(a, b)), Math.atan2(b, a)];
        });
        agrees(data, t, solution, `A${n} at ${t}`);
      }
    }
  });

  it('A₁⁽¹⁾: an elliptic function, with periods from the arithmetic-geometric mean', () => {
    for (const seed of [0, 1, 2]) {
      const { u, v } = initial('A1+0', seed);
      expect(v[0] + v[2]).toBeCloseTo(0, 12);
      // x = e^{u₁} obeys x′² = −4x(x − a)(x − b).
      const energy = v[0] ** 2 / 2 + 2 * exp(u[0]) + 2 * exp(u[2]);
      const root = sqrt(energy ** 2 / 4 - 4 * exp(u[0] + u[2]));
      const [a, b] = [(energy / 2 - root) / 2, (energy / 2 + root) / 2];
      const real = PI / agm(sqrt(b), sqrt(a));
      const imaginary = PI / agm(sqrt(b), sqrt(b - a));
      const data = plane('A1+0', {}, { seed });
      for (const [x, y] of [
        [0.3, 0.4],
        [-1.2, 0.9],
      ])
        for (const [p, q] of [
          [real, 0],
          [0, imaginary],
          [-real, imaginary],
        ]) {
          const [here, there] = [valueAt(data, x, y, 0)!, valueAt(data, x + p, y + q, 0)!];
          expect(there.wall).toBe(here.wall);
          expect(there.largest.log).toBeCloseTo(here.largest.log, 3);
        }
    }
  });
});

group('poles', () => {
  it('A₁: e^u = k²/cosh²(kt + c), with poles a half turn apart', () => {
    const { u, v } = initial('A1');
    const k = sqrt(v[0] ** 2 / 4 + exp(u[0]));
    const c = -Math.atanh(v[0] / 2 / k);
    const at: Complex = [-c / k, PI / 2 / k];
    const { pole } = valueAt(plane('A1'), at[0] + 0.05, at[1] - 0.08, 0.2)!;
    expect(pole!.wall).toBe(0);
    expect(pole!.t[0]).toBeCloseTo(at[0], 4);
    expect(pole!.t[1]).toBeCloseTo(at[1], 4);
  });

  it.each(['A2', 'G2+0', 'A1+1', 'E8+1', 'A4(2)+1'])(
    '%s: they are double, e^{u_j} ≈ −1/(t − t₀)²',
    (name) => {
      const data = plane(name);
      let count = 0;
      for (let k = 0; k < 40; k++) {
        const { pole } = valueAt(data, 0.15 * k - 3, 1.3 + ((0.61 * k) % 2), 0.3) ?? {};
        if (!pole) continue;
        count++;
        const d = 0.004;
        const near = valueAt(data, pole.t[0] + d * cos(1), pole.t[1] + d * sin(1), 0)!;
        expect(near.wall).toBe(pole.wall);
        expect(near.largest.log).toBeCloseTo(-2 * log(d), 1);
        const turns = near.largest.phase - 0.5 + 2 / (2 * PI);
        expect(abs(turns - Math.round(turns))).toBeLessThan(0.02);
      }
      expect(count).toBeGreaterThan(1);
    },
  );
});

group('real time', () => {
  it('AE₃: the ends and the walls in turn, from an independent integration of high order', () => {
    const data = plane('A1+1');
    expect(data.from).toBeCloseTo(-5.84663, 5);
    expect(data.to).toBeCloseTo(4.37686, 5);
    expect([...data.walls].join('')).toBe('10101010101201010101');
    expect(data.changes).toHaveLength(data.walls.length - 1);
    data.changes.forEach((t, k) => {
      const beside = [-1e-3, 1e-3].map((d) => valueAt(data, t + d * (data.to - t), 0, 0));
      if (beside.every(Boolean))
        expect(beside.map((v) => v!.wall)).toEqual([data.walls[k], data.walls[k + 1]]);
    });
  });

  it.each([
    ['A3', 0, -5.5, 'after the last bounce'],
    ['A9(2)+3', 1, -3.64, 'for a moment only'],
    ['B8', 2, -6.74, 'for a moment only'],
  ])('%s, seed %i: knows the strongest wall at t = %d, %s', (name, seed, t) => {
    const { changes, walls } = plane(name, { least: 1 / 30 }, { seed });
    const u = integrate(name, [t, 0], seed).map(([x]) => x);
    expect(walls[changes.filter((c) => c < t).length]).toBe(u.indexOf(Math.max(...u)));
  });

  it('let go from rest, past and future are alike, and end for every extended algebra', () => {
    for (const family of FAMILIES)
      for (const twist of [undefined, ...twists(family)])
        for (const rank of rankRange(family, twist))
          for (const ext of [1, 3, MAX_EXT]) {
            const name = `${family}${rank}${twist ? `(${twist})` : ''}+${ext}`;
            const { from, to, walls, tiles } = plane(name, { least: 1 / 30 }, { speed: 0 });
            expect(to, name).toBeLessThan(100);
            expect(from, name).toBeCloseTo(-to, 6);
            expect([...walls], name).toEqual([...walls].reverse());
            expect(tiles.length > 0 && tiles.every(isFinite), name).toBe(true);
          }
  });

  it('finite and affine algebras have no ends, and fast solutions of extended ones only one', () => {
    for (const name of ['A1', 'E8', 'F4', 'A1+0', 'E8+0', 'A3(2)+0'])
      expect([plane(name).from, plane(name).to], name).toEqual([-Infinity, Infinity]);
    const fast = [0, 1, 2, 3, 4].map((seed) => plane('E8+1', {}, { seed, speed: 3 }));
    expect(fast.some((d) => isFinite(d.from) !== isFinite(d.to))).toBe(true);
    expect(fast.every((d) => isFinite(d.from) || isFinite(d.to))).toBe(true);
  });

  it('where d < 0 it ends with e^{u_i} ≈ −(α_i, α_i) d_i/(t − t₀)² for all i', () => {
    for (const name of ['A1+1', 'A2+1', 'G2+2', 'E8+1', 'A2(2)+1', 'B3+1'])
      for (const seed of [0, 1]) {
        const { covector } = engine.resonances(parseSpec(name)!)!;
        const { norms } = engine.describe(parseSpec(name)!);
        expect(covector.every((d) => d < 0)).toBe(true);
        const largest = Math.max(...covector.map((d, i) => -d * norms[i]));
        const { home, to } = plane(name, {}, { seed });
        const x = (to - home.x) / home.r;
        const d = 1e-7;
        const close = plane(name, { x, w: 2 * d, h: d, least: d / 100 }, { seed });
        const { log: found } = valueAt(close, to - d * home.r, 0, 0)!.largest;
        expect(found + 2 * log(d * home.r), `${name}, ${seed}`).toBeCloseTo(log(largest), 1);
      }
  });

  it('AE₃: that end is a branch point, for behind it the solution is not real', () => {
    const { home, to } = plane('A1+1');
    const d = 2e-9;
    const close = plane('A1+1', { x: 1, w: 3 * d, h: 2 * d, least: d / 100 });
    const before = valueAt(close, to - d * home.r, 0, 0)!;
    expect(before.largest.phase).toBeCloseTo(0, 5);
    // Reached over the upper half plane, for the tiles lie there.
    const behind = valueAt(close, to + d * home.r, 0, 0)!;
    const half = 2 * behind.largest.phase;
    expect(abs(half - Math.round(half))).toBeGreaterThan(0.01);
  });
});

group('tiles', () => {
  it.each(['A2', 'E8', 'G2+0', 'D4(3)+0'])('%s: they cover the window, each point once', (name) => {
    const { tiles, home } = plane(name);
    const [w, h] = [1.2 * home.r, home.r];
    let area = 0;
    for (let i = 0; i < tiles.length; i += 3) {
      const [x, y, side] = tiles.subarray(i);
      const across = Math.min(x + side / 2, home.x + w) - Math.max(x - side / 2, home.x - w);
      const up = Math.min(y + side / 2, h) - (y - side / 2);
      area += Math.max(across, 0) * Math.max(up, 0);
    }
    expect(area).toBeCloseTo(2 * w * h, 8);
  });

  it.each([
    ['A1+1', 0.9, 0.1, 1e-3],
    ['A1+1', 1, 0.02, 1e-6],
    ['A1+1', 1.02, 0.3, 1e-2],
    ['E8+1', 0.4, 0.5, 1e-5],
    ['D4(3)+1', -0.6, -0.4, 1e-4],
    ['A12+10', 0.7, 0.2, 1e-3],
  ])('%s: neighbours agree on their sides, near (%d, %d) and enlarged', (name, x, y, w) => {
    const data = plane(name, { x, y, w, h: w, least: w / 100 });
    const { tiles } = data;
    expect(tiles.length).toBeGreaterThan(0);
    for (let i = 0; i < Math.min(tiles.length, 900); i += 3) {
      const [cx, cy, side] = tiles.subarray(i);
      const e = 1e-7 * side;
      const [a, b] = [-e, e].map((d) => valueAt(data, cx + side / 2 + d, cy + 0.137 * side, 0));
      if (!a || !b || a.wall !== b.wall || a.largest.log + 2 * log(side) > 6) continue;
      expect(b.largest.log - a.largest.log).toBeCloseTo(0, 2);
    }
  });

  it.each(['A1+1', 'G2+1', 'A2(2)+3', 'E8+1', 'E8', 'D4+0'])(
    '%s: nothing is left out amid the picture, whatever the start and however roughly',
    (name) => {
      for (let k = 0; k < 36; k++) {
        const rough = k % 3 > 0;
        const data = plane(name, { least: 1 / 340 }, { seed: 0.61 * k, rough });
        const { tiles, corners, solved, home } = data;
        expect(shutIn(data), `${name}, start ${0.61 * k}`).toBe(0);
        // The squares without a series: none where the solution has no edge, else in the crowd there.
        const crowd: number[] = [];
        for (let i = solved; 3 * i < tiles.length; i++) crowd.push(tiles[3 * i + 2]);
        if (!name.includes('+') || name === 'D4+0') expect(crowd).toEqual([]);
        else expect(Math.max(0, ...crowd) * (340 / home.r)).toBeLessThan(4);
        expect(corners.every((c) => c >= 0 && c <= 2)).toBe(true);
      }
    },
  );

  it('AE₃: about the end of real time, enlarged until one can go round it, nothing is dark', () => {
    const w = 3e-8;
    const { tiles, corners, home, to } = plane('A1+1', { x: 1, w, h: w, least: w / 600 });
    for (let i = 0; 3 * i < tiles.length; i++) {
      const away = hypot(tiles[3 * i] - to, tiles[3 * i + 1]) / home.r;
      if (away < w / 6)
        expect(Math.min(...corners.subarray(4 * i, 4 * i + 4))).toBeGreaterThan(0.9);
    }
  });

  it('a tile with a pole at its centre is as good as another', () => {
    // From rest e^u = 1/cosh² t for A₁, with the first pole at iπ/2: scaled, it meets the grid.
    const chain = chainOf([[2]]);
    const pole = PI / 2;
    const u = Float64Array.of(2 * log(pole / 1.75), 0);
    const tiling = new Tiling(chain, u, new Float64Array(2), {
      x: 0,
      y: 0,
      w: 3,
      h: 3,
      least: 0.01,
    });
    const tile = tiling.at(1e-3, 1.75 - 1e-3);
    expect(hypot(tile.x, tile.y - 1.75)).toBeLessThan(tile.h);
    expect(tiling.tiles.every((t) => t.h > 0.2)).toBe(true);
    for (const [x, y] of [
      [0, 1.75],
      [1e-9, 1.75],
      [1e-4, 1.7501],
    ]) {
      const near = recentre(chain, tile.series!, x, y, 12);
      // T is cosh, over its value at the point: (T(z) − 1) T(c) = sinh(c) z + …
      const [a, b] = [near.terms[2] / near.unit, near.terms[3] / near.unit];
      const c: Complex = [(x * pole) / 1.75, (y * pole) / 1.75];
      const cosh: Complex = [Math.cosh(c[0]) * cos(c[1]), Math.sinh(c[0]) * sin(c[1])];
      const small = hypot(...cosh);
      // At the pole itself only rounding is left.
      if (small < 1e-12) expect(near.u[0]).toBeGreaterThan(60);
      else {
        expect(near.u[0]).toBeCloseTo(u[0] - 2 * log(small), 3);
        expect(hypot(a, b) * small).toBeCloseTo(pole / 1.75, 3);
      }
      expect(near.terms.every(isFinite)).toBe(true);
    }
  });

  it('a mixture of two seeds runs from the one to the other, and a rough picture is the same', () => {
    const at = (seed: number, rough = false) =>
      valueAt(plane('G2+1', {}, { seed, rough }), 0.5, 0.5, 0)!.largest.log;
    expect(at(1 - 1e-9)).toBeCloseTo(at(1), 4);
    expect(at(0.5)).not.toBeCloseTo(at(1), 2);
    expect(at(0.5, true)).toBeCloseTo(at(0.5), 3);
  });
});

group('the picture stays in sight', () => {
  const data = plane('A1+1', { least: 1 / 340 });

  it('the nearest point of it is the point itself on it, and on the edge from the dark', () => {
    expect(nearest(data, [0.3, -0.4], [1, 1])).toEqual([0.3, -0.4]);
    const [x, y] = nearest(data, [data.to + 2, -0.1], [1, 1])!;
    expect(x).toBeGreaterThan(data.to - 0.1);
    expect(x).toBeLessThan(data.to + 0.6);
    expect(y).toBeLessThan(0);
    expect(nearest({ ...data, tiles: new Float64Array(0) }, [0, 0], [1, 1])).toBeNull();
    const faded = data.corners.map((c) => c / 3);
    expect(nearest({ ...data, corners: faded }, [0, 0], [1, 1])).toBeNull();
  });

  it('no mark lies beyond the picture', () => {
    for (const rough of [false, true])
      for (let seed = 0; seed < 3; seed += 0.3) {
        const some = plane('A1+1', { least: 1 / 340 }, { seed, rough });
        const drawn = drawnChanges(some);
        expect(drawn.length).toBeLessThanOrEqual(some.changes.length);
        for (const t of drawn) expect(nearest(some, [t, 0], [1, 1])).toEqual([t, 0]);
      }
  });
});

group('resonances', () => {
  const powers = (name: string) => engine.resonances(parseSpec(name)!)!.powers;

  it('finite: the degrees of the invariants of the Weyl group (Bourbaki)', () => {
    for (const [name, degrees] of [
      ['A2', [2, 3]],
      ['A7', [2, 3, 4, 5, 6, 7, 8]],
      ['B4', [2, 4, 6, 8]],
      ['C3', [2, 4, 6]],
      ['D6', [2, 4, 6, 6, 8, 10]],
      ['E6', [2, 5, 6, 8, 9, 12]],
      ['E7', [2, 6, 8, 10, 12, 14, 18]],
      ['E8', [2, 8, 12, 14, 18, 20, 24, 30]],
      ['F4', [2, 6, 8, 12]],
      ['G2', [2, 6]],
    ] as [string, number[]][])
      powers(name).forEach(([re, im], k) => {
        expect(re, name).toBeCloseTo(degrees[k], 6);
        expect(im, name).toBeCloseTo(0, 6);
      });
  });

  it('extended: 2 alone is real while d < 0, which is while n(n − 1) < 2h', () => {
    const [two, a, b] = powers('A1+1');
    expect(two[0]).toBeCloseTo(2, 9);
    [a, b].forEach(([re, im], k) => {
      expect(re).toBeCloseTo(0.5, 9);
      expect(im).toBeCloseTo([3.0088, 6.2006][k], 4);
    });
    // The squares of E₁₀ lie between −1508 and −45.
    for (const [, im] of powers('E8+1').slice(1)) {
      expect(0.25 + im ** 2).toBeGreaterThan(45);
      expect(0.25 + im ** 2).toBeLessThan(1508);
    }
    const coxeter = { A1: 2, A2: 3, C2: 4, G2: 6, C3: 6, D4: 6, E6: 12, E7: 18, E8: 30 };
    for (const [head, h] of Object.entries(coxeter))
      for (let n = 1; n <= 10; n++) {
        const r = engine.resonances(parseSpec(`${head}+${n}`)!);
        const inside = n * (n - 1) < 2 * h;
        expect(!!r && r.covector.every((d) => d < 0), `${head}+${n}`).toBe(inside);
        if (inside) expect(r!.powers.filter(([, im]) => im === 0)).toHaveLength(1);
        else if (r) expect(r.powers.some(([re, im]) => im > 0 || re % 1 > 1e-6)).toBe(true);
      }
  });

  it('none where the exponentials cannot all have a pole at once', () => {
    for (const name of ['A1+0', 'E8+0', 'D4(3)+0', 'A2+3', 'G2+4', 'D4+4'])
      expect(engine.resonances(parseSpec(name)!), name).toBeNull();
  });
});

group('what is said of them', () => {
  const said = (name: string) => {
    const spec = parseSpec(name)!;
    return facts(engine.resonances(spec), spec, engine.describe(spec)).map((f) => f.title);
  };

  it('for each kind of algebra', () => {
    expect(said('A2')).toEqual(['Resonances 2, 3', 'Sums of exponentials']);
    expect(said('E8')[0]).toBe('Resonances 2, 8, 12, 14, …, 30');
    expect(said('A1+0')).toEqual(['Theta functions', 'No resonances']);
    expect(said('A1+1')[0]).toBe('Resonances 2, ½\u00a0±\u00a03.01i, ½\u00a0±\u00a06.20i');
    expect(said('A2+3')[0]).toBe('No resonances');
  });

  it('times and walls', () => {
    const data = plane('A1+1');
    expect(lifetime(data)).toBe('The solution lasts from t = −5.8466 to 4.3769');
    expect(lifetime(plane('A2'))).toBe('The solution lasts for ever, forwards and backwards');
    // Of twenty the middle ones, which fill a line.
    expect(wallsInTurn(data)).toEqual({
      list: [...data.walls.slice(4, 17)],
      before: true,
      after: true,
    });
    const few = plane('A2(2)+1');
    expect(wallsInTurn(few)).toEqual({ list: [...few.walls], before: false, after: false });
    expect(complex([1.5, -0.25], 1e-2)).toBe('1.5000 − 0.2500i');
    expect(complex([1, 2], 3e-7)).toBe('1.0000000 + 2.0000000i');
  });
});

/** How many cells of a fine grid without a tile are not joined to the outside of the window. */
function shutIn({ tiles, home }: ComplexTime): number {
  const cell = tiles.reduce((s, h, i) => (i % 3 === 2 ? Math.min(s, h) : s), Infinity);
  const left = Math.floor((home.x - 1.2 * home.r) / cell);
  const columns = Math.ceil((home.x + 1.2 * home.r) / cell) - left;
  const rows = Math.ceil(home.r / cell);
  const filled = new Uint8Array(columns * rows);
  for (let i = 0; i < tiles.length; i += 3) {
    const [x, y, h] = tiles.subarray(i);
    const [a, b] = [Math.round((x - h / 2) / cell) - left, Math.round((y - h / 2) / cell)];
    const n = Math.round(h / cell);
    for (let q = b; q < Math.min(b + n, rows); q++)
      filled.fill(
        1,
        q * columns + Math.max(a, 0),
        q * columns + Math.max(Math.min(a + n, columns), 0),
      );
  }
  const reached: number[] = [];
  const reach = (p: number, q: number) => {
    if (p < 0 || q < 0 || p >= columns || q >= rows || filled[q * columns + p]) return;
    filled[q * columns + p] = 1;
    reached.push(p, q);
  };
  // The real axis is no way out: beyond it lies the mirror image.
  for (let q = 0; q < rows; q++) [0, columns - 1].forEach((p) => reach(p, q));
  for (let p = 0; p < columns; p++) reach(p, rows - 1);
  while (reached.length) {
    const [q, p] = [reached.pop()!, reached.pop()!];
    reach(p + 1, q);
    reach(p - 1, q);
    reach(p, q + 1);
    reach(p, q - 1);
  }
  return filled.reduce((s, f) => s + 1 - f, 0);
}

function agm(a: number, b: number): number {
  for (let k = 0; k < 30; k++) [a, b] = [(a + b) / 2, sqrt(a * b)];
  return a;
}

function subsets(n: number, k: number): number[][] {
  if (k === 0) return [[]];
  if (k > n) return [];
  return [...subsets(n - 1, k), ...subsets(n - 1, k - 1).map((s) => [...s, n - 1])];
}

function minor(m: number[][]): number {
  if (!m.length) return 1;
  return m[0].reduce(
    (s, x, j) =>
      s + (j % 2 ? -x : x) * minor(m.slice(1).map((row) => row.filter((_, k) => k !== j))),
    0,
  );
}
