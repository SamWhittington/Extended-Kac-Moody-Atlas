import type { Drum, DrumPatch, DrumQuery, Geometry } from '../api';
import { inverse } from '../linalg/eigen';
import { lowestEigenpairs } from '../linalg/lanczos';
import type { Vec } from '../../math/forms';
import { realiseTriangle, type Triangle } from './disk';
import {
  assemble,
  buildElements,
  LOCAL,
  Locator,
  pointIn,
  quadrature,
  shapes,
  density,
} from './elements';
import type { RootGram } from './gram';
import { geodesicDistance, lift, refine, type Curvature, type Mesh, type Point } from './mesh';

const CURVATURE: Record<Geometry, Curvature> = { spherical: 1, euclidean: 0, hyperbolic: -1 };
/** Side of the triangles of the mesh, in units of 1/√E of the highest level sought. */
const RESOLUTION = 6.25;
/**
 * A wave of energy E lives in a cusp where the walls are more than π/√E apart, and dies off
 * beyond. The table is cut where they are this many times closer.
 */
const CUSP_DECAY = 1.7;
/** Texels of a patch, and those of them beyond each of its sides. */
const SIZE: [number, number] = [128, 256];
export const MARGIN = 2;
/** Points per side of the rule that samples the waves on each triangle. */
const SAMPLING = 4;

/** A vertex of the triangle as the drum sees it. */
interface Corner {
  k: number;
  /** The other two walls. */
  i: number;
  j: number;
  kind: 'point' | 'cusp' | 'waist';
  v: Vec;
}

/**
 * The lowest standing waves of the chamber of a rank-3 reflection group, by finite elements on
 * triangles with geodesic sides.
 */
export function drum(g: RootGram, q: DrumQuery): Drum {
  const t = realiseTriangle(g);
  const k = CURVATURE[t.geometry];
  const corners = cornersOf(t);
  // How finely to divide the table, and where to cut its cusps, depends on the highest energy.
  let energy = weyl(t, corners, q.levels);
  for (;;) {
    const mesh = refine(table(t, corners, energy), RESOLUTION / Math.sqrt(energy), k);
    const el = buildElements(mesh);
    const { stiffness, mass } = assemble(el, k);
    const { values, vectors } = lowestEigenpairs(stiffness, mass, q.levels);
    if (values[q.levels - 1] > 1.15 * energy) {
      energy = values[q.levels - 1];
      continue;
    }
    return describe(t, corners, mesh, el.nodes, values, vectors, energy);
  }
}

function cornersOf(t: Triangle): Corner[] {
  return [0, 1, 2].map((k) => {
    const [i, j] = [0, 1, 2].filter((x) => x !== k);
    const v = t.vertices[k];
    const norm = t.geometry === 'hyperbolic' ? -v[0] * v[0] + v[1] * v[1] + v[2] * v[2] : -1;
    const kind = Math.abs(norm) < 1e-9 * v[0] * v[0] ? 'cusp' : norm < 0 ? 'point' : 'waist';
    return { k, i, j, kind, v };
  });
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const project = (x: Vec): Point => [x[1] / x[0], x[2] / x[0]];
/** The mean of the corners of a convex figure: a point inside it. */
const mean = (ps: Point[]): Point => [
  ps.reduce((s, p) => s + p[0], 0) / ps.length,
  ps.reduce((s, p) => s + p[1], 0) / ps.length,
];

/** The covector of the common perpendicular of two walls apart: their vertex, turned inwards. */
function waist({ v }: Corner): Vec {
  const n = Math.sqrt(-v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  return [v[0] / n, -v[1] / n, -v[2] / n];
}

/**
 * The point of wall i of a cusp where the other wall through it takes the value s: at the
 * height where the walls are s apart, measured along the horocycle.
 */
function onCuspWall(t: Triangle, c: Corner, i: number, s: number): Vec {
  const other = i === c.i ? c.j : c.i;
  // The foot p on the wall of the chamber's centre, and the end u of the wall opposite the cusp.
  const h = t.covectors[i][0];
  const p = [1, 0, 0].map((x, a) => x - h * t.vectors[i][a]).map((x) => x / Math.sqrt(1 + h * h));
  const a = p[0] * c.v[0] - p[1] * c.v[1] - p[2] * c.v[2];
  const u = p.map((x, b) => 2 * a * x - c.v[b]);
  const scale = Math.sqrt(4 * a * a);
  const e = (s * scale) / dot(t.covectors[other], u);
  return u.map((x, b) => (e * x + c.v[b] / e) / scale);
}

/** The corners of the table, in order round it, and its division into long triangles. */
function table(t: Triangle, corners: Corner[], energy: number): Mesh {
  const points: Point[] = [];
  const triangles: number[][] = [];
  const add = (x: Vec) => points.push(project(x)) - 1;
  // Round the triangle: vertex 0 is reached along wall 1 and left along wall 2, and so on.
  const ring = corners.flatMap((c) => {
    const [from, to] = [(c.k + 1) % 3, (c.k + 2) % 3];
    if (c.kind === 'point') return [add(c.v)];
    if (c.kind === 'waist') {
      const w = waist(c);
      return [from, to].map((i) => add(cross(w, t.covectors[i])));
    }
    // Layers up the cusp, each as long as the walls are apart at its foot, or shorter.
    const [low, high] = cuspEnds(t, corners, c, energy);
    const layers = Math.max(1, Math.ceil(Math.log(low / high) / Math.min(1, low)));
    const rows = Array.from({ length: layers + 1 }, (_, l) =>
      [from, to].map((i) => add(onCuspWall(t, c, i, low * (high / low) ** (l / layers)))),
    );
    for (let l = 0; l < layers; l++) {
      const [[a, b], [d, e]] = [rows[l], rows[l + 1]];
      triangles.push([a, b, e], [a, e, d]);
    }
    return rows[0];
  });
  // The rest from a point inside.
  const hub = points.push(mean(ring.map((n) => points[n]))) - 1;
  ring.forEach((a, n) => triangles.push([hub, a, ring[(n + 1) % ring.length]]));
  return { points, triangles };
}

/** The corners of the table that are not up a cusp, as model vectors: vertices and waists. */
function feet(t: Triangle, corners: Corner[]): Vec[] {
  return corners.flatMap((c) => {
    if (c.kind === 'cusp') return [];
    if (c.kind === 'point') return [c.v];
    return [c.i, c.j].map((i) => cross(waist(c), t.covectors[i]));
  });
}

/**
 * How far apart the walls of a cusp are where its layers begin, above the centre and the other
 * corners, and where the table is cut.
 */
function cuspEnds(t: Triangle, corners: Corner[], c: Corner, energy: number): [number, number] {
  const apart = (x: Vec) => (dot(t.covectors[c.i], x) + dot(t.covectors[c.j], x)) / norm(x);
  const low = 0.6 * Math.min(...[[1, 0, 0], ...feet(t, corners)].map(apart));
  return [low, Math.min(low / 1.5, Math.PI / Math.sqrt(energy) / CUSP_DECAY)];
}

/** The length of a timelike vector, with the sign that makes it point to the future. */
const norm = (x: Vec) => Math.sign(x[0]) * Math.sqrt(x[0] * x[0] - x[1] * x[1] - x[2] * x[2]);

/**
 * Area of the table, by Gauss and Bonnet: a waist adds a corner and two right angles in place of
 * one, which leaves the area as it would be for a cusp.
 */
function areaOf(t: Triangle): number {
  if (t.geometry === 'euclidean') {
    const [a, b, c] = t.vertices.map(project);
    return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  }
  return Math.abs(Math.PI - t.m.reduce((s, m) => s + (m ? Math.PI / m : 0), 0));
}

/**
 * The energy of level n by Weyl's law, N(E) = (A E − L √E) / 4π for area A and perimeter L, the
 * walls of a cusp counting up to where they are a third of π/√E apart (which fits what is found).
 */
function weyl(t: Triangle, corners: Corner[], n: number): number {
  const area = areaOf(t);
  let energy = (4 * Math.PI * n) / area;
  for (let step = 0; step < 12; step++) {
    const ring = corners.flatMap((c) => {
      if (c.kind === 'point') return [project(c.v)];
      const [from, to] = [(c.k + 1) % 3, (c.k + 2) % 3];
      const cut = Math.PI / Math.sqrt(energy) / 3;
      return [from, to].map((i) =>
        project(c.kind === 'waist' ? cross(waist(c), t.covectors[i]) : onCuspWall(t, c, i, cut)),
      );
    });
    const rim = ring.reduce(
      (s, p, a) => s + geodesicDistance(p, ring[(a + 1) % ring.length], CURVATURE[t.geometry]),
      0,
    );
    energy = ((rim + Math.sqrt(rim * rim + 16 * Math.PI * n * area)) / (2 * area)) ** 2;
  }
  return energy;
}

/** The answer in the terms of the contract: frequencies, the patches and the samples. */
function describe(
  t: Triangle,
  corners: Corner[],
  mesh: Mesh,
  nodes: Int32Array,
  energies: Float64Array,
  waves: Float64Array[],
  energy: number,
): Drum {
  const k = CURVATURE[t.geometry];
  const levels = waves.length;
  // The waves at a point of triangle e, from their values at its nodes, all waves at a node together.
  const byNode = new Float64Array(levels * waves[0].length);
  waves.forEach((wave, n) => wave.forEach((y, node) => (byNode[levels * node + n] = y)));
  const there = new Float64Array(levels);
  const evaluate = (e: number, value: number[]): Float64Array => {
    there.fill(0);
    for (let l = 0; l < LOCAL; l++) {
      const node = nodes[e * LOCAL + l];
      if (node < 0) continue;
      const [x, from] = [value[l], levels * node];
      for (let n = 0; n < levels; n++) there[n] += x * byNode[from + n];
    }
    return there;
  };

  // Samples: a Gauss rule on every triangle.
  const rule = quadrature(SAMPLING).map((r) => ({ ...r, ...shapes(r.b) }));
  const M = rule.length * mesh.triangles.length;
  const points = new Float64Array(3 * M);
  const weights = new Float64Array(M);
  const values = new Float32Array(levels * M);
  mesh.triangles.forEach((tri, e) => {
    const [a, b, c] = tri.map((v) => mesh.points[v]);
    const flat = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    rule.forEach((r, i) => {
      const at = e * rule.length + i;
      const x = pointIn(mesh, e, r.b);
      points.set(lift(x, k), 3 * at);
      weights[at] = r.weight * flat * density(x, k);
      evaluate(e, r.value).forEach((y, n) => (values[n * M + at] = y));
    });
  });
  // The sign of a wave is a convention: positive on balance, or where it is largest.
  const signs = waves.map((_, n) => {
    const row = values.subarray(n * M, (n + 1) * M);
    let [sum, most] = [0, 0];
    row.forEach((y, a) => {
      sum += y * weights[a];
      if (Math.abs(y) > Math.abs(most) * 1.001) most = y;
    });
    return Math.sign(Math.abs(sum) > 1e-4 ? sum : most) || 1;
  });
  for (let n = 0; n < levels; n++) {
    if (signs[n] < 0) for (let a = n * M; a < (n + 1) * M; a++) values[a] = -values[a];
  }

  // The patches: where each texel lies, and there the waves.
  const D = inverse(t.covectors); // columns: the vectors dual to the covectors
  const patches = patchesOf(t, corners, energy);
  const [W, H] = SIZE;
  const layers = Math.ceil(levels / 4);
  const texels = W * H * patches.length;
  const data = new Uint16Array(4 * layers * texels);
  const locator = new Locator(mesh);
  patches.forEach((p, n) => {
    const c = corners[p.vertex];
    for (let row = 0; row < H; row++) {
      // Along v and back, row by row, so that each texel is near the one before.
      for (let step = 0; step < W; step++) {
        const col = row % 2 ? W - 1 - step : step;
        const [u, su] = fold((col - MARGIN) / (W - 1 - 2 * MARGIN));
        const [v, sv] = fold((row - MARGIN) / (H - 1 - 2 * MARGIN));
        if (v === 0 || u === 0 || u === 1 || v === 1) continue;
        const q = across(p, u, v);
        const x = [0, 1, 2].map((a) => u * D[a][c.i] + (1 - u) * D[a][c.j] + q * D[a][c.k]);
        const { triangle, b } = locator.find(project(x));
        // Beyond the waist or the end of another vertex, where the picture takes its own patch.
        if (Math.min(...b) < -1e-9) continue;
        const at = 4 * ((n * H + row) * W + col);
        evaluate(triangle, shapes(b).value).forEach((y, l) => {
          data[4 * texels * (l >> 2) + at + (l & 3)] = toHalf(y * su * sv * signs[l]);
        });
      }
    }
  });
  const shift = -k / 4; // ω² = E + k/4
  return {
    geometry: t.geometry,
    energies,
    frequencies: energies.map((e) => Math.sqrt(Math.max(0, e - shift))),
    area: areaOf(t),
    centre: Float64Array.from(
      corners.some((c) => c.kind === 'waist') ? lift(middleOf(t, corners, energy), k) : [1, 0, 0],
    ),
    patches,
    size: SIZE,
    waves: data,
    points,
    weights,
    values,
    waists: Float64Array.from(corners.flatMap((c) => (c.kind === 'waist' ? waist(c) : []))),
  };
}

/** A coordinate beyond [0, 1] mirrored back into it, and the sign an odd wave takes on the way. */
function fold(x: number): [number, number] {
  return x < 0 ? [-x, -1] : x > 1 ? [2 - x, -1] : [x, 1];
}

/** q at (u, v) of a patch. */
function across(p: DrumPatch, u: number, v: number): number {
  if (p.meets) return (p.middle * v) / (1 - v);
  const end = p.end[0] + u * (p.end[1] - p.end[0]);
  return p.middle * Math.expm1(v * Math.log1p(end / p.middle));
}

/** The mean of the corners of the table, cut below its cusps. */
function middleOf(t: Triangle, corners: Corner[], energy: number): Point {
  return mean(
    corners
      .flatMap((c) =>
        c.kind === 'cusp'
          ? [c.i, c.j].map((i) => onCuspWall(t, c, i, cuspEnds(t, corners, c, energy)[0]))
          : feet(t, [c]),
      )
      .map(project),
  );
}

/** One patch per ideal vertex and per waist; without any, one from the sharpest vertex. */
function patchesOf(t: Triangle, corners: Corner[], energy: number): DrumPatch[] {
  const open = corners.filter((c) => c.kind !== 'point');
  const sharpest = corners.reduce((a, b) => (t.m[b.k] > t.m[a.k] ? b : a));
  const centre = [1, ...middleOf(t, corners, energy)];
  return (open.length ? open : [sharpest]).map((c) => {
    const [ci, cj, ck] = [c.i, c.j, c.k].map((w) => dot(t.covectors[w], centre));
    const patch = { vertex: c.k as 0 | 1 | 2, meets: c.kind === 'point', middle: ck / (ci + cj) };
    if (c.kind === 'point') return { ...patch, end: [0, 0] };
    // The end is a geodesic, so q is linear in u along it: from its points on the two walls.
    const q = [c.j, c.i].map((other) => {
      const wall = other === c.j ? c.i : c.j; // u = 0 on wall i, where only c_j counts
      const x =
        c.kind === 'waist'
          ? cross(waist(c), t.covectors[wall])
          : onCuspWall(t, c, wall, cuspEnds(t, corners, c, energy)[1]);
      return dot(t.covectors[c.k], x) / dot(t.covectors[other], x);
    });
    return { ...patch, end: [q[0], q[1]] };
  });
}

const float = new Float32Array(1);
const bits = new Uint32Array(float.buffer);

/** The bits of the nearest half float (values too small for one become 0). */
function toHalf(x: number): number {
  float[0] = x;
  const b = bits[0];
  const sign = (b >>> 16) & 0x8000;
  const e = ((b >>> 23) & 0xff) - 112;
  if (e <= 0) return sign;
  return e >= 31 ? sign | 0x7bff : sign | ((e << 10) + (((b & 0x7fffff) + 0x1000) >>> 13));
}
