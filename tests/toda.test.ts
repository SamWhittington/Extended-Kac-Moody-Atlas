import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, TodaModel } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { symmetricEigen } from '../src/engine/linalg/eigen';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();
const model = (name: string) => engine.toda(parseSpec(name)!);
const sorted = (x: number[]) => [...x].sort((a, b) => a - b);

/** Masses over the lightest, against known ratios given in any order. */
function ratios(name: string, known: number[], digits = 6) {
  const { masses } = model(name);
  const expected = sorted(known);
  expect(masses, name).toHaveLength(expected.length);
  masses.forEach((m, i) =>
    expect(m / masses[0], `${name} particle ${i + 1}`).toBeCloseTo(
      expected[i] / expected[0],
      digits,
    ),
  );
}

const { sin, cos, PI, sqrt } = Math;
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

group('masses of affine Toda field theories (Braden, Corrigan, Dorey and Sasaki 1990)', () => {
  it('Aₙ: 2 sin(πa/(n + 1)), exactly so in these units', () => {
    for (const n of [1, 2, 3, 7, 12]) {
      const expected = sorted(range(n).map((a) => 2 * sin((PI * a) / (n + 1))));
      model(`A${n}`).masses.forEach((m, i) => expect(m).toBeCloseTo(expected[i], 9));
    }
  });

  it('Dₙ: two of mass √2, and 2√2 sin(πa/(2n − 2))', () => {
    for (const n of [4, 5, 9, 12])
      ratios(`D${n}`, [1, 1, ...range(n - 2).map((a) => 2 * sin((PI * a) / (2 * n - 2)))]);
  });

  it('E₆, E₇ and E₈: Zamolodchikov’s masses and their kin', () => {
    const c = (a: number, b: number) => cos((a * PI) / b);
    ratios('E6', [1, 1, 2 * c(1, 4), 2 * c(1, 12), 2 * c(1, 12), 4 * c(1, 4) * c(1, 12)]);
    ratios('E7', [
      1,
      2 * c(5, 18),
      2 * c(1, 9),
      2 * c(1, 18),
      4 * c(1, 18) * c(5, 18),
      4 * c(1, 9) * c(2, 9),
      4 * c(1, 18) * c(1, 9),
    ]);
    const m2 = 2 * c(1, 5);
    expect(m2).toBeCloseTo((1 + sqrt(5)) / 2, 12);
    ratios('E8', [
      1,
      m2,
      2 * c(1, 30),
      2 * m2 * c(7, 30),
      2 * m2 * c(2, 15),
      2 * m2 * c(1, 30),
      4 * m2 * c(1, 5) * c(7, 30),
      4 * m2 * c(1, 5) * c(2, 15),
    ]);
  });

  it('Bₙ, Cₙ, F₄ and G₂', () => {
    for (const n of [3, 6, 12]) {
      ratios(`B${n}`, [1, ...range(n - 1).map((a) => 2 * sin((PI * a) / (2 * n)))]);
      ratios(
        `C${n}`,
        range(n).map((a) => sin((PI * a) / (2 * n))),
      );
    }
    const s = sqrt(3);
    ratios('F4', [3 - s, 2 * (3 - s), 3 + s, 2 * (3 + s)].map(sqrt));
    ratios('G2', [1, s]);
  });

  it('the twisted theories: the masses that survive the folding of an untwisted diagram', () => {
    for (const n of [1, 2, 5]) {
      // A₂ₙ⁽²⁾; A₂ₙ₊₁⁽²⁾ from D₂ₙ₊₂⁽¹⁾; Dₙ₊₂⁽²⁾ from Dₙ₊₃⁽¹⁾.
      ratios(
        `A${2 * n}(2)+0`,
        range(n).map((a) => sin((PI * a) / (2 * n + 1))),
      );
      ratios(`A${2 * n + 1}(2)+0`, [1, ...range(n).map((a) => 2 * sin((PI * a) / (2 * n + 1)))]);
      ratios(
        `D${n + 2}(2)+0`,
        range(n + 1).map((a) => sin((PI * a) / (2 * n + 4))),
      );
    }
    // D₄⁽³⁾ from E₆⁽¹⁾, and E₆⁽²⁾ from E₇⁽¹⁾.
    ratios('D4(3)+0', [sqrt(3 - sqrt(3)), sqrt(3 + sqrt(3))]);
    const c = (a: number) => 2 * cos((a * PI) / 18);
    ratios('E6(2)+0', [c(5), c(1), c(1) * c(5), c(1) * c(2)]);
  });

  it('simply laced: they are the Perron–Frobenius vector of the Cartan matrix', () => {
    for (const name of ['A6', 'D7', 'E6', 'E7', 'E8']) {
      const { cartan } = engine.describe(parseSpec(name)!);
      const v = symmetricEigen(cartan).vectors[0].map(Math.abs);
      ratios(name, v);
    }
  });

  it('E₈: they are the radii of the rings of roots in the Coxeter plane', () => {
    const scene = engine.rootScene(parseSpec('E8')!, {
      depth: 60,
      signed: true,
      prune: false,
      layout: 'coxeter',
      plane: 0,
      edges: 'none',
    });
    const radii = Array.from({ length: scene.count }, (_, v) =>
      Math.hypot(scene.positions[3 * v], scene.positions[3 * v + 1]),
    );
    const rings = sorted(radii).filter((_, i) => i % 30 === 15);
    ratios('E8', rings, 4);
  });
});

group('the massive Lorentzian theories of Fring and Whittington', () => {
  it('(A₂)₋₂ and (E₈)₋₂ have the squared masses the paper lists', () => {
    const squares = (name: string) =>
      model(name)
        .masses.map((m) => m * m)
        .reverse();
    for (const [name, listed] of [
      ['A2+1', [4.1701, 3, 2.3111, 0.5188]],
      ['E8+1', [19.4794, 12.8905, 8.8224, 7.4524, 5.11, 3.7371, 3.0181, 2.1237, 1.1227, 0.2437]],
    ] as const) {
      const got = squares(name);
      expect(got).toHaveLength(listed.length);
      listed.forEach((x, i) => expect(got[i], `${name} ${i}`).toBeCloseTo(x, 4));
    }
  });

  it('the root added is null, joined to α₋ₙ and to α₀, and closes the sum', () => {
    for (const name of ['A2+1', 'G2+1', 'E8+1', 'C3+4', 'D4(3)+2', 'A2(2)+3']) {
      const spec = parseSpec(name)!;
      const info = engine.describe(spec);
      const { labels, fields } = model(name);
      expect(fields).toBe(info.cartan.length);
      // The products of β = −Σ n_i α_i in the Lorentzian form, from the Cartan matrix.
      const B = info.cartan.map((row, i) => row.map((a) => (a * info.norms[i]) / 2));
      const beta = B.map((row) => -row.reduce((s, x, j) => s + x * labels[j], 0));
      expect(-beta.reduce((s, x, j) => s + x * labels[j], 0)).toBeCloseTo(0, 12);
      const affine = info.labels.indexOf('0');
      expect(beta[fields - 1]).toBeCloseTo(-1, 12);
      expect(beta[affine]).toBeCloseTo(1, 12);
    }
  });

  it('with the Lorentzian kinetic term one mode, and only one, would run away', () => {
    for (const name of ['A2+1', 'E8+1', 'G2+3']) {
      const { runaway } = model(name);
      expect(runaway).toBeLessThan(0);
    }
    expect(model('E8+1').runaway).toBeCloseTo(-(sqrt(5) - 1) / 2, 3);
    expect(model('E8').runaway).toBeNull();
    expect(model('E8+0').runaway).toBeNull();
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

const times = (m: number[][], v: number[]) =>
  m.map((row) => row.reduce((s, x, i) => s + x * v[i], 0));

/** ⟨φ, φ⟩ of a field from its u_i, by the products of the roots. */
function norm(t: TodaModel, u: number[]): number {
  const n = t.fields;
  const free = t.gram.slice(0, n).map((row) => row.slice(0, n));
  const { values, vectors } = symmetricEigen(free);
  return vectors.reduce((s, v, k) => s + times([v], u)[0] ** 2 / values[k], 0);
}

it.each(CATALOGUE.map((s) => [specName(s), s] as const))(
  '%s: a vacuum with positive masses, unit directions and a plane',
  (_, spec) => {
    const t = engine.toda(spec);
    const n = t.fields;
    // φ = 0 is a critical point: Σ n_i α_i = 0.
    for (const row of t.gram) expect(times([row], t.labels)[0]).toBeCloseTo(0, 9);
    expect(t.masses).toHaveLength(n);
    expect(t.masses[0]).toBeGreaterThan(0.05);
    // The trace of the mass matrix.
    const trace = t.gram.reduce((s, row, i) => s + t.labels[i] * row[i], 0);
    expect(t.masses.reduce((s, m) => s + m * m, 0)).toBeCloseTo(trace, 7);
    // Each mode is an eigenvector: u ↦ gram · D · u over all the roots.
    t.modes.forEach((u, k) => {
      const all = [...u, -u.reduce((s, x, i) => s + x * t.labels[i], 0)];
      const image = times(
        t.gram,
        all.map((x, i) => x * t.labels[i]),
      );
      u.forEach((x, i) => expect(image[i]).toBeCloseTo(t.masses[k] ** 2 * x, 6));
      expect(norm(t, u)).toBeCloseTo(1, 7);
    });
    for (const u of t.roots) expect(norm(t, u)).toBeCloseTo(1, 7);
    // The plane has orthonormal axes, and the coordinates outside g make up the rest.
    const shown = (u: number[]) => times(t.plane, u);
    expect(shown(t.wheel[0])[0]).toBeCloseTo(1, 7);
    expect(shown(t.wheel[0])[1]).toBeCloseTo(0, 7);
    if (spec.rank > 1 && t.fields > 1 && Math.hypot(...t.wheel[1]))
      expect(shown(t.wheel[1])[1]).toBeCloseTo(1, 7);
    // The coordinates are orthonormal, so no direction shows more in the plane than there is.
    const length = (u: number[]) =>
      Math.hypot(...t.coordinates.map((row) => row.reduce((s, x, i) => s + x * u[i], 0)));
    for (const u of [...t.modes, ...t.roots]) {
      expect(length(u)).toBeCloseTo(1, 7);
      expect(Math.hypot(...shown(u))).toBeLessThan(1 + 1e-7);
    }
  },
);
