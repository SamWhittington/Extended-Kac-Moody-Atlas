import type { Geode, GeodeVertex, Geometry } from '../api';
import { inverse, symmetricEigen } from '../linalg/eigen';
import { apply, form, transvection, type Mat, type Vec } from '../../math/forms';
import { quadrature } from './elements';
import { cosineMatrix, coxeterM, type RootGram } from './gram';
import { complement, groupOrder } from './honeycomb';

const TOL = 1e-9;
const CURVATURE = { hyperbolic: -1, euclidean: 0, spherical: 1 } as const;
/** About how many chambers, or columns of them, the largest ball of Euclidean space holds. */
const CHAMBERS = 1700;
const COLUMNS = 200;
/** Points a side for the volume, and directions for the shares of the cells. */
const DEGREE = 24;
const DIRECTIONS = 3000;

/**
 * The chamber of a group of 4 roots, or of 3, with a point e_0 = (1, 0, 0, 0) inside: covectors
 * that are positive there and the vectors that reflect. S(distance) from a wall is its covector.
 */
export interface Chamber {
  geometry: Geometry;
  eta: Vec;
  covectors: Vec[];
  vectors: Vec[];
  along: Vec | null;
  /** For each vertex of the chamber the covector that tells how near it is: see `cells`. */
  towards: Vec[];
}

/**
 * The geode of a group. Take a point P of the chamber, equally far from its walls if there is one,
 * and all its images. Their convex cells are the omnitruncated honeycomb, with an edge from P at
 * right angles to each wall. A face of it that holds the edges to walls i and j therefore spans the
 * plane through P and the normals n_i and n_j, and it separates the cells about the other two
 * vertices, k and l. The weights ω_k, with ⟨ω_k, n_j⟩ = δ_kj, vanish on the normals of the other
 * walls, so that this plane is
 *
 *   ⟨ω_k, x⟩ / ⟨ω_k, P⟩ = ⟨ω_l, x⟩ / ⟨ω_l, P⟩,
 *
 * and x lies in the cell about the vertex with the greatest quotient (on the hyperboloid, where
 * these products are negative, with the least).
 */
export function geode(g: RootGram): Geode {
  const size = g.gram.length;
  const nodes = Array.from({ length: size }, (_, i) => i);
  const m = nodes.map((i) => nodes.map((j) => (i === j ? 1 : coxeterM(g, i, j))));
  const K = cosineMatrix(g);
  const chamber = realise(K);
  const vertices = nodes.map((k) =>
    vertexOf(
      K,
      m,
      nodes.filter((i) => i !== k),
    ),
  );
  const bounded = size === 4 && vertices.every((v) => v.place !== 'beyond');
  const parts = bounded ? tetrahedron(chamber) : rays(chamber);
  const volume = bounded ? parts.reduce((s, { size }) => s + size, 0) : null;
  return {
    geometry: chamber.geometry,
    covectors: Float64Array.from(chamber.covectors.flat()),
    vectors: Float64Array.from(chamber.vectors.flat()),
    orbits: g.orbits,
    along: chamber.along,
    cells: Float64Array.from(chamber.towards.flat()),
    vertices,
    ...shares(chamber, parts),
    volume,
    extent: extentOf(chamber, volume),
    home: homeOf(chamber, vertices),
  };
}

/** The walls and the vertex covectors in model coordinates, for each kind of space. */
export function realise(K: Mat): Chamber {
  const { values, vectors } = symmetricEigen(K);
  if (Math.abs(values[0]) < TOL) return euclidean(K);
  const eta = values.map(Math.sign);
  const normals = placeAt(
    eta,
    K.map((_, i) => values.map((v, k) => vectors[k][i] * Math.sqrt(Math.abs(v)))),
    centreWeights(K, vectors[0]),
  );
  // ⟨ω_k, ·⟩ = Σ_j (K⁻¹)_kj ⟨n_j, ·⟩, over its value at P; negated on the hyperboloid.
  const weights = inverse(K);
  const toward = (covectors: Vec[], P: Vec) =>
    weights.map((row) => {
      const c = covectors[0].map((_, a) => row.reduce((s, w, j) => s + w * covectors[j][a], 0));
      return c.map((x) => (x * eta[0]) / dot(c, P));
    });
  const lowered = normals.map((n) => n.map((x, a) => eta[a] * x));
  if (K.length === 4)
    return {
      geometry: eta[0] < 0 ? 'hyperbolic' : 'spherical',
      eta,
      covectors: lowered,
      vectors: normals,
      along: null,
      towards: toward(lowered, [1, 0, 0, 0]),
    };
  if (eta[0] < 0) {
    const covectors = lowered.map((c) => [...c, 0]);
    return {
      geometry: 'hyperbolic',
      eta: [...eta, 1],
      covectors,
      vectors: normals.map((n) => [...n, 0]),
      along: [0, 0, 0, 1],
      towards: toward(covectors, [1, 0, 0, 0]),
    };
  }
  // A finite group of rank 3 acts on space with all its mirrors through the origin, and P may be
  // any point of the ray that is equally far from the walls: the z axis.
  const rows = normals.map(([z, x, y]) => [0, x, y, z]);
  return {
    geometry: 'euclidean',
    eta: [0, 1, 1, 1],
    covectors: rows,
    vectors: rows,
    along: [1, 0, 0, 0],
    towards: toward(rows, [0, 0, 0, 1]),
  };
}

/**
 * P as a combination of the normals. Its distances from the walls are equal if every weight then
 * sees it from the same side. Otherwise, in a chamber of infinite volume, they make the lowest
 * eigenvector of K, for which that always holds (Perron and Frobenius).
 */
export function centreWeights(K: Mat, lowest: Vec): Vec {
  const equal = inverse(K).map((row) => row.reduce((s, x) => s + x, 0));
  if (equal.every((x) => x > TOL) || equal.every((x) => x < -TOL)) return equal;
  return lowest.map((x) => -Math.abs(x));
}

/** The normals moved so that the point Σ weights_i n_i, made a unit vector, is e_0. */
function placeAt(eta: Vec, normals: Vec[], weights: Vec): Vec[] {
  const sum = eta.map((_, a) => normals.reduce((s, n, i) => s + weights[i] * n[a], 0));
  const size = Math.sqrt(Math.abs(form(eta, sum, sum)));
  // Of the two sheets of the hyperboloid, that of future vectors.
  const flip = eta[0] < 0 && sum[0] < 0 ? -1 : 1;
  const turned = (v: Vec) => v.map((x, a) => (a ? x : flip * x));
  const e0 = eta.map((_, a) => (a ? 0 : 1));
  const move = transvection(eta, turned(sum.map((x) => x / size)), e0);
  return normals.map((n) => apply(move, turned(n)));
}

/** Unit normals n_i with n_i · n_j = K_ij and the origin at distance 1 from every wall. */
function euclidean(K: Mat): Chamber {
  const { values, vectors } = symmetricEigen(K);
  const n = K.length;
  const normals = K.map((_, i) =>
    [1, 2, 3].map((k) => (k < n ? vectors[k][i] * Math.sqrt(Math.max(values[k], 0)) : 0)),
  );
  const nodes = K.map((_, i) => i);
  const across = n - 1;
  // The vertex v_k is at distance 0 from the walls j ≠ k: n_j · v_k = −1. The plane through the
  // origin at right angles to the edge from v_k to v_l is v_k · x = v_l · x.
  const corners = nodes.map((k) => {
    const others = nodes.filter((j) => j !== k).map((j) => normals[j].slice(0, across));
    const v = apply(
      inverse(others),
      others.map(() => -1),
    );
    return [0, ...v, ...Array<number>(3 - across).fill(0)];
  });
  return {
    geometry: 'euclidean',
    eta: [0, 1, 1, 1],
    covectors: normals.map((v) => [1, ...v]),
    vectors: normals.map((v) => [0, ...v]),
    along: n === 3 ? [0, 0, 0, 1] : null,
    towards: corners,
  };
}

const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0);

/** The vertex where the walls `at` meet: their Gram determinant tells where it lies. */
export function vertexOf(K: Mat, m: number[][], at: number[]): GeodeVertex {
  const least = symmetricEigen(at.map((i) => at.map((j) => K[i][j]))).values[0];
  const order = groupOrder(m, at);
  return {
    place: least > TOL ? 'finite' : least > -TOL ? 'ideal' : 'beyond',
    order: Number.isFinite(order) ? order : null,
  };
}

/**
 * The integral of the volume along a ray from e_0 to the point at T = S(r)/C(r): in the
 * coordinates X = x/x_0 the volume has density (1 + κ|X|²)⁻².
 */
function radial(kappa: number, T: number): number {
  if (kappa === 0) return T ** 3 / 3;
  if (kappa > 0) return (Math.atan(T) - T / (1 + T * T)) / 2;
  return (T / ((1 - T) * (1 + T)) - Math.atanh(T)) / 2;
}

/** A thin cone of the chamber with its tip at P = e_0: a point at the other end, and its volume. */
interface Part {
  end: Vec;
  size: number;
}

/**
 * A tetrahedron around e_0 in thin cones over its faces. Towards a vertex at infinity they grow
 * without bound, but no faster than the squares collapsed to a corner there shrink.
 */
function tetrahedron({ geometry, covectors }: Chamber): Part[] {
  const kappa = CURVATURE[geometry];
  const corners = inverse(covectors);
  // Column k of the inverse is on every wall but the k-th.
  const vertex = [0, 1, 2, 3].map((k) => [1, 2, 3].map((a) => corners[a][k] / corners[0][k]));
  const mix = (points: Vec[], b: number[]) =>
    [0, 1, 2].map((a) => points.reduce((s, p, i) => s + b[i] * p[a], 0));
  const rule = quadrature(DEGREE);
  const parts: Part[] = [];
  for (let k = 0; k < 4; k++) {
    const face = [0, 1, 2, 3].filter((i) => i !== k).map((i) => vertex[i]);
    const middle = mix(face, [1 / 3, 1 / 3, 1 / 3]);
    for (let i = 0; i < 6; i++) {
      const at = face[i % 3];
      const side = mix([at, face[(i + (i < 3 ? 1 : 2)) % 3]], [0.5, 0.5]);
      // Six times the volume of the cone on this piece: the height of e_0 over it, twice its area.
      const cone = Math.abs(determinant([at, side, middle]));
      for (const { b, weight } of rule) {
        // Squared distances from the corner smooth out what is left of the logarithm there.
        const s = 1 - b[0];
        const x = mix([at, side, middle], [1 - s * s, s * b[1], s * b[2]]);
        const T = Math.hypot(...x);
        const size = (2 * s * s * weight * cone * radial(kappa, T)) / (2 * T ** 3);
        parts.push({ end: [1, ...x], size });
      }
    }
  }
  return parts;
}

const determinant = ([a, b, c]: Vec[]) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) -
  a[1] * (b[0] * c[2] - b[2] * c[0]) +
  a[2] * (b[0] * c[1] - b[1] * c[0]);

/** As far as this in a chamber without end (T = S/C), its parts are weighed. */
const HORIZON = { hyperbolic: 0.995, euclidean: 30, spherical: Infinity };

/** The same of a chamber without end, or of three walls, by rays in all directions. */
function rays(chamber: Chamber): Part[] {
  const { geometry, covectors } = chamber;
  const cone = chamber.along?.[0] === 1;
  const start = cone ? [1, 0, 0, 1] : [1, 0, 0, 0];
  const parts: Part[] = [];
  for (let i = 0; i < DIRECTIONS; i++) {
    const z = 1 - (2 * i + 1) / DIRECTIONS;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - z * z);
    const way = [0, r * Math.cos(angle), r * Math.sin(angle), z];
    // A cone has no size: its parts are weighed by their angle at the tip.
    if (cone && covectors.some((c) => dot(c, way) < 0)) continue;
    const reach = covectors.map((c) => {
      const slope = dot(c, way);
      return slope < 0 ? -dot(c, start) / slope : Infinity;
    });
    const T = cone ? 1 : Math.min(...reach, HORIZON[geometry]);
    const end = cone ? way : start.map((x, a) => x + T * way[a]);
    parts.push({ end, size: radial(cone ? 0 : CURVATURE[geometry], T) });
  }
  return parts;
}

/**
 * The shares of the cells, and of what is nearest to each wall. Both are cones with their tip at P
 * too, as the planes between them pass through it: a thin one keeps to one of them.
 */
function shares(
  { covectors, towards }: Chamber,
  parts: Part[],
): Pick<Geode, 'cellShares' | 'wallShares'> {
  const cellShares = covectors.map(() => 0);
  const wallShares = covectors.map(() => 0);
  for (const { end, size } of parts) {
    cellShares[greatest(towards.map((c) => dot(c, end)))] += size;
    wallShares[greatest(covectors.map((c) => -dot(c, end)))] += size;
  }
  const normalised = (x: number[]) => {
    const sum = x.reduce((s, y) => s + y, 0);
    return x.map((y) => y / sum);
  };
  return { cellShares: normalised(cellShares), wallShares: normalised(wallShares) };
}

const greatest = (x: number[]) => x.indexOf(Math.max(...x));

/** A ball of Euclidean space with room for a certain number of chambers, or of columns. */
function extentOf({ geometry, along: axis, covectors }: Chamber, volume: number | null): number {
  if (geometry !== 'euclidean' || axis?.[0] === 1) return 1;
  if (volume !== null) return Math.cbrt((3 * CHAMBERS * volume) / (4 * Math.PI));
  const [a, b, c] = [0, 1, 2].map((k) => {
    const [i, j] = [(k + 1) % 3, (k + 2) % 3].map((x) => covectors[x]);
    const det = i[1] * j[2] - i[2] * j[1];
    return [(i[2] - j[2]) / det, (j[1] - i[1]) / det];
  });
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  return Math.sqrt((COLUMNS * area) / Math.PI);
}

/**
 * The picture begins at the vertex of the chamber with the most symmetry, or at P where no vertex
 * is finite. Its directions are at right angles to mirrors as far as may be, so that cuts along
 * them are symmetrical; an axis that the group leaves alone points up.
 */
function homeOf(chamber: Chamber, vertices: GeodeVertex[]): number[] {
  const { eta, covectors, vectors, geometry } = chamber;
  const orders = vertices.map((v) => (v.place === 'finite' ? v.order! : 0));
  const k = greatest(orders);
  let at: Vec = [1, 0, 0, 0];
  if (orders[k] > 0 && chamber.along?.[0] !== 1) at = vertexPoint(chamber, k);
  const through = covectors.flatMap((c, i) => (Math.abs(dot(c, at)) < 1e-7 ? [i] : []));
  const normals = through.map((i) => vectors[i]);
  for (const n of normals) {
    for (const i of through) {
      const s = 2 * dot(covectors[i], n);
      const image = n.map((x, a) => x - s * vectors[i][a]);
      const same = (o: Vec) => Math.abs(Math.abs(form(space(eta), o, image)) - 1) < 1e-7;
      if (!normals.some(same)) normals.push(image);
    }
  }
  const axis = chamber.along?.[3] ? [chamber.along] : [];
  const first = orthogonalSet(space(eta), axis, normals);
  const flat = geometry === 'euclidean';
  const rest = complement(space(eta), [...(flat ? [[1, 0, 0, 0]] : [at]), ...first]);
  const [up, right, forward] = [...first, ...rest];
  return [at, right, up, forward].flat();
}

/** The form on directions: in Euclidean space, where the first coordinate is 1, x_0 counts too. */
const space = (eta: Vec): Vec => (eta[0] === 0 ? [1, 1, 1, 1] : eta);

/** As many of the unit vectors as are at right angles to each other and to those of `first`. */
function orthogonalSet(eta: Vec, first: Vec[], from: Vec[]): Vec[] {
  let best = first;
  const extend = (chosen: Vec[], start: number) => {
    if (chosen.length > best.length) best = chosen;
    for (let i = start; i < from.length && best.length < 3; i++)
      if (chosen.every((c) => Math.abs(form(eta, c, from[i])) < 1e-7))
        extend([...chosen, from[i]], i + 1);
  };
  extend(first, 0);
  return best;
}

/** The vertex opposite wall k as a point of the space. */
export function vertexPoint({ geometry, eta, covectors, along: axis }: Chamber, k: number): Vec {
  const corners = inverse(axis ? [...covectors, axis] : covectors);
  const v = corners.map((row) => row[k]);
  if (geometry === 'euclidean') return v.map((x) => x / v[0]);
  const size = Math.sqrt(Math.abs(form(eta, v, v))) * Math.sign(v[0]);
  return v.map((x) => x / size);
}
