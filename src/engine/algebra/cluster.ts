import type { ClusterFan, FanQuery } from '../api';
import { realiseTriangle } from '../geometry/disk';
import type { RootGram } from '../geometry/gram';

/** The chamber's walls are, on average, this far from its centre (tangent of the angle). */
const CHAMBER = Math.SQRT1_2;
/** Entries beyond this are not followed: they must stay exact, and their cones are too thin to see. */
const MAX_ENTRY = 2 ** 30;
/** Cones smaller than this (steradians) are left out: far below a pixel at any zoom. */
const MIN_AREA = 1e-9;
/** Directions tried when looking for what the cones leave uncovered. */
const SAMPLES = 1200;
/** The cones by which the seam of an affine fan is found. */
const SEAM = 400;
/** A finite fan is seen from this far beside its chamber (radians). */
const ASIDE = 0.8;

/** A seed: 3 × 3 matrices by rows, a cluster variable for each column of G and D. */
interface Seed {
  /** Exchange matrix. */
  b: number[];
  /** g-vectors and denominators, as columns. */
  g: number[];
  d: number[];
  /** c-vectors, as columns: sign-coherent, and the wall normals up to lengths. */
  c: number[];
  area: number;
}

/**
 * The g-vector fan, by mutation in exact integers (Fomin and Zelevinsky, Cluster algebras IV). The
 * largest cones are crossed first, so that a budget is spent where it can be seen.
 */
export function clusterFan(g: RootGram, q: FanQuery): ClusterFan {
  const coxeter = coxeterOrder(g, q.orientation);
  if (!coxeter) throw new RangeError('the orientation has a directed cycle');
  const { weights, boundary } = weightSpace(g);
  const norms = g.gram.map((row, i) => row[i]);
  const one = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  const seeds: Seed[] = [];
  const index = new Map<string, number>();
  const neighbours: number[] = [];
  const queue = new Heap();
  /** The number of the cone, a new one if need be; −1 if it is too small. */
  const add = (s: Omit<Seed, 'area'>): number => {
    const key = clusterKey(s.g);
    const known = index.get(key);
    if (known !== undefined) return known;
    const area = solidAngle(columns(weights, s.g));
    if (area < MIN_AREA) return -1;
    index.set(key, seeds.length);
    seeds.push({ ...s, area });
    neighbours.push(-1, -1, -1);
    queue.push(area, seeds.length - 1);
    return seeds.length - 1;
  };
  add({ b: exchangeMatrix(g, q.orientation), g: one, c: one, d: one.map((x) => -x + 0) });
  while (queue.size && seeds.length < q.maxCones) {
    const at = queue.pop();
    for (let k = 0; k < 3; k++) {
      if (neighbours[3 * at + k] >= 0) continue;
      const next = mutate(seeds[at], k);
      if (!next) continue;
      const to = add(next);
      if (to < 0) continue;
      neighbours[3 * at + k] = to;
      // The new cone has the old wall opposite the ray that changed, in whatever place.
      neighbours[3 * to + place(seeds[to].g, next.g, k)] = at;
    }
  }

  const count = seeds.length;
  const rays = new Float32Array(9 * count);
  const walls = new Float32Array(9 * count);
  const gVectors = new Int32Array(9 * count);
  const denominators = new Int32Array(9 * count);
  const exchange = new Int32Array(9 * count);
  // A weight x is Σ_i ⟨x, α_i^∨⟩ ω_i: the functionals ⟨·, α_i^∨⟩ are the rows of the inverse.
  const coroots = inverse(weights);
  seeds.forEach((s, v) => {
    const r = columns(weights, s.g);
    for (let k = 0; k < 3; k++) {
      // By the duality of G and C the wall opposite ray k is Σ_i c_ik (α_i, α_i) α_i^∨.
      const n = [0, 1, 2].map((x) =>
        [0, 1, 2].reduce((t, i) => t + s.c[3 * i + k] * norms[i] * coroots[i][x], 0),
      );
      const length = Math.hypot(...n);
      for (let x = 0; x < 3; x++) {
        rays[9 * v + 3 * k + x] = r[k][x];
        walls[9 * v + 3 * k + x] = n[x] / length;
        gVectors[9 * v + 3 * k + x] = s.g[3 * x + k];
        denominators[9 * v + 3 * k + x] = s.d[3 * x + k];
        exchange[9 * v + 3 * k + x] = s.b[3 * k + x];
      }
    }
  });
  const steps = distances(neighbours, count);
  const type = boundary === null ? 'finite' : boundary === 0 ? 'affine' : 'indefinite';
  return {
    count,
    rays,
    walls,
    gVectors,
    denominators,
    exchange,
    neighbours: Int32Array.from(neighbours),
    steps,
    complete: !neighbours.includes(-1),
    focus: Float64Array.from(focus(rays, walls, steps, type)),
    boundary,
    coxeter,
  };
}

/** The pairs of nodes, in the order of the bits of FanQuery.orientation. */
export const PAIRS = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const;

/** b_ij = ±|a_ij|, positive where the arrow runs from i to j. */
function exchangeMatrix({ gram }: RootGram, orientation: number): number[] {
  const b = Array<number>(9).fill(0);
  PAIRS.forEach(([i, j], bit) => {
    const sign = (orientation >> bit) & 1 ? -1 : 1;
    b[3 * i + j] = sign * Math.abs((2 * gram[i][j]) / gram[i][i]) + 0;
    b[3 * j + i] = -sign * Math.abs((2 * gram[i][j]) / gram[j][j]) + 0;
  });
  return b;
}

/** Sources first; null for a directed cycle. */
function coxeterOrder({ gram }: RootGram, orientation: number): number[] | null {
  const arrows = PAIRS.flatMap(([i, j], bit) =>
    gram[i][j] === 0 ? [] : [(orientation >> bit) & 1 ? [j, i] : [i, j]],
  );
  const order: number[] = [];
  while (order.length < 3) {
    const next = [0, 1, 2].find(
      (v) => !order.includes(v) && !arrows.some(([a, b]) => b === v && !order.includes(a)),
    );
    if (next === undefined) return null;
    order.push(next);
  }
  return order;
}

/**
 * Mutation of a seed at k. With ε the sign of the c-vector c_k:
 *   g_k → −g_k + Σ_i [−ε b_ik]₊ g_i,   c_j → c_j + [ε b_kj]₊ c_k,   c_k → −c_k,
 *   d_k → −d_k + max(Σ_i [b_ik]₊ d_i, Σ_i [−b_ik]₊ d_i).
 */
function mutate({ b, g, c, d }: Seed, k: number): Omit<Seed, 'area'> | null {
  const sign = Math.sign(c[k] + c[3 + k] + c[6 + k]);
  const next = { b: [...b], g: [...g], c: [...c], d: [...d] };
  for (let x = 0; x < 3; x++) {
    let weight = -g[3 * x + k];
    let [up, down] = [0, 0];
    for (let i = 0; i < 3; i++) {
      weight += Math.max(-sign * b[3 * i + k], 0) * g[3 * x + i];
      up += Math.max(b[3 * i + k], 0) * d[3 * x + i];
      down += Math.max(-b[3 * i + k], 0) * d[3 * x + i];
    }
    if (Math.abs(weight) > MAX_ENTRY) return null;
    next.g[3 * x + k] = weight + 0;
    next.d[3 * x + k] = Math.max(up, down) - d[3 * x + k] + 0;
    for (let j = 0; j < 3; j++)
      next.c[3 * x + j] =
        j === k
          ? -c[3 * x + k] + 0
          : c[3 * x + j] + Math.max(sign * b[3 * k + j], 0) * c[3 * x + k];
  }
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      next.b[3 * i + j] =
        i === k || j === k
          ? -b[3 * i + j] + 0
          : b[3 * i + j] +
            (Math.abs(b[3 * i + k]) * b[3 * k + j] + b[3 * i + k] * Math.abs(b[3 * k + j])) / 2;
  return next;
}

/** The cluster, whatever the order of its variables. */
function clusterKey(g: number[]): string {
  return [0, 1, 2]
    .map((k) => `${g[k]},${g[3 + k]},${g[6 + k]}`)
    .sort()
    .join(';');
}

/** The place in the cone `known` of the ray in place k of `g`, a cone with the same rays. */
function place(known: number[], g: number[], k: number): number {
  return [0, 1, 2].find((j) => [0, 3, 6].every((x) => known[x + j] === g[x + k]))!;
}

/**
 * The fundamental weights ω_i (⟨ω_i, α_j^∨⟩ = δ_ij) as columns: the rays of the chamber in the
 * coordinates of the DiskScene, with x0 rescaled.
 */
function weightSpace(g: RootGram): { weights: number[][]; boundary: number | null } {
  const { covectors, geometry } = realiseTriangle(g);
  const slope = covectors.reduce((s, c) => s + c[0] / Math.hypot(c[1], c[2]), 0) / 3;
  const scale = slope / CHAMBER;
  const coroots = covectors.map((c, i) =>
    [c[0] / scale, c[1], c[2]].map((x) => (2 * x) / Math.sqrt(g.gram[i][i])),
  );
  return {
    weights: inverse(coroots),
    boundary: geometry === 'spherical' ? null : geometry === 'euclidean' ? 0 : scale * scale,
  };
}

/** The unit vectors along the columns of the product W G. */
function columns(w: number[][], g: number[]): number[][] {
  return [0, 1, 2].map((k) => {
    const v = w.map((row) => row[0] * g[k] + row[1] * g[3 + k] + row[2] * g[6 + k]);
    const n = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / n, v[1] / n, v[2] / n];
  });
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The area of a spherical triangle (van Oosterom and Strackee). */
function solidAngle([a, b, c]: number[][]): number {
  const volume = Math.abs(
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]),
  );
  return 2 * Math.atan2(volume, 1 + dot(a, b) + dot(b, c) + dot(c, a));
}

function inverse(m: number[][]): number[][] {
  const minor = (r: number, c: number) => {
    const [r1, r2] = [0, 1, 2].filter((i) => i !== r);
    const [c1, c2] = [0, 1, 2].filter((i) => i !== c);
    return m[r1][c1] * m[r2][c2] - m[r1][c2] * m[r2][c1];
  };
  const det = m[0][0] * minor(0, 0) - m[0][1] * minor(0, 1) + m[0][2] * minor(0, 2);
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => ((i + j) % 2 ? -1 : 1) * (minor(j, i) / det)));
}

/** Mutations from cone 0, breadth first over the cones found. */
function distances(neighbours: number[], count: number): Uint16Array {
  const steps = new Uint16Array(count).fill(0xffff);
  const queue = [0];
  steps[0] = 0;
  for (let k = 0; k < queue.length; k++)
    for (let j = 0; j < 3; j++) {
      const v = neighbours[3 * queue[k] + j];
      if (v < 0 || steps[v] !== 0xffff) continue;
      steps[v] = steps[queue[k]] + 1;
      queue.push(v);
    }
  return steps;
}

/**
 * The middle of the directions in no cone, from an even sample. An affine fan misses only a seam:
 * there the middle of the cones furthest from the first, which crowd towards it. A finite one is
 * looked at from beside its chamber.
 */
function focus(rays: Float32Array, walls: Float32Array, steps: Uint16Array, type: Type): number[] {
  const count = steps.length;
  const centre = (v: number) =>
    unit([0, 1, 2].map((x) => rays[9 * v + x] + rays[9 * v + 3 + x] + rays[9 * v + 6 + x]));
  if (type === 'affine') {
    const last = Array.from(steps.keys())
      .sort((a, b) => steps[b] - steps[a])
      .slice(0, SEAM);
    return unit(last.map(centre).reduce((s, c) => s.map((x, i) => x + c[i])));
  }
  if (type === 'indefinite') {
    let sum = [0, 0, 0];
    for (let s = 0; s < SAMPLES; s++) {
      const z = 1 - (2 * s + 1) / SAMPLES;
      const r = Math.sqrt(1 - z * z);
      const turn = Math.PI * (3 - Math.sqrt(5)) * s;
      const x = [r * Math.cos(turn), r * Math.sin(turn), z];
      let covered = false;
      for (let v = 0; v < count && !covered; v++)
        covered = [0, 3, 6].every(
          (k) =>
            walls[9 * v + k] * x[0] + walls[9 * v + k + 1] * x[1] + walls[9 * v + k + 2] * x[2] >=
            0,
        );
      if (!covered) sum = sum.map((t, i) => t + x[i]);
    }
    if (Math.hypot(...sum) > 1e-6) return unit(sum);
  }
  const middle = centre(0);
  const along = rays[0] * middle[0] + rays[1] * middle[1] + rays[2] * middle[2];
  const side = unit([0, 1, 2].map((x) => rays[x] - along * middle[x]));
  return side.map((x, i) => Math.sin(ASIDE) * x + Math.cos(ASIDE) * middle[i]);
}

type Type = 'finite' | 'affine' | 'indefinite';

const unit = (v: number[]): number[] => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};

/** Indices by decreasing priority. */
class Heap {
  private readonly items: [number, number][] = [];

  get size(): number {
    return this.items.length;
  }

  push(priority: number, index: number): void {
    const h = this.items;
    let i = h.push([priority, index]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (h[up][0] >= h[i][0]) break;
      [h[up], h[i]] = [h[i], h[up]];
      i = up;
    }
  }

  pop(): number {
    const h = this.items;
    const top = h[0][1];
    const last = h.pop()!;
    if (h.length) {
      h[0] = last;
      for (let i = 0; ;) {
        let largest = i;
        for (const child of [2 * i + 1, 2 * i + 2])
          if (child < h.length && h[child][0] > h[largest][0]) largest = child;
        if (largest === i) break;
        [h[largest], h[i]] = [h[i], h[largest]];
        i = largest;
      }
    }
    return top;
  }
}
