import type { ConeQuery, RootCone } from '../api';
import { realiseTriangle } from '../geometry/disk';
import type { RootGram } from '../geometry/gram';
import { multiplicities } from './multiplicity';

const MAX_HEIGHT = 72;

/** The orbit of roots that are not real. */
export const IMAGINARY = 255;

/**
 * The roots of the algebra of a rank-3 slice, in the coordinates of its DiskScene. The real roots
 * are roots of the whole algebra, being conjugates of the three. The rest are those of the algebra
 * with the slice's own Cartan matrix. When no difference of two of the three roots is a root this
 * is the subalgebra they generate (Feingold and Nicolai).
 */
export function rootCone(g: RootGram, den: number, q: ConeQuery): RootCone {
  const { geometry, covectors, vectors } = realiseTriangle(g);
  const found = multiplicities(g.gram, { maxHeight: MAX_HEIGHT, maxRoots: q.maxRoots });
  const count = found.mult.length;
  const lengths = g.gram.map((row, i) => Math.sqrt(row[i] / den));

  // The point of β_i. The time axis starts in the chamber, where β_i is positive: in Minkowski
  // space that makes its t negative, so −β is drawn, with the same mirror. In the Euclidean plane
  // only the finite part has a length, and t counts the height.
  const flip = geometry === 'spherical' ? 1 : -1;
  const basis = vectors.map((n, i) => [
    covectors[i][0] * lengths[i],
    flip * n[1] * lengths[i],
    flip * n[2] * lengths[i],
  ]);
  // The three have the same t when their lengths agree and the chamber has an incentre.
  const rise = basis.map((b) => b[0]);
  const step = Math.max(...rise);

  const points = new Float32Array(3 * count);
  const norms = new Float32Array(count);
  const orbit = new Uint8Array(count);
  const cartan = g.gram.map((row, i) => row.map((x) => (2 * x) / g.gram[i][i]));
  const shells = new Map<number, Set<number>>();
  for (let r = 0; r < count; r++) {
    const c = found.coords.subarray(3 * r, 3 * r + 3);
    for (let k = 0; k < 3; k++)
      points[3 * r + k] = c[0] * basis[0][k] + c[1] * basis[1][k] + c[2] * basis[2][k];
    const norm = pairing(g.gram, c) / den;
    norms[r] = norm;
    orbit[r] = norm > 0 ? g.orbits[simpleImage(cartan, c)] : IMAGINARY;
    if (norm > 0) shells.set(norm, (shells.get(norm) ?? new Set()).add(orbit[r]));
  }
  return {
    geometry,
    count,
    coords: found.coords,
    points,
    norms,
    mult: found.mult,
    orbit,
    step,
    complete: (found.height * Math.min(...rise)) / step,
    shells: [...shells]
      .sort(([a], [b]) => b - a)
      .map(([norm, orbits]) => ({ norm, orbits: [...orbits].sort() })),
  };
}

function pairing(gram: number[][], c: Int32Array): number {
  let s = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += c[i] * gram[i][j] * c[j];
  return s;
}

/** The simple root conjugate to a real root, by reflections that lower its height. */
function simpleImage(cartan: number[][], c: Int32Array): number {
  const b = [c[0], c[1], c[2]];
  for (;;) {
    if (b[0] + b[1] + b[2] === 1) return b.indexOf(1);
    const i = cartan.findIndex((a) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0);
    b[i] -= cartan[i][0] * b[0] + cartan[i][1] * b[1] + cartan[i][2] * b[2];
  }
}
