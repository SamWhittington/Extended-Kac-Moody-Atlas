/**
 * Volumes at a cusp of a hyperbolic Coxeter tetrahedron. In the upper half-space with the cusp k at
 * infinity its three walls there are vertical planes over the sides of a triangle, and the fourth
 * is a hemisphere, say of radius 1 about the origin c, on which the tetrahedron stands. The plane over side
 * i makes the angle γ_i with the hemisphere, so the side is at the distance cos γ_i = −⟨n_i, n_k⟩ from c.
 */

/** Λ(θ) = −∫₀^θ log |2 sin t| dt, odd and of period π (Lobachevsky). */
export function lobachevsky(theta: number): number {
  const t = theta - Math.PI * Math.round(theta / Math.PI);
  if (Math.abs(t) < 1e-300) return 0;
  // t (1 − log 2|t| + Σ |B_2n| (2t)^2n / 2n(2n + 1)!), with |B_2n|/(2n)! = 2ζ(2n)/(2π)^2n.
  let sum = 1 - Math.log(2 * Math.abs(t));
  const ratio = (t / Math.PI) ** 2;
  let power = 1;
  for (let n = 1; n < 40; n++) {
    power *= ratio;
    sum += (zeta(n) * power) / (n * (2 * n + 1));
  }
  return t * sum;
}

const ZETA = [Math.PI ** 2 / 6, Math.PI ** 4 / 90, Math.PI ** 6 / 945, Math.PI ** 8 / 9450];

/** ζ(2n). */
const zeta = (n: number): number =>
  ZETA[n - 1] ?? 1 + [2, 3, 4, 5, 6, 7, 8, 9, 10].reduce((s, k) => s + k ** (-2 * n), 0);

/** The sides of the triangle as outward unit normals u_i with distances d_i from c, and its corners. */
function triangle(K: number[][], k: number) {
  const sides = [0, 1, 2, 3].filter((i) => i !== k);
  // Outward normals turn by π less the angle of the triangle; the inner angles are π/m.
  const turn = (i: number, j: number) => Math.acos(Math.max(-1, Math.min(1, K[i][j])));
  const at = [0, turn(sides[0], sides[1]), -turn(sides[0], sides[2])];
  const u = at.map((a) => [Math.cos(a), Math.sin(a)]);
  const d = sides.map((i) => -K[i][k]);
  const meet = (i: number, j: number) => {
    const det = u[i][0] * u[j][1] - u[i][1] * u[j][0];
    return [(d[i] * u[j][1] - d[j] * u[i][1]) / det, (u[i][0] * d[j] - u[j][0] * d[i]) / det];
  };
  return { u, d, meet };
}

/** The area of the triangle: that of the horosphere at height 1, which touches the hemisphere. */
export function horosphereSection(K: number[][], k: number): number {
  const { meet } = triangle(K, k);
  const [a, b, c] = [meet(0, 1), meet(1, 2), meet(2, 0)];
  return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
}

/**
 * The volume ½ ∫ dA/(1 − |x|²) over the triangle, cut from c into six right triangles. Over one with
 * the angle α at c and the leg cos γ there stands an orthoscheme with one ideal vertex, of volume
 * ¼(Λ(α + γ) + Λ(α − γ) + 2Λ(π/2 − α)) (Milnor; Thurston's notes, Ch. 7).
 */
export function tetrahedronVolume(K: number[][], k: number): number {
  const { u, d, meet } = triangle(K, k);
  const piece = (alpha: number, leg: number): number => {
    const [a, gamma] = [Math.abs(alpha), Math.acos(Math.min(1, Math.abs(leg)))];
    const volume =
      (lobachevsky(a + gamma) + lobachevsky(a - gamma) + 2 * lobachevsky(Math.PI / 2 - a)) / 4;
    return Math.sign(alpha) * Math.sign(leg) * volume;
  };
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-12) continue;
    // The corners before and after along the side, by their angles from its foot.
    const along = [meet((i + 2) % 3, i), meet(i, (i + 1) % 3)].map((x) =>
      Math.atan2(x[1] * u[i][0] - x[0] * u[i][1], Math.abs(d[i])),
    );
    sum += piece(along[1], d[i]) - piece(along[0], d[i]);
  }
  return Math.abs(sum);
}
