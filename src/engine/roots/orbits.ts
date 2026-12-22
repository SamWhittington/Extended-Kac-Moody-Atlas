import type { Algebra } from '../algebra/algebra';
import { coxeterMatrix, coxeterOrder, rotationPlanes } from '../algebra/coxeter';
import type { RootSet } from './enumerate';
import { coxeterProjection } from './projection';
import { VectorTable } from './table';

/**
 * The orbits of the simple roots under the Coxeter element w, for the Coxeter plane of an
 * extended algebra.
 *
 * In that plane w is a rotation by θ, so the orbit of a root lies on a circle. A finite root
 * system is a union of whole orbits, h roots evenly round each circle: E8 is 8 rings of 30. The
 * roots within a reflection depth are not: they sit here and there on their circles, and their
 * picture has no symmetry. Beyond finite type an orbit is infinite, so a stretch of it is drawn:
 * `steps` consecutive roots w^k α_i about each simple root α_i, and their negatives. The stretch
 * is chosen so that the roots lie evenly round the circle, as they do for a finite type.
 */
export interface OrbitSet extends RootSet {
  /** Consecutive roots drawn of each orbit. */
  steps: number;
  /**
   * θ = 2π p/m: the orbits close up into regular m-gons in the plane, each lap of an orbit over
   * the one before; 0 when θ is not a rational multiple of 2π.
   */
  period: number;
  /** The stretch each root belongs to (a simple root or its negative), and its place k in it. */
  strand: Uint16Array;
  step: Int16Array;
}

/** An orbit is drawn for at least this many steps, and at most `MAX_STEPS`. */
export const MIN_STEPS = 5;
export const MAX_STEPS = 40;
/** Roots drawn in all, about: more simple roots leave fewer steps for each orbit. */
const ROOTS = 480;
/** Coefficients stay below this: the form of two roots is then exact, and projections precise. */
const LIMIT = 1e6;
/** An orbit is on its circle when its radii agree to this, relative to the radius. */
const ON_CIRCLE = 1e-4;
/** θ = 2π p/m is taken as rational for m up to this. */
const MAX_PERIOD = 60;
/** A closed orbit is drawn for whole laps: at least this many, and about a dozen steps. */
const LAPS = 2;
const DOZEN = 12;
/** What each step beyond the least adds to the worth of an even stretch. */
const MORE = 0.02;

const TAU = 2 * Math.PI;

/** The least m with m θ a multiple of 2π, so that a rotation by θ has order m; 0 if there is none. */
export function period(theta: number): number {
  for (let m = 1; m <= MAX_PERIOD; m++) {
    const turns = (m * theta) / TAU;
    if (Math.abs(turns - Math.round(turns)) < 1e-7) return m;
  }
  return 0;
}

/**
 * How evenly the points kθ and kθ + π (a root and its negative), k = 0 … n − 1, lie round a
 * circle: the smallest gap between neighbours over the largest. 1 for a regular polygon, 0 when
 * two points coincide.
 */
export function evenness(theta: number, n: number): number {
  const at: number[] = [];
  for (let k = 0; k < n; k++)
    for (const half of [0, Math.PI]) at.push((((k * theta + half) % TAU) + TAU) % TAU);
  at.sort((a, b) => a - b);
  let [least, most] = [at[0] + TAU - at[at.length - 1], at[0] + TAU - at[at.length - 1]];
  for (let i = 1; i < at.length; i++) {
    least = Math.min(least, at[i] - at[i - 1]);
    most = Math.max(most, at[i] - at[i - 1]);
  }
  return least / most;
}

/**
 * How many consecutive roots of an orbit to draw, at most `max` (≥ MIN_STEPS).
 *
 * If the orbits close after m steps, whole laps, as many as `most` allows: the roots of each lap
 * fall on the same m points, so more of them crowd the picture no further. Otherwise the number
 * at which the roots and their negatives lie most evenly, the smaller of equals. A circle needs
 * about a dozen roots and their negatives to read as one: fewer count for proportionally less,
 * and each further step for a little more.
 */
export function orbitSteps(theta: number, max: number, most = max): number {
  const m = period(theta);
  if (m && m <= most) {
    const laps = Math.max(LAPS, Math.ceil(DOZEN / m));
    return m * Math.min(laps, Math.floor(most / m));
  }
  const worth = (n: number) =>
    evenness(theta, n) * Math.min(n, DOZEN) * (1 + MORE * (n - MIN_STEPS));
  let best = MIN_STEPS;
  for (let n = MIN_STEPS + 1; n <= max; n++) if (worth(n) > worth(best) + 1e-9) best = n;
  return best;
}

/**
 * The orbits of the simple roots under w in rotation plane `plane`, within `maxSteps` steps each;
 * null when no stretch of them can be drawn faithfully (the coefficients outgrow exact
 * arithmetic, or w is not a rotation on the orbit, which then leaves its circle).
 */
export function coxeterOrbits(
  alg: Algebra,
  plane: number,
  signed: boolean,
  maxSteps = MAX_STEPS,
): OrbitSet | null {
  const N = alg.size;
  const order = coxeterOrder(alg.cartan).order;
  const w = coxeterMatrix(alg.cartan, order);
  // The simple reflections are involutions: their product in the opposite order is w⁻¹.
  const inverse = coxeterMatrix(alg.cartan, [...order].reverse());
  const P = coxeterProjection(alg, plane);
  const theta = rotationPlanes(w[0].map((_, j) => w.map((row) => row[j])))[plane].angle;
  const radius = (v: ArrayLike<number>) => Math.hypot(dot(P[0], v), dot(P[1], v));

  const cap = Math.max(MIN_STEPS, Math.floor(ROOTS / (2 * N)));
  for (let max = maxSteps; max >= MIN_STEPS;) {
    const steps = orbitSteps(theta, Math.min(max, cap), max);
    const table = stretches(N, w, inverse, steps, radius);
    if (table === 'off the circle') return null;
    if (table) return orbitSet(alg, table, steps, period(theta), signed);
    max = steps - 1;
  }
  return null;
}

/**
 * `steps` consecutive roots of the orbit of each simple root not yet met, about that root, and
 * their negatives; null if a coefficient passes the limit.
 */
function stretches(
  N: number,
  w: number[][],
  inverse: number[][],
  steps: number,
  radius: (v: ArrayLike<number>) => number,
): Stretches | null | 'off the circle' {
  const table = new VectorTable(N);
  const strand: number[] = [];
  const step: number[] = [];
  const add = (v: Int32Array, s: number, k: number) => {
    if (!table.insert(v).added) return;
    strand.push(s);
    step.push(k);
  };
  const back = Math.floor(steps / 2);
  const negative = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    const seed = new Int32Array(N);
    seed[i] = 1;
    // A simple root on the orbit of an earlier one is already there.
    if (table.find(seed) >= 0) continue;
    const r = radius(seed);
    for (const [m, count, way] of [
      [w, steps - back, 1],
      [inverse, back + 1, -1],
    ] as const) {
      let v = seed;
      // The seed itself is the first root of both directions.
      for (let k = 0; k < count; k++) {
        if (k) {
          const next = m.map((row) => dot(row, v));
          if (next.some((c) => Math.abs(c) > LIMIT)) return null;
          v = Int32Array.from(next);
        }
        if (Math.abs(radius(v) - r) > ON_CIRCLE * Math.max(r, 1)) return 'off the circle';
        add(v, 2 * i, way * k);
        for (let j = 0; j < N; j++) negative[j] = -v[j];
        add(negative, 2 * i + 1, way * k);
      }
    }
  }
  return { table, strand, step };
}

interface Stretches {
  table: VectorTable;
  strand: number[];
  step: number[];
}

/** The roots found as a root set, with the reflection depth and Weyl orbit of each. */
function orbitSet(
  alg: Algebra,
  { table, strand, step }: Stretches,
  steps: number,
  period: number,
  signed: boolean,
): OrbitSet {
  const N = alg.size;
  const all = table.vectors();
  const keep: number[] = [];
  for (let v = 0; v < table.count; v++)
    if (signed || isPositive(all.subarray(v * N, v * N + N))) keep.push(v);
  const count = keep.length;
  const coords = new Int32Array(count * N);
  const depth = new Uint16Array(count);
  const orbit = new Uint8Array(count);
  keep.forEach((v, k) => {
    const root = all.subarray(v * N, v * N + N);
    coords.set(root, k * N);
    const { steps: d, simple } = descent(alg.cartan, root);
    depth[k] = d;
    orbit[k] = alg.orbits[simple];
  });
  return {
    size: N,
    count,
    coords,
    depth,
    orbit,
    full: new Uint8Array(count),
    edges: new Uint32Array(),
    edgeGen: new Uint8Array(),
    depthReached: depth.reduce((m, d) => Math.max(m, d), 0),
    truncated: false,
    steps,
    period,
    strand: Uint16Array.from(keep, (v) => strand[v]),
    step: Int16Array.from(keep, (v) => step[v]),
  };
}

/**
 * The reflection depth of a real root ±β, and the simple root it descends to. A simple
 * reflection s_i with ⟨β, α_i^∨⟩ > 0 takes a positive root other than α_i to a positive root of
 * depth one less (Brink and Howlett), so any such descent reaches a simple root in exactly as
 * many steps as the root is deep. A vector that is not a real root has no such descent.
 */
export function descent(
  cartan: number[][],
  root: ArrayLike<number>,
): { steps: number; simple: number } {
  const N = cartan.length;
  const sign = isPositive(root) ? 1 : -1;
  const c = Array.from(root, (x) => sign * x);
  for (let steps = 0; steps < 65_536; steps++) {
    if (c.some((x) => x < 0)) break;
    const height = c.reduce((s, x) => s + x, 0);
    if (height === 1) return { steps, simple: c.indexOf(1) };
    let lowered = false;
    for (let i = 0; i < N && !lowered; i++) {
      const pairing = dot(cartan[i], c);
      if (pairing > 0) {
        c[i] -= pairing;
        lowered = true;
      }
    }
    if (!lowered) break;
  }
  throw new Error(`not a real root: ${Array.from(root).join(' ')}`);
}

/** The first non-zero coefficient is positive. */
function isPositive(v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) if (v[i] !== 0) return v[i] > 0;
  return false;
}

function dot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
