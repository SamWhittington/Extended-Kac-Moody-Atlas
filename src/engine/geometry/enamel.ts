import type { Enamel, LimitSet, PanelPart } from '../api';
import { coxeterOrder } from '../algebra/coxeter';
import { inverse, symmetricEigen } from '../linalg/eigen';
import { apply, form, identity, mul, transvection, type Mat, type Vec } from '../../math/forms';
import { centreWeights, realise, vertexOf, vertexPoint } from './geode';
import { cosineMatrix, coxeterM, type RootGram } from './gram';
import { complement, groupOrder } from './honeycomb';
import { screwMotion } from './screw';

const TOL = 1e-9;
const ETA = [-1, 1, 1, 1];
/** The null vector that an affine group fixes: the north pole of the sphere. */
const POLE = [1, 0, 0, 1];
/** Inradius of the chamber of an affine group, in the plane whose unit disc is the southern half. */
const AFFINE_INRADIUS = 0.4;
/** The middle of the chamber of a finite group is this far from the centre of the ball. */
const FINITE_DEPTH = 0.9;
/** Points of the sphere at which a panel is measured. */
const SAMPLES = 6000;

/** Mirrors as unit spacelike vectors, a middle of the chamber, and a place for the picture. */
interface Mirrors {
  normals: Vec[];
  centre: Vec;
  at: Vec;
  /** The direction at `at` that the picture turns to the eye. */
  axis: Vec;
  /** With fewer than four mirrors: a vector that spans, with the centre, the line through a panel. */
  middle: Vec;
}

/**
 * The group of the reflections in some roots, on the sphere at infinity. Its Gram matrix is
 * realised by vectors of the space with form −x0² + x1² + x2² + x3²: for a finite group in the
 * directions of space, where it turns the sphere; for an affine one with multiples of a null vector
 * N added to vectors of a plane, so that it moves the plane which the sphere is without N; and for a
 * Lorentzian one of three roots at right angles to the last direction.
 */
export function enamel(g: RootGram): Enamel {
  const K = cosineMatrix(g);
  const nodes = K.map((_, i) => i);
  const m = nodes.map((i) => nodes.map((j) => (i === j ? 1 : coxeterM(g, i, j))));
  const least = symmetricEigen(K).values[0];
  const finite = least > TOL;
  const mirrors = finite ? round(K, m) : least > -TOL ? flat(K) : curved(K, m);
  const { normals, centre, middle } = mirrors;
  const covectors = normals.map(lowered);
  return {
    limit: limitSet(K, least, m),
    count: normals.length,
    walls: Float64Array.from(completed(covectors).flat()),
    vectors: Float64Array.from(normals.flat()),
    centre,
    ...panel(normals, centre),
    home: frameAt(mirrors).flat(),
    order: finite ? groupOrder(m, nodes) : null,
    longest: finite ? wordLength(normals, covectors, centre) : null,
    parts: K.length === 4 ? discs(K, m, normals) : [{ disc: null, round: about(centre, middle) }],
    dive: least < -TOL ? dive(g, normals) : null,
  };
}

function limitSet(K: Mat, least: number, m: number[][]): LimitSet {
  if (least > TOL) return 'empty';
  if (least > -TOL) return 'point';
  if (K.length === 4) return 'fractal';
  const apart = K.some((row, i) => row.some((x, j) => i !== j && m[i][j] === 0 && x < -1 - TOL));
  return apart ? 'dust' : 'circle';
}

/** Whether wall i of a triangle meets the other two, perhaps at infinity. */
const meets = (K: Mat, walls: number[], i: number) =>
  walls.every((j) => i === j || K[i][j] > -1 - TOL);

/** The covectors across the line through a point of the space in the plane of another vector. */
function about(point: Vec, other: Vec): PanelPart['round'] {
  // The line leaves the point in the part of the vector at right angles to it.
  const s = form(ETA, point, other);
  const way = other.map((x, a) => x + s * point[a]);
  const [e, f] = complement(ETA, [point, way]);
  return [lowered(e), lowered(f)];
}

const lowered = (v: Vec): Vec => v.map((x, a) => ETA[a] * x);

/**
 * The discs of the sphere that belong to a chamber of four mirrors. Where three of the mirrors
 * meet beyond infinity they are all at right angles to a plane, that of the weight ω_k. It cuts off
 * a disc of the sphere, on which their triangles are seen as they are in the plane, about the
 * line at right angles to it through the middle of the triangle.
 */
function discs(K: Mat, m: number[][], normals: Vec[]): PanelPart[] {
  const weights = inverse(K);
  return K.flatMap((_, k) => {
    const walls = K.map((_, i) => i).filter((i) => i !== k);
    if (vertexOf(K, m, walls).place !== 'beyond') return [];
    const sum = (weight: Vec, of: Vec[]) =>
      [0, 1, 2, 3].map((a) => of.reduce((s, n, i) => s + weight[i] * n[a], 0));
    const omega = sum(weights[k], normals);
    const size = Math.sqrt(weights[k][k]);
    const triangle = walls.map((i) => walls.map((j) => K[i][j]));
    const own = centreWeights(triangle, symmetricEigen(triangle).vectors[0]);
    const middle = sum(
      own,
      walls.map((i) => normals[i]),
    );
    const scale = Math.sqrt(-form(ETA, middle, middle));
    return [
      {
        disc: {
          walls,
          inside: lowered(omega.map((x) => x / size)),
          tiled: walls.every((i) => meets(K, walls, i)),
        },
        round: about(
          middle.map((x) => x / scale),
          omega,
        ),
      },
    ];
  });
}

/** A finite group of at most three mirrors, all through the centre of the ball. */
function round(K: Mat, m: number[][]): Mirrors {
  const { values, vectors } = symmetricEigen(K);
  const normals = K.map((_, i) => [
    0,
    ...[0, 1, 2].map((k) => (k < K.length ? vectors[k][i] * Math.sqrt(values[k]) : 0)),
  ]);
  const weights = inverse(K).map((row) => row.reduce((s, x) => s + x, 0));
  const sum = [0, 1, 2, 3].map((a) => normals.reduce((s, n, i) => s + weights[i] * n[a], 0));
  const size = Math.hypot(...sum);
  const [c, s] = [Math.cosh(FINITE_DEPTH), Math.sinh(FINITE_DEPTH) / size];
  const at = [1, 0, 0, 0];
  const centre = sum.map((x, a) => (a ? s * x : c));
  return { normals, centre, at, axis: turning(normals, at, m), middle: at };
}

/** An affine group of two or three mirrors: lines of the plane, and the circles they make. */
function flat(K: Mat): Mirrors {
  const { values, vectors } = symmetricEigen(K);
  const r = AFFINE_INRADIUS;
  const normals = K.map((_, i) => {
    const [x, y] = [1, 2].map((k) =>
      k < K.length ? vectors[k][i] * Math.sqrt(Math.max(values[k], 0)) : 0,
    );
    return [-r, x, y, -r];
  });
  // The point of hyperbolic space above the origin of the plane, at the height r.
  const centre = [(1 + r * r) / (2 * r), 0, 0, (r * r - 1) / (2 * r)];
  return { normals, centre, at: [1, 0, 0, 0], axis: [0, ...POLE.slice(1)], middle: POLE };
}

/** A Lorentzian group: seen from the vertex of its chamber with the most symmetry. */
function curved(K: Mat, m: number[][]): Mirrors {
  const chamber = realise(K);
  const nodes = K.map((_, i) => i);
  const orders = nodes.map((k) => {
    const { place, order } = vertexOf(
      K,
      m,
      nodes.filter((i) => i !== k),
    );
    return place === 'finite' ? order! : 0;
  });
  const centre = [1, 0, 0, 0];
  const best = orders.indexOf(Math.max(...orders));
  const at = orders[best] ? vertexPoint(chamber, best) : centre;
  const normals = chamber.vectors;
  const axis = chamber.along ?? turning(normals, at, m);
  return { normals, centre, at, axis, middle: axis };
}

/** The axis at a point about which mirrors through it turn space with the highest order. */
function turning(normals: Vec[], at: Vec, m: number[][]): Vec {
  const through = normals.flatMap((n, i) => (Math.abs(form(ETA, n, at)) < 1e-7 ? [i] : []));
  if (through.length === 1) return normals[through[0]];
  let pair: number[] = [];
  let most = 0;
  for (const i of through)
    for (const j of through)
      if (i < j && m[i][j] > most) {
        most = m[i][j];
        pair = [i, j];
      }
  if (!pair.length) return complement(ETA, [at])[0];
  const [axis] = complement(ETA, [at, ...pair.map((i) => normals[i])]);
  // Of its two ends the one that the chamber looks at.
  const third = through.find((i) => !pair.includes(i));
  const side = third === undefined ? 1 : form(ETA, normals[third], axis);
  return axis.map((x) => (side < 0 ? -x : x));
}

/** The point, two directions across the axis (the first at right angles to a mirror), and the axis. */
function frameAt({ normals, at, axis }: Mirrors): Vec[] {
  const across = normals.find(
    (n) => Math.abs(form(ETA, n, at)) < 1e-7 && Math.abs(form(ETA, n, axis)) < 1e-7,
  );
  const known = across ? [axis, across] : [axis];
  const [x, y] = [...(across ? [across] : []), ...complement(ETA, [at, ...known])];
  return [at, x, y, axis];
}

/** The covectors with unit ones added, each as independent of those before as possible. */
function completed(covectors: Vec[]): Vec[] {
  const rows = [...covectors];
  while (rows.length < 4) {
    const basis = orthonormal(rows);
    const rest = identity(4).map((e) =>
      Math.hypot(...basis.reduce((x, b) => x.map((v, a) => v - dot(b, e) * b[a]), e)),
    );
    rows.push(identity(4)[rest.indexOf(Math.max(...rest))]);
  }
  return rows;
}

/** Gram and Schmidt, for the ordinary product. */
function orthonormal(rows: Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const row of rows) {
    const v = out.reduce((x, b) => x.map((c, a) => c - dot(b, row) * b[a]), row);
    const size = Math.hypot(...v);
    out.push(v.map((x) => x / size));
  }
  return out;
}

const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0);

/**
 * The panel seen from its middle: the angular radius of the largest disc in it, and the greatest
 * value of its dome (Σ q_i⁻²)^{−1/2}, where q_i(x) = −⟨n_i, x⟩ / ⟨centre, x⟩.
 */
function panel(normals: Vec[], centre: Vec): { inradius: number; crown: number } {
  const move = transvection(ETA, centre, [1, 0, 0, 0]);
  // Seen from there the circle of n is that of the directions at the angle acos(n_0/|n_s|) to n_s.
  const circles = normals.map((n) => {
    const [t, ...axis] = apply(move, n);
    const size = Math.hypot(...axis);
    return { t, axis, size, angle: Math.acos(Math.max(-1, Math.min(1, t / size))) };
  });
  let [inradius, crown] = [0, 0];
  for (let i = 0; i < SAMPLES; i++) {
    const z = 1 - (2 * i + 1) / SAMPLES;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - z * z);
    const u = [r * Math.cos(angle), r * Math.sin(angle), z];
    const q = circles.map((c) => dot(c.axis, u) - c.t);
    if (Math.min(...q) <= 0) continue;
    const near = circles.map((c) => c.angle - Math.acos(Math.min(1, dot(c.axis, u) / c.size)));
    inradius = Math.max(inradius, Math.min(...near));
    crown = Math.max(crown, q.reduce((s, x) => s + x ** -2, 0) ** -0.5);
  }
  return { inradius, crown };
}

/** The number of reflections that take the point opposite the middle of the chamber to it. */
function wordLength(normals: Vec[], covectors: Vec[], centre: Vec): number {
  let x = centre.map((c, a) => (a ? -c : c));
  for (let n = 0; ; n++) {
    const sides = covectors.map((c) => dot(c, x));
    const i = sides.findIndex((s) => s < -TOL);
    if (i < 0) return n;
    x = x.map((v, a) => v - 2 * sides[i] * normals[i][a]);
  }
}

/** The Coxeter element, or its square where it turns the sphere inside out. */
function dive(g: RootGram, normals: Vec[]): Enamel['dive'] {
  const { order } = coxeterOrder(g.gram.map((row, i) => row.map((x) => (2 * x) / g.gram[i][i])));
  const mirror = (n: Vec): Mat =>
    identity(4).map((row, a) => row.map((x, b) => x - 2 * n[a] * ETA[b] * n[b]));
  const w = order.reduce((product, i) => mul(product, mirror(normals[i])), identity(4));
  return screwMotion('hyperbolic', normals.length % 2 ? mul(w, w) : w);
}
