import type { ComplexTime } from '../engine/api';
import { over, times, type Complex, type Value } from './theta';

const plus = ([a, b]: Complex, [c, d]: Complex): Complex => [a + c, b + d];

/** Complex numbers of a tile for each node, those of T_i from the third on. */
const NUMBERS = 14;
const LOG4 = Math.log(4);
/** So far from the centre of a tile, over half its side, its polynomials still place a zero well. */
const TRUSTED = 1.6;

/** The Toda chain at a complex time. */
export interface TimeValue {
  /** The node of the largest exponential, and that. */
  wall: number;
  largest: Value;
  /** The nearest pole, if it is near. */
  pole: { wall: number; t: Complex } | null;
}

/**
 * The exponentials at the time x + iy, with the pole nearest to it if there is one within `near`;
 * null where the solution was not found.
 */
export function valueAt(data: ComplexTime, x: number, y: number, near: number): TimeValue | null {
  const { tiles, cartan, levels } = data;
  const up = Math.abs(y);
  const k = tileAt(tiles, x, up);
  if (k < 0 || k >= data.solved) return null;
  const [cx, cy, h] = tiles.subarray(3 * k);
  const half = h / 2;
  const z: Complex = [(x - cx) / half, (up - cy) / half];
  // u_j without that of the largest at the centre.
  const u = cartan.map((_, j) => plus(number(data, k, j, 0), times(number(data, k, j, 1), z)));
  cartan.forEach((row, i) => {
    const [t] = tau(data, k, i, z);
    const log: Complex = [Math.log(Math.hypot(...t)), Math.atan2(t[1], t[0])];
    row.forEach((a, j) => (u[j] = plus(u[j], [-a * log[0], -a * log[1]])));
  });
  const wall = u.reduce((best, [re], j) => (re > u[best][0] ? j : best), 0);
  const side = y < 0 ? -1 : 1;
  const turns = (side * (u[wall][1] + levels[3 * k + 2])) / (2 * Math.PI);
  const [pole] = cartan
    .flatMap((_, i) => {
      const p = zero(data, k, i, z);
      return p ? [{ wall: i, z: p, away: half * Math.hypot(p[0] - z[0], p[1] - z[1]) }] : [];
    })
    .filter((p) => p.away < near)
    .sort((p, q) => p.away - q.away);
  return {
    wall,
    largest: {
      log: u[wall][0] + (levels[3 * k] + levels[3 * k + 1]) * LOG4,
      phase: turns - Math.round(turns),
    },
    pole: pole
      ? { wall: pole.wall, t: [cx + half * pole.z[0], side * (cy + half * pole.z[1])] }
      : null,
  };
}

/** The tile that holds a point of the upper half plane, or −1. */
function tileAt(tiles: Float64Array, x: number, y: number): number {
  for (let i = 0; i < tiles.length; i += 3) {
    const half = tiles[i + 2] / 2;
    if (Math.abs(x - tiles[i]) <= half && Math.abs(y - tiles[i + 1]) <= half) return i / 3;
  }
  return -1;
}

/** The complex number m of node j in tile k. */
function number({ series, cartan }: ComplexTime, k: number, j: number, m: number): Complex {
  const at = 2 * ((k * cartan.length + j) * NUMBERS + m);
  return [series[at], series[at + 1]];
}

/** T_i and its derivative at a point of tile k. */
function tau(data: ComplexTime, k: number, i: number, z: Complex): [Complex, Complex] {
  let value: Complex = [0, 0];
  let slope: Complex = [0, 0];
  for (let m = NUMBERS - 1; m > 0; m--) {
    const c: Complex = m > 1 ? number(data, k, i, m) : [1, 0];
    slope = plus(times(slope, z), value);
    value = plus(times(value, z), c);
  }
  return [value, slope];
}

/** The zero of T_i that Newton's method finds from a point, a pole of e^{u_i}; or null. */
function zero(data: ComplexTime, k: number, i: number, from: Complex): Complex | null {
  let z = from;
  for (let n = 0; n < 12; n++) {
    const [dx, dy] = over(...tau(data, k, i, z));
    z = [z[0] - dx, z[1] - dy];
    if (Math.hypot(dx, dy) < 1e-6) return Math.hypot(...z) < TRUSTED ? z : null;
  }
  return null;
}
