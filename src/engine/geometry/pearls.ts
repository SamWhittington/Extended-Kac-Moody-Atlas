import type { OrbitPacking, PackingShell, Pearls, Subgroup } from '../api';
import type { Algebra } from '../algebra/algebra';
import { determinant as exactDeterminant } from '../linalg/exact';
import { inverse, symmetricEigen } from '../linalg/eigen';
import { form, identity, type Vec } from '../../math/forms';
import { cartanOf, cosineMatrix, coxeterM, rootGram, type RootGram } from './gram';
import { complement } from './honeycomb';
import { horosphereSection, tetrahedronVolume } from './cuspVolume';
import { orbits, pad, weightsOf } from './packing';
import { findSubgroups } from './subgroups';

const TOL = 1e-9;
const ETA = [-1, 1, 1, 1];
/** About how many pearls are listed. */
const MANY = 26_000;
/** The multiples of δ whose horoballs are shown, one within the other. */
const MULTIPLES = [1, 3];
/** Where a cusp is looked at from: −⟨n, x⟩ there, above 1 outside its horoball; and for a single one. */
const AWAY = 1.12;
const NEAR = 0.42;

/**
 * The groups with cusps: of rank 4 among the roots of a Lorentzian algebra, or of rank 3 when it has
 * only three simple roots; and the affine Weyl groups of three roots, or two, of an affine algebra.
 */
export function cuspGroups(alg: Algebra): Subgroup[] {
  if (alg.spec.ext === null) return [];
  if (alg.spec.ext === 0) {
    if (alg.size > 2) return findSubgroups(alg, 3).filter((g) => g.geometry === 'euclidean');
    const roots = alg.cartan.map((_, i) => alg.cartan.map((_, j) => Number(i === j)));
    const { cartan, orbits: kinds } = alg;
    const coxeter = [
      [1, 0],
      [0, 1],
    ];
    const line = { geometry: 'euclidean', volume: null, standard: true, sheet: null } as const;
    return [{ roots, coxeter, cartan, orbits: kinds, ...line }];
  }
  // Deleting the node of a cusp leaves a degenerate Gram matrix.
  return findSubgroups(alg, alg.size === 3 ? 3 : 4).filter((g) => {
    const { gram } = rootGram(alg, g.roots);
    const without = (k: number) =>
      gram.filter((_, i) => i !== k).map((row) => row.filter((_, j) => j !== k));
    return g.geometry === 'hyperbolic' && gram.some((_, k) => exactDeterminant(without(k)) === 0n);
  });
}

/** The horoballs at the cusps of a reflection group with three or four mirrors, or of one affine. */
export function pearls(g: RootGram): Pearls {
  const values = symmetricEigen(cosineMatrix(g)).values;
  return values[0] < -TOL ? packing(g) : single(g);
}

function packing(g: RootGram): Pearls {
  const n = g.gram.length;
  const at = weightsOf(g);
  const { eta, normals } = at;
  const K = cosineMatrix(g);
  // The weights dual to the unit normals. ω_i and its image ω_i − 2n_i, the nearest one to it, have
  // the product −2: these horoballs touch.
  const lengths = g.gram.map((row, i) => Math.sqrt(row[i]));
  const weights = at.weights.map((w, i) => w.map((x) => x / lengths[i]));
  const norms = weights.map((w) => form(eta, w, w));
  const cusps = weights.flatMap((_, i) => (Math.abs(norms[i]) < TOL ? [i] : []));
  if (!cusps.length) throw new RangeError('the group has no cusps');
  const sizes = scales(cusps.map((i) => cusps.map((j) => -form(eta, weights[i], weights[j]))));
  const seeds = cusps.map((k, a) => ({ node: k, scale: sizes[a] / lengths[k] }));
  const { list, labels } = orbits(g, at, seeds, MANY);
  for (let b = 0; b < list.count; b++) list.balls[5 * b + 4] = -1;

  const four = (v: Vec) => pad(v).slice(0, 4);
  const walls = normals.map(four);
  const shells = cusps.map((k, a) => {
    const pearl = four(weights[k]).map((x) => sizes[a] * x);
    const through = walls.flatMap((_, i) => (i === k ? [] : [i]));
    return shellAt(k, pearl, walls, corner(g, through));
  });
  const finite = norms.every((q) => q < TOL);
  const kinds = cusps.map((k, a) => ({
    node: k,
    m: tiling(g, k),
    translations: translations(
      four(weights[k]).map((x) => sizes[a] * x),
      walls.filter((_, i) => i !== k),
    ),
  }));
  let [volume, density]: (number | null)[] = [null, null];
  if (finite && n === 4) {
    volume = tetrahedronVolume(K, cusps[0]);
    // Above a piece of area A of the horosphere at height h there is the volume A/2h².
    const filled = cusps.map((k, a) => horosphereSection(K, k) / (2 * sizes[a] ** 2));
    density = filled.reduce((s, x) => s + x, 0) / volume;
  } else if (finite) {
    volume = Math.PI * (1 - angles(g));
    // A segment of length L of a horocycle bounds the area L.
    const filled = cusps.map((k, a) => segment(K, k) / sizes[a]);
    density = filled.reduce((s, x) => s + x, 0) / volume;
  }
  return {
    kind: n === 4 ? 'packing' : 'necklace',
    orbit: { ...list, shells },
    nulls: nullRoots(g, labels, list.node),
    cusps: kinds,
    volume,
    density,
  };
}

/**
 * How much the orbits of the cusps are scaled so that horoballs touch and none overlap. All swell
 * alike; those that meet stop, and the others go on. least[i][j] = −⟨ω_i, ω_j⟩, the least of the
 * products between the two orbits, must come to 2 at least.
 */
export function scales(least: number[][]): number[] {
  const n = least.length;
  // In logarithms: h_i ≥ 0, and h_i + h_j ≥ gap_ij.
  const gap = least.map((row, i) => row.map((x, j) => (i === j ? 0 : Math.log(2 / x))));
  const done = Array<number | null>(n).fill(null);
  while (done.includes(null)) {
    const free = done.flatMap((h, i) => (h === null ? [i] : []));
    const limit = (i: number) =>
      Math.max(0, ...gap[i].map((d, j) => (i === j ? 0 : done[j] === null ? d / 2 : d - done[j]!)));
    const h = Math.max(...free.map(limit));
    for (const i of free.filter((j) => limit(j) > h - TOL)) done[i] = h;
  }
  return done.map((h) => Math.exp(h!));
}

/** Elements of the group of a cusp among which its shortest translations are looked for. */
const TRIED = 500;

/**
 * A basis of the translations among the products of the reflections in mirrors through the cusp of
 * n: the shortest two that are independent, or the shortest where all are along a line.
 */
function translations(n: Vec, walls: Vec[]): Pearls['cusps'][number]['translations'] {
  // Coordinates of the horosphere: e with ⟨e, n⟩ = 0, orthonormal, and p null with ⟨p, n⟩ = −1.
  const p = [n[0], ...n.slice(1).map((x) => -x)].map((x) => x / (2 * n[0] * n[0]));
  const flat = complement(ETA, [n.map((x, i) => x + p[i]), n.map((x, i) => x - p[i])]);
  const reflect = (w: Vec, x: Vec) => {
    const s = 2 * form(ETA, w, x);
    return x.map((v, i) => v - s * w[i]);
  };
  // An element is known by the images of p and of the two directions.
  const start = [p, ...flat];
  const key = (m: Vec[]) => m.map((v) => v.map((x) => Math.round(1e5 * x) + 0).join()).join(';');
  const seen = new Set([key(start)]);
  const group = [start];
  const found: Vec[] = [];
  for (const m of group) {
    const turned = flat.some((e, i) => Math.abs(form(ETA, e, m[i + 1]) - 1) > 1e-6);
    // The image of p is p − a + …n, for a in the plane of the two directions.
    const a = flat.map((e) => -form(ETA, e, m[0]));
    if (!turned && Math.hypot(...a) > 1e-6) found.push(a);
    for (const w of walls) {
      const next = m.map((x) => reflect(w, x));
      if (group.length >= TRIED || seen.has(key(next))) continue;
      seen.add(key(next));
      group.push(next);
    }
  }
  found.sort((x, y) => Math.hypot(...x) - Math.hypot(...y));
  const [first] = found;
  const cross = (x: Vec, y: Vec) => x[0] * y[1] - x[1] * y[0];
  const second = found.find((x) => Math.abs(cross(first, x)) > 1e-6);
  const place = (x: Vec) => flat[0].map((v, i) => x[0] * v + x[1] * flat[1][i]);
  if (!second) {
    const square = first[0] ** 2 + first[1] ** 2;
    return [{ a: place(first), b: place(first.map((x) => x / square)) }];
  }
  const area = cross(first, second);
  return [
    { a: place(first), b: place([second[1] / area, -second[0] / area]) },
    { a: place(second), b: place([-first[1] / area, first[0] / area]) },
  ];
}

/** The angles of the triangle that three mirrors through a cusp cut from its horosphere. */
function tiling(g: RootGram, k: number): number[] {
  const through = g.gram.flatMap((_, i) => (i === k ? [] : [i]));
  return through
    .flatMap((i) => through.filter((j) => j > i).map((j) => coxeterM(g, i, j)))
    .sort((a, b) => (a || Infinity) - (b || Infinity));
}

/** Two of the mirrors through a cusp that meet at the least angle; one, for a necklace. */
function corner(g: RootGram, through: number[]): number[] {
  if (through.length < 3) return through.slice(0, 1);
  const pairs = through.flatMap((i) => through.filter((j) => j > i).map((j) => [i, j]));
  return pairs.reduce((a, b) => (coxeterM(g, b[0], b[1]) > coxeterM(g, a[0], a[1]) ? b : a));
}

/**
 * The picture in which a pearl touches the sphere at (0, 0, 1), and the line from there on which
 * the given mirrors through it meet runs through the centre: so they are its symmetries.
 */
function shellAt(
  node: number,
  pearl: Vec,
  walls: Vec[],
  through: number[],
  away = AWAY,
): PackingShell {
  const fixed = through.map((i) => walls[i]);
  // Another null vector p on those mirrors, from a vector there that is not orthogonal to the
  // pearl: that of the wall opposite to the cusp, or any if there is none …
  const across = walls.filter((_, i) => !through.includes(i));
  const w = [...across, ...identity(4)]
    .map((v) => project(v, fixed))
    .find((v) => Math.abs(form(ETA, v, pearl)) > 0.1)!;
  const wp = form(ETA, w, pearl);
  const q = form(ETA, w, w) / (2 * wp);
  const p = w.map((x, i) => (x - q * pearl[i]) / -wp);
  // … with ⟨p, n⟩ = −1; then a p + n/2a is a point of the line, and −⟨n, x⟩ = a there.
  const centre = p.map((x, i) => away * x + pearl[i] / (2 * away));
  const axis = pearl.map((x, i) => x / away - centre[i]);
  const [first] = fixed;
  const [second] = complement(ETA, [centre, axis, first]);
  const rows = [centre, first, second, axis].map((f, i) =>
    pad(f.map((x, k) => (i === 0 ? -1 : 1) * ETA[k] * x)),
  );
  rows.push([0, 0, 0, 0, 1]);
  const m = through.length === 2 ? Math.PI / Math.acos(-form(ETA, fixed[0], fixed[1])) : 1;
  return {
    node,
    ball: [...pearl, -1],
    frame: rows.flat(),
    symmetry: 2 * Math.round(m),
    fixing: through,
  };
}

/** The part of v orthogonal to others. */
function project(v: Vec, others: Vec[]): Vec {
  const gram = inverse(others.map((a) => others.map((b) => form(ETA, a, b))));
  const pairs = others.map((a) => form(ETA, a, v));
  return v.map((x, k) =>
    others.reduce((s, a, i) => s - gram[i].reduce((t, y, j) => t + y * pairs[j], 0) * a[k], x),
  );
}

/** Σ 1/m over the corners of a triangle with cusps. */
function angles(g: RootGram): number {
  let sum = 0;
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 3; j++) sum += coxeterM(g, i, j) ? 1 / coxeterM(g, i, j) : 0;
  return sum;
}

/** The length of the horocycle ω_k within a triangle: between two lines, at its touching height. */
function segment(K: number[][], k: number): number {
  const [i, j] = [0, 1, 2].filter((x) => x !== k);
  // The third side is the unit circle, which the lines at −K_ik and K_jk cut at those angles.
  return -K[i][k] - K[j][k];
}

/**
 * The null roots: that of a cusp is the δ of the affine diagram that is left without its node, over
 * the generators; that of an image has the labels of the image, times those of δ at the node.
 */
function nullRoots(g: RootGram, labels: Int32Array, node: Uint8Array): Int32Array {
  const n = g.gram.length;
  const cartan = cartanOf(g);
  const over = inverse(cartan);
  const depth = cuspDepths(cartan);
  const out = new Int32Array(labels.length);
  for (let b = 0; b < node.length; b++)
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (let j = 0; j < n; j++) x += over[i][j] * labels[n * b + j];
      out[n * b + i] = Math.round(depth[node[b]] * x);
    }
  return out;
}

/** For each node k the number, below 0, by which δ_k = Σ_{j≠k} m_j β_j is a multiple of ω_k; 0 for none. */
export const cuspDepths = (cartan: number[][]): number[] =>
  cartan.map((row, k) => kernel(cartan, k)?.reduce((s, m, j) => s + row[j] * m, 0) ?? 0);

/** The marks of the affine diagram without node k (all nodes, for −1): Σ_j a_ij m_j = 0. */
export function kernel(cartan: number[][], k: number): number[] | null {
  const nodes = cartan.flatMap((_, i) => (i === k ? [] : [i]));
  // No mark of an affine diagram with two or three nodes is above 4.
  const search = (m: number[]): number[] | null => {
    if (m.length === cartan.length) {
      const zero = nodes.every((i) => cartan[i].reduce((s, a, j) => s + a * m[j], 0) === 0);
      return zero && m.some((x) => x) ? m : null;
    }
    for (let x = 0; x <= (m.length === k ? 0 : 4); x++) {
      const found = search([...m, x]);
      if (found) return found;
    }
    return null;
  };
  return search([]);
}

/**
 * The horoballs of δ and 3δ for an affine Weyl group with two or three mirrors. In coordinates
 * where δ is n and the horosphere −⟨n, x⟩ = 1 is a plane with the metric of the root lattice, the mirror of
 * a root β = |β|(u − ρn), u a unit vector of the plane, is the line u · x = −ρ. The origin is taken
 * at the same distance ρ from all of them, and Σ m_i β_i = δ gives ρ Σ m_i |β_i| = 1.
 */
function single(g: RootGram): Pearls {
  const n = g.gram.length;
  const K = cosineMatrix(g);
  const { values, vectors } = symmetricEigen(K);
  const marks = kernel(cartanOf(g), -1);
  if (!marks || values.filter((v) => v > TOL).length !== n - 1)
    throw new RangeError('the group is not affine');
  // The longest of the roots has squared length 2.
  const longest = Math.max(...g.gram.map((row, i) => row[i]));
  const lengths = g.gram.map((row, i) => Math.sqrt((2 * row[i]) / longest));
  const rho = 1 / marks.reduce((s, m, i) => s + m * lengths[i], 0);
  const planar = values.flatMap((v, k) =>
    v > TOL ? [vectors[k].map((x) => x * Math.sqrt(v))] : [],
  );
  const h = Math.SQRT1_2;
  const delta = [h, 0, 0, h];
  const walls = K.map((_, i) =>
    delta.map((x, a) => (a === 1 || a === 2 ? (planar[a - 1]?.[i] ?? 0) : -rho * x)),
  );
  const count = MULTIPLES.length;
  const balls = new Float32Array(5 * count);
  const inverses = new Float32Array(25 * count);
  const nulls = new Int32Array(n * count);
  MULTIPLES.forEach((times, k) => {
    balls.set([...delta.map((x) => times * x), -1], 5 * k);
    for (let i = 0; i < 5; i++) inverses[25 * k + 6 * i] = 1;
    nulls.set(
      marks.map((m) => times * m),
      n * k,
    );
  });
  const all = K.map((_, i) => i);
  const orbit: OrbitPacking = {
    rank: n,
    count,
    balls,
    node: new Uint8Array(count).fill(NONE),
    length: new Uint16Array(count),
    inverse: inverses,
    reach: Infinity,
    mirrors: Float64Array.from(walls.flatMap((w) => pad(w))),
    shells: [shellAt(NONE, delta, walls, n === 3 ? corner(g, all) : [0], NEAR)],
  };
  const m = all.flatMap((i) => all.filter((j) => j > i).map((j) => coxeterM(g, i, j)));
  return {
    kind: 'single',
    orbit,
    nulls,
    cusps: [{ node: NONE, m: m.sort((a, b) => a - b), translations: translations(delta, walls) }],
    volume: null,
    density: null,
  };
}

/** In place of a node, for a pearl that every generator carries to itself. */
const NONE = 255;
