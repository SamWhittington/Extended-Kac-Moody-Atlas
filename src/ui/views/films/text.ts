import type { AlgebraInfo, Films, Foam, Subgroup } from '../../../engine/api';
import { count, rootString } from '../../format';
import { coxeterSymbol } from '../coxeterSymbol';
import { honeycombName, pathOf } from '../honeycomb/names';

const SPACE = {
  hyperbolic: 'hyperbolic 3-space',
  euclidean: 'Euclidean 3-space',
  spherical: 'the 3-sphere',
};

const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** What is shown, a line for each statement. */
export function describeFilms(data: Films, group: Pick<Subgroup, 'cartan'>): string[] {
  const { size, geometry, foam, arrangement } = data;
  const symbol = size > 2 ? coxeterSymbol(group.cartan) : size === 2 ? pairSymbol(data) : '';
  const acting = `W${symbol} acting on ${SPACE[geometry]}`;
  const order = data.order ? ` · ${plural(data.order, 'chamber')}` : '';
  const lines = [acting + order];
  if (foam) {
    const wall = Math.log2(data.walls);
    const name = foamName(data, group.cartan, wall);
    const cells = foam.counts
      ? `${plural(foam.counts.cells - 1, 'bubble')} and the space outside`
      : foam.cell
        ? `bubbles of ${plural(foam.cell, 'chamber')}`
        : 'bubbles without end';
    lines.push(name ? `${name}: ${cells}` : cells[0].toUpperCase() + cells.slice(1));
    if (foam.counts) {
      const { faces, edges, corners } = foam.counts;
      lines.push(
        [
          plural(faces, 'film'),
          ...(edges ? [plural(edges, 'edge')] : []),
          ...(corners ? [plural(corners, 'corner')] : []),
        ].join(', '),
      );
    }
    const law = laws(foam);
    if (law) lines.push(law);
  } else if (arrangement) {
    const axes = arrangement.axes.map(({ m, count: n }) => `${count(n)} where ${m} meet`);
    lines.push(plural(arrangement.mirrors, 'mirror') + ' in the whole group');
    if (axes.length) lines.push(`Axes: ${axes.join(', ')}`);
  }
  return lines;
}

/** The name [m] of a dihedral group. */
const pairSymbol = (data: Films) => `[${data.coxeter[0][1] || '∞'}]`;

/** Bubbles that are known by a name: the standard ones, polytopes and honeycombs. */
function foamName(data: Films, cartan: number[][], wall: number): string | null {
  const { size, geometry, coxeter } = data;
  if (geometry === 'spherical' && data.foam!.sheets.every((m) => m === 3)) {
    // The regular simplex: all bonds of the path are 3, and the wall is at an end of it.
    const bonds = coxeter.map((row) => row.filter((m) => m === 3).length);
    const path = coxeter.every((row) => row.every((m) => m < 4));
    if (path && bonds.every((b) => b < 3) && (size < 3 || bonds[wall] === 1))
      return `The standard ${['single', 'double', 'triple', 'quadruple'][size - 1]} bubble`;
  }
  if (size < 4) return null;
  const path = pathOf(cartan);
  if (path && (path[0] === wall || path[3] === wall)) {
    // The honeycomb with these cells has its vertices at the other end of the diagram.
    const name = honeycombName(cartan, 1 << (path[0] === wall ? path[3] : path[0]));
    if (name) return name.replace(/^[^,]*\}(?:, )?/, (symbol) => symbol);
  }
  const { counts } = data.foam!;
  // D4 in place of B4, whose diagram is the path: the cubes are the same eight.
  if (counts?.cells === 8 && counts.corners === 16) return '{4, 3, 3}, the tesseract';
  return null;
}

const NUMBER: Record<number, string> = { 3: 'three', 4: 'four', 6: 'six' };

/** How the films meet, and whether those of real foams do so. */
function laws({ sheets, tetrahedral }: Foam): string | null {
  if (!sheets.length) return null;
  const films = `${sheets.map((m) => NUMBER[m]).join(' or ')} films at every edge`;
  const edges = tetrahedral ? ', four edges at every corner' : '';
  const real = sheets.every((m) => m === 3) && tetrahedral !== false;
  const text = films + edges;
  return text[0].toUpperCase() + text.slice(1) + (real ? ': Plateau’s laws' : '');
}

/**
 * The root of the mirror that the film on a wall of a chamber lies on: s_{i₁} s_{i₂} … β, positive,
 * in the simple roots of the algebra; null when its coefficients are too large to be exact.
 */
export function rootOfFilm(
  group: Pick<Subgroup, 'cartan' | 'roots'>,
  word: number[],
  wall: number,
): number[] | null {
  const c = group.roots.map((_, i) => (i === wall ? 1 : 0));
  for (const i of [...word].reverse()) {
    c[i] -= group.cartan[i].reduce((s, a, j) => s + a * c[j], 0);
    if (Math.abs(c[i]) > 1e6) return null;
  }
  const root = group.roots[0].map((_, k) => group.roots.reduce((s, r, i) => s + c[i] * r[k], 0));
  const sign = root.find((x) => x !== 0)! < 0 ? -1 : 1;
  return root.map((x) => sign * x);
}

/** That root in words, or its size when it is too long to read. */
export function filmText(root: number[] | null, info: AlgebraInfo): string {
  if (!root) return 'a root of very large height';
  const text = rootString(root, info.labels);
  return text.length < 90 ? text : `a root of height ${count(root.reduce((s, x) => s + x, 0))}`;
}
