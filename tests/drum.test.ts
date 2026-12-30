import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import type { AlgebraSpec, Drum, Subgroup } from '../src/engine/api';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { addTo, bandMatrix, bandTimes, type Band } from '../src/engine/linalg/band';
import { lowestEigenpairs } from '../src/engine/linalg/lanczos';
import { waveText } from '../src/ui/views/quantum/text';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;

/** The drum of the first slice of an algebra with these labels, given as Cartan products. */
function drumOf(name: string, products: string, levels = 64): Drum {
  const g = engine.subgroups(spec(name), 3).find((s) => type(s.cartan) === products);
  if (!g) throw new Error(`${name} has no slice ${products}`);
  return engine.drum(spec(name), g.roots, { levels });
}

function type(c: number[][]): string {
  const p = [c[1][2] * c[2][1], c[0][2] * c[2][0], c[0][1] * c[1][0]];
  return p.sort((a, b) => a - b).join();
}

/** The `count` smallest values of a list, ascending. */
const lowest = (values: number[], count: number) => values.sort((a, b) => a - b).slice(0, count);

const pairs = (n: number) =>
  Array.from({ length: n * n }, (_, k) => [1 + Math.floor(k / n), 1 + (k % n)]);

/** None is too low, and none too high by more than the view allows for when it gives digits. */
function expectClose(found: Float64Array, known: number[]) {
  known.forEach((e, n) => {
    const off = found[n] / e - 1;
    expect(off, `level ${n + 1}`).toBeGreaterThan(-1e-10);
    expect(off, `level ${n + 1}`).toBeLessThan(1e-8 + 4e-4 * (e / known.at(-1)!) ** 4);
  });
}

group('standing waves with known energies', () => {
  it('AE3: the odd Maass cusp forms of the modular group (Hejhal)', () => {
    // The spectral parameters R, E = 1/4 + R², of the odd forms.
    const R = [9.53369526, 12.17300832, 14.35850952, 16.13807317, 16.6442592, 18.18091783];
    const found = drumOf('A1+1', '0,1,4');
    R.forEach((r, n) => expect(found.frequencies[n]).toBeCloseTo(r, 4));
    expect(found.energies[0]).toBeCloseTo(0.25 + R[0] ** 2, 3);
  });

  it('the equilateral triangle: 16π²/9a² (m² + mn + n²), with every multiplicity (Lamé)', () => {
    const d = drumOf('A2+0', '1,1,1');
    const a2 = (4 * d.area) / Math.sqrt(3);
    const known = pairs(24).map(
      ([m, n]) => ((16 * Math.PI ** 2) / (9 * a2)) * (m * m + m * n + n * n),
    );
    expectClose(d.energies, lowest(known, 64));
    expect(d.frequencies[0]).toBeCloseTo(Math.sqrt(d.energies[0]), 9);
  });

  it('the half square: π²/a² (m² + n²) for m > n', () => {
    const d = drumOf('C2+0', '0,2,2');
    const known = pairs(24)
      .filter(([m, n]) => m > n)
      .map(([m, n]) => (Math.PI ** 2 / (2 * d.area)) * (m * m + n * n));
    expectClose(d.energies, lowest(known, 64));
  });

  it('half the equilateral triangle: its waves odd in the line of symmetry', () => {
    const d = drumOf('G2+0', '0,1,3');
    const a2 = (8 * d.area) / Math.sqrt(3);
    const known = pairs(30)
      .filter(([m, n]) => m > n)
      .map(([m, n]) => ((16 * Math.PI ** 2) / (9 * a2)) * (m * m + m * n + n * n));
    expectClose(d.energies, lowest(known, 64));
  });

  it('the spherical triangles: l(l + 1) with l from the degrees of the invariants', () => {
    // Anti-invariant harmonics have the series t^N / Π(1 − t^d) over the degrees d > 2, for N
    // mirrors: degrees 2, 3, 4 and N = 6 for A3; 2, 4, 6 and N = 9 for B3.
    for (const [name, products, N, d, e] of [
      ['A3', '0,1,1', 6, 3, 4],
      ['B3', '0,1,2', 9, 4, 6],
    ] as const) {
      const ls = pairs(24).map(([a, b]) => N + d * (a - 1) + e * (b - 1));
      const found = drumOf(name, products);
      const known = lowest(ls, 64);
      expectClose(
        found.energies,
        known.map((l) => l * (l + 1)),
      );
      found.frequencies.forEach((w, n) => expect(w).toBeCloseTo(known[n] + 0.5, 1));
    }
  });
});

it('gives energies exactly, or with the digits that are sure', () => {
  const text = (name: string, products: string, level: number, other = 0) => {
    const g = engine.subgroups(spec(name), 3).find((s) => type(s.cartan) === products)!;
    return waveText(drumOf(name, products), g, other ? 'mix' : 'wave', level, other);
  };
  expect(text('A1+1', '0,1,4', 1)).toBe(
    'Level 1: E ≈ 91.141 · E = ¼ + R², R ≈ 9.5337 · an odd Maass cusp form',
  );
  // 2226.05 by a second program, with other elements.
  expect(text('A1+1', '0,1,4', 64)).toMatch(/E ≈ 222[56] · .* R ≈ 47\.1[78] /);
  expect(text('A3', '0,1,1', 64)).toBe(`Level 64: E = ${42 * 43} · E = l(l + 1), l = 42`);
  expect(text('A3', '0,1,1', 1, 2)).toBe('Levels 1 and 2: frequencies 6.5 and 9.5');
  expect(text('A2+0', '1,1,1', 4)).toBe('Level 4: E = 4 E₁, E₁ being the lowest');
  expect(text('C2+0', '0,2,2', 1, 2)).toBe('Levels 1 and 2: frequencies 1.0000 ω₁ and 1.4142 ω₁');
});

/** 0 where u(1 − u)v is 0 or beyond the patch; else the half float of the wave nearest (u, v). */
function lookup(d: Drum, patch: number, u: number, v: number, level: number): number {
  const [W, H] = d.size;
  const texels = W * H * d.patches.length;
  const [x, y] = [2 + u * (W - 5), 2 + v * (H - 5)];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const at = (a: number, b: number) =>
    half(d.waves[4 * (texels * (level >> 2) + (patch * H + b) * W + a) + (level & 3)]);
  const [s, t] = [x - i, y - j];
  return (
    (1 - t) * ((1 - s) * at(i, j) + s * at(i + 1, j)) +
    t * ((1 - s) * at(i, j + 1) + s * at(i + 1, j + 1))
  );
}

function half(h: number): number {
  const e = (h >> 10) & 31;
  const s = h & 0x8000 ? -1 : 1;
  return e ? s * 2 ** (e - 15) * (1 + (h & 1023) / 1024) : 0;
}

group('the contract', () => {
  const kinds: [string, string][] = [
    ['A3', '0,1,1'],
    ['G2+0', '0,1,3'],
    ['G2+1', '0,3,3'],
    ['A1+1', '0,1,4'],
    ['A1+1', '4,4,4'],
    ['A1+1', '4,4,9'],
    ['A1+1', '0,4,36'],
  ];

  it.each(kinds)('%s (%s): orthonormal waves on the whole table', (name, products) => {
    const d = drumOf(name, products, 32);
    const M = d.weights.length;
    const inner = (a: number, b: number) =>
      d.weights.reduce((s, w, m) => s + w * d.values[a * M + m] * d.values[b * M + m], 0);
    for (const [a, b] of [
      [0, 0],
      [7, 7],
      [20, 20],
      [0, 1],
      [5, 9],
      [18, 19],
    ])
      expect(inner(a, b)).toBeCloseTo(a === b ? 1 : 0, 2);
    // The whole area, but for what a cusp loses where it is cut.
    const covered = d.weights.reduce((s, w) => s + w, 0);
    expect(covered).toBeLessThan(d.area * (1 + 1e-6));
    expect(covered).toBeGreaterThan(d.area * (products.includes('4') ? 0.75 : 1 - 1e-6));
  });

  it.each(kinds)('%s (%s): the patches hold the same waves', (name, products) => {
    const d = drumOf(name, products, 32);
    const g = engine.subgroups(spec(name), 3).find((s) => type(s.cartan) === products)!;
    const { covectors } = engine.diskScene(spec(name), g.roots);
    const M = d.weights.length;
    const top = d.values.reduce((t, x) => Math.max(t, Math.abs(x)), 0);
    let worst = 0;
    let checked = 0;
    for (let m = 0; m < M; m += 7) {
      const x = d.points.subarray(3 * m, 3 * m + 3);
      const c = [0, 1, 2].map((i) =>
        [0, 1, 2].reduce((s, a) => s + covectors[3 * i + a] * x[a], 0),
      );
      const seen = d.patches.map((p) => {
        const [i, j] = [0, 1, 2].filter((k) => k !== p.vertex);
        return { u: c[i] / (c[i] + c[j]), q: c[p.vertex] / (c[i] + c[j]) };
      });
      const patch = seen.reduce(
        (b, s, k) => (s.q / d.patches[k].middle > seen[b].q / d.patches[b].middle ? k : b),
        0,
      );
      const { middle, meets, end } = d.patches[patch];
      const { u, q } = seen[patch];
      const v = meets
        ? q / (q + middle)
        : Math.log1p(q / middle) / Math.log1p((end[0] + u * (end[1] - end[0])) / middle);
      for (const level of [0, 9, 21]) {
        const off = lookup(d, patch, u, v, level) - d.values[level * M + m];
        worst = Math.max(worst, Math.abs(off) / top);
        checked++;
      }
    }
    expect(worst).toBeLessThan(0.02);
    expect(checked).toBeGreaterThan(300);
  });

  it('closes a table of infinite area where its walls are nearest', () => {
    const d = drumOf('A1+1', '4,4,9');
    expect(d.waists).toHaveLength(3);
    // Gauss and Bonnet: π less the angles, here all 0.
    expect(d.area).toBeCloseTo(Math.PI, 12);
    // At the waist the two walls apart are both perpendicular to the wall that closes the table.
    const [a, b, c] = d.waists;
    expect(-a * a + b * b + c * c).toBeCloseTo(1, 9);
  });

  it('follows the law of Weyl', () => {
    const d = drumOf('G2+1', '0,3,3');
    const [area, E] = [d.area, d.energies[63]];
    expect(area).toBeCloseTo(Math.PI / 6, 9);
    const n = (area * E) / (4 * Math.PI);
    expect(n).toBeGreaterThan(64);
    expect(n).toBeLessThan(64 + Math.sqrt(E) / 2);
  });
});

group('the eigenvalue solver', () => {
  it('finds every eigenvalue of a square grid, with its multiplicity', () => {
    // −Δ on an n × n grid with mass 1: 4 − 2cos(πi/(n+1)) − 2cos(πj/(n+1)).
    const n = 24;
    const K = bandMatrix(n * n, n);
    const M = bandMatrix(n * n, n);
    for (let a = 0; a < n * n; a++) {
      addTo(K, a, a, 4);
      addTo(M, a, a, 1);
      if (a % n) addTo(K, a, a - 1, -1);
      if (a >= n) addTo(K, a, a - n, -1);
    }
    const line = (i: number) => 2 - 2 * Math.cos((Math.PI * i) / (n + 1));
    const known = lowest(
      pairs(n).map(([i, j]) => line(i) + line(j)),
      40,
    );
    const { values, vectors } = lowestEigenpairs(K, M, 40);
    known.forEach((x, k) => expect(values[k]).toBeCloseTo(x, 8));
    const [u, v] = [vectors[39], new Float64Array(n * n)];
    bandTimes(K, u, v);
    v.forEach((x, i) => expect(x).toBeCloseTo(values[39] * u[i], 6));
    expect(below(K, M, (known[24] + known[26]) / 2)).toBeGreaterThan(24);
  });
});

/** Eigenvalues of K u = λ M u below `shift`: negative pivots of K − shift M (Sylvester). */
function below(K: Band, M: Band, shift: number): number {
  const w = K.width;
  const A = K.data.map((x, i) => x - shift * M.data[i]);
  const row = (r: number, c: number) => r * (w + 1) + w - r + c;
  const d: number[] = [];
  for (let i = 0; i < K.size; i++) {
    const first = Math.max(0, i - w);
    let pivot = A[row(i, i)];
    for (let j = first; j < i; j++) {
      let s = A[row(i, j)];
      for (let k = Math.max(first, j - w); k < j; k++) s -= A[row(i, k)] * A[row(j, k)];
      A[row(i, j)] = s;
    }
    for (let j = first; j < i; j++) {
      const s = A[row(i, j)];
      A[row(i, j)] = s / d[j];
      pivot -= s * A[row(i, j)];
    }
    d.push(pivot);
  }
  return d.filter((x) => x < 0).length;
}

/** The triangles of every family at its smallest and largest rank, one algebra for each type. */
const TRIANGLES = new Map<string, [AlgebraSpec, Subgroup]>();
for (const family of FAMILIES) {
  const plain = [...new Set(rankRange(family))].flatMap((rank) =>
    [null, 0, 1, 2, MAX_EXT].map((ext): AlgebraSpec => ({ family, rank, ext })),
  );
  const twisted = twists(family).flatMap((twist) =>
    [...new Set(rankRange(family, twist))].flatMap((rank) =>
      [0, 1, MAX_EXT].map((ext): AlgebraSpec => ({ family, rank, ext, twist })),
    ),
  );
  for (const s of [...plain, ...twisted]) {
    for (const g of engine.subgroups(s, 3)) {
      if (!TRIANGLES.has(type(g.cartan))) TRIANGLES.set(type(g.cartan), [s, g]);
    }
  }
}

/** All those of finite area, and every third of the many of infinite area. */
const SOME = [...TRIANGLES].filter(([, [, g]], n) => g.volume !== 'infinite' || n % 3 === 0);

it.each(SOME.map(([t, [s, g]]) => [t, specName(s), s, g] as const))(
  'the triangle %s of %s has a drum',
  (_, __, s, g) => {
    const d = engine.drum(s, g.roots, { levels: 12 });
    d.energies.forEach((e, n) => expect(e).toBeGreaterThan(n ? d.energies[n - 1] - 1e-9 : 0));
    // No wave of a hyperbolic table lies below the spectrum of the plane, 1/4.
    if (g.geometry === 'hyperbolic') expect(d.energies[0]).toBeGreaterThan(0.25);
    expect(d.waves.every((h) => (h & 0x7c00) !== 0x7c00)).toBe(true); // finite half floats
    expect(d.values.every(Number.isFinite)).toBe(true);
  },
);
