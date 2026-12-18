/**
 * The circle in which the mirror of a model vector v (Lorentzian, x0 first) meets the sphere at
 * infinity of the Poincaré ball: v_s · u = v_0 for unit u, as its centre on the sphere and its
 * angular radius.
 */
export function mirrorCircle(v: ArrayLike<number>): [number, number, number, number] {
  const sign = v[0] < 0 ? -1 : 1;
  const s = Math.hypot(v[1], v[2], v[3]);
  const angle = Math.acos(Math.min(1, (sign * v[0]) / s));
  return [(sign * v[1]) / s, (sign * v[2]) / s, (sign * v[3]) / s, angle];
}
