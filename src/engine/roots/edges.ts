import type { RootSet } from './enumerate';
import { VectorTable } from './table';

/**
 * Pairs of roots at the smallest positive distance |β − γ|² under the invariant form: for E8
 * these are the 6720 edges of the Gosset polytope 4_21. Beyond finite type the form is
 * indefinite, so pairs whose difference is null or imaginary are skipped; the nearest pairs then
 * differ by a vector of the norm of a short root, a short real root for hyperbolic types (Kac,
 * Prop. 5.10). Squared distances are exact integers (times den).
 */
export function nearestEdges(coords: Int32Array, count: number, gram: number[][]): Uint32Array {
  const N = gram.length;
  // Gβ for every root, so that |β − γ|² = (β − γ)·(Gβ − Gγ) costs N products.
  const image = new Float64Array(count * N);
  for (let a = 0; a < count; a++) {
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let j = 0; j < N; j++) s += gram[i][j] * coords[a * N + j];
      image[a * N + i] = s;
    }
  }
  let best = Infinity;
  const pairs: number[] = [];
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      let d = 0;
      for (let i = 0; i < N; i++)
        d += (coords[a * N + i] - coords[b * N + i]) * (image[a * N + i] - image[b * N + i]);
      if (d <= 0 || d > best) continue;
      if (d < best) {
        best = d;
        pairs.length = 0;
      }
      pairs.push(a, b);
    }
  }
  return Uint32Array.from(pairs);
}

/** Edges up to this many median lengths keep most of their weight. */
const REACH = 0.55;
/** Up to FEW edges none bury the others, and all are drawn in full; from MANY, by their length. */
const FEW = 1500;
const MANY = 6000;

/**
 * How strongly to draw each edge of a projected picture, in (0, 1]: 1/(1 + (l/l₀)³) for an edge
 * of length l in the picture, with l₀ a little over half the median length. Empty when every
 * edge is to be drawn alike.
 *
 * The nearest pairs of a finite type differ by a root, which is no longer in the picture than
 * its outermost ring. Beyond finite type the form is indefinite and the difference of a nearest
 * pair may be long across the plane: such chords cross the whole picture and bury it, while the
 * pairs that are also close in the plane carry its structure. A picture of few edges has nothing
 * to bury, so the weights come in with their number: to the power 0 up to FEW edges (every edge
 * in full) and rising to 1 at MANY.
 */
export function lengthWeights(positions: Float32Array, edges: Uint32Array): Float32Array {
  const lengths = new Float32Array(edges.length / 2);
  for (let e = 0; e < lengths.length; e++) {
    const [a, b] = [3 * edges[2 * e], 3 * edges[2 * e + 1]];
    lengths[e] = Math.hypot(
      positions[a] - positions[b],
      positions[a + 1] - positions[b + 1],
      positions[a + 2] - positions[b + 2],
    );
  }
  const power = Math.min(1, Math.max(0, (lengths.length - FEW) / (MANY - FEW)));
  const scale = REACH * (lengths.slice().sort()[lengths.length >> 1] ?? 0);
  if (!power || !(scale > 0)) return new Float32Array();
  return lengths.map((l) => (1 / (1 + (l / scale) ** 3)) ** power);
}

/** Pairs β — wβ with both roots in the set: the Coxeter orbits (Petrie polygons for finite types). */
export function coxeterEdges(set: RootSet, w: number[][]): Uint32Array {
  const N = set.size;
  const table = new VectorTable(N, set.count);
  for (let v = 0; v < set.count; v++) table.insert(set.coords, v * N);
  const image = new Int32Array(N);
  const pairs: number[] = [];
  for (let v = 0; v < set.count; v++) {
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let j = 0; j < N; j++) s += w[i][j] * set.coords[v * N + j];
      image[i] = s;
    }
    const u = table.find(image);
    if (u >= 0 && u !== v) pairs.push(v, u);
  }
  return Uint32Array.from(pairs);
}
