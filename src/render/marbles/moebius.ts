import { identity, mul, orthonormalise, type Mat, type Vec } from '../../math/forms';

/**
 * Möbius maps of space as 5 × 5 matrices that preserve −x0² + x1² + … + x4², acting on balls: the
 * unit vector v is the ball of curvature κ = v0 − v4 and centre (v1, v2, v3)/κ.
 */
export const ETA = [-1, 1, 1, 1, 1];

export const inverseOf = (m: Mat): Mat => m.map((_, i) => m.map((r, j) => ETA[i] * ETA[j] * r[i]));

export const tidy = (m: Mat): Mat => orthonormalise(m, ETA);

/** x ↦ z R x + t, for a rotation R (3 × 3). */
export function similarity(R: Mat, z: number, t: Vec): Mat {
  // In κ, κc and λ = v0 + v4 = κ(|c|² − r²): κ' = κ/z, (κc)' = R κc + (κ/z) t and
  // λ' = zλ + 2 t · R κc + κ|t|²/z.
  const tt = t.reduce((s, x) => s + x * x, 0);
  const tR = [0, 1, 2].map((j) => R.reduce((s, row, i) => s + t[i] * row[j], 0));
  const image = (v: Vec): Vec => {
    const [k, l] = [v[0] - v[4], v[0] + v[4]];
    const n = v.slice(1, 4);
    const kk = k / z;
    const ll = z * l + 2 * (tR[0] * n[0] + tR[1] * n[1] + tR[2] * n[2]) + (k * tt) / z;
    const nn = R.map((row, i) => row[0] * n[0] + row[1] * n[1] + row[2] * n[2] + kk * t[i]);
    return [(kk + ll) / 2, ...nn, (ll - kk) / 2];
  };
  const columns = identity(5).map(image);
  return columns.map((_, i) => columns.map((c) => c[i]));
}

/** The rotation by an angle about a unit axis. */
export function rotationAbout([x, y, z]: Vec, angle: number): Mat {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const d = 1 - c;
  return [
    [c + d * x * x, d * x * y - s * z, d * x * z + s * y],
    [d * x * y + s * z, c + d * y * y, d * y * z - s * x],
    [d * x * z - s * y, d * y * z + s * x, c + d * z * z],
  ];
}

/**
 * The part of a map: with s from 0 to 1 it runs from the identity to m, which must preserve
 * orientation. m is a boost, along which the point e_0 moves on a geodesic, after a rotation of the
 * other four coordinates, which turns evenly.
 */
export function partOf(m: Mat): (s: number) => Mat {
  const u = m.slice(1).map((row) => row[0]);
  const size = Math.hypot(...u);
  const length = Math.asinh(size);
  const direction = size < 1e-12 ? [1, 0, 0, 0] : u.map((x) => x / size);
  const boost = (t: number): Mat => {
    const [c, s] = [Math.cosh(t), Math.sinh(t)];
    const d = [0, ...direction];
    return identity(5).map((row, i) =>
      row.map((x, j) =>
        i === 0 || j === 0 ? (i === j ? c : s * d[i + j]) : x + (c - 1) * d[i] * d[j],
      ),
    );
  };
  const turn = mul(boost(-length), m);
  const [left, right] = quaternions(turn.slice(1).map((row) => row.slice(1)));
  return (s) => {
    const four = rotation4(power(left, s), power(right, s));
    const r = [[1, 0, 0, 0, 0], ...four.map((row) => [0, ...row])];
    return mul(boost(s * length), r);
  };
}

/** The angle between two maps' rotations, as a measure of how much a turn takes. */
export function turning(m: Mat): number {
  const u = m.slice(1).map((row) => row[0]);
  const d = [0, ...u];
  // m without its boost: m − (d + e_0 stuff)/(1 + m00).
  const r = m.map((row, i) =>
    row.map((x, j) => (i && j ? x - (d[i] * m[0][j]) / (1 + m[0][0]) : 0)),
  );
  return 4 - (r[1][1] + r[2][2] + r[3][3] + r[4][4]);
}

type Quaternion = [number, number, number, number];

const times = (p: Quaternion, q: Quaternion): Quaternion => [
  p[0] * q[0] - p[1] * q[1] - p[2] * q[2] - p[3] * q[3],
  p[0] * q[1] + p[1] * q[0] + p[2] * q[3] - p[3] * q[2],
  p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1],
  p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0],
];

const UNITS: Quaternion[] = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];

/** x ↦ l x r on the quaternions, as a matrix. */
function rotation4(l: Quaternion, r: Quaternion): Mat {
  const columns = UNITS.map((e) => times(times(l, e), r));
  return columns.map((_, i) => columns.map((c) => c[i]));
}

/** The pair (l, r) of unit quaternions of a rotation of 4-space, with l nearer to 1 than −l. */
function quaternions(m: Mat): [Quaternion, Quaternion] {
  // Σ m_ab (component of e_a* x e_b*) makes the matrix l rᵀ, of rank one.
  const outer: Mat = UNITS.map((p) =>
    UNITS.map((q) => {
      const basis = rotation4(p, q);
      return basis.reduce((s, row, i) => s + row.reduce((t, x, j) => t + x * m[i][j], 0), 0) / 4;
    }),
  );
  const sizes = outer.map((row) => Math.hypot(...row));
  const k = sizes.indexOf(Math.max(...sizes));
  const r = outer[k].map((x) => x / sizes[k]) as Quaternion;
  const l = outer.map((row) => row.reduce((s, x, j) => s + x * r[j], 0)) as Quaternion;
  const size = Math.hypot(...l) * (l[0] < 0 ? -1 : 1);
  const sign = l[0] < 0 ? -1 : 1;
  return [l.map((x) => x / size) as Quaternion, r.map((x) => x * sign) as Quaternion];
}

/** q^s along the shorter way from 1. */
function power(q: Quaternion, s: number): Quaternion {
  const v = Math.hypot(q[1], q[2], q[3]);
  if (v < 1e-9)
    return q[0] > 0 ? [1, 0, 0, 0] : [Math.cos(Math.PI * s), Math.sin(Math.PI * s), 0, 0];
  const angle = s * Math.atan2(v, q[0]);
  const k = Math.sin(angle) / v;
  return [Math.cos(angle), k * q[1], k * q[2], k * q[3]];
}

/** The sign of the determinant: −1 for a map that reverses orientation. */
export function determinantSign(m: Mat): number {
  const a = m.map((r) => [...r]);
  let sign = 1;
  for (let c = 0; c < 5; c++) {
    let p = c;
    for (let r = c + 1; r < 5; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (p !== c) [a[p], a[c], sign] = [a[c], a[p], -sign];
    sign *= Math.sign(a[c][c]);
    for (let r = c + 1; r < 5; r++) {
      const f = a[r][c] / a[c][c];
      for (let k = c; k < 5; k++) a[r][k] -= f * a[c][k];
    }
  }
  return sign;
}
