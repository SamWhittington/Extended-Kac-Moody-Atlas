import type { DiskScene, Geometry, Landscape, MirrorTerm } from '../engine/api';
import { identity, type Mat, type Vec } from './forms';

/** The degree of the polynomials that stand for the far mirrors. */
export const DEGREE = 6;

export const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The potential of a slice for given couplings, ready to be evaluated (see Landscape). */
export interface Potential {
  near: (MirrorTerm & { strength: number })[];
  /** The coefficients of s^i t^j, i + j ≤ DEGREE, by i and then by j. */
  far: number[];
  /** Three times the covectors of the first two walls, and the sum of all three. */
  shares: [Vec, Vec, Vec];
  power: number;
}

export function couple(l: Landscape, couplings: number[]): Potential {
  const wall = (i: number) => Array.from(l.disk.covectors.subarray(3 * i, 3 * i + 3));
  return {
    near: l.near
      .map((term) => ({ ...term, strength: term.times * couplings[term.orbit] }))
      .filter((term) => term.strength),
    far: l.far[0].map((_, n) => l.far.reduce((sum, row, k) => sum + couplings[k] * row[n], 0)),
    shares: [
      wall(0).map((x) => 3 * x),
      wall(1).map((x) => 3 * x),
      wall(0).map((x, a) => x + wall(1)[a] + wall(2)[a]),
    ],
    power: l.power,
  };
}

/** What the polynomials are taken of at a point: s, t and the size S. */
export function sharesOf({ shares: [first, second, total] }: Potential, x: Vec): Vec {
  const size = dot(total, x);
  return [dot(first, x) / size - 1, dot(second, x) / size - 1, size];
}

/** V at a point x of the closed chamber, and its differential there, a covector. */
export function evaluate(p: Potential, x: Vec): { value: number; slope: Vec } {
  let value = 0;
  const slope = [0, 0, 0];
  const add = (factor: number, cov: Vec) => cov.forEach((c, a) => (slope[a] += factor * c));
  for (const { strength, covector, step } of p.near) {
    const d = dot(covector, x);
    if (!step) {
      value += strength / (d * d);
      add((-2 * strength) / (d * d * d), covector);
      continue;
    }
    const rate = Math.PI / dot(step, x);
    const term = strength * (rate / Math.sin(rate * d)) ** 2;
    const turn = (-2 * term * rate) / Math.tan(rate * d);
    value += term;
    add(turn, covector);
    add(-(turn * d + 2 * term) * (rate / Math.PI), step);
  }
  const [first, second, total] = p.shares;
  const [s, t, size] = sharesOf(p, x);
  // Horner's scheme for the polynomial and its two derivatives.
  let [P, Ps, Pt, n] = [0, 0, 0, p.far.length];
  for (let i = DEGREE; i >= 0; i--) {
    let [q, qt] = [0, 0];
    for (let j = DEGREE - i; j >= 0; j--) [q, qt] = [q * t + p.far[--n], qt * t + q];
    [P, Ps, Pt] = [P * s + q, Ps * s + P, Pt * s + qt];
  }
  const scale = size ** -p.power;
  add((scale * Ps) / size, first);
  add((scale * Pt) / size, second);
  add((-scale * (Ps * (s + 1) + Pt * (t + 1) + p.power * P)) / size, total);
  return { value: value + scale * P, slope };
}

/** s^i t^j, in the order of Potential.far. */
export function monomials(s: number, t: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= DEGREE; i++) for (let j = 0; j <= DEGREE - i; j++) out.push(s ** i * t ** j);
  return out;
}

/** The multiple of a vector that lies on the hyperboloid, the sphere or the plane; x₀ = −1 if none does. */
export function onModel(geometry: Geometry, x: Vec): Vec {
  const square = x[1] * x[1] + x[2] * x[2];
  const norm = {
    hyperbolic: x[0] * x[0] - square,
    spherical: x[0] * x[0] + square,
    euclidean: x[0] * x[0],
  };
  const size = Math.sqrt(norm[geometry]);
  return size > 0 ? x.map((c) => c / size) : [-1, 0, 0];
}

/** The element of the group that takes a point into the chamber, as a matrix, and where it does. */
export function fold({ covectors, vectors }: DiskScene, at: Vec): { x: Vec; into: Mat } {
  let x = at;
  let into = identity(3);
  for (let n = 0; n < 1000; n++) {
    const values = [0, 3, 6].map((i) => dot(covectors.subarray(i, i + 3), x));
    const least = Math.min(...values);
    if (least >= 0) break;
    const i = 3 * values.indexOf(least);
    const reflect = (v: Vec) => {
      const twice = 2 * dot(covectors.subarray(i, i + 3), v);
      return v.map((c, a) => c - twice * vectors[i + a]);
    };
    x = reflect(x);
    const columns = [0, 1, 2].map((b) => reflect(into.map((row) => row[b])));
    into = into.map((_, a) => columns.map((c) => c[a]));
  }
  return { x, into };
}
