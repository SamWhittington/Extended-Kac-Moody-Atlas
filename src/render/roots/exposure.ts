/** Cells across the unit square [−1, 1]² in which the ink of the edges is measured. */
const GRID = 64;
/** Ink allowed in the busiest cells: about what the 4_21 polytope of E8 reaches. */
const INK = 16;

/**
 * Opacity of additively blended edges: fainter the more there are, and capped so that where they
 * crowd most (the 99th percentile cell, measured in the xy-plane) they add to about the same ink
 * as the E8 polytope, rather than burning to white.
 */
export function edgeOpacity(positions: Float32Array, edges: Uint32Array): number {
  const count = edges.length / 2;
  const byCount = Math.min(0.6, 9 / Math.sqrt(Math.max(count, 1)));
  const ink = new Float32Array(GRID * GRID);
  const cell = (x: number) => Math.min(GRID - 1, Math.max(0, Math.floor(((x + 1) / 2) * GRID)));
  for (let e = 0; e < edges.length; e += 2) {
    const [a, b] = [3 * edges[e], 3 * edges[e + 1]];
    const [x, y] = [positions[a], positions[a + 1]];
    const [dx, dy] = [positions[b] - x, positions[b + 1] - y];
    // Length in cells, shared out over samples at most half a cell apart.
    const length = (Math.hypot(dx, dy) * GRID) / 2;
    const samples = Math.ceil(2 * length) + 1;
    for (let k = 0; k < samples; k++) {
      const t = (k + 0.5) / samples;
      ink[cell(y + t * dy) * GRID + cell(x + t * dx)] += length / samples;
    }
  }
  const busiest = ink.sort()[Math.floor(0.99 * ink.length)];
  // Below about 0.01 an edge no longer shows in an 8-bit framebuffer.
  return Math.max(0.012, Math.min(byCount, INK / Math.max(busiest, 1)));
}
