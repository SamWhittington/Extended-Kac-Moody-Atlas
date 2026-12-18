/**
 * Small dense algebra for the model spaces: the hyperboloid ⟨x, x⟩ = −1 (η = diag(−1, 1, …)),
 * the unit sphere (η = 1) and the Euclidean plane as x0 = 1. Matrices are row-major number[][].
 */
export type Vec = number[];
export type Mat = number[][];

export const form = (eta: Vec, a: Vec, b: Vec): number =>
  a.reduce((s, x, i) => s + eta[i] * x * b[i], 0);

export const identity = (n: number): Mat =>
  Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));

export const mul = (a: Mat, b: Mat): Mat =>
  a.map((row) => b[0].map((_, j) => row.reduce((s, x, k) => s + x * b[k][j], 0)));

export const apply = (m: Mat, v: Vec): Vec =>
  m.map((row) => row.reduce((s, x, k) => s + x * v[k], 0));

/**
 * The isometry moving a to b along the geodesic between them, fixing the orthogonal complement:
 * T x = x − ⟨a+b, x⟩/(ε + ⟨a,b⟩) (a+b) + 2ε⟨a, x⟩ b, where ε = ⟨a, a⟩ = ±1.
 */
export function transvection(eta: Vec, a: Vec, b: Vec): Mat {
  const eps = Math.sign(form(eta, a, a));
  const s = a.map((x, i) => x + b[i]);
  const k = 1 / (eps + form(eta, a, b));
  return a.map((_, i) =>
    a.map((_, j) => (i === j ? 1 : 0) - k * s[i] * eta[j] * s[j] + 2 * eps * b[i] * eta[j] * a[j]),
  );
}

/** Euclidean translation by d of points (1, x1, x2, …). */
export function translation(d: Vec): Mat {
  return identity(d.length + 1).map((row, i) =>
    i === 0 ? row : row.map((x, j) => (j === 0 ? d[i - 1] : x)),
  );
}

/** Rotation by angle t in the (x1, x2) plane. */
export function rotation(n: number, t: number): Mat {
  const m = identity(n);
  const [c, s] = [Math.cos(t), Math.sin(t)];
  [m[1][1], m[1][2], m[2][1], m[2][2]] = [c, -s, s, c];
  return m;
}

/** Restore Mᵀ η M = η after rounding drift (Gram–Schmidt on the columns in the form η). */
export function orthonormalise(m: Mat, eta: Vec): Mat {
  const n = m.length;
  const cols = m[0].map((_, j) => m.map((row) => row[j]));
  const out: Vec[] = [];
  cols.forEach((c, j) => {
    let v = c;
    for (const u of out) {
      const k = form(eta, u, v) / form(eta, u, u);
      v = v.map((x, i) => x - k * u[i]);
    }
    const q = Math.sqrt(Math.abs(form(eta, v, v))) || 1;
    out[j] = v.map((x) => x / q);
  });
  return Array.from({ length: n }, (_, i) => out.map((c) => c[i]));
}

export function inverse3(m: Mat): Mat {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [
    [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
    [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
    [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det],
  ];
}
