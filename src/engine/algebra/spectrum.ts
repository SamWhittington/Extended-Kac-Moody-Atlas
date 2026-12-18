import type { AlgebraSpec, SpectrumMember, SpectrumQuery, TowerSpectrum } from '../api';
import { parseSpec, specName } from '../../spec';
import { complexEigen } from '../linalg/eigen';
import { charpoly } from '../linalg/exact';
import { factorCyclotomic, formatPoly } from '../linalg/polynomial';
import { buildAlgebra } from './algebra';
import { coxeterMatrix, coxeterOrder } from './coxeter';

type Poly = bigint[];

/**
 * The census of towers for coincidences: every supported head with at most nine affine nodes,
 * untwisted and twisted (whose spectra are those of untwisted towers, Sect. 9).
 */
const HEADS: AlgebraSpec[] = [
  ...['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'],
  ...['B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'],
  ...['D4', 'D5', 'D6', 'D7', 'D8', 'E6', 'E7', 'E8', 'F4', 'G2'],
  ...Array.from({ length: 15 }, (_, k) => `A${k + 2}(2)`),
  ...['D3(2)', 'D4(2)', 'D5(2)', 'D6(2)', 'D7(2)', 'D8(2)', 'D9(2)', 'E6(2)', 'D4(3)'],
].map((name) => parseSpec(`${name}+0`)!);
/** Members compared for equal spectral radii. */
const CENSUS_LEVELS = 6;

/**
 * The spectra of the Coxeter elements w_n along the tower g^{+n} (Sects. 5 and 6 of the paper):
 * each member's eigenvalues, its spectral radius λ_n with its minimal polynomial, a Salem number
 * or a quadratic Pisot number; the tail-sweep recursion χ_n = (t + 1) χ_{n−1} − t χ_{n−2},
 * checked exactly; the limit λ_∞, the root in (1, ∞) of P = χ_1 − χ_0; the towers fused with
 * this one (equal ϱ = (χ_1 − t χ_0)/(χ_1 − χ_0), so equal λ_n for every n); and the members of
 * other towers with the same λ_n.
 */
export function towerSpectrum(spec: AlgebraSpec, q: SpectrumQuery): TowerSpectrum {
  const chi = Array.from({ length: q.upTo + 1 }, (_, n) => polynomialOf(spec, n, q.order));
  const members = chi.map((p, n) => member(p, eigenvaluesOf(spec, n, q.order), n));
  const finite = member(
    polynomialOf(spec, null, q.order),
    eigenvaluesOf(spec, null, q.order),
    null,
  );
  // χ_n = (t + 1) χ_{n−1} − t χ_{n−2}.
  const recursion = chi.every(
    (p, n) => n < 2 || equal(p, sub(mul([1n, 1n], chi[n - 1]), mul([1n, 0n], chi[n - 2]))),
  );
  const census = censusOf();
  const name = towerName(spec, q.order);
  const own = census.get(name);
  return {
    members: members.map((m) => ({
      ...m,
      same: m.n >= 1 ? sameRadius(census, m, name) : [],
    })),
    finite: { ...finite, same: [] },
    recursion,
    limit: limitOf(chi[0], chi[1]),
    fused: own
      ? [...census].filter(([other, c]) => other !== name && fusedWith(own, c)).map(([n]) => n)
      : [],
    diagonal:
      spec.family === 'A' &&
      !spec.twist &&
      q.order === 'standard' &&
      spec.rank <= q.upTo &&
      isDiagonal(chi[spec.rank], spec.rank),
  };
}

/** The untwisted A_r, r ≥ 2, whose affine diagram is a cycle. */
const cyclic = (spec: AlgebraSpec) => spec.family === 'A' && spec.rank >= 2 && !spec.twist;

/** det(t − w_n) of g^{+n} (n = null: g itself). */
function polynomialOf(spec: AlgebraSpec, n: number | null, order: SpectrumQuery['order']): Poly {
  return charpoly(coxeter(spec, n, order));
}

function eigenvaluesOf(spec: AlgebraSpec, n: number | null, order: SpectrumQuery['order']) {
  return complexEigen(coxeter(spec, n, order)).values;
}

function coxeter(spec: AlgebraSpec, n: number | null, order: SpectrumQuery['order']): number[][] {
  const cartan = towerCartan(spec, n);
  const word = order === 'standard' ? cartan.map((_, i) => i) : coxeterOrder(cartan).order;
  return coxeterMatrix(cartan, word);
}

/**
 * The Cartan matrix of g^{+n}: that of g^{+1}, cut down to the head (n = null) or the affine
 * diagram (n = 0), or with the tail lengthened by single bonds.
 */
function towerCartan(spec: AlgebraSpec, n: number | null): number[][] {
  const base = buildAlgebra({ ...spec, ext: 1 });
  const size = n === null ? base.r : base.r + 1 + n;
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => {
      if (i < base.size && j < base.size) return base.cartan[i][j];
      if (i === j) return 2;
      return Math.abs(i - j) === 1 ? -1 : 0;
    }),
  );
}

function member(
  p: Poly,
  eigen: [number, number][],
  n: number | null,
): Omit<SpectrumMember, 'same'> & { n: number } {
  const { text, rest } = factorCyclotomic(p);
  const radius = rest.length > 1 ? Math.max(...eigen.map(([re, im]) => Math.hypot(re, im))) : 1;
  const minimal = rest.length > 1 ? rest.map(Number) : null;
  const kind = !minimal ? 'cyclotomic' : minimal.length === 3 ? 'pisot' : 'salem';
  return {
    n: n ?? -1,
    polynomial: p.map(Number),
    factorisation: text,
    eigenvalues: Float64Array.from(eigen.flat()),
    radius,
    minimal,
    kind,
    notes: minimal ? notesOn(formatPoly(rest, 'x'), radius, kind) : [],
  };
}

/**
 * What the paper and its sources say about a spectral radius: the smallest Salem numbers of
 * small degree (Table 5), McMullen's five Salem numbers below 1.3 attained by Coxeter
 * elements, and the Salem numbers of degree 12 of the E8 tower (Sect. 5.5).
 */
function notesOn(minimal: string, radius: number, kind: string): string[] {
  const notes = RECORDS[minimal] ? [RECORDS[minimal]] : [];
  if (kind === 'salem' && radius < 1.3)
    notes.push('below 1.3: one of the five Salem numbers of Coxeter elements under 1.3 (McMullen)');
  if (kind === 'pisot')
    notes.push('a quadratic Pisot number, the second case of the dichotomy (5.1)');
  return notes;
}

const RECORDS: Record<string, string> = {
  'x⁴ − x³ − x² − x + 1': 'the smallest Salem number of degree 4',
  'x⁶ − x⁴ − x³ − x² + 1': 'the smallest Salem number of degree 6',
  'x⁸ − x⁵ − x⁴ − x³ + 1': 'the smallest Salem number of degree 8',
  'x¹⁰ + x⁹ − x⁷ − x⁶ − x⁵ − x⁴ − x³ + x + 1':
    "Lehmer's number, the smallest Salem number of degree 10",
  'x¹² − x¹¹ − x⁷ + x⁶ − x⁵ − x + 1':
    'the second-smallest Salem number of degree 12, the smallest of that degree that is the spectral radius of an element of a Coxeter group',
  'x¹² − x⁸ − x⁷ − x⁶ − x⁵ − x⁴ + 1': 'the third-smallest Salem number of degree 12',
  'x² − 3x + 1': 'φ², the square of the golden mean',
};

/** λ_∞: the root in (1, ∞) of P = χ_1 − χ_0, which the λ_n increase to (6.2). */
function limitOf(chi0: Poly, chi1: Poly): TowerSpectrum['limit'] {
  const p = sub(chi1, chi0);
  // Strip the powers of t and the cyclotomic factors; λ_∞ is a root of what remains.
  let rest = trim(p);
  while (rest.length > 1 && rest[rest.length - 1] === 0n) rest = rest.slice(0, -1);
  rest = factorCyclotomic(rest).rest;
  const roots = rest.length > 1 ? realRootsAbove(rest, 1) : [];
  return {
    p: trim(p).map(Number),
    value: roots.length === 1 ? roots[0] : NaN,
    minimal: rest.map(Number),
  };
}

/** Real roots greater than `x` of an integer polynomial, from its companion matrix. */
function realRootsAbove(p: Poly, x: number): number[] {
  const n = p.length - 1;
  const lead = Number(p[0]);
  const companion = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === 0 ? -Number(p[j + 1]) / lead : i === j + 1 ? 1 : 0)),
  );
  return complexEigen(companion)
    .values.filter(([re, im]) => Math.abs(im) < 1e-9 && re > x + 1e-9)
    .map(([re]) => re);
}

/** χ(A_r^{+r}) = (t² − 3t + 1) σ_r σ_{r−1} in the standard order (6.3), σ_m = 1 + t + … + t^m. */
function isDiagonal(chi: Poly, r: number): boolean {
  const sigma = (m: number) => Array<bigint>(m + 1).fill(1n);
  return equal(chi, mul(mul([1n, -3n, 1n], sigma(r)), sigma(r - 1)));
}

interface CensusTower {
  chi0: Poly;
  chi1: Poly;
  /** Minimal polynomial of λ_n (formatted) for n = 1 … CENSUS_LEVELS. */
  minimal: string[];
}

let census: Map<string, CensusTower> | null = null;

/**
 * The census: χ_0, χ_1 and the minimal polynomials of λ_1 … λ_6 of every head. The cycles of
 * A_r (r ≥ 2) have two classes here, bipartite (r odd) and the standard order.
 */
function censusOf(): Map<string, CensusTower> {
  if (census) return census;
  census = new Map<string, CensusTower>();
  for (const spec of HEADS) {
    const orders: SpectrumQuery['order'][] = cyclic(spec)
      ? spec.rank % 2
        ? ['default', 'standard']
        : ['standard']
      : ['default'];
    for (const o of orders) {
      const chi = Array.from({ length: CENSUS_LEVELS + 1 }, (_, n) => polynomialOf(spec, n, o));
      census.set(towerName(spec, o), {
        chi0: chi[0],
        chi1: chi[1],
        minimal: chi.slice(1).map((p) => formatPoly(factorCyclotomic(p).rest, 'x')),
      });
    }
  }
  return census;
}

/** A tower of the census: 'E8', 'A5(2)', or for the cycles of A_r 'A5 (bipartite)', 'A5 (cyclic)'. */
function towerName(spec: AlgebraSpec, order: SpectrumQuery['order']): string {
  const name = specName({ ...spec, ext: null });
  if (!cyclic(spec)) return name;
  return `${name} (${order === 'standard' ? 'cyclic' : 'bipartite'})`;
}

/** Equal ϱ = (χ_1 − t χ_0)/(χ_1 − χ_0), compared by cross-multiplication. */
function fusedWith(a: CensusTower, b: CensusTower): boolean {
  const t = [1n, 0n];
  const num = (c: CensusTower) => sub(c.chi1, mul(t, c.chi0));
  const den = (c: CensusTower) => sub(c.chi1, c.chi0);
  return equal(mul(num(a), den(b)), mul(num(b), den(a)));
}

/** Members g'^{+n'} of the census, other than this one, whose λ has the same minimal polynomial. */
function sameRadius(
  census: Map<string, CensusTower>,
  m: { n: number; minimal: number[] | null },
  own: string,
): string[] {
  if (!m.minimal) return [];
  const target = formatPoly(m.minimal.map(BigInt), 'x');
  return [...census].flatMap(([name, c]) =>
    c.minimal.flatMap((p, k) =>
      p === target && !(name === own && k + 1 === m.n) ? [`${name}+${k + 1}`] : [],
    ),
  );
}

// Exact integer polynomials, highest degree first.

function trim(p: Poly): Poly {
  const i = p.findIndex((c) => c !== 0n);
  return i < 0 ? [0n] : p.slice(i);
}

function sub(a: Poly, b: Poly): Poly {
  const n = Math.max(a.length, b.length);
  const pad = (p: Poly) => [...Array<bigint>(n - p.length).fill(0n), ...p];
  const [x, y] = [pad(a), pad(b)];
  return trim(x.map((c, i) => c - y[i]));
}

function mul(a: Poly, b: Poly): Poly {
  const out = Array<bigint>(a.length + b.length - 1).fill(0n);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)));
  return out;
}

function equal(a: Poly, b: Poly): boolean {
  const [x, y] = [trim(a), trim(b)];
  return x.length === y.length && x.every((c, i) => c === y[i]);
}
