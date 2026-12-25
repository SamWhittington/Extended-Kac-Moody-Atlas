import { Vector3 } from 'three';
import type { Knots } from '../../engine/api';
import { ORBIT_COLOURS } from '../../theme';

export type KnotColouring = 'torus' | 'orbit' | 'length';

/** Colours from the outermost torus in, where there are few; many are spread over them all. */
const FEW = ['#4d97ff', '#2fce8d', '#f9bd38', '#ff5f3d'];
const MANY = [
  '#5a7dff',
  '#35a6ff',
  '#25c9c0',
  '#4fd67a',
  '#c5d940',
  '#ffbd3a',
  '#ff7f3d',
  '#ff5468',
  '#e667c4',
  '#a06bff',
];
/** The length of the list that the shaders hold. */
export const TONES = 64;

/** What each curve and each bead is coloured by, as indices into a list of colours. */
export interface Tones {
  curves: ArrayLike<number>;
  beads: ArrayLike<number>;
  list: string[];
}

export function tonesOf(data: Knots, by: KnotColouring): Tones {
  const beads = Array.from(data.beadCurve);
  if (by === 'length') {
    // The first root of a bead is the longest that it stands for.
    const first = beads.map((_, b) => data.orbit[data.rootBead.indexOf(b)]);
    const curves = Array.from(data.closed, (_, c) => first[beads.indexOf(c)]);
    return { curves, beads: first, list: [...ORBIT_COLOURS] };
  }
  const curves = Array.from(data.closed, (_, c) => (by === 'torus' ? data.torus[c] : c) % TONES);
  return {
    curves,
    beads: beads.map((c) => curves[c]),
    list: spread(Math.min(TONES, Math.max(...curves) + 1)),
  };
}

/** So many colours, neighbours in the list alike. */
function spread(count: number): string[] {
  if (count <= FEW.length) return FEW.slice(0, count);
  return Array.from({ length: count }, (_, k) => {
    const x = (k * (MANY.length - 1)) / (count - 1);
    const i = Math.min(Math.floor(x), MANY.length - 2);
    const [a, b] = [channels(MANY[i]), channels(MANY[i + 1])];
    const mixed = a.map((c, j) => Math.round(255 * (c + (x - i) * (b[j] - c))));
    return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  });
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** The list in linear light, filled up to the length that the shaders hold. */
export const paints = (list: string[]): Vector3[] =>
  Array.from({ length: TONES }, (_, k) => {
    const [r, g, b] = channels(list[k % list.length]).map((c) => c ** 2.2);
    return new Vector3(r, g, b);
  });
