/**
 * Pairs of roots at the smallest Euclidean distance (finite types): for E8 these are the 6720
 * edges of the Gosset polytope 4_21. Squared distances are exact integers (times den).
 */
export function nearestEdges(coords: Int32Array, count: number, gram: number[][]): Uint32Array {
  const N = gram.length;
  const diff = new Int32Array(N);
  const d2 = (a: number, b: number) => {
    for (let i = 0; i < N; i++) diff[i] = coords[a * N + i] - coords[b * N + i];
    let s = 0;
    for (let i = 0; i < N; i++) {
      if (diff[i] === 0) continue;
      for (let j = 0; j < N; j++) s += diff[i] * gram[i][j] * diff[j];
    }
    return s;
  };
  let best = Infinity;
  const pairs: number[] = [];
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      const d = d2(a, b);
      if (d > best) continue;
      if (d < best) {
        best = d;
        pairs.length = 0;
      }
      pairs.push(a, b);
    }
  }
  return Uint32Array.from(pairs);
}
