import { aside, expand, radius, step, type Chain, type Series } from './series';
import { SIDES, Square } from './square';

/** The pictures evaluate the series up to this order, with this error. */
export const DRAWN = 12;
const VISIBLE = 5e-5;
/** How far from its centre the terms up to that order show a series well enough. */
const seen = ({ terms, unit }: Series) => unit * radius(terms, DRAWN + 1, DRAWN + 3, VISIBLE);
/** A tile next to one whose series is good this far, over its side, may be twice as large. */
const ROOM = 1.1;
/** Outside the window a tile may be as small as this fraction of its distance from it … */
const GRADE = 1 / 64;
/** … and the way to the window is given up after so many. */
const PATIENCE = 4000;
/** The steps from one square to the next are few. */
const STEPS = 40;
const TURNS = 4;

/** A part of the plane of complex times: its centre and half its sides. */
export interface Window {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How far a series must be good to be drawn. */
  least: number;
}

/** A square about (x, y) with a series, whose own centre is in it or nearby; h = 0 for a point. */
interface Source {
  x: number;
  y: number;
  h: number;
  series: Series;
}

/**
 * Covers the upper half of a window, or of its mirror image, with squares, each as large as its
 * series allows. They spread from t = 0 over the sides of those found before. Where the poles crowd
 * together the squares become smaller. It ends where the series are good for less than `least`.
 */
export class Tiling {
  readonly tiles: Square[] = [];
  private readonly outside: Square[] = [];
  readonly root: Square;
  private readonly low: number;
  private readonly high: number;
  private readonly most: number;

  constructor(
    private readonly chain: Chain,
    u: Float64Array,
    v: Float64Array,
    readonly window: Window,
  ) {
    const { x, y, w, h } = window;
    this.low = Math.abs(y) - h;
    this.high = Math.abs(y) + h;
    this.root = new Square(
      0,
      0,
      2 ** Math.ceil(Math.log2(Math.max(Math.abs(x) + w, this.high)) + 1),
    );
    // Numbers of single precision place the pixels of a tile no larger than the window.
    this.most = 2 ** Math.floor(Math.log2(Math.max(w, h)));
    this.fill(this.root, { x: 0, y: 0, h: 0, series: expand(chain, u, v) });
    this.approach();
    for (const t of this.tiles) this.spread(t);
  }

  /** The smallest square about a point. */
  at(x: number, y: number): Square {
    let sq = this.root;
    while (sq.divided) sq = sq.kid(x, Math.abs(y));
    return sq;
  }

  /** Whether part of a square is outside the window. */
  reachesOut({ x, y, h }: Square): boolean {
    const { x: mid, w } = this.window;
    return Math.abs(x - mid) + h / 2 > w || y + h / 2 > this.high || y - h / 2 < this.low;
  }

  /** The way from t = 0 to the window: on from the tile nearest to it. */
  private approach(): void {
    for (let n = 0; n < PATIENCE && !this.tiles.length && this.outside.length; n++) {
      const away = this.outside.map((t) => this.away(t.x, t.y, t.h));
      const [next] = this.outside.splice(away.indexOf(Math.min(...away)), 1);
      this.spread(next);
    }
  }

  /** The distance of a square from the window. */
  private away(x: number, y: number, h: number): number {
    const across = Math.abs(x - this.window.x) - this.window.w;
    return Math.max(Math.max(across, y - this.high, this.low - y) - h / 2, 0);
  }

  /** Into the squares beside a tile: twice as large if there is room, or else its equals. */
  private spread(t: Square): void {
    const most = t.good > ROOM * t.h ? 2 * t.h : t.h;
    for (const [a, b] of SIDES) {
      const [px, py] = [t.x + a * t.h, t.y + b * t.h];
      if (Math.abs(px) > this.root.h / 2 || py > this.root.h / 2) continue;
      let sq = this.root;
      while (!sq.series && (sq.h > most || (sq.divided && sq.h > t.h))) sq = sq.kid(px, py);
      this.fill(sq, t as Source);
    }
  }

  /** Fill a square, as far as it is wanted and free, from a series nearby. */
  private fill(sq: Square, from: Source): void {
    const { x, y, h } = sq;
    if (sq.series || y < 0) return;
    const away = this.away(x, y, h);
    const { least } = this.window;
    if (h < Math.max(least / Math.SQRT2, GRADE * away)) return;
    let source = from;
    if (!sq.divided && h <= Math.max(this.most, away)) {
      const series = this.reach(from.series, x, y, Math.max(least / 2, h / 8));
      const good = series ? seen(series) - Math.hypot(series.x - x, series.y - y) : 0;
      if (good >= Math.max(least, h * Math.SQRT1_2)) {
        [sq.series, sq.good] = [series, good];
        (away > 0 ? this.outside : this.tiles).push(sq);
        return;
      }
      if (series && good >= least) source = { x, y, h: 0, series };
    }
    const touch = source.h / 2 + h / 4;
    for (const kid of sq.kids)
      if (Math.max(Math.abs(kid.x - source.x), Math.abs(kid.y - source.y)) <= touch)
        this.fill(kid, source);
  }

  /** The series about (x, y) or a point nearby, in steps; null if they come to less than `least`. */
  private reach(series: Series, x: number, y: number, least: number): Series | null {
    for (let n = 0; n < STEPS && series.reach > least; n++) {
      const way = Math.hypot(x - series.x, y - series.y);
      const part = Math.min(1, series.reach / way);
      let [dx, dy] = [part * (x - series.x), part * (y - series.y)];
      let next = step(this.chain, series, dx, dy);
      // Away from one zero may be nearer to another.
      for (let turn = 0; turn < TURNS; turn++) {
        const [a, b] = aside(next);
        if (!a && !b) break;
        [dx, dy] = [dx + a, dy + b];
        next = step(this.chain, series, dx, dy);
      }
      if (part === 1) return next;
      series = next;
    }
    return null;
  }
}
