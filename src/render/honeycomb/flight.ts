import type { Honeycomb } from '../../engine/api';
import { apply, form, identity, mul, orthonormalise, type Mat, type Vec } from '../../math/forms';

const CURVATURE = { hyperbolic: -1, euclidean: 0, spherical: 1 } as const;

/**
 * Positions and directions in a space of constant curvature. A pose is a matrix whose columns are
 * a point and the right, up and forward directions there; a pose times a motion moves it in its
 * own axes, and an isometry times a pose carries it along.
 */
export class Space {
  readonly curvature: -1 | 0 | 1;
  private readonly eta: Vec;
  private readonly covectors: Vec[];
  private readonly mirrors: Mat[];

  constructor(data: Pick<Honeycomb, 'geometry' | 'covectors' | 'vectors'>) {
    this.curvature = CURVATURE[data.geometry];
    this.eta = [this.curvature || 1, 1, 1, 1];
    const row = (a: Float64Array, i: number) => Array.from(a.subarray(4 * i, 4 * i + 4));
    const walls = Array.from({ length: data.covectors.length / 4 }, (_, i) => i);
    this.covectors = walls.map((i) => row(data.covectors, i));
    this.mirrors = this.covectors.map((c, i) => {
      const v = row(data.vectors, i);
      return v.map((x, a) => c.map((y, b) => (a === b ? 1 : 0) - 2 * x * y));
    });
  }

  /** The motion by t along axis k = 1, 2, 3 of a pose: right, up, forward. */
  shift(k: number, t: number): Mat {
    const m = identity(4);
    if (this.curvature === 0) {
      m[k][0] = t;
      return m;
    }
    const hyperbolic = this.curvature < 0;
    m[0][0] = m[k][k] = hyperbolic ? Math.cosh(t) : Math.cos(t);
    m[k][0] = hyperbolic ? Math.sinh(t) : Math.sin(t);
    m[0][k] = -this.curvature * m[k][0];
    return m;
  }

  /**
   * The pose moved by an element of the group so that it stands in the fundamental chamber; `crossed`
   * is told of each wall that it is reflected in.
   */
  fold(pose: Mat, crossed: (wall: number) => void = () => {}): Mat {
    let folded = pose;
    for (let n = 0; n < 2000; n++) {
      const at = folded.map((r) => r[0]);
      const sides = this.covectors.map((c) => c.reduce((s, x, i) => s + x * at[i], 0));
      const i = sides.indexOf(Math.min(...sides));
      if (i < 0 || sides[i] >= -1e-12) break;
      folded = mul(this.mirrors[i], folded);
      crossed(i);
    }
    return this.tidy(folded);
  }

  /** The pose with its columns orthonormal again, after rounding. */
  tidy(pose: Mat): Mat {
    if (this.curvature !== 0) return orthonormalise(pose, this.eta);
    const turn = orthonormalise(
      pose.slice(1).map((r) => r.slice(1)),
      [1, 1, 1],
    );
    return [[1, 0, 0, 0], ...turn.map((r, i) => [pose[i + 1][0], ...r])];
  }

  /** The motion that takes pose a to pose b: a⁻¹ b. */
  between(a: Mat, b: Mat): Mat {
    if (this.curvature === 0) {
      const turn = [1, 2, 3].map((i) => [a[1][i], a[2][i], a[3][i]]);
      const back = apply(turn, [a[1][0], a[2][0], a[3][0]]);
      const inverse = [[1, 0, 0, 0], ...turn.map((r, i) => [-back[i], ...r])];
      return mul(inverse, b);
    }
    // aᵀ η a = η, so a⁻¹ = η aᵀ η.
    const e = this.eta;
    return mul(
      a.map((_, i) => a.map((r, j) => e[i] * e[j] * r[i])),
      b,
    );
  }

  /** The pose at `at` that looks at `to`, with a direction near `up` upwards: its columns. */
  frameAt(at: Vec, to: Vec, up: Vec): [Vec, Vec, Vec, Vec] {
    // Directions at a point are the vectors orthogonal to it; in the flat space, x0 = 0.
    const flat = this.curvature === 0;
    const base = flat ? [] : [at];
    const direction = (v: Vec, others: Vec[]) => {
      const d = [...base, ...others].reduce((x, b) => {
        const k = form(this.eta, b, x) / form(this.eta, b, b);
        return x.map((xi, i) => xi - k * b[i]);
      }, v);
      const size = Math.sqrt(form(this.eta, d, d));
      return d.map((x) => x / size);
    };
    const ahead = flat ? to.map((x, i) => x - at[i]) : to;
    const forward = direction(ahead, []);
    const above = direction([0, ...up], [forward]);
    const right = direction([0, 1, -0.2, 0.6], [forward, above]);
    return [at, right, above, forward];
  }

  /** How far a motion carries a pose. */
  distance(motion: Mat): number {
    const [t, ...d] = motion.map((r) => r[0]);
    const s = Math.hypot(...d);
    return this.curvature < 0 ? Math.asinh(s) : this.curvature > 0 ? Math.atan2(s, t) : s;
  }

  /** The part s ∈ [0, 1] of a motion: along its line, turning evenly. */
  part(motion: Mat, s: number): Mat {
    const d = motion.slice(1).map((r) => r[0]);
    const size = Math.hypot(...d);
    const along = (t: number) => {
      if (size < 1e-9) return identity(4);
      const to = frameFrom(d.map((x) => x / size));
      const back = to.map((_, i) => to.map((r) => r[i]));
      return mul(mul(to, this.shift(3, t)), back);
    };
    const length = this.distance(motion);
    const turn = mul(along(-length), motion);
    return mul(along(s * length), partTurn(turn, s));
  }
}

/** The turn about axis k = 1, 2, 3 of a pose by `angle`. */
export function turn(k: number, angle: number): Mat {
  const m = identity(4);
  const [i, j] = [(k % 3) + 1, ((k + 1) % 3) + 1];
  m[i][i] = m[j][j] = Math.cos(angle);
  m[j][i] = Math.sin(angle);
  m[i][j] = -m[j][i];
  return m;
}

/** The handedness of the directions of a pose. */
export function handedness(pose: Mat): number {
  // The determinant, by expansion along the first row of the frame.
  const minor = (r: number[], c: number[]): number =>
    r.length === 1
      ? pose[r[0]][c[0]]
      : c.reduce(
          (s, x, k) =>
            s +
            (k % 2 ? -1 : 1) *
              pose[r[0]][x] *
              minor(
                r.slice(1),
                c.filter((y) => y !== x),
              ),
          0,
        );
  return Math.sign(minor([0, 1, 2, 3], [0, 1, 2, 3]));
}

/** A turn that takes the forward axis to the unit direction d. */
function frameFrom(d: Vec): Mat {
  const helper = Math.abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const cross = (a: Vec, b: Vec) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const x = cross(helper, d);
  const u = x.map((c) => c / Math.hypot(...x));
  const v = cross(d, u);
  return [[1, 0, 0, 0], ...[0, 1, 2].map((i) => [0, u[i], v[i], d[i]])];
}

/** The rotation by s times the angle, about the same axis. */
function partTurn(m: Mat, s: number): Mat {
  const trace = m[1][1] + m[2][2] + m[3][3];
  const angle = Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2)));
  if (angle < 1e-9) return identity(4);
  let axis = [m[3][2] - m[2][3], m[1][3] - m[3][1], m[2][1] - m[1][2]];
  if (Math.hypot(...axis) < 1e-6) {
    // A half turn: m = 2 a aᵀ − 1.
    const k = [1, 2, 3].reduce((a, b) => (m[b][b] > m[a][a] ? b : a));
    axis = [1, 2, 3].map((i) => m[i][k] + (i === k ? 1 : 0));
  }
  const to = frameFrom(axis.map((x) => x / Math.hypot(...axis)));
  const back = to.map((_, i) => to.map((r) => r[i]));
  return mul(mul(to, turn(3, s * angle)), back);
}
