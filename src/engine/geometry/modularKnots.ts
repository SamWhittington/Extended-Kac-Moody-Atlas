import type { ModularKnot } from '../api';

/**
 * Closed geodesics of the modular surface as knots. A unit tangent vector of the upper half plane,
 * at τ in the direction η, is a lattice of covolume 1 up to sign, and up to scale the invariants g₂
 * and g₃ of the lattice are E₄(τ) (iη)² and E₆(τ) (iη)³. Scaled to the 3-sphere,
 *
 *   X = E₄(τ) ω²,   Y = E₆(τ) ω³,   |X|² + |Y|² = 1,   ω = iησ, σ > 0,
 *
 * they miss only the trefoil X³ = Y², where lattices degenerate at the cusp.
 */

/** Points of a curve are this far apart on the 3-sphere (radians). */
const STEP = 0.02;
/**
 * The cusp above height 1 is drawn as if it ended here. A curve then keeps about 0.09 or more away
 * from the trefoil, and winds round it in the open. Space is only bent for this, so that no knot
 * changes.
 */
const TOP = 1.33;

/**
 * The geodesic during an era of a trajectory, seen from the cusp that it goes round: a half circle
 * about `centre` from −[0; aᵢ₋₁, aᵢ₋₂, …] to [aᵢ; aᵢ₊₁, …], by its length s from the top. It
 * crosses the lines x = 0, 1, …, aᵢ, the first and the last at s = `from` and `to`. Then
 * z ↦ 1/(z̄ − aᵢ) carries it to the next era, exchanging left and right.
 */
export interface Era {
  epochs: number;
  centre: number;
  radius: number;
  from: number;
  to: number;
}

export function erasOf(eras: number[]): Era[] {
  return eras.map((epochs, i) => {
    const [ahead, behind] = [fraction(eras, i, 1), 1 / fraction(eras, i - 1, -1)];
    const [centre, radius] = [(ahead - behind) / 2, (ahead + behind) / 2];
    const at = (x: number) => Math.atanh((x - centre) / radius);
    return { epochs, centre, radius, from: at(0), to: at(epochs) };
  });
}

/** The continued fraction [aᵢ; aᵢ₊₁, …] of a periodic sequence, or [aᵢ; aᵢ₋₁, …]. */
function fraction(eras: number[], i: number, way: 1 | -1): number {
  let x = 1;
  for (let k = 50; k >= 0; k--) x = eras.at((i + way * k) % eras.length)! + 1 / x;
  return x;
}

/** The knot of a periodic trajectory with these eras, which should not repeat a shorter period. */
export function modularKnot(eras: number[]): ModularKnot {
  const glide = eras.length % 2 === 1;
  // A glide exchanges left and right, and only the second round closes the curve.
  const rounds = erasOf(glide ? [...eras, ...eras] : eras);
  const points: number[] = [];
  const times: number[] = [];
  let past = 0;
  rounds.forEach((era, i) => {
    const last = i === rounds.length - 1;
    for (const s of evenly(era, last)) {
      const [a, b, c, d] = pointAt(era, s);
      points.push(...(i % 2 ? [a, -b, c, -d] : [a, b, c, d]));
      times.push(past + s - era.from);
    }
    past += era.to - era.from;
  });
  return {
    eras,
    length: glide ? past / 2 : past,
    trace: traceOf(eras),
    linking: glide ? 0 : eras.reduce((sum, a, i) => (i % 2 ? sum - a : sum + a), 0),
    genus: genusOf(rounds.map((era) => era.epochs)),
    points: Float32Array.from(points),
    times: Float32Array.from(times),
  };
}

/** Times at which the points of an era are evenly spaced, with the last if asked for. */
function evenly(era: Era, last: boolean): number[] {
  const times: number[] = [];
  let s = era.from;
  for (; s < era.to; s += STEP / speedAt(era, s)) times.push(s);
  const fit = (era.to - era.from) / (s - era.from);
  return [...times.map((t) => era.from + fit * (t - era.from)), ...(last ? [era.to] : [])];
}

const SMALL = 1e-4;
function speedAt(era: Era, s: number): number {
  const [p, q] = [pointAt(era, s - SMALL), pointAt(era, s + SMALL)];
  return Math.hypot(...p.map((x, k) => x - q[k])) / (2 * SMALL);
}

function pointAt({ centre, radius }: Era, s: number): number[] {
  const [sech, tanh] = [1 / Math.cosh(s), Math.tanh(s)];
  return latticePoint([centre + radius * tanh, radius * sech], [sech, -tanh], TOP);
}

type Complex = [number, number];
const times = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];

/**
 * The point (Re X, Im X, Re Y, Im Y) for the unit tangent vector η at τ. Above height 1 the cusp may
 * be made shallower, so that it ends at the height `top`.
 */
export function latticePoint(tau: Complex, eta: Complex, top = Infinity): number[] {
  let [x, y] = tau;
  for (;;) {
    x -= Math.round(x);
    const n = x * x + y * y;
    if (n > 1 - 1e-12) break;
    // τ ↦ −1/τ turns directions by the argument of 1/τ².
    eta = times(eta, [(x * x - y * y) / n, (-2 * x * y) / n]);
    [x, y] = [-x / n, y / n];
  }
  if (y > 1) y = 1 + 1 / (1 / (y - 1) + 1 / (top - 1));
  const size = Math.exp(-2 * Math.PI * y);
  const q: Complex = [size * Math.cos(2 * Math.PI * x), size * Math.sin(2 * Math.PI * x)];
  const [e4, e6] = [series(E4, q), series(E6, q)];
  const w: Complex = [-eta[1], eta[0]];
  const w2 = times(w, w);
  const sigma2 = scaleOf(e4[0] ** 2 + e4[1] ** 2, e6[0] ** 2 + e6[1] ** 2);
  return [
    ...times(e4, w2).map((c) => c * sigma2),
    ...times(e6, times(w, w2)).map((c) => c * sigma2 ** 1.5),
  ];
}

/** The first coefficients of E₄ and E₆, plenty where y ≥ √3/2. */
const E4 = [1, 240, 2160, 6720, 17520, 30240, 60480, 82560];
const E6 = [1, -504, -16632, -122976, -532728, -1575504, -4058208, -8471232];

const series = (coefficients: number[], q: Complex): Complex =>
  coefficients.reduceRight<Complex>(
    (sum, c) => {
      const [re, im] = times(sum, q);
      return [re + c, im];
    },
    [0, 0],
  );

/** The root z = σ² of a z² + b z³ = 1, by Newton's method from above. */
function scaleOf(a: number, b: number): number {
  let z = Math.min(a ** (-1 / 2), b ** (-1 / 3));
  for (let k = 0; k < 8; k++) z -= (b * z ** 3 + a * z * z - 1) / (3 * b * z * z + 2 * a * z);
  return z;
}

/** The trace of the product of the matrices (a, 1; 1, 0). */
export function traceOf(eras: number[]): number {
  let [a, b, c, d] = [1, 0, 0, 1];
  for (const e of eras) [a, b, c, d] = [a * e + b, a, c * e + d, c];
  return a + d;
}

/**
 * The genus of the knot, by Birman and Williams: with the word L^a₁ R^a₂ L^a₃ … it lies on the
 * Lorenz template as a positive braid, a strand for each place of the word, in the order of the words
 * read on from there; and a braid of p strands with c crossings that closes to a knot spans a surface
 * with 2g = c − p + 1, the least possible.
 */
function genusOf(rounds: number[]): number {
  const word = rounds.map((a, i) => 'LR'[i % 2].repeat(a)).join('');
  const p = word.length;
  const places = Array.from({ length: p }, (_, k) => k).sort((i, j) =>
    word.slice(i) + word.slice(0, i) < word.slice(j) + word.slice(0, j) ? -1 : 1,
  );
  const rank = Array<number>(p);
  places.forEach((place, k) => (rank[place] = k));
  const next = places.map((place) => rank[(place + 1) % p]);
  const crossings = next.reduce(
    (sum, a, i) => sum + next.slice(i + 1).filter((b) => b < a).length,
    0,
  );
  return (crossings - p + 1) / 2;
}
