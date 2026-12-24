import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  NearestFilter,
  RGBAFormat,
} from 'three';
import type { ClusterFan } from '../../engine/api';
import { TEXELS } from './shaders';

/** Longest side of a mesh triangle (radians). */
const PIECE = 0.12;
/** The mesh lies this much outside the sphere, so that its flat faces cover the round outline. */
const RADIUS = 1.004;
/** Texels in a row of the cones' texture. */
export const WIDTH = 1536;

type Vec3 = [number, number, number];

const unit = (v: Vec3): Vec3 => {
  const n = Math.hypot(...v) / RADIUS;
  return [v[0] / n, v[1] / n, v[2] / n];
};
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + t * (b[0] - a[0]),
  a[1] + t * (b[1] - a[1]),
  a[2] + t * (b[2] - a[2]),
];
const angle = (a: Vec3, b: Vec3) =>
  2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2));

/**
 * Every cone as a piece of the sphere, cut finely enough to follow it. A thin cone is cut only
 * along its length. Outward faces are front faces.
 */
export function fanMesh(fan: ClusterFan): BufferGeometry {
  const position: number[] = [];
  const cone: number[] = [];
  const index: number[] = [];
  for (let v = 0; v < fan.count; v++) {
    let [a, b, c] = [0, 1, 2].map(
      (k) => Array.from(fan.rays.subarray(9 * v + 3 * k, 9 * v + 3 * k + 3)) as Vec3,
    );
    const outward =
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
    if (outward < 0) [b, c] = [c, b];
    // The shortest side opposite a.
    const sides = [angle(b, c), angle(c, a), angle(a, b)];
    const shortest = sides.indexOf(Math.min(...sides));
    if (shortest === 1) [a, b, c] = [b, c, a];
    else if (shortest === 2) [a, b, c] = [c, a, b];
    const rows = Math.max(1, Math.ceil(Math.max(...sides) / PIECE));
    const across = Math.max(1, Math.ceil(sides[shortest] / PIECE));
    // Row r runs across from side ab to side ac, in at most `across` pieces.
    const width = (r: number) => Math.min(across, r);
    const start: number[] = [];
    for (let r = 0; r <= rows; r++) {
      start.push(cone.length);
      const [p, q] = [mix(a, b, r / rows), mix(a, c, r / rows)];
      for (let s = 0; s <= width(r); s++) {
        position.push(...unit(mix(p, q, width(r) ? s / width(r) : 0)));
        cone.push(v);
      }
    }
    for (let r = 0; r < rows; r++) {
      const [up, down] = [start[r], start[r + 1]];
      const [m, n] = [width(r), width(r + 1)];
      for (let s = 0; s < n; s++) index.push(up + Math.min(s, m), down + s, down + s + 1);
      for (let s = 0; s < m; s++) index.push(up + s, down + s + 1, up + s + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  g.setAttribute('aCone', new BufferAttribute(Float32Array.from(cone), 1));
  g.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
  return g;
}

/** Three texels for each cone: its walls, and the steps and the inradius in the fourth place. */
export function coneTexture(fan: ClusterFan): DataTexture {
  const height = Math.ceil((TEXELS * fan.count) / WIDTH);
  const data = new Float32Array(4 * WIDTH * height);
  for (let v = 0; v < fan.count; v++) {
    for (let k = 0; k < 3; k++)
      data.set(fan.walls.subarray(9 * v + 3 * k, 9 * v + 3 * k + 3), 4 * (TEXELS * v + k));
    data[4 * TEXELS * v + 3] = fan.steps[v];
    data[4 * (TEXELS * v + 1) + 3] = inradius(fan, v);
  }
  const texture = new DataTexture(data, WIDTH, height, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The radius of the circle that touches the three walls: its centre is equally far from them. */
function inradius(fan: ClusterFan, v: number): number {
  const w = [0, 1, 2].map((k) => fan.walls.subarray(9 * v + 3 * k, 9 * v + 3 * k + 3));
  const [d, e] = [1, 2].map((k) => [0, 1, 2].map((x) => w[k][x] - w[0][x]));
  const n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
  const length = Math.hypot(...n);
  if (length < 1e-12) return 0;
  return Math.asin(
    Math.min(1, Math.abs(n[0] * w[0][0] + n[1] * w[0][1] + n[2] * w[0][2]) / length),
  );
}
