import type { Geode, Subgroup } from '../../../engine/api';
import { count } from '../../format';
import { coxeterSymbol } from '../coxeterSymbol';

/** A kind of cell: what it is, and the group of the vertex of the chamber that it stands about. */
export interface CellName {
  one: string;
  many: string;
  about: string;
}

const GON: Record<number, [noun: string, adjective: string]> = {
  2: ['square', 'square'],
  3: ['hexagon', 'hexagonal'],
  4: ['octagon', 'octagonal'],
  6: ['dodecagon', 'dodecagonal'],
};
const PRISM: Record<number, string> = {
  2: 'cube',
  3: 'hexagonal prism',
  4: 'octagonal prism',
  6: 'dodecagonal prism',
};
/** The omnitruncated polyhedra and plane tilings, by the labels of their triangle in order. */
const TRUNCATED: Record<string, string> = {
  '2,3,3': 'truncated octahedron',
  '2,3,4': 'truncated cuboctahedron',
  '2,3,6': 'truncated trihexagonal tiling',
  '2,4,4': 'truncated square tiling',
  '3,3,3': 'hexagonal tiling',
};

const plural = (name: string) =>
  name.replace(/(hedron|prism|tiling|cube)/, (noun) => (noun === 'hedron' ? 'hedra' : `${noun}s`));

/** The order of a finite group of the 3-sphere: how often its chamber goes into the whole. */
const groupSize = ({ volume }: Geode) => Math.round((2 * Math.PI ** 2) / volume!);

/**
 * The cells of the omnitruncated honeycomb about the vertices of the chamber, that opposite wall k
 * for each k. About a vertex where three walls meet it is the omnitruncated polyhedron of their
 * group, with a corner for each element. With three walls in all, two meet along a line and the
 * cell is a column, or, when all mirrors pass through one point, a cone.
 */
export function cellNames(group: Subgroup, data: Geode): CellName[] {
  const size = data.geometry === 'spherical' ? groupSize(data) : 0;
  return data.vertices.map(({ place, order }, k) => {
    const at = group.roots.map((_, i) => i).filter((i) => i !== k);
    const cartan = at.map((i) => at.map((j) => group.cartan[i][j]));
    const m = at.map((i) => at.map((j) => group.coxeter[i][j]));
    const where = place === 'beyond' ? 'beyond infinity' : place === 'ideal' ? 'at infinity' : null;
    if (at.length === 2) {
      const [noun, adjective] = GON[m[0][1]] ?? [];
      const cone = data.along?.[0] === 1;
      return {
        one: cone ? `cone over a ${noun}` : noun ? `${adjective} column` : 'column without end',
        many: cone ? `cones over ${noun}s` : noun ? `${adjective} columns` : 'columns without end',
        about: where
          ? `about a line ${where}, where the group is infinite`
          : `about a ${m[0][1]}-fold axis, whose group has order ${order}`,
      };
    }
    const labels = [m[1][2], m[0][2], m[0][1]].sort((a, b) => (a || 99) - (b || 99));
    const one =
      place === 'beyond'
        ? 'tiling of a hyperbolic plane'
        : labels[0] === 2 && labels[1] === 2
          ? (PRISM[labels[2]] ?? 'prism without end')
          : (TRUNCATED[labels.join()] ?? 'prism without end');
    // On the 3-sphere there is a cell for each coset of the group of its vertex.
    const number = data.geometry === 'spherical' ? `${count(size / order!)} ` : '';
    return {
      one,
      many: number + plural(one),
      about: `about a point ${where ?? 'of space'} fixed by W${coxeterSymbol(cartan)}${
        order ? `, of order ${count(order)}` : ''
      }`,
    };
  });
}

const SPACE = {
  hyperbolic: 'hyperbolic 3-space',
  euclidean: 'Euclidean 3-space',
  spherical: 'the 3-sphere',
};

/** The group and the space it acts on. */
export function spaceText(group: Subgroup, data: Geode): string {
  const w = `W${coxeterSymbol(group.cartan)}`;
  const space = SPACE[data.geometry];
  if (!data.along) return `${w} acting on ${space}`;
  return data.along[0] === 1
    ? `${w} acting about a point of ${space}`
    : `${w} acting along a plane of ${space}`;
}

/** The size of the ball of this geodesic radius, and how many chambers it has room for. */
export function ballText(data: Geode, radius: number): string {
  const { geometry, volume } = data;
  if (geometry === 'spherical') {
    const share = (2 * radius - Math.sin(2 * radius)) / (2 * Math.PI);
    return `${count(groupSize(data))} chambers fill the 3-sphere · the ball holds ${Math.round(100 * share)}% of it`;
  }
  const size =
    geometry === 'hyperbolic'
      ? Math.PI * (Math.sinh(2 * radius) - 2 * radius)
      : (4 * Math.PI * radius ** 3) / 3;
  const ball = geometry === 'hyperbolic' ? `A ball of radius ${radius.toFixed(2)}` : 'The ball';
  if (volume === null)
    return geometry === 'hyperbolic' ? `${ball} · the chambers have infinite volume` : '';
  const room = `${ball} has room for about ${count(Number((size / volume).toPrecision(2)))} chambers`;
  return geometry === 'hyperbolic' ? `${room} of volume ${volume.toFixed(6)}` : room;
}
