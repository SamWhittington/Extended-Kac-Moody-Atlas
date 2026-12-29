import type { Series } from './series';

/** The directions to the four neighbours of a square. */
export const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** A square of a dyadic grid, with side h about (x, y): divided into four, or drawn from a series. */
export class Square {
  series: Series | null = null;
  /** How far from the centre the series is good enough to be drawn. */
  good = 0;
  private quarters: Square[] | null = null;

  constructor(
    readonly x: number,
    readonly y: number,
    readonly h: number,
  ) {}

  get divided(): boolean {
    return this.quarters !== null;
  }

  get kids(): Square[] {
    const { x, y, h } = this;
    return (this.quarters ??= [0, 1, 2, 3].map(
      (k) => new Square(x + (k & 1 ? h : -h) / 4, y + (k & 2 ? h : -h) / 4, h / 2),
    ));
  }

  /** The quarter that holds a point. */
  kid(px: number, py: number): Square {
    return this.kids[(px > this.x ? 1 : 0) + (py > this.y ? 2 : 0)];
  }
}
