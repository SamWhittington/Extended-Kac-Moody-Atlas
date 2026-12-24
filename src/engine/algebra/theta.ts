import type { ThetaFactor, ThetaTables } from '../api';
import { positiveRoots } from '../roots/enumerate';
import { finitePart, pairing, type Algebra } from './algebra';

/** The simply laced root lattices A_r, D_r (r ≥ 4) and E_r. */
export interface Laced {
  family: 'A' | 'D' | 'E';
  rank: number;
}

/** The lattice as a sum of simply laced ones: each with its scale, taken so many times. */
export interface Summand extends Laced {
  power: number;
  scale: number;
}

/** The discriminant group M^∗/M: pairings of the cosets modulo 1, coset 0 first. */
interface Discriminant {
  pairings: number[][];
  /** (μ, μ)/2 modulo 1. */
  halves: number[];
}

/** Terms of the series are kept up to this power of q … */
const MAX_EXPONENT = 7;
/** … while they exceed this part of the largest, at the lowest point Im τ = √3/2 it is used at. */
const PRECISION = 1e-7;
/** Coefficients of the expansion shown. */
const SHOWN = 6;

/** The theta function of the positive definite part of the root lattice of an algebra. */
export function theta(alg: Algebra): ThetaTables {
  const { summands, scale } = positivePart(alg);
  const factors = summands.map(factor);
  const rank = summands.reduce((s, m) => s + m.power * m.rank, 0);
  const level = factors.map((f) => f.level * f.scale).reduce(lcm, 1);
  const series = summands
    .map((m) => power(stretch(cosetSeries(m, SHOWN).at(0)!, m.scale), m.power))
    .reduce(multiply);
  return {
    factors,
    rank,
    scale,
    level,
    zeros: ((rank / 2) * index(level)) / 12,
    theta: series,
    character: multiply(series, power(partitions(), rank)),
  };
}

/**
 * Q(g), or Q(g) ⊕ A_{n−1} for g^{+n}. The short roots of g generate Q(g); scaled to norm 2 they
 * form a simply laced system: A_1^r for B_r, D_r for C_r, D_4 for F_4 and A_2 for G_2. The form is
 * then even, and no smaller multiple of it is, since a short root has norm 2.
 */
export function positivePart(alg: Algebra): { summands: Summand[]; scale: number } {
  const g = finitePart(alg);
  const set = positiveRoots(g.cartan, g.orbits, { depth: Infinity, maxRoots: Infinity });
  const roots = Array.from({ length: set.count }, (_, v) =>
    Array.from(set.coords.subarray(v * g.size, (v + 1) * g.size)),
  );
  const norms = roots.map((b) => pairing(g.gram, b, b));
  const least = Math.min(...norms);
  const scale = (2 * g.den) / least;
  const summands = components(
    roots.filter((_, i) => norms[i] === least),
    (a, b) => (2 * pairing(g.gram, a, b)) / least,
  ).map((m) => ({ ...m, power: 1, scale: 1 }));
  const n = alg.spec.ext ?? 0;
  if (n >= 2) summands.push({ family: 'A', rank: n - 1, power: 1, scale });
  // Equal summands become one, to a power.
  const merged: Summand[] = [];
  for (const m of summands) {
    const same = merged.find(
      (x) => x.family === m.family && x.rank === m.rank && x.scale === m.scale,
    );
    if (same) same.power++;
    else merged.push(m);
  }
  return { summands: merged, scale };
}

/** The irreducible components of a simply laced root system, given its positive roots. */
function components(roots: number[][], form: (a: number[], b: number[]) => number): Laced[] {
  const rest = new Set(roots);
  const out: Laced[] = [];
  for (const start of roots) {
    if (!rest.delete(start)) continue;
    const part = [start];
    for (const a of part) {
      for (const b of [...rest]) if (form(a, b) !== 0 && rest.delete(b)) part.push(b);
    }
    out.push(recognise(part, form));
  }
  return out;
}

/** The type of an irreducible simply laced system, from its rank and its number of roots. */
function recognise(positive: number[][], form: (a: number[], b: number[]) => number): Laced {
  // The simple roots are the positive roots β that are not sums of two: no positive root γ with
  // (β, γ) = 1 leaves a positive root β − γ.
  const names = new Set(positive.map((b) => b.join()));
  const rank = positive.filter(
    (b) => !positive.some((c) => form(b, c) === 1 && names.has(b.map((x, i) => x - c[i]).join())),
  ).length;
  const count = positive.length;
  if (count === (rank * (rank + 1)) / 2) return { family: 'A', rank };
  if (count === rank * (rank - 1)) return { family: 'D', rank };
  if (count === { 6: 36, 7: 63, 8: 120 }[rank]) return { family: 'E', rank };
  throw new Error(`no simply laced system of rank ${rank} has ${2 * count} roots`);
}

const mod1 = (x: number) => x - Math.floor(x);

function discriminant({ family, rank: r }: Laced): Discriminant {
  const build = (pairings: number[][], halves: number[]) => ({ pairings, halves });
  if (family === 'A') {
    // Coset j ∈ ℤ/(r + 1) is that of the fundamental weight ω_j.
    const n = r + 1;
    const cosets = Array.from({ length: n }, (_, j) => j);
    return build(
      cosets.map((j) => cosets.map((k) => mod1(-(j * k) / n))),
      cosets.map((j) => mod1((j * (n - j)) / (2 * n))),
    );
  }
  if (family === 'D') {
    // 0, the vectors, and the two classes of spinors.
    return build(
      [
        [0, 0, 0, 0],
        [0, 0, 0.5, 0.5],
        [0, 0.5, mod1(r / 4), mod1((r - 2) / 4)],
        [0, 0.5, mod1((r - 2) / 4), mod1(r / 4)],
      ],
      [0, 0.5, mod1(r / 8), mod1(r / 8)],
    );
  }
  if (r === 8) return build([[0]], [0]);
  if (r === 7)
    return build(
      [
        [0, 0],
        [0, 0.5],
      ],
      [0, 0.75],
    );
  const [a, b] = [1 / 3, 2 / 3];
  return build(
    [
      [0, 0, 0],
      [0, a, b],
      [0, b, a],
    ],
    [0, b, b],
  );
}

/** Series in q^{1/part}: coefficient n belongs to q^{n/part}. */
interface Series {
  part: number;
  terms: number[];
}

/**
 * The theta series of the cosets of M, in the order of discriminant(), up to q^upTo. A_r is the
 * set of vectors of ℤ^{r+1} with sum 0 and its coset j that of sum j, less its mean; D_r and its
 * cosets are vectors of ℤ^r and ℤ^r + (½, …, ½); E_6, E_7 and E_8 are glued from cosets of
 * A_5 ⊕ A_1, A_7 and A_8.
 */
function fractionalSeries({ family, rank: r }: Laced, upTo: number): Series[] {
  if (family === 'A') return typeA(r, upTo);
  if (family === 'D') return typeD(r, upTo);
  if (r === 8) {
    const a = typeA(8, upTo);
    return [add(add(a[0], a[3]), a[6])];
  }
  if (r === 7) {
    const a = typeA(7, upTo);
    return [add(a[0], a[4]), add(a[2], a[6])];
  }
  const [a, b] = [typeA(5, upTo), typeA(1, upTo)];
  const glue = (i: number, j: number) => add(times(a[i], b[0], upTo), times(a[j], b[1], upTo));
  return [glue(0, 3), glue(2, 5), glue(4, 1)];
}

/** Coefficients of whole powers of q, for the coset 0. */
function cosetSeries(m: Laced, upTo: number): number[][] {
  return fractionalSeries(m, upTo).map((s) =>
    Array.from({ length: upTo + 1 }, (_, n) => s.terms[n * s.part] ?? 0),
  );
}

function typeA(r: number, upTo: number): Series[] {
  // count[s][n]: vectors of ℤ^k with sum s − top and squared length n, for k = 0 … r + 1. A coset
  // j ≤ (r + 1)/2 needs squared lengths up to 2 upTo + j²/(r + 1).
  const most = Math.floor(2 * upTo + (r + 1) / 4);
  const top = most;
  let count = table(2 * top + 1, most + 1);
  count[top][0] = 1;
  for (let k = 0; k <= r; k++) {
    const next = table(2 * top + 1, most + 1);
    for (let s = 0; s <= 2 * top; s++) {
      for (let n = 0; n <= most; n++) {
        const c = count[s][n];
        if (!c) continue;
        for (let x = -Math.floor(Math.sqrt(most - n)); n + x * x <= most; x++) {
          if (next[s + x]) next[s + x][n + x * x] += c;
        }
      }
    }
    count = next;
  }
  const part = 2 * (r + 1);
  return Array.from({ length: r + 1 }, (_, coset) => {
    const j = Math.min(coset, r + 1 - coset);
    const terms: number[] = Array<number>(part * upTo + 1).fill(0);
    // The norm n − j²/(r + 1), halved, in units of 1/part.
    count[top + j].forEach((c, n) => {
      const at = n * (r + 1) - j * j;
      if (c && at < terms.length) terms[at] = c;
    });
    return { part, terms };
  });
}

function typeD(r: number, upTo: number): Series[] {
  // Squared lengths n of ℤ^r by the parity of the sum, which is that of n; and those of
  // ℤ^r + (½, …, ½), r/4 + 2m, half of them in each class of spinors.
  const integral = Array<number>(2 * upTo + 1).fill(0);
  integral[0] = 1;
  const half = Array<number>(upTo + 1).fill(0);
  half[0] = 1;
  const squares = integral.map((_, n) => (n === 0 ? 1 : Number.isInteger(Math.sqrt(n)) ? 2 : 0));
  // (x + ½)² = ¼ + x(x + 1), with x(x + 1)/2 triangular; each value twice.
  const triangles = half.map((_, m) => (Number.isInteger(Math.sqrt(8 * m + 1)) ? 2 : 0));
  const [vectors, spinors] = [power(squares, r), power(triangles, r)];
  const part = 8;
  const at = (n: number, c: number, terms: number[]) => {
    if (n < terms.length) terms[n] = c;
  };
  const empty = () => Array<number>(part * upTo + 1).fill(0);
  const [zero, vector, spinor] = [empty(), empty(), empty()];
  vectors.forEach((c, n) => at(4 * n, c, n % 2 ? vector : zero));
  spinors.forEach((c, m) => at(r + 8 * m, c / 2, spinor));
  return [zero, vector, spinor, [...spinor]].map((terms) => ({ part, terms }));
}

const table = (rows: number, columns: number) =>
  Array.from({ length: rows }, () => Array<number>(columns).fill(0));

/** The machine of one summand: the finite set of rows, how they move, and their series. */
function factor(m: Summand): ThetaFactor {
  const { pairings, halves } = discriminant(m);
  const size = halves.length;
  let N = 1;
  while (!halves.every((h) => near(mod1(N * h + 0.5), 0.5))) N++;
  const rows: Row[] = [canonical(halves.map((_, i) => [i ? 0 : 1, 0])).row];
  const names = new Map([[name(rows[0]), 0]]);
  const moves: number[] = [];
  const visit = (raw: Row) => {
    const { row, phase } = canonical(raw);
    const key = name(row);
    let state = names.get(key);
    if (state === undefined) {
      state = rows.length;
      names.set(key, state);
      rows.push(row);
    }
    moves.push(state, phase);
  };
  for (let s = 0; s < rows.length; s++) {
    const row = rows[s];
    for (let n = 0; n < N; n++) visit(row.map((c, mu) => turn(c, n * halves[mu])));
    visit(
      row.map((_, nu) => {
        const sum = [0, 0];
        row.forEach((c, mu) => {
          const [x, y] = turn(c, -pairings[mu][nu]);
          sum[0] += x;
          sum[1] += y;
        });
        return [sum[0] / Math.sqrt(size), sum[1] / Math.sqrt(size)];
      }),
    );
  }
  const cosets = fractionalSeries(m, MAX_EXPONENT);
  const series = rows.map((row) => combine(row, cosets));
  const terms = Math.max(...series.map((s) => s.length));
  return {
    type: `${m.family}${m.rank}`,
    rank: m.rank,
    power: m.power,
    scale: m.scale,
    level: N,
    states: rows.length,
    moves: Float64Array.from(moves),
    terms,
    series: Float64Array.from(
      series.flatMap((s) => [...s.flat(), ...Array<number>(3 * (terms - s.length)).fill(0)]),
    ),
  };
}

type Complex = [number, number] | number[];
type Row = Complex[];

/** c · e(x). */
function turn([a, b]: Complex, x: number): Complex {
  const [c, s] = [Math.cos(2 * Math.PI * x), Math.sin(2 * Math.PI * x)];
  return [a * c - b * s, a * s + b * c];
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** The row turned so that its first entry other than zero is positive, and the phase taken out. */
function canonical(raw: Row): { row: Row; phase: number } {
  const [a, b] = raw.find(([x, y]) => Math.hypot(x, y) > 1e-9)!;
  const phase = mod1(Math.atan2(b, a) / (2 * Math.PI) + 1e-12);
  return { row: raw.map((c) => turn(c, -phase)), phase };
}

const name = (row: Row) =>
  row.map(([a, b]) => `${Math.round(a * 1e6) + 0},${Math.round(b * 1e6) + 0}`).join(' ');

/** The series Σ_μ row_μ Θ_μ as terms (Re a, Im a, exponent), the negligible ones left out. */
function combine(row: Row, cosets: Series[]): number[][] {
  const terms: number[][] = [];
  const { part } = cosets[0];
  for (let n = 0; n < cosets[0].terms.length; n++) {
    let [a, b] = [0, 0];
    row.forEach(([x, y], mu) => {
      a += x * cosets[mu].terms[n];
      b += y * cosets[mu].terms[n];
    });
    if (Math.hypot(a, b) > 1e-9) terms.push([a, b, n / part]);
  }
  const size = ([a, b, x]: number[]) => Math.hypot(a, b) * Math.exp(-Math.PI * Math.sqrt(3) * x);
  const largest = Math.max(...terms.map(size));
  return terms.filter((t) => size(t) > PRECISION * largest);
}

function add(a: Series, b: Series): Series {
  return { part: a.part, terms: a.terms.map((x, i) => x + b.terms[i]) };
}

/** The product of two series, up to q^upTo. */
function times(a: Series, b: Series, upTo: number): Series {
  const part = lcm(a.part, b.part);
  const terms = Array<number>(part * upTo + 1).fill(0);
  a.terms.forEach((x, i) => {
    if (!x) return;
    b.terms.forEach((y, j) => {
      const at = (i * part) / a.part + (j * part) / b.part;
      if (y && at < terms.length) terms[at] += x * y;
    });
  });
  return { part, terms };
}

/** The product of two power series, as far as the first goes. */
function multiply(a: number[], b: number[]): number[] {
  return a.map((_, n) => {
    let sum = 0;
    for (let i = 0; i <= n; i++) sum += a[i] * (b[n - i] ?? 0);
    return sum;
  });
}

function power(a: number[], e: number): number[] {
  let out: number[] = a.map((_, i) => (i ? 0 : 1));
  for (let k = 0; k < e; k++) out = multiply(out, a);
  return out;
}

/** f(q) ↦ f(q^s). */
const stretch = (a: number[], s: number) => a.map((_, n) => (n % s ? 0 : a[n / s]));

/** Σ p(n) qⁿ = ∏ 1/(1 − qⁿ). */
function partitions(): number[] {
  const p = [1, ...Array<number>(SHOWN).fill(0)];
  for (let k = 1; k <= SHOWN; k++) for (let n = k; n <= SHOWN; n++) p[n] += p[n - k];
  return p;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

/** The index of Γ_0(N) in SL_2(ℤ): N ∏ (1 + 1/p) over the primes p dividing N. */
function index(N: number): number {
  let out = N;
  let rest = N;
  for (let p = 2; p <= rest; p++) {
    if (rest % p) continue;
    out += out / p;
    while (rest % p === 0) rest /= p;
  }
  return out;
}
