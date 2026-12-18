import type { AlgebraSpec } from '../engine/api';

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

/** 'E₈', 'E₈⁽¹⁾' (affine), 'E₈⁺¹'. */
export function algebraName(spec: AlgebraSpec): string {
  const base = `${spec.family}${subscript(spec.rank)}`;
  if (spec.ext === null) return base;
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
export const count = (n: number): string => grouping.format(n);

export function plural(n: number, word: string): string {
  return `${count(n)} ${word}${n === 1 ? '' : 's'}`;
}

/** m of a Coxeter matrix entry, with ∞ for 0. */
export const mLabel = (m: number): string => (m === 0 ? '∞' : String(m));

/** Squared length of a root: 2, 1, 2/3 … */
export function normLabel(n: number): string {
  for (const d of [1, 2, 3]) {
    const k = Math.round(n * d);
    if (Math.abs(n * d - k) < 1e-9) return d === 1 ? String(k) : `${k}/${d}`;
  }
  return n.toFixed(3);
}
