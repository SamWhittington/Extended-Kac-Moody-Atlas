import type { ThetaFactor, ThetaTables } from '../engine/api';

/**
 * Values of the theta functions tabulated by the engine: a point τ of the upper half plane is
 * folded into the fundamental domain |x| ≤ ½, |τ| ≥ 1 by τ ↦ τ − n and τ ↦ −1/τ while the state
 * of the machine follows (see ThetaFactor). The shader of the Modular forms view does the same.
 * Complex numbers are pairs; phases are in turns.
 */
export type Complex = [number, number];

export const times = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];

export function over([a, b]: Complex, [c, d]: Complex): Complex {
  const n = c * c + d * d;
  return [(a * c + b * d) / n, (b * c - a * d) / n];
}

const TURN = 2 * Math.PI;
/** The argument in turns, in (−½, ½]. */
export const turns = ([a, b]: Complex): number => Math.atan2(b, a) / TURN;

/**
 * Where Θ_0 of a factor (before its scale and power) has got to on the way down to `tau`. It is
 *
 *   e(phase) (∏ τ′/i)^k g_state(tau),
 *
 * the product over the inversions made, whose argument in turns is `turn` and the logarithm of
 * whose modulus is `log`. `translations` counts the unit steps, which η needs besides.
 */
export interface Fold {
  tau: Complex;
  state: number;
  phase: number;
  turn: number;
  log: number;
  translations: number;
}

export const unfolded = (tau: Complex): Fold => ({
  tau,
  state: 0,
  phase: 0,
  turn: 0,
  log: 0,
  translations: 0,
});

/** What a step does: τ = τ′ + n, or τ = −1/τ′ for null. */
export type Step = number | null;

/** The next step towards the fundamental domain, or undefined in it. */
export function nextStep([x, y]: Complex): Step | undefined {
  const n = Math.round(x);
  if (n) return n;
  return x * x + y * y < 1 - 1e-12 ? null : undefined;
}

export function take(f: ThetaFactor, fold: Fold, step: Step): Fold {
  const slot = step === null ? f.level : ((step % f.level) + f.level) % f.level;
  const at = 2 * (fold.state * (f.level + 1) + slot);
  const moved = { ...fold, state: f.moves[at], phase: fold.phase + f.moves[at + 1] };
  if (step !== null) {
    moved.tau = [fold.tau[0] - step, fold.tau[1]];
    moved.translations += step;
  } else {
    const tau = (moved.tau = over([-1, 0], fold.tau));
    // The branch of (τ′/i)^k that is positive on the imaginary axis.
    moved.turn += turns([tau[1], -tau[0]]);
    moved.log += Math.log(Math.hypot(...tau));
  }
  return moved;
}

export function foldAll(f: ThetaFactor, fold: Fold): Fold {
  for (let step = nextStep(fold.tau); step !== undefined; step = nextStep(fold.tau))
    fold = take(f, fold, step);
  return fold;
}

/** The series of a state at a point of the fundamental domain. */
export function series(f: ThetaFactor, state: number, [x, y]: Complex): Complex {
  let sum: Complex = [0, 0];
  for (let t = 0; t < f.terms; t++) {
    const at = 3 * (state * f.terms + t);
    const e = f.series[at + 2];
    const size = Math.exp(-TURN * y * e);
    const wave: Complex = [size * Math.cos(TURN * x * e), size * Math.sin(TURN * x * e)];
    const [re, im] = times([f.series[at], f.series[at + 1]], wave);
    sum = [sum[0] + re, sum[1] + im];
  }
  return sum;
}

/** The phase in turns and the logarithm of the modulus of a value. */
export interface Value {
  phase: number;
  log: number;
}

export const toComplex = ({ phase, log }: Value): Complex => {
  const size = Math.exp(log);
  return [size * Math.cos(TURN * phase), size * Math.sin(TURN * phase)];
};

const wrapped = ({ phase, log }: Value): Value => ({ phase: phase - Math.round(phase), log });

/** Θ(τ). */
export function thetaValue(t: ThetaTables, tau: Complex): Value {
  const value = { phase: 0, log: 0 };
  for (const f of t.factors) {
    const end = foldAll(f, unfolded([f.scale * tau[0], f.scale * tau[1]]));
    const g = series(f, end.state, end.tau);
    const k = f.rank / 2;
    value.phase += f.power * (end.phase + k * end.turn + turns(g));
    value.log += f.power * (k * end.log + Math.log(Math.hypot(...g)));
  }
  return wrapped(value);
}

/**
 * Dedekind's η(τ) = q^{1/24} ∏ (1 − qⁿ), by η(τ + 1) = e(1/24) η(τ) and
 * η(−1/τ) = (τ/i)^{1/2} η(τ); any factor will do for the way down.
 */
export function etaValue(f: ThetaFactor, tau: Complex): Value {
  const end = foldAll(f, unfolded(tau));
  const [x, y] = end.tau;
  let phase = (end.translations + x) / 24 + end.turn / 2;
  let log = end.log / 2 - (TURN * y) / 24;
  for (let n = 1; n <= 6; n++) {
    const size = Math.exp(-TURN * y * n);
    const factor: Complex = [1 - size * Math.cos(TURN * x * n), -size * Math.sin(TURN * x * n)];
    phase += turns(factor);
    log += Math.log(Math.hypot(...factor));
  }
  return wrapped({ phase, log });
}

/** Θ(τ)/η(τ)^rank. */
export function characterValue(t: ThetaTables, tau: Complex): Value {
  const [a, b] = [thetaValue(t, tau), etaValue(t.factors[0], tau)];
  return wrapped({ phase: a.phase - t.rank * b.phase, log: a.log - t.rank * b.log });
}
