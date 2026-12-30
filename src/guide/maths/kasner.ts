/**
 * The billiard of an empty universe with three axes near its singularity. The point β = −(log a₁, log a₂,
 * log a₃) moves freely with a null velocity v, Σv² = (Σv)², whose parts are the Kasner exponents up to
 * a factor, and is reflected where one of its parts vanishes: v ↦ v − 2v₁(1, −1, −1) at the first wall.
 * This takes the exponents of u to those of u − 1, or of 1/(u − 1) in another order if u < 2.
 */
export interface Epoch {
  /** Where it begins, scaled to Σβ = 1. */
  at: number[];
  /** The Kasner exponents of the three axes, with sum 1. */
  exponents: number[];
  /** The parameter u ≥ 1 of these. */
  u: number;
  /** The wall that ends it. */
  wall: number;
}

/** The exponents −u, 1 + u and u(1 + u), over 1 + u + u². */
export const exponents = (u: number): number[] =>
  [-u, 1 + u, u * (1 + u)].map((x) => x / (1 + u + u * u));

export function epochs(u: number, count: number): Epoch[] {
  let beta = [0.3, 0.32, 0.38];
  // The axes in the order of their exponents. u and this order are followed by their own rules, which
  // stay right where the reflected velocity would drown in rounding errors.
  let [first, second, third] = [0, 1, 2];
  const out: Epoch[] = [];
  while (out.length < count) {
    const p = [0, 0, 0];
    [p[first], p[second], p[third]] = exponents(u);
    out.push({ at: beta, exponents: p, u, wall: first });
    const time = -beta[first] / p[first];
    const next = beta.map((x, i) => (i === first ? 0 : x + time * p[i]));
    const total = next.reduce((s, x) => s + x, 0);
    beta = next.map((x) => x / total);
    [first, second] = [second, first];
    u -= 1;
    if (u < 1) {
      u = 1 / u;
      [second, third] = [third, second];
    }
  }
  return out;
}

/** Added to the u of the slider, a fraction, with which the ball would run into a corner. */
export const OFF = 1 / (1000 * Math.PI);
