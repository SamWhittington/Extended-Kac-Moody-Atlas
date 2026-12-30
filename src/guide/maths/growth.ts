export const LONGEST = 30;

/**
 * The number of elements of each length in the group of three mirrors with the angles π/m, 0 for ∞. For
 * an infinite group it is Steinberg's formula, a sum over the sets of mirrors that make a finite one,
 *
 *   1/W(1/t) = 1 − 3/(1 + t) + Σ 1/((1 + t)(1 + … + t^{m−1})),
 *
 * and for (2, 3, 5) the product over the degrees 2, 6 and 10.
 */
export function lengths(m: number[]): number[] {
  if (m[2] === 5) return product([2, 6, 10]);
  // With x = 1/t and [m] = 1 + … + x^{m−1}: 1/(1 + t) = x/(1 + x), and 1/[m](t) = x^{m−1}/[m](x).
  const inverse = Array<number>(LONGEST + 1).fill(0);
  inverse[0] = 1;
  const plus = inverse.map((_, n) => (n ? (n % 2 ? 1 : -1) : 0));
  const add = (s: number[], by: number) => s.forEach((x, n) => (inverse[n] += by * x));
  add(plus, -3);
  for (const k of m.filter(Boolean)) {
    // 1/[k](x) = (1 − x)/(1 − x^k)
    const part = inverse.map((_, n) => {
      const j = n - (k - 1);
      return j < 0 ? 0 : j % k === 0 ? 1 : j % k === 1 ? -1 : 0;
    });
    add(times(plus, part), 1);
  }
  const out = [1 / inverse[0]];
  for (let n = 1; n <= LONGEST; n++)
    out.push(-inverse.slice(1, n + 1).reduce((s, c, i) => s + c * out[n - 1 - i], 0));
  return out.map(Math.round);
}

const times = (a: number[], b: number[]) =>
  a.map((_, n) => a.slice(0, n + 1).reduce((s, x, i) => s + x * b[n - i], 0));

/** ∏ (1 + x + … + x^{d−1}) over the degrees d of a finite group. */
const product = (degrees: number[]) =>
  degrees.reduce(
    (s, d) => s.map((_, n) => s.slice(Math.max(0, n - d + 1), n + 1).reduce((x, y) => x + y, 0)),
    Array.from({ length: LONGEST + 1 }, (_, n) => Number(n === 0)),
  );
