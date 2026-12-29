import { expand, exponents, step, type Chain, type Series } from './series';

/** The largest exponential is looked for at so many places within a step. */
const PLACES = 6;
/** Steps as short as this lead to the end of the solution. */
const SHORT = 1e-9;
/** More than any solution takes to end, or to come free of the walls. */
const STEPS = 20_000;

/** The real solution from t = 0 one way. */
export interface March {
  /** The time at which it ends; infinite if it does not. */
  end: number;
  /** Where another exponential becomes the largest; and the largest ones in turn, one more. */
  changes: number[];
  walls: number[];
}

/** Follow the real solution forwards (way = 1) or backwards (−1), but no further than |t| = far. */
export function march(
  chain: Chain,
  u: Float64Array,
  v: Float64Array,
  way: 1 | -1,
  far: number,
): March {
  let s = expand(chain, u, v);
  let t = 0;
  let last = Infinity;
  const changes: number[] = [];
  const walls = [largest(chain, s, 0)];
  /** Note the changes of the largest exponential between two places of a step. */
  const between = (x: number, y: number, b: number): void => {
    const a = walls.at(-1)!;
    if (a === b) return;
    const z = crossing(chain, s, x, a, y, b);
    const c = largest(chain, s, z);
    if (c !== a && c !== b) {
      between(x, z, c);
      return between(z, y, b);
    }
    changes.push(t + z);
    walls.push(b);
  };
  for (let n = 0; n < STEPS && Math.abs(t) < far; n++) {
    // The steps that would be left shrink like the last ones.
    if (s.reach < SHORT) return { end: t + (way * s.reach) / (1 - s.reach / last), changes, walls };
    if (free(chain, s, way)) break;
    const long = way * s.reach;
    for (let k = 0; k < PLACES; k++) {
      const [x, y] = [k, k + 1].map((j) => (long * j) / PLACES);
      between(x, y, largest(chain, s, y));
    }
    last = s.reach;
    s = step(chain, s, long, 0);
    t += long;
  }
  return { end: way * Infinity, changes, walls };
}

function largest(chain: Chain, s: Series, x: number): number {
  const u = exponents(chain, s, x);
  return u.indexOf(Math.max(...u));
}

/** Where u_a falls below u_b, between x and y. */
function crossing(chain: Chain, s: Series, x: number, a: number, y: number, b: number): number {
  let [low, high] = [x, y];
  for (let k = 0; k < 40; k++) {
    const z = (low + high) / 2;
    const u = exponents(chain, s, z);
    if (u[a] > u[b]) low = z;
    else high = z;
  }
  return high;
}

/**
 * Whether no wall is hit any more: every u_j falls, and what the exponentials still add to the
 * velocities, less than ∫ e^{u_i} ≤ 2 e^{u_i}/|u_i′|, cannot halve any of them.
 */
function free({ cartan }: Chain, s: Series, way: number): boolean {
  const speed = cartan.map((_, i) => -way * s.v[2 * i]);
  if (speed.some((x) => x <= 0)) return false;
  const push = speed.map((x, i) => (2 * Math.exp(s.u[2 * i])) / x);
  return speed.every((x, j) => {
    const pushed = cartan.reduce((sum, row, i) => sum + (i === j ? 0 : -row[j] * push[i]), 0);
    return pushed < x / 2;
  });
}
