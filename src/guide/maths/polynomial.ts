type C = [number, number];
const times = ([a, b]: C, [c, d]: C): C => [a * c - b * d, a * d + b * c];

/** The roots of a monic polynomial, all at once (Durand and Kerner). */
export function rootsOf(coefficients: number[]): C[] {
  const n = coefficients.length - 1;
  let z: C[] = Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * (i + 0.25)) / n;
    return [1.1 * Math.cos(a), 1.1 * Math.sin(a)];
  });
  for (let round = 0; round < 500; round++) {
    let most = 0;
    z = z.map((x, i) => {
      const value = coefficients.reduce<C>((v, c) => [times(v, x)[0] + c, times(v, x)[1]], [0, 0]);
      const under = z.reduce<C>(
        (v, y, j) => (i === j ? v : times(v, [x[0] - y[0], x[1] - y[1]])),
        [1, 0],
      );
      const size = under[0] ** 2 + under[1] ** 2 || 1e-30;
      const step = times(value, [under[0] / size, -under[1] / size]);
      most = Math.max(most, Math.hypot(...step));
      return [x[0] - step[0], x[1] - step[1]];
    });
    if (most < 1e-13) break;
  }
  return z;
}
