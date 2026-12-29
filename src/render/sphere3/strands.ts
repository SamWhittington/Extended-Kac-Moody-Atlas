import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  NearestFilter,
  RGBAFormat,
} from 'three';
import { unit } from '../../math/flow';
import type { Vec } from '../../math/forms';

/** Texels of a point: itself, a normal of the curve and its direction, and four numbers more. */
const TEXELS = 4;
const ROW = 512;

/** A curve on the unit 3-sphere: its points, with its direction there, and what else they carry. */
export interface Strand {
  points: { p: Vec; v: Vec }[];
  more: number[][];
}

/** Points along every curve, with a frame that does not twist, as the vertex shader reads them. */
export interface Strands {
  texture: DataTexture;
  /** The first point of each curve, and the end of the last. */
  starts: number[];
}

export function strandTexture(strands: Strand[]): Strands {
  const texels: number[] = [];
  const starts = [0];
  for (const { points, more } of strands) {
    frames(points).forEach(([p, n, t], i) => texels.push(...p, ...n, ...t, ...more[i]));
    starts.push(texels.length / (4 * TEXELS));
  }
  const rows = Math.ceil(starts[starts.length - 1] / ROW);
  const data = new Float32Array(4 * TEXELS * ROW * rows);
  data.set(texels);
  const texture = new DataTexture(data, TEXELS * ROW, rows, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return { texture, starts };
}

/** Reads texel k of point s. */
export const STRAND_TEXEL = /* glsl */ `
  uniform sampler2D uPoints;

  vec4 texel(int s, int k) {
    return texelFetch(uPoints, ivec2((s % ${ROW}) * ${TEXELS} + k, s / ${ROW}), 0);
  }
`;

/**
 * The triangles between the rings of vertices round the points of each strand, vertex k of the ring
 * at point i being number i · sides + k; or a coarser tube through every second of either. Each
 * strand is a group.
 */
export function strandGeometry(starts: number[], sides: number, every: 1 | 2 = 1): BufferGeometry {
  const lengths = starts.slice(1).map((end, c) => Math.ceil((end - starts[c] - 1) / every));
  const rings = lengths.reduce((s, n) => s + n, 0);
  const index = new Uint32Array((6 * sides * rings) / every);
  const g = new BufferGeometry();
  let at = 0;
  for (let c = 0; c + 1 < starts.length; c++) {
    g.addGroup(at, (6 * sides * lengths[c]) / every);
    for (let i = starts[c]; i + 1 < starts[c + 1]; i += every) {
      const next = Math.min(i + every, starts[c + 1] - 1);
      for (let k = 0; k < sides; k += every) {
        const l = (k + every) % sides;
        const [a, b] = [i * sides + k, i * sides + l];
        const [d, e] = [next * sides + k, next * sides + l];
        index.set([a, b, d, b, e, d], at);
        at += 6;
      }
    }
  }
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

/** A normal along a curve on the 3-sphere, carried on without a twist: point, normal, direction. */
function frames(points: Strand['points']): [Vec, Vec, Vec][] {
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
