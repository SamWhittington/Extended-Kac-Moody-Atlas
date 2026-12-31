import type { AlgebraSpec } from '../engine/api';
import type { Value } from '../math/theta';

const SUB: Record<string, string> = { '-': '₋', '+': '₊' };
const SUP: Record<string, string> = { '-': '⁻', '+': '⁺', '(': '⁽', ')': '⁾' };
'0123456789'.split('').forEach((d, i) => {
  SUB[d] = '₀₁₂₃₄₅₆₇₈₉'[i];
  SUP[d] = '⁰¹²³⁴⁵⁶⁷⁸⁹'[i];
});

export const subscript = (s: string | number): string =>
  [...String(s)].map((c) => SUB[c] ?? c).join('');
export const superscript = (s: string | number): string =>
  [...String(s)].map((c) => SUP[c] ?? c).join('');

/** 'E₈', 'E₈⁽¹⁾' (affine), 'E₈⁺¹'; twisted 'A₅⁽²⁾', 'A₅⁽²⁾⁺¹'. */
export function algebraName(spec: AlgebraSpec): string {
  const base = `${spec.family}${subscript(spec.rank)}`;
  if (spec.ext === null) return base;
  if (spec.twist) return base + superscript(`(${spec.twist})${spec.ext ? `+${spec.ext}` : ''}`);
  return base + superscript(spec.ext === 0 ? '(1)' : `+${spec.ext}`);
}

/** Simple root label: α₁, α₀, α₋₁. */
export const alpha = (label: string): string => `α${subscript(label)}`;

/** A root as a combination of simple roots: '2α₁ + 3α₂ − α₀'. */
export function rootString(coords: ArrayLike<number>, labels: string[]): string {
  const terms: string[] = [];
  for (let i = 0; i < labels.length; i++) {
    const c = coords[i];
    if (!c) continue;
    const mag = Math.abs(c) === 1 ? '' : String(Math.abs(c));
    const sign = terms.length ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : '';
    terms.push(`${sign}${mag}${alpha(labels[i])}`);
  }
  return terms.join('') || '0';
}

const grouping = new Intl.NumberFormat('en-GB');
/** A polynomial from its integer coefficients, highest degree first: 'x³ − x − 1'. */
export function polynomial(coeffs: number[], x = 't'): string {
  const deg = coeffs.length - 1;
  const terms = coeffs.flatMap((c, i) => {
    if (c === 0) return [];
    const e = deg - i;
    const mag = Math.abs(c) === 1 && e > 0 ? '' : String(Math.abs(c));
    const pow = e === 0 ? '' : e === 1 ? x : `${x}${superscript(e)}`;
    return [`${c < 0 ? '−' : '+'} ${mag}${pow}`];
  });
  const s = terms.join(' ');
  return s.startsWith('+ ') ? s.slice(2) : s.replace(/^− /, '−');
}

/** An integer with a true minus sign. */
export const int = (n: number): string => (n < 0 ? `−${-n}` : String(n));

/** A number with so many decimals and a true minus sign. */
export const fixed = (x: number, digits: number) => x.toFixed(digits).replace('-', '−');

export const count = (n: number): string => grouping.format(n);

/** '1 edge', '2,400 edges'. */
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${count(n)} ${n === 1 ? one : many}`;

/**
 * A pair of mirrors from the Cartan product p = a_ij a_ji: m of their angle π/m; ∞ when they are
 * parallel; ‖d when they never meet, d = arccosh(√p / 2) being their distance.
 */
export function bondLabel(p: number): string {
  if (p < 4) return String([2, 3, 4, 6][p]);
  return p === 4 ? '∞' : `‖${Math.acosh(Math.sqrt(p) / 2).toFixed(2)}`;
}

/** Squared length of a root: 2, 1, 2/3 … */
export function normLabel(n: number): string {
  for (const d of [1, 2, 3]) {
    const k = Math.round(n * d);
    if (Math.abs(n * d - k) < 1e-9) return d === 1 ? String(k) : `${k}/${d}`;
  }
  return n.toFixed(3);
}

/** A positive number to four figures, with a power of ten when it is very large or small. */
export function size(x: number): string {
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(x));
  if (e >= -3 && e < 5) return x.toPrecision(4);
  return `${(x / 10 ** e).toFixed(3)} × 10${superscript(e)}`;
}

/** Modulus and argument, the modulus from its logarithm: it may be beyond a double. */
export function polar({ phase, log }: Value): string {
  const e = Math.floor(log / Math.LN10);
  const modulus =
    Math.abs(log) < 600
      ? size(Math.exp(log))
      : `${Math.exp(log - e * Math.LN10).toFixed(3)} × 10${superscript(e)}`;
  return `${modulus} ∠ ${fixed(360 * phase, 1)}°`;
}

/** Part of an address as text; one that was cut off within a character stays as it is. */
export function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
