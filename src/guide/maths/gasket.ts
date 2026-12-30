/** A circle by its curvature k and k times its centre; the outer one has k < 0. */
export type Circle = [number, number, number];

/** The other circle that touches three of a quadruple: linear in all three coordinates. */
export const swap = (q: Circle[], i: number): Circle[] =>
  q.map((c, j) =>
    j === i
      ? (c.map((x, k) => 2 * q.reduce((s, d, l) => (l === i ? s : s + d[k]), 0) - x) as Circle)
      : c,
  );

/** The outer circle, two within it that touch it on a line, and the one that touches these three. */
export function quadruple([a, b, c]: number[]): Circle[] {
  const d = a + b + c - 2 * Math.sqrt(Math.max(0, a * b + b * c + c * a));
  const R = -1 / a;
  const first: Circle = [b, b * (1 / b - R), 0];
  const third = touching(a, first, c);
  // Descartes' theorem for the centres too: the sum of k z over the four, with the known d.
  const fourth = [third, touching(a, first, d, -1), touching(a, first, d)].slice(1);
  const near = fourth.reduce((p, q) => (gap(p, third) < gap(q, third) ? p : q));
  return [[a, 0, 0], first, third, near];
}

/** The circle of curvature c that touches the outer one from within, and `first` from without. */
function touching(a: number, first: Circle, c: number, side = 1): Circle {
  const [R, r] = [-1 / a, 1 / c];
  const [x1, r1] = [first[1] / first[0], 1 / first[0]];
  const [d0, d1] = [R - r, r1 + r];
  const x = x1 ? (d0 ** 2 - d1 ** 2 + x1 ** 2) / (2 * x1) : 0;
  return [c, c * x, c * side * Math.sqrt(Math.max(0, d0 ** 2 - x ** 2))];
}

/** How far two circles are from touching from without. */
const gap = (p: Circle, q: Circle) =>
  Math.abs(Math.hypot(p[1] / p[0] - q[1] / q[0], p[2] / p[0] - q[2] / q[0]) - 1 / p[0] - 1 / q[0]);
