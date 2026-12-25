import type { Films } from '../../engine/api';
import { identity, mul, type Mat, type Vec } from '../../math/forms';
import { Space } from '../honeycomb/flight';

/** The motion of the space that moves its point (1, 0, 0, 0) by the vector d. */
export function glide(curvature: -1 | 0 | 1, d: Vec): Mat {
  const t = Math.hypot(...d);
  const u = d.map((x) => x / Math.max(t, 1e-12));
  if (!curvature) return identity(4).map((r, i) => (i ? [d[i - 1], ...r.slice(1)] : r));
  const [c, s] = curvature < 0 ? [Math.cosh(t), Math.sinh(t)] : [Math.cos(t), Math.sin(t)];
  return [
    [c, ...u.map((x) => -curvature * s * x)],
    ...u.map((x, i) => [s * x, ...u.map((y, j) => (i === j ? 1 : 0) + (c - 1) * x * y)]),
  ];
}

/**
 * Where the picture is in its space: a pose, whose columns are the point in the middle and three
 * directions there. It is kept in the fundamental chamber, where everything looks the same, and
 * `word` remembers the reflections that brought it there, the first one first.
 */
export class Place {
  pose: Mat;
  word: number[] = [];
  private readonly space: Space;
  private readonly home: Mat;

  constructor(private readonly data: Films) {
    this.space = new Space(data);
    this.home = [0, 1, 2, 3].map((i) => data.home.slice(4 * i, 4 * i + 4));
    this.pose = this.home;
  }

  get curvature(): -1 | 0 | 1 {
    return this.space.curvature;
  }

  reset(): void {
    this.pose = this.home;
    this.word = [];
  }

  /** Among columns or parallel films of a flat space there is no moving along them. */
  private free = (k: number) => this.space.curvature !== 0 || k + 1 < this.data.size;

  /** Move what is in the middle by a vector of the space, in the directions of the pose. */
  move = (d: Vec): void => {
    let pose = mul(
      this.pose,
      glide(
        this.space.curvature,
        d.map((x, k) => (this.free(k) ? -x : 0)),
      ),
    );
    const { covectors, vectors, size } = this.data;
    for (let n = 0; n < 2000; n++) {
      const side = (i: number) => pose.reduce((s, r, k) => s + covectors[4 * i + k] * r[0], 0);
      const i = Array.from({ length: size }, (_, k) => k).find((k) => side(k) < -1e-12);
      if (i === undefined) break;
      const row = [0, 1, 2, 3].map((j) =>
        pose.reduce((s, r, k) => s + covectors[4 * i + k] * r[j], 0),
      );
      pose = pose.map((r, a) => r.map((x, j) => x - 2 * vectors[4 * i + a] * row[j]));
      // Two reflections in one wall undo each other.
      if (this.word.at(-1) === i) this.word.pop();
      else this.word.push(i);
    }
    this.pose = this.space.tidy(pose);
  };
}
