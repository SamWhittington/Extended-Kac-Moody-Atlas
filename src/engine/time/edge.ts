import { SIDES, type Square } from './square';
import type { Tiling } from './tiles';

/**
 * The squares that stayed empty because the poles there are too close together. Most of them lie
 * beyond the edge of the picture, from where one comes out of the window without crossing a tile.
 */
export class Edge {
  /** The others: they are shut in by tiles. */
  readonly lakes: Set<Square>;
  /** The empty squares along the edge, in lists for the cells of a grid as wide as the margin. */
  private readonly shore: Square[] = [];
  private readonly first: Int32Array;
  private readonly next: number[] = [];
  private readonly entry: number[] = [];
  private readonly columns: number;
  private readonly rows: number;

  constructor(
    private readonly tiling: Tiling,
    /** How far from the edge the picture is that it leaves unchanged. */
    private readonly margin: number,
  ) {
    const empty: Square[] = [];
    const collect = (sq: Square): void => {
      if (sq.divided) sq.kids.forEach(collect);
      else if (!sq.series && sq.y > 0) empty.push(sq);
    };
    collect(tiling.root);
    const { beyond, shore } = flood(tiling, empty);
    this.lakes = new Set(empty.filter((sq) => !beyond.has(sq)));
    const { w, h } = tiling.window;
    this.columns = Math.ceil((2 * w) / margin) + 3;
    this.rows = Math.ceil((2 * h) / margin) + 3;
    this.first = new Int32Array(this.columns * this.rows).fill(-1);
    shore.forEach((sq) => this.enter(sq));
  }

  /** The distance of a point from the edge, over the margin and no more than 1. */
  depth(x: number, y: number): number {
    const [i, j] = this.cell(x, y);
    let least = this.margin;
    for (let p = Math.max(i - 1, 0); p <= Math.min(i + 1, this.columns - 1); p++)
      for (let q = Math.max(j - 1, 0); q <= Math.min(j + 1, this.rows - 1); q++)
        for (let e = this.first[q * this.columns + p]; e >= 0; e = this.next[e]) {
          const sq = this.shore[this.entry[e]];
          const across = Math.max(Math.abs(x - sq.x) - sq.h / 2, 0);
          const up = Math.max(Math.abs(y - sq.y) - sq.h / 2, 0);
          least = Math.min(least, Math.hypot(across, up));
        }
    return least / this.margin;
  }

  private cell(x: number, y: number): [number, number] {
    const { window } = this.tiling;
    return [
      Math.floor((x - window.x + window.w) / this.margin) + 1,
      Math.floor((y - Math.abs(window.y) + window.h) / this.margin) + 1,
    ];
  }

  /** Put a square on the lists of the cells along its sides. */
  private enter(sq: Square): void {
    const n = this.shore.push(sq) - 1;
    const half = sq.h / 2;
    const [left, low] = this.cell(sq.x - half, sq.y - half);
    const [right, high] = this.cell(sq.x + half, sq.y + half);
    for (let i = Math.max(left, 0); i <= Math.min(right, this.columns - 1); i++)
      for (let j = Math.max(low, 0); j <= Math.min(high, this.rows - 1); j++) {
        if (i > left && i < right && j > low && j < high) {
          j = Math.min(high, this.rows) - 1;
          continue;
        }
        const at = j * this.columns + i;
        this.next.push(this.first[at]);
        this.first[at] = this.entry.push(n) - 1;
      }
  }
}

/** The empty squares that are joined to the outside of the window, and those next to a tile. */
function flood(tiling: Tiling, empty: Square[]) {
  const joined = new Map(empty.map((sq) => [sq, [] as Square[]]));
  const beside = (sq: Square) =>
    SIDES.map(([a, b]) => tiling.at(sq.x + a * 0.501 * sq.h, sq.y + b * 0.501 * sq.h));
  const wet = new Set<Square>();
  // A square finds neighbours of its size or larger; the smaller ones find it in their turn.
  for (const sq of empty)
    for (const other of beside(sq)) {
      if (other.series) wet.add(sq);
      if (!joined.has(other)) continue;
      joined.get(sq)!.push(other);
      joined.get(other)!.push(sq);
    }
  for (const tile of tiling.tiles)
    for (const other of beside(tile)) if (joined.has(other)) wet.add(other);
  const beyond = new Set(empty.filter((sq) => tiling.reachesOut(sq)));
  // A set is walked through in the order of entry, with what enters on the way.
  for (const sq of beyond) joined.get(sq)!.forEach((other) => beyond.add(other));
  return { beyond, shore: [...wet].filter((sq) => beyond.has(sq)) };
}
