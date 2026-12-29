import type { Vec } from '../../math/forms';

/**
 * The curve singularity f = xᵃyᶜ + yᵇ, with c = 0 or 1. Where f = 1 put q = yᵇ, so that
 * xᵃyᶜ = 1 − q: then y = q^(1/b) and x = ((1 − q)/yᶜ)^(1/a), and the curve f = 1 covers the q-plane
 * in ab sheets, which close up over 0, 1 and ∞. The scaling (x, y) → (s^u x, s^v y), with the
 * weights u and v, multiplies f by s and carries the curve to the page {arg f = 0} of the 3-sphere.
 * A point (x, y) is written as four real numbers.
 */
export interface Curve {
  a: number;
  b: number;
  c: number;
}

export const weights = ({ a, b, c }: Curve): [number, number] => [(b - c) / (a * b), 1 / b];

const TURN = 2 * Math.PI;

/** The point with these moduli and arguments of x and y, scaled to the unit 3-sphere. */
function onSphere(curve: Curve, x: number, y: number, angleX: number, angleY: number): Vec {
  const [u, v] = weights(curve);
  let s = 0;
  for (let k = 0; k < 24; k++) {
    const [p, q] = [x * x * Math.exp(2 * u * s), y * y * Math.exp(2 * v * s)];
    s -= (Math.log(p + q) * (p + q)) / (2 * (u * p + v * q));
  }
  const [r, t] = [x * Math.exp(u * s), y * Math.exp(v * s)];
  return [r * Math.cos(angleX), r * Math.sin(angleX), t * Math.cos(angleY), t * Math.sin(angleY)];
}

/** f, and the gradient of its imaginary part along the 3-sphere, which is normal to the page. */
export function gradient({ a, b, c }: Curve, z: ArrayLike<number>) {
  const [x, y] = [Math.hypot(z[0], z[1]), Math.hypot(z[2], z[3])];
  const [s, t] = [Math.atan2(z[1], z[0]), Math.atan2(z[3], z[2])];
  // The terms r e^{iφ} of f and of its derivatives by x and y.
  const terms = (...parts: [number, number][]) => [
    parts.reduce((sum, [r, w]) => sum + r * Math.cos(w), 0),
    parts.reduce((sum, [r, w]) => sum + r * Math.sin(w), 0),
  ];
  const value = terms([x ** a * y ** c, a * s + c * t], [y ** b, b * t]);
  const byX = terms([a * x ** (a - 1) * y ** c, (a - 1) * s + c * t]);
  const byY = terms([c * x ** a, a * s], [b * y ** (b - 1), (b - 1) * t]);
  const g = [byX[1], byX[0], byY[1], byY[0]];
  const out = g.reduce((sum, e, i) => sum + e * z[i], 0);
  return { value, normal: g.map((e, i) => e - out * z[i]) };
}

/** The point of the page near z. */
function toPage(curve: Curve, z: Vec): Vec {
  const scale = 1 / Math.hypot(...z);
  const p = z.map((e) => e * scale);
  const { value, normal } = gradient(curve, p);
  const k = value[1] / normal.reduce((s, e) => s + e * e, 0);
  return p.map((e, i) => e - k * normal[i]);
}

/**
 * The part of the page over the upper half of the q-plane, as a grid of 2·height + 1 by width + 1
 * points: q = ρe^{iτ}, with τ from 0 to π along a row, and ρ from 0 over 1 to ∞ from row to row.
 * The steps are chosen so that the points lie evenly on the 3-sphere, round the branch point q = 1
 * too. For c = 1 the row ρ = 0 lies on the link, as the row ρ = ∞ always does.
 */
export function pageTile(curve: Curve, height: number, width: number): Vec[] {
  const { a, b, c } = curve;
  // Balances the steps at the two ends of ρ < 1, where 1 − q grows and where y vanishes.
  const even = 1 - 1.5 * (2 ** a / (b - c)) ** (1 / (a + 1));
  const points: Vec[] = [];
  for (let i = -height; i <= height; i++)
    for (let j = 0; j <= width; j++) {
      // Near q = 1, where x is a root of 1 − q, the steps in q shrink like a power of the distance.
      const near = Math.min(1, Math.hypot(i / height, j / width)) ** (a - 1);
      const s = Math.abs(i / height) * near;
      const tau = Math.PI * (j / width) * near;
      // f = r where q would run to infinity, and |y| = m.
      const m = i < 0 ? (1 - s) / (1 - even * s) : 1;
      const [rho, r] = i < 0 ? [m ** (b - c), 1] : [1, 1 - s];
      const [re, im] = [r - rho * Math.cos(tau), -rho * Math.sin(tau)];
      const x = Math.hypot(re, im) ** (1 / a);
      points.push(onSphere(curve, x, m, (Math.atan2(im, re) - (c * tau) / b) / a, tau / b));
    }
  return points;
}

/** The angles of x and y between the sheets: i times round q = 1, and j times round q = 0. */
export const sheet = ({ a, b, c }: Curve, i: number, j: number): [number, number] => [
  TURN * (i / a - (j * c) / (a * b)),
  (TURN * j) / b,
];

/** The link f = 0, about `size` points: each component is an orbit of the turning. */
export function linkOf(curve: Curve, size: number): Vec[][] {
  const { a, b, c } = curve;
  const count = gcd(a, b - c);
  const [u, v] = weights(curve);
  const orbit = (z: Vec, period: number, n: number) =>
    Array.from({ length: n }, (_, k) => turned(z, (u * period * k) / n, (v * period * k) / n));
  const knots = Array.from({ length: count }, (_, i) =>
    orbit(
      onSphere(curve, 1, 1, (Math.PI + TURN * i) / a, 0),
      (TURN * a * b) / count,
      Math.round(size / count),
    ),
  );
  return c ? [...knots, orbit([1, 0, 0, 0], TURN / u, Math.round(size / 3))] : knots;
}

/**
 * The point of the opposite page that is farthest from the page: seen from there the page is as
 * compact as it can be. It is looked for on the tile, turned by half a turn.
 */
export function farthest(curve: Curve, tile: Vec[], sheets: [number, number][]): Vec {
  const [u, v] = weights(curve);
  const page = tile
    .filter((_, k) => k % 7 === 0)
    .flatMap((z) => sheets.flatMap(([x, y]) => [turned(z, x, y), turned(conjugate(z), x, y)]));
  let [best, most] = [tile[0], Infinity];
  for (const z of tile) {
    const p = turned(z, Math.PI * u, Math.PI * v);
    let near = -1;
    for (const q of page)
      near = Math.max(near, p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]);
    if (near < most - 1e-9) [best, most] = [p, near];
  }
  return best;
}

const conjugate = ([p, q, r, s]: Vec): Vec => [p, -q, r, -s];

/** x and y turned by these angles. */
const turned = ([p, q, r, s]: Vec, x: number, y: number): Vec => [
  p * Math.cos(x) - q * Math.sin(x),
  p * Math.sin(x) + q * Math.cos(x),
  r * Math.cos(y) - s * Math.sin(y),
  r * Math.sin(y) + s * Math.cos(y),
];

const gcd = (m: number, n: number): number => (n ? gcd(n, m % n) : m);

/**
 * A closed curve on the page, over a path in the q-plane that starts at q = ½ on the sheet (i, j):
 * by turns so many times round 0 and round 1, as the word says. It is drawn tight on the page, like
 * a string, into `size` points.
 */
export function loop(curve: Curve, word: number[], [i, j]: number[], size: number): Vec[] {
  const { a, b, c } = curve;
  const steps = Math.max(6, Math.round(48 / word.reduce((s, e) => s + Math.abs(e), 0)));
  const turns = [j, i];
  let points: Vec[] = [];
  word.forEach((times, k) => {
    for (let s = 0; s < Math.abs(times) * steps; s++) {
      const angle = (Math.sign(times) * TURN * s) / steps;
      // The arguments of q and of 1 − q; the circle has the radius ½ about one of 0 and 1.
      const far = [1 - Math.cos(angle) / 2, -Math.sin(angle) / 2];
      const other = [Math.hypot(...far), Math.atan2(far[1], far[0])];
      const [q, p] = k % 2 ? [other, [0.5, angle]] : [[0.5, angle], other];
      const [argQ, argP] = [q[1] + TURN * turns[0], p[1] + TURN * turns[1]];
      const x = (p[0] / q[0] ** (c / b)) ** (1 / a);
      points.push(onSphere(curve, x, q[0] ** (1 / b), (argP - (c * argQ) / b) / a, argQ / b));
    }
    turns[k % 2] += times;
  });
  points = tighten(curve, points, 400);
  const at = (k: number) => points[k % points.length];
  const finer = Array.from({ length: size }, (_, k) => {
    const s = (k * points.length) / size;
    const [n, t] = [Math.floor(s), s % 1];
    return at(n).map((e, m) => (1 - t) * e + t * at(n + 1)[m]);
  });
  return tighten(curve, finer, 60);
}

/** Every point moves again and again to the middle between its neighbours, along the page. */
function tighten(curve: Curve, points: Vec[], times: number): Vec[] {
  const n = points.length;
  for (let k = 0; k < times; k++)
    points = points.map((p, i) => {
      const [before, after] = [points[(i + n - 1) % n], points[(i + 1) % n]];
      return toPage(
        curve,
        p.map((e, m) => e / 2 + (before[m] + after[m]) / 4),
      );
    });
  return points;
}
