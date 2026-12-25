import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import type { KnotPart, Knots } from '../../engine/api';
import { flow, flowPoint, unit, type FlowPair } from '../../math/flow';
import type { Vec } from '../../math/forms';

/** Points along the curves are this far apart (radians), or further where there are too many. */
const STEP = 0.011;
const MOST = 44_000;
/** Within this angle of where they end, strands and beads grow thin. */
const TAPER = 0.4;
/** The share of the 3-sphere that the strands fill, and bounds for their radius (radians). */
const FILL = 0.016;
const [THIN, THICK] = [0.007, 0.05];
/** Texels of a point: itself, a normal of the curve and its direction, and more about it. */
const TEXELS = 4;
export const ROW = 512;

/** Points along every curve, with a frame that does not twist, as the vertex shader reads them. */
export interface Strands {
  texture: DataTexture;
  count: number;
  /** The first point of each curve, and the end of the last. */
  starts: number[];
  /** The radius of a strand (radians). */
  radius: number;
}

export const pairOf = (data: Knots): FlowPair => [
  data.parts[data.pair[0]],
  data.pair[1] < 0 ? null : data.parts[data.pair[1]],
];

export const curveOf = (data: Knots, c: number): Float64Array =>
  data.curves.subarray(4 * c, 4 * c + 4);

/** `tone` tells the colour of each curve, as an index into the list of the shaders. */
export function strands(data: Knots, tone: ArrayLike<number>): Strands {
  const pair = pairOf(data);
  const lines = Array.from(data.closed, (_, c) => line(pair, curveOf(data, c), spanOf(data, c)));
  const length = lines.reduce((s, l) => s + l.length, 0);
  const step = Math.max(STEP, length / MOST);
  const points: number[] = [];
  const starts = [0];
  lines.forEach((l, c) => {
    const taper = taperOf(data, c);
    const samples = alongEvenly(l, step);
    frames(samples.map((t) => velocity(pair, l.seed, t))).forEach(([p, n, v], i) =>
      points.push(...p, ...n, ...v, samples[i], taper(samples[i]), tone[c], c),
    );
    starts.push(points.length / (4 * TEXELS));
  });
  const count = points.length / (4 * TEXELS);
  const texels = new Float32Array(4 * TEXELS * ROW * Math.ceil(count / ROW));
  texels.set(points);
  const texture = new DataTexture(
    texels,
    TEXELS * ROW,
    Math.ceil(count / ROW),
    RGBAFormat,
    FloatType,
  );
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  const radius = Math.min(THICK, Math.max(THIN, Math.sqrt((2 * Math.PI * FILL) / length)));
  return { texture, count, starts, radius };
}

/** For each curve the places of its beads on the way from one root to the next, at most four. */
export function phases(data: Knots): DataTexture {
  const curves = data.closed.length;
  const texels = new Float32Array(4 * curves).fill(-1);
  data.beadTime.forEach((t, b) => {
    const at = 4 * data.beadCurve[b];
    const phase = t - Math.floor(t + 1e-4);
    for (let k = at; k < at + 4; k++) {
      if (Math.abs(texels[k] - phase) < 1e-3) return;
      if (texels[k] >= -0.5) continue;
      texels[k] = phase;
      return;
    }
  });
  const texture = new DataTexture(texels, curves, 1, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export const spanOf = (data: Knots, c: number): [number, number] => [
  data.spans[2 * c],
  data.spans[2 * c + 1],
];

/** How thick a strand is at a time, from 0 at its ends to 1; a closed one has no ends. */
export function taperOf(data: Knots, c: number): (t: number) => number {
  if (data.closed[c]) return () => 1;
  const [pair, seed, [from, to]] = [pairOf(data), curveOf(data, c), spanOf(data, c)];
  if ((pair[1] ?? pair[0]).kind === 'turn')
    return (t) => smooth(Math.min(t - from, to - t) / (0.12 * (to - from)));
  const ends = [from, to].map((t) => flowPoint(pair, seed, t));
  return (t) => {
    const p = flowPoint(pair, seed, t);
    const near = Math.min(...ends.map((e) => Math.hypot(...e.map((x, i) => x - p[i]))));
    return Math.min(1, near / TAPER) ** 0.8;
  };
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

interface Line {
  seed: ArrayLike<number>;
  times: number[];
  /** The length of the curve up to each of the times. */
  sums: number[];
  length: number;
}

/** The point of a curve and its velocity on the unit 3-sphere. */
function velocity(pair: FlowPair, seed: ArrayLike<number>, t: number): { p: Vec; v: Vec } {
  const q = flow(pair, seed, t);
  const size = Math.hypot(...q);
  const p = q.map((x) => x / size);
  const d = pair.flatMap((part, k) => generator(part, p[2 * k], p[2 * k + 1]));
  const along = d.reduce((s, x, i) => s + x * p[i], 0);
  return { p, v: d.map((x, i) => x - along * p[i]) };
}

/** The velocity of the flow in one part. */
function generator(part: KnotPart | null, x: number, y: number): Vec {
  if (!part) return [0, 0];
  const { kind, rate } = part;
  if (kind === 'stretch') return [rate * x, -rate * y];
  if (kind === 'shift') return [0, rate * x];
  const w = 2 * Math.PI * part.turns;
  return [-w * y, w * x];
}

/** The lengths along a curve, by many small steps. */
function line(pair: FlowPair, seed: ArrayLike<number>, [from, to]: [number, number]): Line {
  // Where both parts turn, the speed is the same all along.
  const even = pair.every((part) => !part || part.kind === 'turn');
  const steps = even ? 1 : Math.ceil(300 + 40 * (to - from));
  const times: number[] = [];
  const sums: number[] = [];
  let sum = 0;
  let last = 0;
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    const speed = Math.hypot(...velocity(pair, seed, t).v);
    if (i) sum += ((speed + last) / 2) * ((to - from) / steps);
    last = speed;
    times.push(t);
    sums.push(sum);
  }
  return { seed, times, sums, length: sum };
}

/** Times at which the points of a curve are evenly spaced, about `step` apart. */
function alongEvenly({ times, sums, length }: Line, step: number): number[] {
  const n = Math.max(24, Math.ceil(length / step));
  let k = 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (length * i) / n;
    while (k < sums.length - 2 && sums[k + 1] < s) k++;
    const f = (s - sums[k]) / Math.max(sums[k + 1] - sums[k], 1e-12);
    return times[k] + Math.min(1, Math.max(0, f)) * (times[k + 1] - times[k]);
  });
}

/** A normal along a curve on the 3-sphere, carried on without a twist: point, normal, direction. */
function frames(points: { p: Vec; v: Vec }[]): [Vec, Vec, Vec][] {
  let n: Vec | null = null;
  return points.map(({ p, v }) => {
    const t = unit(v);
    n = normal(n, p, t) ?? [0, 1, 2, 3].map((k) => normal(axis(k), p, t)).find((x) => x)!;
    return [p, n, t];
  });
}

const axis = (k: number): Vec => [0, 1, 2, 3].map((i) => (i === k ? 1 : 0));

/** The part of x at right angles to p and t, or null when little of it is. */
function normal(x: Vec | null, p: Vec, t: Vec): Vec | null {
  if (!x) return null;
  const [a, b] = [p, t].map((u) => u.reduce((s, c, i) => s + c * x[i], 0));
  const rest = x.map((c, i) => c - a * p[i] - b * t[i]);
  return Math.hypot(...rest) < 0.45 ? null : unit(rest);
}
