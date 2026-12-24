/**
 * Root multiplicities of rank-3 algebras against the denominator identity, Kac's tables of affine
 * algebras and the known multiplicities of AE3.
 */
import { describe, expect, it } from 'vitest';
import { multiplicities } from '../src/engine/roots/multiplicity';

type Gram = number[][];

const FINITE: Record<string, [Gram, number]> = {
  A3: [
    [
      [2, -1, 0],
      [-1, 2, -1],
      [0, -1, 2],
    ],
    6,
  ],
  B3: [
    [
      [4, -2, 0],
      [-2, 4, -2],
      [0, -2, 2],
    ],
    9,
  ],
  C3: [
    [
      [2, -1, 0],
      [-1, 2, -2],
      [0, -2, 4],
    ],
    9,
  ],
};

/** Gram matrix, marks of δ, and the multiplicity of kδ (Kac, Corollary 8.3). */
const AFFINE: Record<string, [Gram, number[], (k: number) => number]> = {
  'A2(1)': [
    [
      [2, -1, -1],
      [-1, 2, -1],
      [-1, -1, 2],
    ],
    [1, 1, 1],
    () => 2,
  ],
  'C2(1)': [
    [
      [4, -2, 0],
      [-2, 2, -2],
      [0, -2, 4],
    ],
    [1, 2, 1],
    () => 2,
  ],
  'G2(1)': [
    [
      [6, -3, 0],
      [-3, 6, -3],
      [0, -3, 2],
    ],
    [1, 2, 3],
    () => 2,
  ],
  'A4(2)': [
    [
      [4, -2, 0],
      [-2, 2, -1],
      [0, -1, 1],
    ],
    [1, 2, 2],
    () => 2,
  ],
  'D3(2)': [
    [
      [1, -1, 0],
      [-1, 2, -1],
      [0, -1, 1],
    ],
    [1, 1, 1],
    (k) => (k % 2 ? 1 : 2),
  ],
  'D4(3)': [
    [
      [2, -1, 0],
      [-1, 2, -3],
      [0, -3, 6],
    ],
    [1, 2, 1],
    (k) => (k % 3 ? 1 : 2),
  ],
};

const AE3: Gram = [
  [2, -2, 0],
  [-2, 2, -1],
  [0, -1, 2],
];
const INDEFINITE: Record<string, Gram> = {
  AE3,
  '(2,4,6)': [
    [2, -2, 0],
    [-2, 4, -6],
    [0, -6, 12],
  ],
  '(3,3,∞)': [
    [2, -1, -1],
    [-1, 2, -2],
    [-1, -2, 2],
  ],
  '(∞,∞,∞)': [
    [2, -2, -2],
    [-2, 2, -2],
    [-2, -2, 2],
  ],
  '(2,3,‖)': [
    [2, -5, 0],
    [-5, 2, -1],
    [0, -1, 2],
  ],
};

const table = (gram: Gram, maxHeight: number) => {
  const m = multiplicities(gram, { maxHeight, maxRoots: 1e6 });
  const at = new Map<string, number>();
  m.mult.forEach((x, r) => at.set(m.coords.subarray(3 * r, 3 * r + 3).join(), x));
  return at;
};
const pair = (g: Gram, u: number[], v: number[]) =>
  u.reduce((s, x, i) => s + x * v.reduce((t, y, j) => t + g[i][j] * y, 0), 0);

describe('finite types', () => {
  it.each(Object.entries(FINITE))('%s has its positive roots, each once', (_, [gram, count]) => {
    const at = table(gram, 20);
    expect(at.size).toBe(count);
    expect([...at.values()].every((m) => m === 1)).toBe(true);
  });
});

describe('affine types', () => {
  it.each(Object.entries(AFFINE))('%s: real roots once, kδ as in Kac', (_, [gram, delta, mult]) => {
    const height = delta[0] + delta[1] + delta[2];
    for (const [key, m] of table(gram, 6 * height)) {
      const c = key.split(',').map(Number);
      const k = c[0] / delta[0];
      const isotropic = c.every((x, i) => x === k * delta[i]);
      expect(pair(gram, c, c) === 0, key).toBe(isotropic);
      expect(m, key).toBe(isotropic ? mult(k) : 1);
    }
  });
});

describe('indefinite types', () => {
  // The denominator identity Π (1 − e^{−β})^{mult β} = Σ_w ε(w) e^{wρ − ρ}, in exact integers. The
  // right side knows nothing of multiplicities: it is found from the Weyl group alone.
  it.each(Object.entries({ ...INDEFINITE, ...AFFINE_GRAMS() }))(
    '%s satisfies the denominator identity',
    (_, gram) => {
      const H = 13;
      const index = (a: number, b: number, c: number) => (a * (H + 1) + b) * (H + 1) + c;
      const product = new Array<bigint>((H + 1) ** 3).fill(0n);
      product[0] = 1n;
      for (const [key, m] of table(gram, H)) {
        const [a, b, c] = key.split(',').map(Number);
        const h = a + b + c;
        // Multiply by (1 − x)^m, truncated at height H.
        const binomial: bigint[] = [1n];
        for (let k = 1; k * h <= H; k++)
          binomial.push((-binomial[k - 1] * BigInt(m - k + 1)) / BigInt(k));
        for (let x = H; x >= 0; x--)
          for (let y = H - x; y >= 0; y--)
            for (let z = H - x - y; z >= 0; z--) {
              let s = product[index(x, y, z)];
              for (let k = 1; k < binomial.length; k++) {
                if (x < k * a || y < k * b || z < k * c) break;
                s += binomial[k] * product[index(x - k * a, y - k * b, z - k * c)];
              }
              product[index(x, y, z)] = s;
            }
      }
      // ρ − wρ, from s_i(v) with ⟨ρ, α_i^∨⟩ = 1.
      const expected = new Map<string, bigint>([['0,0,0', 1n]]);
      let layer = [[0, 0, 0]];
      for (let sign = -1n; layer.length; sign = -sign) {
        const next: number[][] = [];
        for (const v of layer)
          for (let i = 0; i < 3; i++) {
            // s_i(ρ − v) = ρ − v − (1 − ⟨v, α_i^∨⟩) α_i.
            const k = 1 - v.reduce((t, x, j) => t + (2 * gram[i][j] * x) / gram[i][i], 0);
            const u = v.map((x, j) => (j === i ? x + k : x));
            if (k <= 0 || u[0] + u[1] + u[2] > H || expected.has(u.join())) continue;
            expected.set(u.join(), sign);
            next.push(u);
          }
        layer = next;
      }
      for (let x = 0; x <= H; x++)
        for (let y = 0; x + y <= H; y++)
          for (let z = 0; x + y + z <= H; z++)
            expect(product[index(x, y, z)], `${x},${y},${z}`).toBe(
              expected.get([x, y, z].join()) ?? 0n,
            );
    },
  );

  it('AE3 at level 1 has the partition numbers (Feingold and Frenkel)', () => {
    const partitions = [1, 1, 2, 3, 5, 7, 11, 15, 22, 30, 42, 56, 77, 101, 135];
    let seen = 0;
    for (const [key, m] of table(AE3, 30)) {
      const c = key.split(',').map(Number);
      if (c[2] !== 1) continue;
      const n = 1 - pair(AE3, c, c) / 2;
      expect(m, key).toBe(partitions[n]);
      seen = Math.max(seen, n);
    }
    expect(seen).toBeGreaterThanOrEqual(12);
  });

  it.each(Object.entries(INDEFINITE))('%s: multiplicities are invariant under W', (_, gram) => {
    const at = table(gram, 24);
    let compared = 0;
    for (const [key, m] of at) {
      const c = key.split(',').map(Number);
      if (pair(gram, c, c) > 0) expect(m, key).toBe(1);
      for (let i = 0; i < 3; i++) {
        const k = c.reduce((t, x, j) => t + (2 * gram[i][j] * x) / gram[i][i], 0);
        const image = c.map((x, j) => (j === i ? x - k : x));
        if (image[i] < 0 || image[0] + image[1] + image[2] > 24) continue;
        expect(at.get(image.join()), `${key} → ${image}`).toBe(m);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(200);
  });
});

function AFFINE_GRAMS(): Record<string, Gram> {
  return Object.fromEntries(Object.entries(AFFINE).map(([name, [gram]]) => [name, gram]));
}
