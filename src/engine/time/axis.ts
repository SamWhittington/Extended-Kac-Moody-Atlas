import { expand, exponents, step, type Chain, type Series } from './series';

/** The largest exponential is looked for at so many places within a step … */
const PLACES = 6;
/** … and at so many more between two where the next one is behind it by less than this in all. */
const CLOSE = 0.1;
/** Steps as short as this lead to the end of the solution. */
const SHORT = 1e-9;
/** More than any solution takes to end, or to come free of the walls. */
const STEPS = 20_000;
/** Velocities as close as this are equal: one would overtake the other long after all that is seen. */
const EVEN = 1e-6;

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
  let lead = 0;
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
      const place = (j: number) => (long * (k + j / PLACES)) / PLACES;
      const next = strongest(chain, s, place(PLACES));
      const parts = lead + next.lead < CLOSE ? PLACES : 1;
      for (let j = 1; j < parts; j++) between(place(j - 1), place(j), largest(chain, s, place(j)));
      between(place(parts - 1), place(PLACES), next.wall);
      lead = next.lead;
    }
    last = s.reach;
    s = step(chain, s, long, 0);
    t += long;
  }
  return { end: way * Infinity, changes, walls };
}

/** The largest exponential at x, and how far it is ahead of the next. */
function strongest(chain: Chain, s: Series, x: number): { wall: number; lead: number } {
  const u = exponents(chain, s, x);
  let [wall, lead] = [0, Infinity];
  for (let i = 1; i < u.length; i++) {
    const ahead = u[i] - u[wall];
    lead = ahead > 0 ? ahead : Math.min(lead, -ahead);
    if (ahead > 0) wall = i;
  }
  return { wall, lead };
}

const largest = (chain: Chain, s: Series, x: number) => strongest(chain, s, x).wall;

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
 * Whether nothing more will happen: every u_j falls, the largest the most slowly, and neither can be
 * changed by what the exponentials still add to the velocities, less than ∫ e^{u_i} ≤ 2 e^{u_i}/|u_i′|.
 */
function free(chain: Chain, s: Series, way: number): boolean {
  const { cartan } = chain;
  const speed = cartan.map((_, i) => -way * s.v[2 * i]);
  if (speed.some((x) => x <= 0)) return false;
  const push = speed.map((x, i) => (2 * Math.exp(s.u[2 * i])) / x);
  const top = largest(chain, s, 0);
  const slow = speed[top] + 2 * push[top] - EVEN;
  return speed.every((x, j) => {
    const pushed = cartan.reduce((sum, row, i) => sum + (i === j ? 0 : -row[j] * push[i]), 0);
    return pushed < x / 2 && (j === top || x - pushed > slow);
  });
}
