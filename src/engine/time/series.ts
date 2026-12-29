/** The highest degree of the Taylor series. */
const DEGREE = 28;
const ROW = 2 * (DEGREE + 1);
/** A pole counts as near where k² is this much smaller than u′²/4 (see balance). */
const NEAR = 0.5;

export interface Chain {
  /** cartan[i][j] = ⟨α_j, α_i^∨⟩, and for each i the nodes j ≠ i, each −⟨α_i, α_j^∨⟩ times. */
  cartan: number[][];
  factors: number[][];
  /** Degree of the series, and the error allowed where one hands on to the next. */
  degree: number;
  exact: number;
  /** Room for the partial products of the right side of the equation of each node. */
  products: Float64Array[];
}

/** A rough chain is quick, and good enough for a picture. */
export function chainOf(cartan: number[][], rough = false): Chain {
  const factors = cartan.map((_, i) =>
    cartan.flatMap((row, j) => (j === i ? [] : Array<number>(-row[i]).fill(j))),
  );
  return {
    cartan,
    factors,
    products: factors.map((f) => new Float64Array((f.length + 1) * ROW)),
    ...(rough ? { degree: 20, exact: 1e-9 } : { degree: DEGREE, exact: 1e-13 }),
  };
}

/**
 * The exponentials about a complex time c. With u_j = (α_j, φ),
 *
 *   u_j(c + z) = u_j(c) + w_j z − Σ_i ⟨α_j, α_i^∨⟩ log T_i(z),   w_j = u_j′(c) + Σ_i ⟨α_j, α_i^∨⟩ s_i,
 *
 * where T_i(z) = τ_i(c + z)/τ_i(c) times an exponential of z that makes it 1 + s_i z + O(z²), for
 * numbers s_i that one can choose. It is holomorphic wherever the solution can be continued to,
 * poles of the exponentials included: there T_i has simple zeros.
 */
export interface Series {
  /** c. */
  x: number;
  y: number;
  /** Real and imaginary parts of u_j(c), of u_j′(c) and of w_j, by turns. */
  u: Float64Array;
  v: Float64Array;
  w: Float64Array;
  /** The unit of length for the terms, of the size of what the solution does about c. */
  unit: number;
  /** node × (DEGREE + 1) × 2: the coefficients of T_i, in powers of z over the unit. */
  terms: Float64Array;
  /** How far from c the truncated series are exact enough. */
  reach: number;
}

/**
 * The series from u and u′ at its centre. The equation (log τ_i)″ = e^{u_i} becomes
 *
 *   T_i T_i″ − T_i′² = e^{u_i(c) + w_i z} Π_{j≠i} T_j^{−⟨α_i, α_j^∨⟩},
 *
 * whose right side is known up to the order m − 2 when the coefficients of order m are wanted.
 */
export function expand(chain: Chain, u: Float64Array, v: Float64Array, x = 0, y = 0): Series {
  const { factors, products, degree, exact } = chain;
  const size = factors.length;
  const terms = new Float64Array(size * ROW);
  const { w, unit } = balance(chain, u, v, terms);
  // The first partial product is the exponential.
  for (let i = 0; i < size; i++) {
    const r = Math.exp(u[2 * i]) * unit * unit;
    products[i][0] = r * Math.cos(u[2 * i + 1]);
    products[i][1] = r * Math.sin(u[2 * i + 1]);
  }
  for (let m = 2; m <= degree; m++) {
    for (let i = 0; i < size; i++) {
      right(products[i], factors[i], terms, w[2 * i] * unit, w[2 * i + 1] * unit, m - 2);
      left(terms, i * ROW, products[i], factors[i].length * ROW + 2 * (m - 2), m);
    }
  }
  const reach = unit * radius(terms, degree - 1, degree, exact);
  return { x, y, u, v, w, unit, terms, reach };
}

/**
 * Chooses the s_i and writes the terms of order 0 and 1. Alone, a wall has the solution
 * T = cosh kz + (s/k) sinh kz with k² = e^{u} + u′²/4 for s = −u′/2: this is the choice where u′ is
 * large only because a pole is near, for then k is not. Otherwise s = 0, and T hardly differs from 1.
 */
function balance({ cartan }: Chain, u: Float64Array, v: Float64Array, terms: Float64Array) {
  const w = v.slice();
  let rate = 1e-3;
  cartan.forEach((row, i) => {
    const [x, y] = [v[2 * i] / 2, v[2 * i + 1] / 2];
    const r = Math.exp(u[2 * i]);
    const [a, b] = [
      r * Math.cos(u[2 * i + 1]) + x * x - y * y,
      r * Math.sin(u[2 * i + 1]) + 2 * x * y,
    ];
    const k = Math.sqrt(Math.hypot(a, b));
    const near = k * k < NEAR * (x * x + y * y);
    rate = Math.max(rate, near ? k : Math.sqrt(r));
    if (!near) return;
    terms[i * ROW + 2] = -x;
    terms[i * ROW + 3] = -y;
    row.forEach((n, j) => {
      w[2 * j] -= n * x;
      w[2 * j + 1] -= n * y;
    });
  });
  for (let j = 0; j < w.length; j += 2) rate = Math.max(rate, Math.abs(w[j]) + Math.abs(w[j + 1]));
  for (let at = 0; at < terms.length; at += ROW) {
    terms[at] = 1;
    terms[at + 2] /= rate;
    terms[at + 3] /= rate;
  }
  return { w, unit: 1 / rate };
}

/** The coefficient of order k of every partial product. */
function right(
  p: Float64Array,
  factors: number[],
  t: Float64Array,
  a: number,
  b: number,
  k: number,
) {
  if (k > 0) {
    const x = p[2 * k - 2] / k;
    const y = p[2 * k - 1] / k;
    p[2 * k] = a * x - b * y;
    p[2 * k + 1] = a * y + b * x;
  }
  for (let f = 0; f < factors.length; f++) {
    let i = f * ROW;
    let j = factors[f] * ROW + 2 * k;
    const end = i + 2 * k;
    let re = 0;
    let im = 0;
    for (; i <= end; i += 2, j -= 2) {
      const x = p[i];
      const y = p[i + 1];
      const c = t[j];
      const d = t[j + 1];
      re += x * c - y * d;
      im += x * d + y * c;
    }
    p[end + ROW] = re;
    p[end + ROW + 1] = im;
  }
}

/** The coefficient of order m of T, from T T″ − T′² = Σ ½((p − q)² − p − q) c_p c_q z^{p+q−2}. */
function left(t: Float64Array, row: number, p: Float64Array, at: number, m: number) {
  let re = p[at];
  let im = p[at + 1];
  for (let q = 1; 2 * q <= m; q++) {
    const w = ((m - 2 * q) ** 2 - m) * (2 * q === m ? 0.5 : 1);
    const [i, j] = [row + 2 * q, row + 2 * (m - q)];
    re -= w * (t[i] * t[j] - t[i + 1] * t[j + 1]);
    im -= w * (t[i] * t[j + 1] + t[i + 1] * t[j]);
  }
  t[row + 2 * m] = re / (m * (m - 1));
  t[row + 2 * m + 1] = im / (m * (m - 1));
}

/**
 * The radius within which the terms of the orders `from` to `to` are smaller than `error`, over the
 * largest term. (Not over the value 1 at the centre, which is small beside the others where a zero
 * is near.)
 */
export function radius(terms: Float64Array, from: number, to: number, error: number): number {
  const squared = (k: number) => terms[k] * terms[k] + terms[k + 1] * terms[k + 1];
  let least = Infinity;
  for (let row = 0; row < terms.length; row += ROW) {
    let rr = 0;
    let largest = 1;
    for (let turn = 0; turn < 3; turn++) {
      let power = 1;
      for (let m = 1; m < from; m++) {
        power *= rr;
        largest = Math.max(largest, squared(row + 2 * m) * power);
      }
      // Terms may vanish altogether, where a wall is out of reach.
      rr = 1e6;
      for (let m = from; m <= to; m++)
        rr = Math.min(rr, ((error * error * largest) / squared(row + 2 * m)) ** (1 / m));
    }
    least = Math.min(least, rr);
  }
  return Math.sqrt(least);
}

/** The series about c + z, for z within the reach of the one about c. */
export function step(chain: Chain, s: Series, x: number, y: number): Series {
  const { cartan } = chain;
  const size = cartan.length;
  const u = new Float64Array(2 * size);
  const v = new Float64Array(2 * size);
  for (let j = 0; j < size; j++) {
    u[2 * j] = s.u[2 * j] + s.w[2 * j] * x - s.w[2 * j + 1] * y;
    u[2 * j + 1] = s.u[2 * j + 1] + s.w[2 * j] * y + s.w[2 * j + 1] * x;
    v[2 * j] = s.w[2 * j];
    v[2 * j + 1] = s.w[2 * j + 1];
  }
  for (let i = 0; i < size; i++) {
    const [a, b, c, d] = value(s, i, x, y);
    const n = a * a + b * b;
    const [log, arg] = [Math.log(n) / 2, Math.atan2(b, a)];
    const [p, q] = [(c * a + d * b) / n, (d * a - c * b) / n];
    for (let j = 0; j < size; j++) {
      const k = cartan[i][j];
      if (!k) continue;
      u[2 * j] -= k * log;
      u[2 * j + 1] -= k * arg;
      v[2 * j] -= k * p;
      v[2 * j + 1] -= k * q;
    }
  }
  return expand(chain, u, v, s.x + x, s.y + y);
}

/** The largest |s_i|, over the unit, of a series that is not spoilt by rounding. */
const STEEP = 3;

/**
 * Near a zero of T_i, which lies about 1/s_i before c, the recursion multiplies rounding errors by
 * s_i in every order. This is the way from c to where the zero is far enough.
 */
export function aside({ terms, unit }: Series): [number, number] {
  let way: [number, number] = [0, 0];
  let steepest = STEEP;
  for (let at = 2; at < terms.length; at += ROW) {
    const [a, b] = [terms[at], terms[at + 1]];
    const steep = Math.hypot(a, b);
    if (steep <= steepest) continue;
    steepest = steep;
    const far = (unit * (steep / STEEP - 1)) / steep ** 2;
    way = [a * far, -b * far];
  }
  return way;
}

/**
 * The same functions about a point nearby, which may be a pole, as far as `order`: a polynomial can
 * be moved without loss.
 */
export function recentre({ cartan }: Chain, s: Series, x: number, y: number, order: number) {
  const [dx, dy] = [x - s.x, y - s.y];
  if (!dx && !dy) return s;
  const [p, q] = [dx / s.unit, dy / s.unit];
  const terms = s.terms.slice();
  const u = s.u.map((c, k) =>
    k % 2 ? c + s.w[k - 1] * dy + s.w[k] * dx : c + s.w[k] * dx - s.w[k + 1] * dy,
  );
  cartan.forEach((row, i) => {
    const at = i * ROW;
    for (let m = 0; m <= order; m++)
      for (let k = at + 2 * DEGREE - 2; k >= at + 2 * m; k -= 2) {
        const [a, b] = [terms[k + 2], terms[k + 3]];
        terms[k] += a * p - b * q;
        terms[k + 1] += a * q + b * p;
      }
    // T(c) = 1 again; it may vanish.
    const [a, b] = [terms[at] || 1e-30, terms[at + 1]];
    const n = a * a + b * b;
    for (let k = at; k <= at + 2 * order; k += 2) {
      const [c, d] = [terms[k], terms[k + 1]];
      terms[k] = (c * a + d * b) / n;
      terms[k + 1] = (d * a - c * b) / n;
    }
    row.forEach((times, j) => {
      u[2 * j] -= (times * Math.log(n)) / 2;
      u[2 * j + 1] -= times * Math.atan2(b, a);
    });
  });
  return { u, w: s.w, unit: s.unit, terms };
}

/** T_i and T_i′ at a distance dx + i dy from the centre. */
function value({ terms, unit }: Series, i: number, dx: number, dy: number) {
  const x = dx / unit;
  const y = dy / unit;
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  for (let k = i * ROW + 2 * DEGREE; k >= i * ROW; k -= 2) {
    const e = c * x - d * y + a;
    d = c * y + d * x + b;
    c = e;
    const f = a * x - b * y + terms[k];
    b = a * y + b * x + terms[k + 1];
    a = f;
  }
  return [a, b, c / unit, d / unit];
}

/** u_j at a real distance dx from the centre, for every j, where the solution is real. */
export function exponents({ cartan }: Chain, { u, w, terms, unit }: Series, dx: number): number[] {
  const x = dx / unit;
  const out = cartan.map((_, j) => u[2 * j] + w[2 * j] * dx);
  cartan.forEach((row, i) => {
    let t = 0;
    for (let k = i * ROW + 2 * DEGREE; k >= i * ROW; k -= 2) t = t * x + terms[k];
    const log = Math.log(t);
    for (let j = 0; j < row.length; j++) if (row[j]) out[j] -= row[j] * log;
  });
  return out;
}
