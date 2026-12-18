import { describe as group, expect, it } from 'vitest';
import type { SpectrumQuery, TowerSpectrum } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const tower = (name: string, order: SpectrumQuery['order'] = 'default', upTo = 9): TowerSpectrum =>
  engine.spectrum(parseSpec(name)!, { order, upTo });
/** The paper writes decimals truncated, as in 2.36920…: the digits of x to the given places. */
const digits = (x: number, places: number) => Math.floor(x * 10 ** places + 1e-9) / 10 ** places;

/** x⁴ − x³ − x² − x + 1 as coefficients. */
const poly = (text: string) => {
  const terms = text
    .replace(/\s+/g, '')
    .replace(/−/g, '-')
    .match(/[+-]?[^+-]+/g)!;
  const coeffs = new Map<number, number>();
  for (const term of terms) {
    const m = /^([+-]?\d*)(x(?:\^(\d+))?)?$/.exec(term)!;
    const c = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
    coeffs.set(m[2] ? Number(m[3] ?? 1) : 0, c);
  }
  const deg = Math.max(...coeffs.keys());
  return Array.from({ length: deg + 1 }, (_, i) => coeffs.get(deg - i) ?? 0);
};

group('the spectra of the Coxeter elements (Sects. 5 and 6)', () => {
  it.each([
    // Table 5: λ_1 of the over-extended algebras and its minimal polynomial.
    ['A1', 'default', 2.61803, 'x^2 - 3x + 1'],
    ['A2', 'default', 2.3692, 'x^4 - x^3 - 3x^2 - x + 1'],
    ['A3', 'default', 2.08101, 'x^4 - x^3 - 2x^2 - x + 1'],
    ['B2', 'default', 2.08101, 'x^4 - x^3 - 2x^2 - x + 1'],
    ['C2', 'default', 2.08101, 'x^4 - x^3 - 2x^2 - x + 1'],
    ['A3', 'standard', 2.29663, 'x^4 - 2x^3 - 2x + 1'],
    ['A4', 'standard', 2.26844, 'x^6 - x^5 - 2x^4 - x^3 - 2x^2 - x + 1'],
    ['B3', 'default', 1.72208, 'x^4 - x^3 - x^2 - x + 1'],
    ['D4', 'default', 1.72208, 'x^4 - x^3 - x^2 - x + 1'],
    ['G2', 'default', 1.72208, 'x^4 - x^3 - x^2 - x + 1'],
    ['C3', 'default', 1.8832, 'x^4 - 2x^3 + x^2 - 2x + 1'],
    ['B4', 'default', 1.58234, 'x^6 - x^4 - 2x^3 - x^2 + 1'],
    ['D5', 'default', 1.58234, 'x^6 - x^4 - 2x^3 - x^2 + 1'],
    ['C4', 'default', 1.78164, 'x^6 - x^5 - x^4 - x^2 - x + 1'],
    ['E6', 'default', 1.40126, 'x^6 - x^4 - x^3 - x^2 + 1'],
    ['F4', 'default', 1.40126, 'x^6 - x^4 - x^3 - x^2 + 1'],
    ['E7', 'default', 1.28063, 'x^8 - x^5 - x^4 - x^3 + 1'],
    ['E8', 'default', 1.17628, 'x^10 + x^9 - x^7 - x^6 - x^5 - x^4 - x^3 + x + 1'],
  ] as const)(
    'Table 5: λ₁(%s⁺¹, %s) = %f, minimal polynomial %s',
    (head, order, lambda, minimal) => {
      const m = tower(head, order, 1).members[1];
      expect(digits(m.radius, 5)).toBeCloseTo(lambda, 9);
      expect(m.minimal).toEqual(poly(minimal));
    },
  );

  it('Table 6: the E8 tower, λ_n and its degree for n = 1 … 9, and the two of degree 12', () => {
    const s = tower('E8', 'default', 9);
    const lambdas = [
      1.17628, 1.23039, 1.26123, 1.28063, 1.29348, 1.30226, 1.3084, 1.31277, 1.31591,
    ];
    const degrees = [10, 10, 10, 8, 10, 12, 16, 16, 12];
    lambdas.forEach((l, k) => {
      expect(digits(s.members[k + 1].radius, 5)).toBeCloseTo(l, 9);
      expect(s.members[k + 1].minimal!.length - 1).toBe(degrees[k]);
      expect(s.members[k + 1].kind).toBe('salem');
    });
    expect(s.members[6].minimal).toEqual(poly('x^12 - x^11 - x^7 + x^6 - x^5 - x + 1'));
    expect(s.members[9].minimal).toEqual(poly('x^12 - x^8 - x^7 - x^6 - x^5 - x^4 + 1'));
    expect(digits(s.members[6].radius, 7)).toBeCloseTo(1.3022688, 9);
    expect(digits(s.members[9].radius, 7)).toBeCloseTo(1.3159144, 9);
    // λ1 … λ5 are below 1.3 (McMullen's five), λ6 the first above.
    expect(s.members.slice(1, 6).every((m) => m.radius < 1.3)).toBe(true);
    expect(s.members[6].radius).toBeGreaterThan(1.3);
    expect(s.members[4].same).toContain('E7+1');
    expect(s.members[1].notes[0]).toMatch(/Lehmer/);
    expect(s.members[6].notes[0]).toMatch(/smallest of that degree that is the spectral radius/);
  });

  it.each([
    // Table 3, and Sect. 6.2 for the classes without a bipartite form.
    ['A1', 'default', 3, 'x - 3'],
    ['A3', 'default', 1 + Math.SQRT2, 'x^2 - 2x - 1'],
    ['C2', 'default', 1 + Math.SQRT2, 'x^2 - 2x - 1'],
    ['C3', 'default', 2.2055694, 'x^3 - 2x^2 - 1'],
    ['B3', 'default', 2, 'x - 2'],
    ['D4', 'default', 2, 'x - 2'],
    ['G2', 'default', 2, 'x - 2'],
    ['E6', 'default', (1 + Math.sqrt(5)) / 2, 'x^2 - x - 1'],
    ['F4', 'default', (1 + Math.sqrt(5)) / 2, 'x^2 - x - 1'],
    ['E7', 'default', 1.4655712, 'x^3 - x^2 - 1'],
    ['E8', 'default', 1.3247179, 'x^3 - x - 1'],
    ['A2', 'default', 1 + Math.sqrt(3), 'x^2 - 2x - 2'],
    ['A3', 'standard', 2.658967, 'x^3 - 2x^2 - x - 2'],
    ['A4', 'standard', 2.6334392, 'x^4 - 2x^3 - x^2 - x - 2'],
  ] as const)('λ∞(%s, %s) = %f, the root of %s', (head, order, value, minimal) => {
    const s = tower(head, order, 1);
    expect(s.limit.value).toBeCloseTo(value, 4);
    expect(s.limit.minimal).toEqual(poly(minimal));
  });

  it('the tail-sweep recursion holds along every tower of the census, in every class', () => {
    for (const head of [
      'A1',
      'A2',
      'A3',
      'A4',
      'A5',
      'B2',
      'B5',
      'C3',
      'C6',
      'D4',
      'D7',
      'E6',
      'E7',
      'E8',
      'F4',
      'G2',
    ])
      for (const order of ['default', 'standard'] as const)
        expect(tower(head, order, 8).recursion).toBe(true);
  });

  it('λ_n increases strictly to λ∞ (Fig. limits)', () => {
    for (const head of ['E8', 'G2', 'C3', 'A2']) {
      const s = tower(head, 'default', 12);
      const radii = s.members.slice(1).map((m) => m.radius);
      radii.forEach((r, k) => k > 0 && expect(r).toBeGreaterThan(radii[k - 1]));
      expect(radii.at(-1)!).toBeLessThan(s.limit.value);
    }
    expect(tower('A2', 'default', 20).members[20].radius).toBeCloseTo(1 + Math.sqrt(3), 6);
  });

  it('the dichotomy: every λ_n (n ≥ 1) is a Salem number or a quadratic Pisot root of t² − kt + 1', () => {
    for (const head of ['A1', 'A2', 'A3', 'A5', 'B4', 'C5', 'D6', 'E6', 'E7', 'E8', 'F4', 'G2']) {
      for (const m of tower(head, 'default', 6).members.slice(1)) {
        const roots = Array.from({ length: m.eigenvalues.length / 2 }, (_, i) =>
          Math.hypot(m.eigenvalues[2 * i], m.eigenvalues[2 * i + 1]),
        );
        const off = roots.filter((r) => Math.abs(r - 1) > 1e-6);
        expect(off.length).toBe(2); // λ and 1/λ only
        if (m.kind === 'pisot') {
          expect(m.minimal![0]).toBe(1);
          expect(m.minimal![2]).toBe(1);
          expect(-m.minimal![1]).toBeGreaterThanOrEqual(3);
        } else expect(m.kind).toBe('salem');
      }
    }
  });

  it('Eq. (diagonal): χ(A_r^{+r}) = (t² − 3t + 1) σ_r σ_{r−1} in the standard order, λ = φ²', () => {
    const phi2 = ((1 + Math.sqrt(5)) / 2) ** 2;
    for (let r = 1; r <= 9; r++) {
      const s = tower(`A${r}`, 'standard', r);
      expect(s.diagonal).toBe(true);
      expect(s.members[r].radius).toBeCloseTo(phi2, 9);
      expect(s.members[r].minimal).toEqual([1, -3, 1]);
    }
    // Only the cyclic class: the bipartite class of A3 is not on it.
    expect(tower('A3', 'default', 3).diagonal).toBe(false);
  });

  it('Table 4: the fused families of the census are those of foldings', () => {
    const families = new Set<string>();
    const heads = [
      'A1',
      'A2',
      'A3',
      'A4',
      'A5',
      'A6',
      'A7',
      'A8',
      'B2',
      'B3',
      'B4',
      'B5',
      'B6',
      'B7',
      'B8',
      'C2',
      'C3',
      'C4',
      'C5',
      'C6',
      'C7',
      'C8',
      'D4',
      'D5',
      'D6',
      'D7',
      'D8',
      'E6',
      'E7',
      'E8',
      'F4',
      'G2',
    ];
    for (const head of heads) {
      for (const order of ['default', 'standard'] as const) {
        const s = tower(head, order, 1);
        const self = /^A[2-8]$/.test(head)
          ? `${head} (${order === 'standard' ? 'cyclic' : 'bipartite'})`
          : head;
        if (/^A[2468]$/.test(head) && order === 'default') continue; // no bipartite class
        // The paper's table is untwisted; the twisted partners are checked in twisted.test.ts.
        const fused = s.fused.filter((name) => !/\(\d\)/.test(name));
        if (fused.length) families.add([self, ...fused].sort().join(' = '));
      }
    }
    expect([...families].sort()).toEqual([
      'A3 (bipartite) = B2 = C2',
      'A5 (bipartite) = C3',
      'A7 (bipartite) = C4',
      'B3 = D4 = G2',
      'B4 = D5',
      'B5 = D6',
      'B6 = D7',
      'B7 = D8',
      'E6 = F4',
    ]);
  });

  it('coincidences of single members (Sect. 5.4): C5+1, B8+1, E7+3, and C_{n+4}^{+n} with G2^{+n}', () => {
    expect(tower('G2', 'default', 4).members[1].same).toContain('C5+1');
    expect(tower('E6', 'default', 1).members[1].same).toEqual(
      expect.arrayContaining(['B8+1', 'E7+3', 'F4+1']),
    );
    const g2 = tower('G2', 'default', 4);
    for (let n = 1; n <= 4; n++) expect(g2.members[n].same).toContain(`C${n + 4}+${n}`);
  });
});
