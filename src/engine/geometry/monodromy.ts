import type { AlgebraSpec, Family, Monodromy } from '../api';
import type { Algebra } from '../algebra/algebra';
import { coxeterMatrix } from '../algebra/coxeter';
import { finiteData } from '../algebra/finite';
import { identity, mul } from '../../math/forms';
import { headOf } from '../../spec';
import { farthest, gradient, linkOf, loop, pageTile, sheet, weights, type Curve } from './milnor';

/** Points of a loop, of the whole link, and triangles of the whole surface, about. */
const LOOP = 160;
const LINK = 1800;
const TRIANGLES = 120_000;

/** The simply laced algebra of which g is the part fixed by a symmetry of the diagram. */
function unfold({ family, rank }: AlgebraSpec): AlgebraSpec {
  const of = (type: Family, r: number): AlgebraSpec => ({ family: type, rank: r, ext: null });
  // B₂ is C₂ with its roots in the other order.
  if (family === 'C' || (family === 'B' && rank === 2)) return of('A', 2 * rank - 1);
  if (family === 'B') return of('D', rank + 1);
  if (family === 'F') return of('E', 6);
  if (family === 'G') return of('D', 4);
  return of(family, rank);
}

function curveOf({ family, rank }: AlgebraSpec): Curve {
  if (family === 'A') return { a: 2, b: rank + 1, c: 0 };
  if (family === 'D') return { a: 2, b: rank - 1, c: 1 };
  return { a: 3, b: { 6: 4, 7: 3, 8: 5 }[rank]!, c: rank === 7 ? 1 : 0 };
}

/** A loop by its word and sheet, see milnor.ts, run through backwards if `back`. */
interface Course {
  word: number[];
  sheet: [number, number];
  back?: boolean;
}

/** The commutator of a turn round 0 and one round 1: the shortest loop there is. */
const SHORT = [-1, -1, 1, 1];

/**
 * For E: α_r, whose images run on to α₄, then α₃, whose image is α₁, and α₂. These were found by a
 * search through the short words; the tests check that they are simple roots.
 */
const EXCEPTIONAL: Record<number, Course[]> = {
  6: [
    { word: SHORT, sheet: [0, 3] },
    { word: SHORT, sheet: [0, 1] },
    { word: [2, -1, 2, 1], sheet: [2, 1], back: true },
  ],
  7: [
    { word: [-3, -1], sheet: [0, 2], back: true },
    { word: SHORT, sheet: [2, 0], back: true },
    { word: [-2, 1, -1, 1], sheet: [2, 1], back: true },
  ],
  8: [
    { word: SHORT, sheet: [2, 3] },
    { word: [-2, -1, 2, 1], sheet: [0, 2], back: true },
    { word: [-2, 1, -2, 1, -1, 1], sheet: [1, 1], back: true },
  ],
};

/**
 * Loops for the simple roots: two of them meet once if the diagram joins them, and else nowhere.
 * Along its arms they are images of one another under −h, for h one turn of the page.
 */
function courses({ family, rank: r }: AlgebraSpec): Course[] {
  const arm = (from: Course, n: number) =>
    Array.from({ length: n }, (_, k) => onward(from, n - 1 - k));
  const first: Course = { word: SHORT, sheet: [0, 0] };
  if (family === 'A') return arm(first, r);
  if (family === 'D') {
    const fork: Course = { word: [1 - r, 1], sheet: [1, r - 2] };
    return [...arm(first, r - 2), { ...fork, sheet: [0, r - 2], back: true }, fork];
  }
  const [last, third, second] = EXCEPTIONAL[r];
  return [onward(third, 1), second, third, ...arm(last, r - 3)];
}

/** The image under (−h)^k: h goes on by a sheet round both points, and −1 turns the loop about. */
const onward = ({ word, sheet: [i, j], back = false }: Course, k: number): Course => ({
  word,
  sheet: [i + k, j + k],
  back: back !== (k % 2 !== 0),
});

/**
 * What becomes of the loops, as coefficients over the simple roots, after 0, 1, 2 … turns. Pushed
 * off the page, αⱼ is linked once with αᵢ if i < j and the diagram joins them, −1 times if i = j,
 * and otherwise not. The monodromy that belongs to this Seifert form is h = −s_r ⋯ s₂s₁.
 */
function turns(cartan: number[][]): number[][][] {
  const last = cartan.map((_, i) => cartan.length - 1 - i);
  const once = coxeterMatrix(cartan, last).map((row) => row.map((x) => 0 - x));
  const out = [identity(cartan.length)];
  for (;;) {
    const next = mul(once, out[out.length - 1]);
    if (next.every((row, i) => row.every((x, j) => x === out[0][i][j]))) return out;
    out.push(next);
  }
}

/** The pages of the simple singularity of the finite part of the algebra. */
export function monodromy(alg: Algebra): Monodromy {
  const diagram = unfold(headOf(alg.spec));
  const curve = curveOf(diagram);
  const { a, b } = curve;
  // Each of the 2ab pieces has 2·height × width squares.
  const width = Math.max(16, Math.round(Math.sqrt(TRIANGLES / (12 * a * b))));
  const height = Math.round(1.5 * width);
  const placed = (z: number[]) => {
    const { value, normal } = gradient(curve, z);
    const size = Math.hypot(...normal);
    return [...z, ...normal.map((e) => e / size), value[0]];
  };
  const drawn = (points: number[][]) => Float32Array.from(points.flatMap(placed));
  const sheets = Array.from({ length: a * b }, (_, k) => sheet(curve, k % a, Math.floor(k / a)));
  const loops = courses(diagram).map(({ word, sheet: from, back }) => {
    const points = loop(curve, word, from, LOOP);
    return back ? points.reverse() : points;
  });
  const tile = pageTile(curve, height, width);
  return {
    diagram,
    exponents: [a, curve.c, b],
    weights: weights(curve),
    pole: farthest(curve, tile, sheets),
    tile: drawn(tile),
    grid: [2 * height + 1, width + 1],
    sheets: Float32Array.from(sheets.flatMap(([x, y]) => [x, y, 1, x, y, -1])),
    link: linkOf(curve, LINK).map(drawn),
    loops: loops.map(drawn),
    turns: turns(finiteData(diagram.family, diagram.rank).cartan),
  };
}
