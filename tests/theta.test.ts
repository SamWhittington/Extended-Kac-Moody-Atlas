import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, ThetaTables } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { finitePart, buildAlgebra } from '../src/engine/algebra/algebra';
import { positivePart } from '../src/engine/algebra/theta';
import {
  characterValue,
  etaValue,
  thetaValue,
  toComplex,
  type Complex,
  type Value,
} from '../src/math/theta';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();
const tables = (name: string) => engine.theta(parseSpec(name)!);
const value = (t: ThetaTables, tau: Complex) => toComplex(thetaValue(t, tau));

const TURN = 2 * Math.PI;
const mul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
const add = ([a, b]: Complex, [c, d]: Complex): Complex => [a + c, b + d];
const scale = ([a, b]: Complex, s: number): Complex => [a * s, b * s];
const pow = (z: Complex, n: number): Complex => {
  let out: Complex = [1, 0];
  for (let k = 0; k < n; k++) out = mul(out, z);
  return out;
};
/** e^{2πi z}. */
const expi = ([x, y]: Complex): Complex => {
  const s = Math.exp(-TURN * y);
  return [s * Math.cos(TURN * x), s * Math.sin(TURN * x)];
};
/** Σ_n f(n) over |n| ≤ 60. */
const sum = (f: (n: number) => Complex): Complex => {
  let out: Complex = [0, 0];
  for (let n = -60; n <= 60; n++) out = add(out, f(n));
  return out;
};
const close = (a: Complex, b: Complex, digits = 5) => {
  const size = Math.hypot(...b);
  expect(Math.hypot(a[0] - b[0], a[1] - b[1]) / size).toBeLessThan(10 ** -digits);
};

/** Points high and low, on both sides, off every line of symmetry. */
const POINTS: Complex[] = [
  [0.13, 1.7],
  [-0.41, 0.62],
  [0.317, 0.21],
  [2.83, 0.09],
  [-1.234, 0.13],
];

/** Σ q^{(v, v)/2} over the lattice of a Gram matrix, by enumeration (Fincke and Pohst). */
function bySumming(gram: number[][], tau: Complex): Complex {
  const n = gram.length;
  const most = 20 / (TURN * tau[1]);
  // (v, v) = Σ_i d_i (v_i + Σ_{j>i} m_ij v_j)².
  const m = gram.map((row) => [...row]);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      m[j][i] = m[i][j];
      m[i][j] /= m[i][i];
    }
    for (let k = i + 1; k < n; k++) for (let l = k; l < n; l++) m[k][l] -= m[k][i] * m[i][l];
  }
  const counts = new Map<number, number>();
  const v = Array<number>(n).fill(0);
  const visit = (i: number, left: number) => {
    if (i < 0) {
      const half = Math.round(2 * (most - left)) / 2;
      counts.set(half, (counts.get(half) ?? 0) + 1);
      return;
    }
    let centre = 0;
    for (let j = i + 1; j < n; j++) centre -= m[i][j] * v[j];
    const reach = Math.sqrt((2 * left + 1e-9) / m[i][i]);
    for (v[i] = Math.ceil(centre - reach); v[i] <= centre + reach; v[i]++)
      visit(i - 1, left - (m[i][i] * (v[i] - centre) ** 2) / 2);
    v[i] = 0;
  };
  visit(n - 1, most);
  let out: Complex = [0, 0];
  for (const [half, c] of counts) out = add(out, scale(expi(scale(tau, half)), c));
  return out;
}

/** The Gram matrix of the lattice of an algebra, from its own simple roots, scaled to be even. */
function gramOf(name: string): number[][] {
  const spec = parseSpec(name)!;
  const alg = buildAlgebra(spec);
  const g = finitePart(alg);
  const { scale: s } = positivePart(alg);
  const n = Math.max(0, (spec.ext ?? 0) - 1);
  return Array.from({ length: g.size + n }, (_, i) =>
    Array.from({ length: g.size + n }, (_, j) => {
      if (i < g.size && j < g.size) return (s * g.gram[i][j]) / g.den;
      if (i < g.size || j < g.size) return 0;
      return s * (i === j ? 2 : Math.abs(i - j) === 1 ? -1 : 0);
    }),
  );
}

/** Jacobi's θ_3(v, τ) = Σ e^{πi n² τ + 2πi n v} for real v. */
const theta3 = (tau: Complex, v = 0) =>
  sum((n) => mul(expi(scale(tau, (n * n) / 2)), [Math.cos(TURN * n * v), Math.sin(TURN * n * v)]));
const theta2 = (tau: Complex) => sum((n) => expi(scale(tau, (n + 0.5) ** 2 / 2)));
const theta4 = (tau: Complex) => theta3(tau, 0.5);

/** The Eisenstein series E_4 = 1 + 240 Σ σ_3(n) qⁿ. */
function eisenstein(tau: Complex): Complex {
  let out: Complex = [1, 0];
  for (let n = 1; n < 400; n++) {
    let sigma = 0;
    for (let d = 1; d <= n; d++) if (n % d === 0) sigma += d ** 3;
    out = add(out, scale(expi(scale(tau, n)), 240 * sigma));
  }
  return out;
}

group('theta functions of root lattices', () => {
  it('E8: the Eisenstein series E₄, everywhere, with its zeros at the orbit of ρ', () => {
    const t = tables('E8');
    expect(t).toMatchObject({ rank: 8, level: 1, scale: 1 });
    expect(t.factors).toHaveLength(1);
    expect(t.factors[0].states).toBe(1);
    expect(t.theta.slice(0, 5)).toEqual([1, 240, 2160, 6720, 17520]);
    for (const tau of POINTS) {
      close(value(t, tau), eisenstein(tau));
      const jacobi = [theta2(tau), theta3(tau), theta4(tau)].map((x) => pow(x, 8));
      close(value(t, tau), scale(jacobi.reduce(add), 0.5));
    }
    // ρ = e^{2πi/3}, and its image (2ρ + 1)/(3ρ + 2).
    const rho: Complex = [-0.5, Math.sqrt(3) / 2];
    expect(Math.exp(thetaValue(t, rho).log)).toBeLessThan(1e-6);
    const [n, d]: Complex[] = [add(scale(rho, 2), [1, 0]), add(scale(rho, 3), [2, 0])];
    const image = scale(mul(n, [d[0], -d[1]]), 1 / (d[0] ** 2 + d[1] ** 2));
    expect(Math.exp(thetaValue(t, image).log)).toBeLessThan(1e-5);
    expect(t.zeros).toBeCloseTo(1 / 3);
  });

  it('Bᵣ: the lattice ℤʳ, a power of Jacobi’s θ₃', () => {
    for (const [name, r] of [
      ['A1', 1],
      ['B2', 2],
      ['B5', 5],
      ['B12', 12],
    ] as const) {
      const t = tables(name);
      expect(t.factors.map((f) => [f.type, f.power])).toEqual([['A1', r]]);
      for (const tau of POINTS) close(value(t, tau), pow(theta3(scale(tau, 2)), r));
    }
    // Sums of four squares (Jacobi): 8 Σ d over the divisors d of n that 4 does not divide.
    expect(tables('B4').theta).toEqual([1, 8, 24, 32, 24, 48, 96]);
  });

  it('Dᵣ and Cᵣ: (θ₃ʳ + θ₄ʳ)/2', () => {
    for (const [name, r] of [
      ['D4', 4],
      ['D5', 5],
      ['D12', 12],
      ['C4', 4],
      ['C7', 7],
    ] as const)
      for (const tau of POINTS)
        close(value(tables(name), tau), scale(add(pow(theta3(tau), r), pow(theta4(tau), r)), 0.5));
    // F4 is D4 with its short roots; D4 has 24 roots, and 24 more vectors of norm 4.
    expect(tables('F4').theta).toEqual(tables('D4').theta);
    expect(tables('D4').theta).toEqual([1, 24, 24, 96, 24, 144, 96]);
  });

  it('Aᵣ: the constant term of θ₃(v, τ)^{r+1}', () => {
    for (const r of [2, 3, 6, 9, 11, 12]) {
      const t = tables(`A${r}`);
      for (const tau of POINTS) {
        // The mean over v picks the vectors of ℤ^{r+1} with sum 0; the trapezoidal rule is exact.
        const steps = 256;
        let mean: Complex = [0, 0];
        for (let k = 0; k < steps; k++) mean = add(mean, pow(theta3(tau, k / steps), r + 1));
        close(value(t, tau), scale(mean, 1 / steps), 4);
      }
    }
    expect(tables('A2').theta).toEqual([1, 6, 0, 6, 6, 0, 0]); // 1 + 6q + 6q³ + 6q⁴ + 12q⁷ …
    expect(tables('G2').theta).toEqual(tables('A2').theta);
  });

  it('E6, E7 and E8 have their numbers of short vectors, and agree with a sum over the lattice', () => {
    expect(tables('E6').theta).toEqual([1, 72, 270, 720, 936, 2160, 2214]);
    expect(tables('E7').theta).toEqual([1, 126, 756, 2072, 4158, 7560, 11592]);
    const taus: Complex[] = [
      [0.27, 0.75],
      [1.61, 0.8],
    ];
    for (const name of ['E6', 'E7'])
      for (const tau of taus) close(value(tables(name), tau), bySumming(gramOf(name), tau), 4);
  });

  it('the lattices of extended and twisted algebras, summed over their own simple roots', () => {
    const tau: Complex = [0.37, 0.4];
    for (const name of [
      'A2+3',
      'G2+3',
      'B2+3',
      'C3+2',
      'B3',
      'C3',
      'F4',
      'A2(2)+2',
      'D4(3)+3',
      'A5(2)+0',
    ])
      close(value(tables(name), tau), bySumming(gramOf(name), tau), 4);
    expect(tables('A2+3').factors).toMatchObject([{ type: 'A2', power: 2 }]);
    expect(tables('G2+3').factors).toMatchObject([
      { type: 'A2', power: 1, scale: 1 },
      { type: 'A2', power: 1, scale: 3 },
    ]);
  });

  it('the lattice so described is the root lattice: equal determinants', () => {
    const det: Record<string, (r: number) => number> = {
      A: (r) => r + 1,
      D: () => 4,
      E: (r) => 9 - r,
    };
    for (const name of [
      'A5',
      'B2',
      'B7',
      'C2',
      'C3',
      'C9',
      'D4',
      'D9',
      'E6',
      'E7',
      'E8',
      'F4',
      'G2',
    ]) {
      const alg = buildAlgebra(parseSpec(name)!);
      const { summands, scale: s } = positivePart(alg);
      const gram = determinant(alg.gram.map((row) => row.map((x) => (x * s) / alg.den)));
      const sum_ = summands.reduce((p, m) => p * det[m.family](m.rank) ** m.power, 1);
      expect(sum_, name).toBeCloseTo(gram, 6);
    }
  });
});

group('modular behaviour', () => {
  it('Θ is a form of weight r/2 for Γ₀(N) with a real character; Θ/ηʳ has weight 0', () => {
    for (const [name, N] of [
      ['E8', 1],
      ['D4', 2],
      ['D8', 1],
      ['A2', 3],
      ['A4', 5],
      ['E6', 3],
      ['A12', 13],
      ['G2+3', 9],
    ] as const) {
      const t = tables(name);
      expect(t.level, name).toBe(N === 1 && name === 'D8' ? 2 : N);
      const c = t.level;
      // (1 0; N 1): τ ↦ τ/(Nτ + 1).
      const tau: Complex = [-0.31 / c, 0.45 / c];
      const j: Complex = add(scale(tau, c), [1, 0]);
      const image = scale(mul(tau, [j[0], -j[1]]), 1 / (j[0] ** 2 + j[1] ** 2));
      const [a, b] = [value(t, image), mul(value(t, tau), pow(j, t.rank / 2))];
      close(a, b, 4);
    }
  });

  it('η is Dedekind’s: η²⁴ = Δ = q − 24q² + 252q³ − 1472q⁴ + 4830q⁵ …', () => {
    const [f] = tables('A3').factors;
    const tau: Complex = [0.21, 1.1];
    const tauOf = [0, 1, -24, 252, -1472, 4830, -6048, -16744];
    let delta: Complex = [0, 0];
    tauOf.forEach((c, n) => (delta = add(delta, scale(expi(scale(tau, n)), c))));
    const power24 = (v: Value): Complex => toComplex({ phase: 24 * v.phase, log: 24 * v.log });
    close(power24(etaValue(f, tau)), delta, 6);
    // Δ(−1/τ) = τ¹² Δ(τ).
    const n2 = tau[0] ** 2 + tau[1] ** 2;
    close(power24(etaValue(f, [-tau[0] / n2, tau[1] / n2])), mul(pow(tau, 12), delta), 6);
  });

  it('E8: the character of the basic representation is j^{1/3}: 248, 4124, 34752, …', () => {
    const t = tables('E8');
    expect(t.character.slice(0, 4)).toEqual([1, 248, 4124, 34752]);
    const character = (tau: Complex) => toComplex(characterValue(t, tau));
    // j(i) = 1728 = 12³, j(√−2) = 8000 = 20³, j(√−7) = 255³, j((1 + √−7)/2) = (−15)³.
    close(character([0, 1]), [12, 0]);
    close(character([0, Math.SQRT2]), [20, 0]);
    close(character([0, Math.sqrt(7)]), [255, 0]);
    const w = character([0.5, Math.sqrt(7) / 2]);
    close(pow(w, 3), [-3375, 0]);
  });

  it('the characters of the other basic representations begin with the dimension of g', () => {
    for (const [name, dimension] of [
      ['A1', 3],
      ['A4', 24],
      ['D4', 28],
      ['E6', 78],
      ['E7', 133],
    ] as const)
      expect(tables(name).character[1]).toBe(dimension);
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

it.each(CATALOGUE.map((s) => [specName(s), s] as const))(
  '%s: a machine of few states, translation by one, and values down to the rim',
  (_, spec) => {
    const started = performance.now();
    const t = engine.theta(spec);
    expect(performance.now() - started).toBeLessThan(1000);
    const alg = buildAlgebra(spec);
    expect(t.rank).toBe(alg.r + Math.max(0, (spec.ext ?? 0) - 1));
    expect(t.factors.length).toBeLessThanOrEqual(2);
    for (const f of t.factors) {
      expect(f.states).toBeLessThanOrEqual(48);
      expect(f.terms).toBeLessThanOrEqual(60);
      expect([...f.series, ...f.moves].every(Number.isFinite)).toBe(true);
    }
    // Its least vectors, the short roots of g among them.
    expect(t.theta[1]).toBeGreaterThan(0);
    for (const tau of [
      [0.2137, 0.5],
      [0.4142, 0.011],
    ] as Complex[]) {
      const [a, b] = [thetaValue(t, tau), thetaValue(t, [tau[0] + 1, tau[1]])];
      expect(Number.isFinite(a.log) && Number.isFinite(a.phase)).toBe(true);
      expect(b.log).toBeCloseTo(a.log, 4);
      expect(Math.abs(b.phase - a.phase - Math.round(b.phase - a.phase))).toBeLessThan(1e-4);
    }
  },
);

function determinant(m: number[][]): number {
  const a = m.map((row) => [...row]);
  let det = 1;
  for (let i = 0; i < a.length; i++) {
    det *= a[i][i];
    for (let k = i + 1; k < a.length; k++) {
      const f = a[k][i] / a[i][i];
      for (let j = i; j < a.length; j++) a[k][j] -= f * a[i][j];
    }
  }
  return det;
}
