import type { ThetaFactor } from '../../engine/api';
import {
  nextStep,
  over,
  take,
  times,
  turns,
  unfolded,
  type Complex,
  type Fold,
} from '../../math/theta';

/** A real 2 × 2 matrix (a b; c d) of determinant 1, acting by τ ↦ (aτ + b)/(cτ + d). */
type Moebius = [number, number, number, number];

const compose = ([a, b, c, d]: Moebius, [e, f, g, h]: Moebius): Moebius => [
  a * e + b * g,
  a * f + b * h,
  c * e + d * g,
  c * f + d * h,
];

/** cτ + d. */
const bottom = ([, , c, d]: Moebius, [x, y]: Complex): Complex => [c * x + d, c * y];

/**
 * How a pixel reaches the upper half plane for one factor of Θ. A pixel is a small complex number
 * δ from a point of reference, whose own way to the fundamental domain is found here in double
 * precision. A Möbius map takes δ on from there,
 *
 *   τ = base + δ · move/(1 + δ · pole),
 *
 * exactly and with numbers of moderate size however far the picture is enlarged; and the
 * automorphy factor of that map is (1 + δ · pole)^k. The shader goes on from τ in `state`.
 */
export interface Approach {
  base: Complex;
  move: Complex;
  pole: Complex;
  fold: Fold;
}

/** The approach from the point τ₀ of the upper half plane, with δ = τ − τ₀. */
export function approachFrom(f: ThetaFactor, [x, y]: Complex): Approach {
  let fold = unfolded([f.scale * x, f.scale * y]);
  // The bottom row (c, d) of the product of the steps: τ ↦ τ − n leaves it, −1/τ brings the top.
  let [a, b, c, d] = [1, 0, 0, 1];
  const start = fold.tau;
  for (let step = nextStep(fold.tau); step !== undefined; step = nextStep(fold.tau)) {
    fold = take(f, fold, step);
    if (step === null) [a, b, c, d] = [-c, -d, a, b];
    else [a, b] = [a - step * c, b - step * d];
  }
  const j: Complex = [c * start[0] + d, c * start[1]];
  return {
    base: fold.tau,
    move: over([f.scale, 0], times(j, j)),
    pole: over([f.scale * c, 0], j),
    fold,
  };
}

/**
 * The Poincaré disk as a window on the upper half plane: a point w of the disk shows
 * τ = A(i(1 + w)/(1 − w)). Dragging composes A with isometries; then a modular transformation
 * brings the centre of the disk back to the fundamental domain, while the state and the phase
 * record what that does to the function. So one can travel for ever.
 *
 * What is drawn is the form as seen from the disk, (dτ/dw)^{k/2} Θ, whose phase turns smoothly as
 * the picture is moved.
 */
export class Window {
  private matrix: Moebius;
  private fold: Fold;

  constructor(private readonly factor: ThetaFactor) {
    const s = Math.sqrt(factor.scale);
    this.matrix = [s, 0, 0, 1 / s];
    this.fold = unfolded([0, factor.scale]);
    this.renormalise();
  }

  /** Compose with the isometry w ↦ (αw + β)/(β̄w + ᾱ) of the disk. */
  move([p, q]: Complex, [r, s]: Complex): void {
    const i: Complex = [0, 1];
    const before = bottom(this.matrix, i);
    this.matrix = compose(this.matrix, [p + r, q - s, -q - s, p - r]);
    const after = bottom(this.matrix, i);
    this.fold = {
      ...this.fold,
      tau: this.centre(),
      turn: this.fold.turn - turns(over(after, before)),
    };
    this.renormalise();
  }

  get approach(): Approach {
    const [a, b, c, d] = this.matrix;
    const j: Complex = [d, c];
    const base = over([b, a], j);
    const pole = over([-d, c], j);
    const [x, y] = times(base, pole);
    const [u, v] = over([-b, a], j);
    return { base, move: [u - x, v - y], pole, fold: this.fold };
  }

  private centre(): Complex {
    const [a, b, c, d] = this.matrix;
    return over([b, a], [d, c]);
  }

  private renormalise(): void {
    for (let step = nextStep(this.fold.tau); step !== undefined; step = nextStep(this.fold.tau)) {
      this.fold = take(this.factor, this.fold, step);
      const [a, b, c, d] = this.matrix;
      this.matrix = step === null ? [-c, -d, a, b] : [a - step * c, b - step * d, c, d];
    }
    const det = Math.sqrt(this.matrix[0] * this.matrix[3] - this.matrix[1] * this.matrix[2]);
    this.matrix = this.matrix.map((x) => x / det) as Moebius;
    this.fold.phase -= Math.round(this.fold.phase);
  }
}

/** The isometry of the disk along the geodesic from p to q, as (α, β). */
export function glide(p: Complex, q: Complex): [Complex, Complex] {
  const minus = ([x, y]: Complex): Complex => [-x, -y];
  const bar = ([x, y]: Complex): Complex => [x, -y];
  // In matrices (α β; β̄ ᾱ): w ↦ (w + a)/(1 + āw) is (1, a).
  const mul = ([a, b]: [Complex, Complex], [c, d]: [Complex, Complex]): [Complex, Complex] => {
    const add = (u: Complex, v: Complex): Complex => [u[0] + v[0], u[1] + v[1]];
    return [add(times(a, c), times(b, bar(d))), add(times(a, d), times(b, bar(c)))];
  };
  const one: Complex = [1, 0];
  const [x, y] = times(bar(p), q);
  const t = over([q[0] - p[0], q[1] - p[1]], [1 - x, -y]);
  const [a, b] = mul(mul([one, p], [one, t]), [one, minus(p)]);
  const n = Math.sqrt(a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
  return [
    [a[0] / n, a[1] / n],
    [b[0] / n, b[1] / n],
  ];
}
