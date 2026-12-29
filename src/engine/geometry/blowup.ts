import type { AlgebraInfo, Blowup, BlowupPlane } from '../api';
import { apply, inverse3, type Vec } from '../../math/forms';
import { factorCyclotomic } from '../linalg/polynomial';

/**
 * The points p_1 … p_4 on the cubic y³ = x²z with a cusp, by the parameter s of (1 : s : s³), as
 * polynomials in t, the lowest degree first. Three points lie on a line when their s add up to 0.
 * A quadratic map that blows up p_1, p_2, p_3, and takes the lines through two of them to p_4, p_3
 * and p_2, is s ↦ ts + SHIFT on the cubic. From this the four are found, up to a common factor.
 */
const FIRST = [
  [3, 4, 2],
  [0, 1, 2],
  [0, -2, -1],
  [0, -2, -4, -3],
];
const SHIFT = [0, 1, 1, 1];

/**
 * The Coxeter element of E_m as a map of the real projective plane blown up at m points, p_1 to p_m
 * with p_{i+1} = f(p_i) from p_4 on and f(p_m) = p_1. On the cubic they lie at the parameters above, and
 * the last condition says that t is an eigenvalue of the Coxeter element.
 *
 * The greatest one, λ, is real for the affine and the extended members, and f takes the plane to
 * itself. For a finite one t = e^{2πi/h}, and the real part of e^{iθ}s gives real points, from which each
 * step leads to others, those of θ − 2π/h. Points −s look the same as s, so that the planes repeat
 * after half of the period. Only E_4 = A_4 stays in its plane, since any four points are like any others.
 */
export function blowup(info: AlgebraInfo): Blowup {
  const m = info.cartan.length;
  const order = info.finite?.coxeterNumber ?? null;
  const degree = factorCyclotomic(info.coxeter.polynomial.map(BigInt)).rest.length - 1;
  const radius = degree ? polish(info.coxeter.spectralRadius, m) : 1;
  const count = order && m > 4 ? order / 2 : 1;
  const turn = count > 1 ? Math.PI / count : 0;
  // Halfway between the angles at which points meet or three of them come into line; to begin with, a
  // quarter of the way round, where they are spread well.
  const start = 1 / 4 - (count >> 2);
  const seen = Array.from({ length: count }, (_, k) =>
    plane(parameters(m, radius, turn, turn * (start - k)), order ? null : mcmullen(radius)),
  );
  const planes = seen.map(({ points, cubic }, k) => ({
    points,
    cubic: m > 4 ? cubic : null,
    ...step(points, seen[(k + 1) % count].points),
  }));
  return { m, order, radius, degree, planes };
}

/** McMullen's a and b, for which f(x, y) = (a + y, b + y/x) has this eigenvalue. */
const mcmullen = (t: number): Vec => [
  (t * (t ** 3 + t ** 2 - 1)) / (t + 1) ** 2,
  (t ** 3 - t - 1) / (t * (t + 1)) ** 2,
];

/** The eigenvalue t to the last digit: a root of t^{m−2}(t³ − t − 1) + t³ + t² − 1. */
function polish(t: number, m: number): number {
  for (let i = 0; i < 3; i++) {
    const [p, dp] = [t ** 3 - t - 1, 3 * t * t - 1];
    const power = t ** (m - 2);
    t -= (power * p + t ** 3 + t * t - 1) / (power * (dp + ((m - 2) * p) / t) + 3 * t * t + 2 * t);
  }
  return t;
}

/** The parameters of p_1 … p_m, turned by an angle: Re e^{i·angle}s for t = radius · e^{i·turn}. */
function parameters(m: number, radius: number, turn: number, angle: number): Vec {
  const points = [...FIRST];
  while (points.length < m) {
    const next = [0, ...points[points.length - 1]];
    SHIFT.forEach((c, j) => (next[j] += c));
    points.push(next);
  }
  return points.map((poly) =>
    poly.reduce((sum, c, j) => sum + c * radius ** j * Math.cos(angle + j * turn), 0),
  );
}

/**
 * The plane in which p_1 is the origin and p_2 and p_3 are the ends of the axes. Their scales are free:
 * p_4 is put at a given corner, or for null so that the coordinates of the points that are not on the
 * axes have a geometric mean of 1.
 */
function plane(s: Vec, corner: Vec | null) {
  const onCubic = (x: number) => [1, x, x ** 3];
  const corners = [s[1], s[2], s[0]].map(onCubic);
  const own = inverse3([0, 1, 2].map((i) => corners.map((p) => p[i])));
  const others = s.slice(3).map((x) => affine(apply(own, onCubic(x))));
  const mean = (j: number) =>
    Math.exp(others.reduce((sum, p) => sum + Math.log(Math.abs(p[j])), 0) / others.length);
  const [a, b] = corner ?? [Math.abs(others[0][0]) / mean(0), -Math.abs(others[0][1]) / mean(1)];
  const frame = own.map((row, i) => row.map((x) => x * [a / others[0][0], b / others[0][1], 1][i]));
  const points = s.map((x) => {
    const p = apply(frame, onCubic(x));
    return p.map((c) => c / Math.hypot(...p));
  });
  return { points, cubic: inverse3(frame) };
}

const affine = ([x, y, z]: Vec): Vec => [x / z, y / z];

/** The step between planes: f crushes the line p_1p_2, y = 0, to the next p_4, and takes p_m to p_1. */
function step(from: Vec[], to: Vec[]): Omit<BlowupPlane, 'points' | 'cubic'> {
  const [a, b] = affine(to[3]);
  const [x, y] = affine(from[from.length - 1]);
  return { a, b, c: -a / y, d: (-b * x) / y };
}
