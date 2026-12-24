/** Cells across the unit square [−1, 1]² in which the ink of the edges is measured. */
const GRID = 64;
/** Ink allowed in the busiest cells: about what the 4_21 polytope of E8 reaches. */
const INK = 16;
/** Weighted edges may put this many times as much ink in their busiest cells. */
const GLOW = 3;

/**
 * Opacity of additively blended edges: fainter the more there are, and capped so that where they
 * crowd most (the 99th percentile cell, measured in the xy-plane) they add to about the same ink
 * as the E8 polytope, rather than burning to white. Weighted edges count, and add ink, by their
 * weight (none given: every edge in full).
 *
 * A picture that grows is measured part way: the first `first` edges, magnified by `scale`.
 */
export function edgeOpacity(
  positions: Float32Array,
  edges: Uint32Array,
  weights: Float32Array = new Float32Array(),
  first = edges.length / 2,
  scale = 1,
): number {
  const weight = (e: number) => (weights.length ? weights[e / 2] : 1);
  const end = 2 * first;
  let count = 0;
  for (let e = 0; e < end; e += 2) count += weight(e);
  // Weighted edges are mostly faint already: a few strong ones carry the picture.
  const byCount = weights.length
    ? Math.min(1, 60 / Math.sqrt(Math.max(first, 1)))
    : Math.min(0.6, 9 / Math.sqrt(Math.max(count, 1)));
  const ink = new Float32Array(GRID * GRID);
  const cell = (x: number) => Math.min(GRID - 1, Math.max(0, Math.floor(((x + 1) / 2) * GRID)));
  for (let e = 0; e < end; e += 2) {
    const [a, b] = [3 * edges[e], 3 * edges[e + 1]];
    const [x, y] = [scale * positions[a], scale * positions[a + 1]];
    const [dx, dy] = [scale * positions[b] - x, scale * positions[b + 1] - y];
    // Length in cells, shared out over samples at most half a cell apart.
    const length = (Math.hypot(dx, dy) * GRID) / 2;
    const samples = Math.ceil(2 * length) + 1;
    for (let k = 0; k < samples; k++) {
      const t = (k + 0.5) / samples;
      ink[cell(y + t * dy) * GRID + cell(x + t * dx)] += (weight(e) * length) / samples;
    }
  }
  const busiest = ink.sort()[Math.floor(0.99 * ink.length)];
  // Below about 0.01 an edge no longer shows in an 8-bit framebuffer.
  // Their short edges gather on a few rings, which may glow: the rest must still show.
  const allowed = weights.length ? GLOW * INK : INK;
  return Math.max(0.012, Math.min(byCount, allowed / Math.max(busiest, 1)));
}
