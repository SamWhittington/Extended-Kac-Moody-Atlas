import type { Cosmologies, Cosmology } from '../api';
import type { Algebra } from '../algebra/algebra';
import { apply, inverse3, type Vec } from '../../math/forms';
import { modularFrame } from './billiard';
import { realiseTriangle, type Triangle } from './disk';
import { rootGram } from './gram';
import { erasOf, modularKnot, traceOf, type Era } from './modularKnots';

/** The list of short trajectories holds all up to this length. */
const LONGEST = 4.2;
/** Mirrors are given while sinh of their distance from the centre is at most this. */
const REACH = 9;
/** Bounces closer in time than this are one, in a corner. */
const SAME = 1e-7;
/** A point is on a wall within this distance. */
const TOUCH = 1e-9;

/** The modular slice of an extended algebra, its table, and the shortest periodic trajectories. */
export function cosmologies(alg: Algebra): Cosmologies {
  const roots = modularSlice(alg);
  const t = realiseTriangle(rootGram(alg, roots));
  return {
    algebra: alg.spec,
    roots,
    whole: alg.size === 3,
    chamber: Float64Array.from(t.vertices.flat()),
    mirrors: Float64Array.from(mirrors(t).flat()),
    shortest: shortest(2 * Math.cosh(LONGEST / 2)).map(modularKnot),
  };
}

/** The trajectory whose eras have these lengths, over and over: as a knot and in the table. */
export function cosmology(alg: Algebra, asked: number[]): Cosmology {
  const eras = primitive(asked);
  const place = placing(realiseTriangle(rootGram(alg, modularSlice(alg))));
  const starts: number[] = [];
  const bounces: { time: number; at: Vec; walls: number }[] = [];
  let past = 0;
  for (const era of erasOf(eras)) {
    starts.push(past);
    for (const s of meetings(era)) {
      const z = folded(era.centre + era.radius * Math.tanh(s), era.radius / Math.cosh(s));
      const bounce = { time: past + s - era.from, ...place(z) };
      const last = bounces.at(-1);
      if (last && bounce.time - last.time < SAME) last.walls |= bounce.walls;
      else bounces.push(bounce);
    }
    past += era.to - era.from;
  }
  return {
    ...modularKnot(eras),
    starts: Float64Array.from(starts),
    bounces: Float64Array.from(bounces, (b) => b.time),
    folded: Float64Array.from(bounces.flatMap((b) => b.at)),
    walls: Uint8Array.from(bounces, (b) => b.walls),
  };
}

/** θ, α₀ and α₋₁, or half of θ where that is a root (A⁽²⁾ of even rank): a triangle (2, 3, ∞). */
function modularSlice(alg: Algebra): number[][] {
  const half = alg.marks.every((m) => m % 2 === 0) ? 2 : 1;
  const theta = Array.from({ length: alg.size }, (_, i) => (alg.marks[i] ?? 0) / half);
  return [theta, ...[0, 1].map((k) => theta.map((_, i) => (i === alg.r + k ? 1 : 0)))];
}

/** The mirrors of the group of a triangle near its centre, as covectors. */
function mirrors(t: Triangle): Vec[] {
  const found = new Map<string, Vec>();
  const queue = [...t.covectors];
  for (const c of queue) {
    const key = c.map((x) => x.toFixed(5)).join();
    if (c[0] > REACH || found.has(key)) continue;
    found.set(key, c);
    t.vectors.forEach((v, i) => {
      const k = 2 * dot(c, v);
      const image = c.map((x, j) => x - k * t.covectors[i][j]);
      if (image[0] > 0) queue.push(image);
    });
  }
  return [...found.values()];
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** When a geodesic meets the mirrors of PGL₂(ℤ) during an era: its start counts, not its end. */
function meetings({ epochs, centre, radius, from, to }: Era): number[] {
  // The lines x = k/2, and the circles of radius 1 about whole numbers.
  const lines = Array.from({ length: 2 * epochs }, (_, k) => (k / 2 - centre) / radius);
  const circles = Array.from({ length: epochs + 1 }, (_, k) => {
    const d = centre - k;
    return (1 - radius * radius - d * d) / (2 * d * radius);
  });
  return [...lines, ...circles]
    .map(Math.atanh)
    .filter((s) => s > from - SAME && s < to - SAME)
    .sort((a, b) => a - b);
}

/** A point of the upper half plane carried into the chamber 0 ≤ x ≤ ½, |z| ≥ 1. */
function folded(x: number, y: number): [number, number] {
  let n: number;
  while (((x -= Math.round(x)), (n = x * x + y * y) < 1 - 1e-12)) [x, y] = [x / n, y / n];
  return [Math.abs(x), y];
}

/** From that chamber to the triangle: a point in its model coordinates, and the walls it is on. */
function placing(t: Triangle): (z: [number, number]) => { at: Vec; walls: number } {
  const { right, third } = modularFrame(t);
  const back = inverse3(t.covectors);
  return ([x, y]) => {
    // sinh of the distances from the walls x = ½, x = 0 and |z| = 1.
    const from = Array<number>(3).fill((0.5 - x) / y);
    from[right] = x / y;
    from[third] = (x * x + y * y - 1) / (2 * y);
    const walls = from.reduce((set, d, i) => (Math.abs(d) < TOUCH ? set | (1 << i) : set), 0);
    return { at: apply(back, from), walls };
  };
}

/** The shortest sequence with the same repetition: 1, 2 for 1, 2, 1, 2. */
function primitive(eras: number[]): number[] {
  const again = eras.findIndex((_, k) => k > 0 && rotated(eras, k).join() === eras.join());
  return again < 0 ? eras : eras.slice(0, again);
}

const rotated = (eras: number[], k: number) => [...eras.slice(k), ...eras.slice(0, k)];

/**
 * The periodic sequences of eras whose matrix has at most this trace (or next to it for a glide),
 * each once, from the shortest trajectory on.
 */
function shortest(most: number): number[][] {
  const found: number[][] = [];
  const extend = (eras: number[], reach: number, before: number) => {
    // `reach` is the numerator of the continued fraction of the eras, which only grows.
    for (let a = 1; a * reach + before <= most; a++) {
      const next = [...eras, a];
      const first = next.every((_, k) => k === 0 || next.join() < rotated(next, k).join());
      if (first && lengthOf(next) <= LONGEST) found.push(next);
      extend(next, a * reach + before, reach);
    }
  };
  extend([], 1, 0);
  return found.sort((a, b) => lengthOf(a) - lengthOf(b) || a.length - b.length);
}

/** The length of a trajectory from the trace of its matrix, which has determinant ±1. */
function lengthOf(eras: number[]): number {
  const half = traceOf(eras) / 2;
  return 2 * (eras.length % 2 ? Math.asinh(half) : Math.acosh(half));
}
