import type { Algebra } from '../algebra/algebra';

/** The first three of u_j(0) and u_j′(0) for the seed 0. */
const FIRST = { u: [0, -0.5, -0.2], v: [0.35, 0.1, -0.2] };
/** The others are chosen between −DEEP and 0, and between −FAST and FAST. */
const DEEP = 0.6;
const FAST = 0.35;

/**
 * The starting data u_j(0) and u_j′(0) of a seed. For an affine algebra (δ, φ)″ = 0, and the
 * velocity is chosen with (δ, φ′) = 0: with another drift the walls would close in or move apart.
 */
export function start(alg: Algebra, seed: number, speed: number) {
  const whole = Math.floor(seed);
  const part = seed - whole;
  const [a, b] = [data(alg, whole), data(alg, whole + 1)];
  const mix = (x: number[], y: number[], scale: number) =>
    Float64Array.from(x.flatMap((c, i) => [scale * (c + part * (y[i] - c)), 0]));
  return { u: mix(a.u, b.u, 1), v: mix(a.v, b.v, speed) };
}

function data(alg: Algebra, seed: number) {
  const pick = (own: number[], salt: number, f: (x: number) => number) =>
    alg.cartan.map((_, i) => (seed === 0 && i < 3 ? own[i] : f(random(seed, 2 * i + salt))));
  const u = pick(FIRST.u, 0, (x) => -DEEP * x);
  const v = pick(FIRST.v, 1, (x) => FAST * (2 * x - 1));
  if (alg.spec.ext !== 0) return { u, v };
  const delta = [...alg.marks, 1];
  const drift = dot(delta, v) / dot(delta, delta);
  return { u, v: v.map((x, i) => x - drift * delta[i]) };
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

/** A number between 0 and 1 for each pair of whole numbers. */
function random(seed: number, k: number): number {
  let x = Math.imul((seed * 64 + k) ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}
