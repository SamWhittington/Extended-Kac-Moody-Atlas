import type { ComplexTime, ComplexTimeQuery } from '../api';
import type { Algebra } from '../algebra/algebra';
import { march } from './axis';
import { Edge } from './edge';
import { chainOf, recentre, type Chain, type Series } from './series';
import { start } from './start';
import { DRAWN, Tiling } from './tiles';

/** Numbers of a tile for each node: a_j, b_j and the coefficients of T_j. */
const NUMBERS = 2 * (DRAWN + 2);
const LOG4 = Math.log(4);
/** The interval of real times seen at first goes no further from t = 0. */
const FAR = 7;
/** So near to its edge the picture turns pale and fades, over what is asked for and over the tiles. */
const MARGIN = { asked: 4, tiles: 2.4 };
/** Tiles of a rough picture may be so many times larger. */
const ROUGH = 5;

const SIGNS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/** The Toda chain of an algebra in complex time (see ComplexTime). */
export function complexTime(alg: Algebra, query: ComplexTimeQuery): ComplexTime {
  const { window, rough } = query;
  const chain = chainOf(alg.cartan, rough);
  const { u, v } = start(alg, query.seed, query.speed);
  // An affine solution runs on for ever: its changes are followed as far as they are seen.
  const seen = FAR * Math.max(1, Math.abs(window.x) + window.w);
  const far = rough || alg.spec.ext === 0 ? seen : Infinity;
  const [back, on] = ([-1, 1] as const).map((way) => march(chain, u, v, way, far));
  const [a, b] = [Math.max(back.end, -FAR), Math.min(on.end, FAR)];
  const home = { x: (a + b) / 2, r: (b - a) / 2 };
  // A tile costs more the more nodes it has.
  const asked = home.r * window.least;
  const least = asked * Math.max(1, Math.sqrt(alg.size / 3), rough ? ROUGH : 0);
  const tiling = new Tiling(chain, u, v, {
    x: home.x + home.r * window.x,
    y: home.r * window.y,
    w: home.r * window.w,
    h: home.r * window.h,
    least,
  });
  return {
    cartan: alg.cartan,
    home,
    from: back.end,
    to: on.end,
    changes: Float64Array.from([...back.changes.reverse(), ...on.changes]),
    walls: Uint8Array.from([...back.walls.slice(1).reverse(), ...on.walls]),
    ...pack(tiling, chain, Math.max(MARGIN.asked * asked, MARGIN.tiles * least)),
  };
}

function pack(tiling: Tiling, chain: Chain, margin: number) {
  const { tiles, window } = tiling;
  const size = chain.cartan.length;
  const edge = new Edge(tiling, margin);
  const all = [...tiles, ...edge.lakes];
  const near = Math.min(...all.map((t) => t.h)) / 4;
  /**
   * See ComplexTime.corners: by the distance from the edge, and by how far the series about the
   * corner are good on the mean. That alone, further in, turns the picture pale and not dark.
   */
  const corner = (x: number, y: number) => {
    const about = SIGNS.map(([a, b]) => tiling.at(x + a * near, y + b * near));
    const solved = about.filter((sq) => sq.series);
    const mean = solved.reduce((s, sq) => s + sq.good / solved.length, 0);
    const room = (mean - window.least) / (margin - window.least);
    const depth = edge.depth(x, y);
    const most = about.some((sq) => edge.lakes.has(sq)) ? 0.5 : 1;
    return 2 * Math.min(depth, Math.max(room, depth / 2), most);
  };
  const packed = {
    solved: tiles.length,
    tiles: Float64Array.from(all.flatMap((t) => [t.x, t.y, t.h])),
    corners: Float32Array.from(
      all.flatMap(({ x, y, h }) => SIGNS.map(([a, b]) => corner(x + (a * h) / 2, y + (b * h) / 2))),
    ),
    levels: new Float32Array(3 * all.length),
    series: new Float32Array(NUMBERS * size * all.length),
  };
  tiles.forEach(({ x, y, h, series }, i) =>
    write(
      recentre(chain, series!, x, y, DRAWN),
      h / 2,
      packed.series.subarray(i * size * NUMBERS),
      packed.levels.subarray(3 * i),
    ),
  );
  return packed;
}

/** The numbers of a tile, with half its side as the unit of length. */
function write(
  { u, w, terms, unit }: Pick<Series, 'u' | 'w' | 'terms' | 'unit'>,
  half: number,
  out: Float32Array,
  level: Float32Array,
): void {
  const size = u.length / 2;
  let top = 0;
  for (let j = 1; j < size; j++) if (u[2 * j] > u[2 * top]) top = j;
  const band = u[2 * top] / LOG4;
  const turn = u[2 * top + 1] / (2 * Math.PI);
  level.set([Math.round(band), band - Math.round(band), 2 * Math.PI * (turn - Math.round(turn))]);
  const row = terms.length / size;
  for (let j = 0; j < size; j++) {
    const at = j * NUMBERS;
    for (let k = 0; k < 2; k++) {
      out[at + k] = u[2 * j + k] - u[2 * top + k];
      out[at + 2 + k] = w[2 * j + k] * half;
      for (let m = 1; m <= DRAWN; m++)
        out[at + 2 * m + 2 + k] = terms[j * row + 2 * m + k] * (half / unit) ** m;
    }
  }
}
