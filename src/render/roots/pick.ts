/**
 * The point drawn nearest to (px, py), within `radius` CSS pixels, or −1. `m` is the
 * view-projection matrix (column-major, as in three.js); points behind the camera are skipped.
 */
export function nearestOnScreen(
  positions: Float32Array,
  m: ArrayLike<number>,
  width: number,
  height: number,
  px: number,
  py: number,
  radius: number,
): number {
  let best = -1;
  let bestD = radius * radius;
  for (let v = 0; v < positions.length / 3; v++) {
    const [x, y, z] = [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0) continue;
    const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * 0.5 * width;
    const sy = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 * height;
    const d = (sx - px) ** 2 + (sy - py) ** 2;
    if (d < bestD) {
      best = v;
      bestD = d;
    }
  }
  return best;
}
