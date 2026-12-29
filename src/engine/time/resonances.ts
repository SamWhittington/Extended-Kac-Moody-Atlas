import type { Resonances } from '../api';
import type { Algebra } from '../algebra/algebra';
import { complexEigen, inverse } from '../linalg/eigen';

/** The resonances of the balance in which every exponential is singular (see Resonances). */
export function resonances({ gram, den, spec }: Algebra): Resonances | null {
  if (spec.ext === 0) return null;
  const form = gram.map((row) => row.map((x) => x / den));
  const covector = inverse(form).map((row) => row.reduce((s, x) => s + x, 0));
  if (covector.some((d) => Math.abs(d) < 1e-9)) return null;
  const matrix = form.map((row, i) => row.map((x) => 2 * covector[i] * x));
  const powers = complexEigen(matrix)
    .values.filter(([, y]) => y > -1e-9)
    .map(([x, y]) => root(x, y > 1e-9 ? y : 0))
    .sort(([a, b], [c, d]) => Number(other(a, b)) - Number(other(c, d)) || a - c || b - d);
  return { covector, powers };
}

/** The root r of r(r − 1) = x + iy, y ≥ 0, with the greater real part. */
function root(x: number, y: number): [number, number] {
  const c = x + 0.25;
  const size = Math.hypot(c, y);
  return [0.5 + Math.sqrt((size + c) / 2), Math.sqrt((size - c) / 2)];
}

/** Whether a power is another than 2, which every algebra has. */
const other = (re: number, im: number) => Math.hypot(re - 2, im) > 1e-6;
