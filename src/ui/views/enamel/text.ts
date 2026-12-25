import type { Enamel, Engine, Subgroup } from '../../../engine/api';
import type { EnamelPick } from '../../../render/enamel/EnamelRenderer';
import { count } from '../../format';
import { coxeterSymbol } from '../coxeterSymbol';

type LimitDimension = NonNullable<ReturnType<Engine['limitDimension']>>;

/** Letters of a word written out; longer ones are cut. */
const LETTERS = 12;

/** The symbol of the group, or for fewer than three roots its order or its translations. */
export function groupText(cartan: number[][]): string {
  if (cartan.length >= 3) return `W${coxeterSymbol(cartan)}`;
  if (cartan.length === 1) return 'One reflection';
  return cartan[0][1] * cartan[1][0] === 4 ? 'Two parallel mirrors' : 'Two mirrors';
}

const listed = (items: string[]) =>
  items.length < 2 ? items.join() : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** The triangle groups that tile the discs of the panels, each once. */
function triangles(cartan: number[][], data: Enamel): string[] {
  const symbols = data.parts.flatMap(({ disc }) =>
    disc?.tiled
      ? [`W${coxeterSymbol(disc.walls.map((i) => disc.walls.map((j) => cartan[i][j])))}`]
      : [],
  );
  return [...new Set(symbols)];
}

/** What the limit set is; its dimension is found later, if at all. */
export function limitText(
  cartan: number[][],
  data: Enamel,
  dimension: LimitDimension | null,
): string {
  const text = limitKind(cartan, data);
  if (!dimension?.digits) return text;
  const { value, digits } = dimension;
  return `${text} · Hausdorff dimension ${value.toFixed(digits)}`;
}

function limitKind(cartan: number[][], data: Enamel): string {
  const name = groupText(cartan);
  switch (data.limit) {
    case 'empty':
      return `${name}: ${count(data.order!)} panels, and no limit points`;
    case 'point':
      return `${name}: a single limit point, and round it the plane`;
    case 'circle':
      return `${name}: the limit set is a circle, and each side of it a hyperbolic plane`;
    case 'dust':
      return `${name}: the limit set is a Cantor set on a circle`;
    case 'fractal': {
      const all = triangles(cartan, data);
      const discs = data.parts.every(({ disc }) => disc?.tiled) && all.length > 0;
      return discs
        ? `${name}: gold is what discs tiled by ${listed(all)} leave over`
        : `${name}: the limit set is a fractal`;
    }
  }
}

/** What each step of the dive does, which leaves the picture as it was. */
export function diveText({ count: mirrors, dive }: Enamel): string {
  const { length, turn } = dive!;
  const w = mirrors % 2 ? 'w²' : 'w';
  const angle = Math.abs((turn * 180) / Math.PI);
  const turning = angle > 0.05 ? ` and turns by ${angle.toFixed(1)}°` : '';
  return `Each step of ${w} magnifies ${Math.exp(length).toFixed(3)} times${turning}`;
}

/** The groups that are not in the list, all of whose sphere is gold. */
export const leftOut = (n: number): string =>
  n === 1
    ? '1 group of finite volume is left out: its limit set is the whole sphere'
    : `${n} groups of finite volume are left out: their limit set is the whole sphere`;

/** What is under the pointer: a title and lines. */
export function pickText(
  { panel }: EnamelPick,
  data: Enamel,
  group: Pick<Subgroup, 'cartan'>,
  names: string[],
): string[] {
  if (!panel) return ['Gold', 'the limit set, and panels too small to be seen'];
  const letters = panel.word.slice(0, LETTERS).map((s) => names[s]);
  const w = letters.length ? letters.join('') + (panel.word.length > LETTERS ? '…' : '') : '1';
  const from = data.order === null ? 'the middle of the ball' : 'the first panel';
  const n = panel.word.length;
  const lines = [`w = ${w}`, `${count(n)} ${n === 1 ? 'reflection' : 'reflections'} from ${from}`];
  const disc = data.parts[panel.part]?.disc;
  if (disc?.tiled) {
    const own = disc.walls.map((i) => disc.walls.map((j) => group.cartan[i][j]));
    lines.push(`a triangle of W${coxeterSymbol(own)} in a round disc`);
  }
  return lines;
}
