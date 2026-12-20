import type { Cells, Progress, RootLayout, RootQuery, RootScene } from '../api';
import { rank2Cells } from './cells';
import type { Algebra } from '../algebra/algebra';
import { stressLayout } from '../layout/stress';
import { positiveRoots, type RootSet } from './enumerate';
import { prune, withNegatives } from './graph';
import { coxeterMatrix, coxeterOrder } from '../algebra/coxeter';
import { coxeterEdges, nearestEdges } from './edges';
import {
  affineProjection3d,
  coxeterProjection,
  finiteProjection3d,
  type Projection,
} from './projection';

/** Positive roots kept per layout; the depth is reduced to stay within it. */
const ROOT_BUDGET: Record<RootLayout, number> = {
  coxeter: 100_000,
  coxeter3d: 100_000,
  affine3d: 50_000,
  force2d: 4_000,
  force: 4_000,
};

/** Positive roots kept for 'nearest' edges, which compare every pair of roots. */
const NEAREST_BUDGET = 3_000;
/** Nearest edges kept beyond finite type: more only burn the picture to white. */
const NEAREST_EDGES = 60_000;

export function rootScene(alg: Algebra, q: RootQuery, progress?: Progress): RootScene {
  const finite = alg.spec.ext === null;
  // In the Coxeter plane of an infinite type, w rotates each orbit about its own circle by an
  // angle that is not a rational multiple of π: draw the circles, not the chords between them.
  const circles = q.layout === 'coxeter' && q.edges === 'coxeter' && !finite;
  const nearest = q.edges === 'nearest';
  let [set, found] = rootSet(
    alg,
    q,
    nearest ? Math.min(NEAREST_BUDGET, ROOT_BUDGET[q.layout]) : ROOT_BUDGET[q.layout],
  );
  let edges = circles ? new Uint32Array() : edgeList(alg, set, q);
  // Nearest edges grow as the square of the roots: keep the share of the roots whose edges fit.
  while (nearest && !finite && edges.length / 2 > NEAREST_EDGES && set.depthReached > 0) {
    [set, found] = rootSet(
      alg,
      q,
      Math.floor(found * Math.sqrt(NEAREST_EDGES / (edges.length / 2))),
    );
    edges = edgeList(alg, set, q);
  }

  let positions: Float32Array;
  if (q.layout === 'force' || q.layout === 'force2d') {
    positions = stressLayout(set.count, set.edges, q.layout === 'force2d', progress);
    fit(positions, 1, true);
  } else {
    positions = project(set, projection(alg, q));
    // Every circle in view; otherwise the outermost few roots may leave it.
    fit(positions, finite || circles ? 1 : 0.95, false);
    // Stretched to a tall stack, then fitted again to fill the view.
    if (q.layout === 'affine3d') {
      stretchHeight(positions, 1.2);
      fit(positions, 1, false);
    }
  }

  const edgeGen =
    q.edges === 'reflections' ? set.edgeGen : new Uint8Array(edges.length / 2).fill(255);

  return {
    size: set.size,
    count: set.count,
    dims:
      q.layout === 'coxeter' ||
      q.layout === 'force2d' ||
      (q.layout === 'coxeter3d' && alg.size <= 2)
        ? 2
        : 3,
    positions,
    coords: set.coords,
    depth: set.depth,
    orbit: set.orbit,
    edges,
    edgeGen,
    rings: circles ? radii(positions) : new Float32Array(),
    depthReached: set.depthReached,
    truncated: set.truncated,
    cells: q.cells
      ? rank2Cells(set.count, set.edges, set.edgeGen, alg.size, (i, j) =>
          coxeterM(alg.cartan, i, j),
        )
      : NO_CELLS,
  };
}

/** The positive roots within budget, pruned and signed as asked, and how many were found. */
function rootSet(alg: Algebra, q: RootQuery, maxRoots: number): [RootSet, number] {
  const finite = alg.spec.ext === null;
  let set = positiveRoots(alg.cartan, alg.orbits, { depth: finite ? Infinity : q.depth, maxRoots });
  const found = set.count;
  if (q.prune && !finite) set = prune(set);
  if (q.signed) set = withNegatives(set);
  return [set, found];
}

/** The distinct distances of the points from the origin, merged within float precision. */
function radii(X: Float32Array): Float32Array {
  const r = Float64Array.from({ length: X.length / 3 }, (_, i) =>
    Math.hypot(X[3 * i], X[3 * i + 1]),
  )
    .filter((x) => x > 1e-6)
    .sort();
  return Float32Array.from(r.filter((x, i) => i === 0 || x - r[i - 1] > 1e-5 * x));
}

function edgeList(alg: Algebra, set: RootSet, q: RootQuery): Uint32Array {
  switch (q.edges) {
    case 'reflections':
      return set.edges;
    case 'nearest':
      return nearestEdges(set.coords, set.count, alg.gram);
    case 'coxeter':
      return coxeterEdges(set, coxeterMatrix(alg.cartan, coxeterOrder(alg.cartan).order));
    case 'none':
      return new Uint32Array();
  }
}

const NO_CELLS: Cells = {
  offsets: new Uint32Array([0]),
  vertices: new Uint32Array(),
  m: new Uint8Array(),
};

/** m_ij from the product a_ij a_ji ∈ {0, 1, 2, 3}; 0 (∞) otherwise. */
function coxeterM(cartan: number[][], i: number, j: number): number {
  return [2, 3, 4, 6][cartan[i][j] * cartan[j][i]] ?? 0;
}

function projection(alg: Algebra, q: RootQuery): Projection {
  switch (q.layout) {
    case 'coxeter':
      return [...coxeterProjection(alg, q.plane), Array<number>(alg.size).fill(0)];
    case 'coxeter3d':
      return finiteProjection3d(alg);
    case 'affine3d':
      return affineProjection3d(alg, 1);
    case 'force':
    case 'force2d':
      throw new Error('not a projection');
  }
}

function project(set: RootSet, P: Projection): Float32Array {
  const N = set.size;
  const out = new Float32Array(set.count * 3);
  for (let v = 0; v < set.count; v++) {
    for (let a = 0; a < 3; a++) {
      let s = 0;
      for (let i = 0; i < N; i++) s += P[a][i] * set.coords[v * N + i];
      out[3 * v + a] = s;
    }
  }
  return out;
}

/**
 * Scale so that the given quantile of the distances from the origin is 1 (Lorentzian
 * projections have a few far outliers); optionally centre first.
 */
function fit(X: Float32Array, quantile: number, centre: boolean): void {
  const n = X.length / 3;
  if (centre) {
    for (let a = 0; a < 3; a++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += X[3 * i + a];
      for (let i = 0; i < n; i++) X[3 * i + a] -= s / n;
    }
  }
  const r = Float64Array.from({ length: n }, (_, i) =>
    Math.hypot(X[3 * i], X[3 * i + 1], X[3 * i + 2]),
  ).sort();
  const s = r[Math.min(n - 1, Math.floor(quantile * (n - 1)))] || 1;
  for (let k = 0; k < X.length; k++) X[k] /= s;
}

/** Affine towers: make the height (y) of the stack `ratio` times its radius (x, z). */
function stretchHeight(X: Float32Array, ratio: number): void {
  let [radius, height] = [0, 0];
  for (let i = 0; i < X.length; i += 3) {
    radius = Math.max(radius, Math.hypot(X[i], X[i + 2]));
    height = Math.max(height, Math.abs(X[i + 1]));
  }
  const s = height ? (ratio * radius) / height : 1;
  for (let i = 1; i < X.length; i += 3) X[i] *= s;
}
