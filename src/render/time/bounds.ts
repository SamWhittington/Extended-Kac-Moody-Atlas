import type { ComplexTime } from '../../engine/api';

type Point = [number, number];

/**
 * The point of the picture nearest to a time (x, y), itself if it is on the picture, where a
 * distance across counts by a unit of its own, and one upwards by another. Null without a picture.
 */
export function nearest(data: ComplexTime, [x, y]: Point, [across, up]: Point): Point | null {
  const { tiles, corners } = data;
  const beside = (c: number, i: number, half: number) =>
    Math.min(Math.max(c, tiles[i] - half), tiles[i] + half);
  let found: Point | null = null;
  let least = Infinity;
  // This runs in every frame, over thousands of tiles.
  for (let i = 0, c = 0; i < tiles.length && least > 0; i += 3, c += 4) {
    // Not the squares at the edge that have all but faded away.
    if (corners[c] < 1 && corners[c + 1] < 1 && corners[c + 2] < 1 && corners[c + 3] < 1) continue;
    const half = tiles[i + 2] / 2;
    const px = beside(x, i, half);
    const py = beside(Math.abs(y), i + 1, half);
    const away = ((px - x) / across) ** 2 + ((py - Math.abs(y)) / up) ** 2;
    if (away >= least) continue;
    least = away;
    found = [px, y < 0 ? -py : py];
  }
  return found;
}

/** The changes of wall on the real axis that lie on the picture, and not where it has faded. */
export function drawnChanges({ tiles, corners, changes }: ComplexTime): number[] {
  const along: { left: number; h: number; ends: Float32Array }[] = [];
  for (let i = 0; 3 * i < tiles.length; i++) {
    const [x, y, h] = tiles.subarray(3 * i, 3 * i + 3);
    if (y === h / 2) along.push({ left: x - h / 2, h, ends: corners.subarray(4 * i, 4 * i + 2) });
  }
  return [...changes].filter((t) =>
    along.some(({ left, h, ends: [a, b] }) => {
      const f = (t - left) / h;
      return f >= 0 && f <= 1 && a + (b - a) * f >= 1;
    }),
  );
}
