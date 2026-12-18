/** Exact integer linear algebra on small matrices (BigInt, no overflow). */

const big = (m: number[][]): bigint[][] => m.map((row) => row.map(BigInt));

/** Determinant by Bareiss fraction-free elimination. */
export function determinant(m: number[][]): bigint {
  const a = big(m);
  const n = a.length;
  let sign = 1n;
  let prev = 1n;
  for (let k = 0; k < n - 1; k++) {
    if (a[k][k] === 0n) {
      const p = a.findIndex((row, i) => i > k && row[k] !== 0n);
      if (p < 0) return 0n;
      [a[k], a[p]] = [a[p], a[k]];
      sign = -sign;
    }
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++) a[i][j] = (a[i][j] * a[k][k] - a[i][k] * a[k][j]) / prev;
    }
    prev = a[k][k];
  }
  return n === 0 ? 1n : sign * a[n - 1][n - 1];
}

/** Rank over Q. */
export function rank(m: number[][]): number {
  const a = big(m);
  let r = 0;
  for (let c = 0; c < (a[0]?.length ?? 0) && r < a.length; c++) {
    const p = a.findIndex((row, i) => i >= r && row[c] !== 0n);
    if (p < 0) continue;
    [a[r], a[p]] = [a[p], a[r]];
    for (let i = r + 1; i < a.length; i++) {
      const f = a[i][c];
      if (f !== 0n) a[i] = a[i].map((x, j) => x * a[r][c] - f * a[r][j]);
    }
    r++;
  }
  return r;
}

/** Coefficients of det(t − M), from t^n down to t^0 (Faddeev–LeVerrier, exact). */
export function charpoly(m: number[][]): bigint[] {
  const n = m.length;
  const a = big(m);
  const coeffs = [1n];
  let M: bigint[][] = a.map((_, i) => a.map((_, j) => (i === j ? 1n : 0n)));
  for (let k = 1; k <= n; k++) {
    const AM = a.map((row) => M[0].map((_, j) => row.reduce((s, x, l) => s + x * M[l][j], 0n)));
    const trace = AM.reduce((s, row, i) => s + row[i], 0n);
    const c = -trace / BigInt(k);
    coeffs.push(c);
    M = AM.map((row, i) => row.map((x, j) => (i === j ? x + c : x)));
  }
  return coeffs;
}

function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}

/** p / q in lowest terms, e.g. '-9/2'. */
export function formatFraction(p: bigint, q: bigint): string {
  const g = gcd(p, q) || 1n;
  const [num, den] = q < 0n ? [-p / g, -q / g] : [p / g, q / g];
  return den === 1n ? String(num) : `${num}/${den}`;
}
