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
