import type { Cells, Progress, RootLayout, RootQuery, RootScene } from '../api';
import { rank2Cells } from './cells';
import type { Algebra } from '../algebra/algebra';
import { stressLayout } from '../layout/stress';
import { positiveRoots, type RootSet } from './enumerate';
import { prune, withNegatives } from './graph';
import { coxeterMatrix, coxeterOrder } from '../algebra/coxeter';
import { coxeterEdges, lengthWeights, nearestEdges } from './edges';
import { coxeterOrbits, MAX_STEPS, MIN_STEPS, type OrbitSet } from './orbits';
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
  // Nearest edges of an extended algebra in its Coxeter plane: whole orbits of w, as a finite
  // root system is made of, where they can be drawn.
  const orbits =
    nearest && q.orbits && q.layout === 'coxeter' && (alg.spec.ext ?? 0) > 0
      ? orbitsWithEdges(alg, q)
      : null;
  let [set, found]: [RootSet, number] = orbits
    ? [orbits.set, orbits.set.count]
    : rootSet(
        alg,
        q,
        nearest ? Math.min(NEAREST_BUDGET, ROOT_BUDGET[q.layout]) : ROOT_BUDGET[q.layout],
      );
  let edges = orbits ? orbits.edges : circles ? new Uint32Array() : edgeList(alg, set, q);
  // Nearest edges grow as the square of the roots: keep the share of the roots whose edges fit.
  while (
    nearest &&
    !orbits &&
    !finite &&
    edges.length / 2 > NEAREST_EDGES &&
    set.depthReached > 0
  ) {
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
    fit(positions, finite || circles || orbits ? 1 : 0.95, false);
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
    // Orbits that close up into polygons are drawn like those of a finite type.
    edgeWeights:
      nearest && !finite && q.layout === 'coxeter' && !orbits?.set.period
        ? lengthWeights(positions, edges)
        : new Float32Array(),
    rings: circles ? radii(positions) : new Float32Array(),
    depthReached: set.depthReached,
    truncated: set.truncated,
    steps: orbits?.set.steps ?? 0,
    orbitDepth: orbits?.set.seedDepth ?? 0,
    birth: orbits ? births(orbits.set) : new Float32Array(),
    cells: q.cells
      ? rank2Cells(set.count, set.edges, set.edgeGen, alg.size, (i, j) =>
          coxeterM(alg.cartan, i, j),
        )
      : NO_CELLS,
  };
}

/**
 * The orbits under w with their nearest edges; null where the orbits cannot be drawn.
 *
 * The simple roots settle how many steps of each orbit, fewer while their edges are over budget.
 * The orbits of the roots within the depth asked for are added to those, the depth held back
 * while the edges of all are over budget.
 */
function orbitsWithEdges(alg: Algebra, q: RootQuery): { set: OrbitSet; edges: Uint32Array } | null {
  const draw = (maxSteps: number, depth: number) => {
    const set = coxeterOrbits(alg, q.plane, q.signed, { maxSteps, depth });
    return set && { set, edges: wholeLaps(set, nearestEdges(set.coords, set.count, alg.gram)) };
  };
  const within = (edges: Uint32Array) => edges.length / 2 <= NEAREST_EDGES;
  const asked = Math.max(0, Math.floor(q.orbitDepth ?? 0));
  for (let max = MAX_STEPS; ;) {
    const simple = draw(max, 0);
    if (!simple) return null;
    if (!within(simple.edges) && simple.set.steps > MIN_STEPS) {
      max = simple.set.steps - 1;
      continue;
    }
    for (let depth = asked; depth > 0;) {
      const deeper = draw(max, depth)!;
      const reached = deeper.set.seedDepth;
      if (reached > 0 && within(deeper.edges))
        return { set: { ...deeper.set, truncated: reached < asked }, edges: deeper.edges };
      depth = reached - 1;
    }
    return { set: { ...simple.set, truncated: asked > 0 }, edges: simple.edges };
  }
}

/** A seed's orbit starts this long after the seed, and has run its stretch by this long after. */
const [ORBIT_FROM, ORBIT_TO] = [0.25, 0.85];

/**
 * RootScene.birth: the seeds of each reflection depth, then their orbits outwards from them. A
 * simple root on the orbit of another is there from the start all the same.
 */
function births(set: OrbitSet): Float32Array {
  const furthest = Math.max(
    1,
    set.step.reduce((m, k) => Math.max(m, Math.abs(k)), 0),
  );
  return Float32Array.from(set.step, (k, v) =>
    k === 0 || set.depth[v] === 0
      ? set.level[v]
      : set.level[v] + ORBIT_FROM + ((ORBIT_TO - ORBIT_FROM) * (Math.abs(k) - 1)) / furthest,
  );
}

/**
 * Where the orbits close up after m steps, the edges that go all the way round.
 *
 * Whether w^a β and w^b γ are a nearest pair depends on b − a alone, as w preserves the form: the
 * pairs with the same strands and difference are the images of one another under w, and over a
 * lap they form a figure with the m-fold symmetry of the points. A stretch ends, though, and the
 * pairs that reach across more than it has to spare make only part of a lap: a few stray chords.
 * Those are left out.
 */
function wholeLaps(set: OrbitSet, edges: Uint32Array): Uint32Array {
  if (!set.period) return edges;
  const key = (e: number) => {
    let [u, v] = [edges[e], edges[e + 1]];
    if (set.strand[u] > set.strand[v]) [u, v] = [v, u];
    const by = set.step[v] - set.step[u];
    return `${set.strand[u]} ${set.strand[v]} ${set.strand[u] === set.strand[v] ? Math.abs(by) : by}`;
  };
  const members = new Map<string, number>();
  for (let e = 0; e < edges.length; e += 2) members.set(key(e), (members.get(key(e)) ?? 0) + 1);
  const kept: number[] = [];
  for (let e = 0; e < edges.length; e += 2)
    if (members.get(key(e))! >= set.period) kept.push(edges[e], edges[e + 1]);
  return Uint32Array.from(kept);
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
