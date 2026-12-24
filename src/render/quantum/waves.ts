import type { DiskScene, Drum } from '../../engine/api';

/** Σ (re_n + i im_n) φ_n. */
export interface Superposition {
  re: Float64Array;
  im: Float64Array;
}

export interface Packet {
  /** Where it starts, a point of the chamber, and a vector there in the direction it leaves in. */
  at: number[];
  towards: number[];
  /** Its mean frequency, in percent of the range of the drum. */
  pace: number;
}

/** Waves across the width of a packet: wide enough to hold a direction, narrow enough to see. */
const RIPPLES = 4.2;

/**
 * A Gaussian packet as a sum of the standing waves: its part in each is their product summed over
 * the table. Its images in the three walls, taken away, keep it zero there.
 */
export function packet(drum: Drum, disk: DiskScene, p: Packet): Superposition {
  const k = { spherical: 1, euclidean: 0, hyperbolic: -1 }[disk.geometry];
  const levels = drum.energies.length;
  const top = drum.frequencies[levels - 1];
  const mean = top * (0.2 + 0.5 * (p.pace / 100));
  const width = RIPPLES / mean;
  const eta = [k || 0, 1, 1];
  const form = (a: ArrayLike<number>, b: ArrayLike<number>) =>
    eta[0] * a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // The unit tangent.
  const { at } = p;
  let v = p.towards;
  if (k) {
    const along = form(v, at) / form(at, at);
    v = v.map((x, i) => x - along * at[i]);
  }
  const length = Math.sqrt(form(v, v));
  v = v.map((x) => x / length);

  /** The free packet at a point x: distance d from its centre, s along its direction. */
  const free = (x: ArrayLike<number>): [number, number] => {
    let d: number;
    let s: number;
    if (k === 0) {
      const [dx, dy] = [x[1] - at[1], x[2] - at[2]];
      d = Math.hypot(dx, dy);
      s = dx * v[1] + dy * v[2];
    } else {
      const c = form(x, at) * k;
      d = k < 0 ? Math.acosh(Math.max(1, c)) : Math.acos(Math.min(1, Math.max(-1, c)));
      s = k < 0 ? Math.asinh(form(x, v)) : Math.asin(Math.min(1, Math.max(-1, form(x, v))));
    }
    const size = Math.exp((-d * d) / (2 * width * width));
    return [size * Math.cos(mean * s), size * Math.sin(mean * s)];
  };

  const M = drum.weights.length;
  const re = new Float64Array(levels);
  const im = new Float64Array(levels);
  const image = [0, 0, 0];
  for (let m = 0; m < M; m++) {
    const x = drum.points.subarray(3 * m, 3 * m + 3);
    let [gr, gi] = free(x);
    for (let i = 0; i < 3; i++) {
      const c = disk.covectors.subarray(3 * i, 3 * i + 3);
      const h = c[0] * x[0] + c[1] * x[1] + c[2] * x[2];
      for (let b = 0; b < 3; b++) image[b] = x[b] - 2 * h * disk.vectors[3 * i + b];
      const [ir, ii] = free(image);
      gr -= ir;
      gi -= ii;
    }
    if (Math.abs(gr) + Math.abs(gi) < 1e-7) continue;
    const w = drum.weights[m];
    for (let n = 0; n < levels; n++) {
      const y = drum.values[n * M + m] * w;
      re[n] += gr * y;
      im[n] += gi * y;
    }
  }
  const norm = Math.sqrt(re.reduce((s, x, n) => s + x * x + im[n] * im[n], 0)) || 1;
  return { re: re.map((x) => x / norm), im: im.map((x) => x / norm) };
}

/**
 * The factor that brings a wave of norm 1 to a size of about 1: a standing wave fills the table,
 * a packet is higher while it is together.
 */
export function gainOf(drum: Drum, mode: 'wave' | 'mix' | 'packet'): number {
  return Math.sqrt(drum.area) * (mode === 'packet' ? 0.62 : 0.52);
}
