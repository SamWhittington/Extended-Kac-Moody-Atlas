/** Integer polynomials as BigInt coefficient arrays, highest degree first. */
type Poly = bigint[];

/** Exact division, or null if `d` does not divide `p` (d monic). */
function divide(p: Poly, d: Poly): Poly | null {
  const r = [...p];
  const q: Poly = [];
  for (let i = 0; i + d.length <= r.length; i++) {
    const c = r[i];
    q.push(c);
    for (let j = 0; j < d.length; j++) r[i + j] -= c * d[j];
  }
  return r.every((c) => c === 0n) ? q : null;
}

const cache = new Map<number, Poly>();

/** The k-th cyclotomic polynomial, from t^k − 1 = ∏_{d | k} Φ_d. */
export function cyclotomic(k: number): Poly {
  const hit = cache.get(k);
  if (hit) return hit;
  let p: Poly = [1n, ...Array<bigint>(k - 1).fill(0n), -1n];
  for (let d = 1; d < k; d++) if (k % d === 0) p = divide(p, cyclotomic(d))!;
  cache.set(k, p);
  return p;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscript = (n: number) => [...String(n)].map((c) => SUP[Number(c)]).join('');

export function formatPoly(p: Poly, x = 't'): string {
  const deg = p.length - 1;
  const terms: string[] = [];
  p.forEach((c, i) => {
    if (c === 0n) return;
    const e = deg - i;
    const mag = c < 0n ? -c : c;
    const coef = mag === 1n && e > 0 ? '' : String(mag);
    const pow = e === 0 ? '' : e === 1 ? x : `${x}${superscript(e)}`;
    terms.push(`${c < 0n ? '−' : '+'} ${coef}${pow}`);
  });
  const s = terms.join(' ');
  return s.startsWith('+ ') ? s.slice(2) : s.replace(/^− /, '−');
}

/**
 * Strip cyclotomic factors: 'Φ₁² Φ₃ (t⁴ − t³ − 1)'. The remaining factor carries the
 * eigenvalues off the unit circle (the Salem factor for a Lorentzian Coxeter element).
 */
export function factorCyclotomic(p: Poly): { text: string; rest: Poly } {
  let rest = p;
  const parts: string[] = [];
  // φ(k) ≥ √(k/2), so k ≤ 2 deg² bounds the search; Φ_k is built only when it can divide.
  for (let k = 1; k <= 2 * p.length * p.length && rest.length > 1; k++) {
    if (totient(k) > rest.length - 1) continue;
    let mult = 0;
    for (let q = divide(rest, cyclotomic(k)); q; q = divide(rest, cyclotomic(k))) {
      rest = q;
      mult++;
    }
    if (mult) parts.push(`Φ${subscript(k)}${mult > 1 ? superscript(mult) : ''}`);
  }
  if (rest.length > 1) parts.push(parts.length ? `(${formatPoly(rest)})` : formatPoly(rest));
  return { text: parts.join(' ') || '1', rest };
}

function totient(k: number): number {
  let phi = k;
  for (let p = 2, n = k; n > 1; p++) {
    if (p * p > n) p = n;
    if (n % p) continue;
    phi -= phi / p;
    while (n % p === 0) n /= p;
  }
  return phi;
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const subscript = (n: number) => [...String(n)].map((c) => SUB[Number(c)]).join('');
