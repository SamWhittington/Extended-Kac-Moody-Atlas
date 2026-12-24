import type { Automaton, Subgroup } from '../../../engine/api';
import type { GlassOptions } from '../../options/glass';
import { coxeterSymbol } from '../coxeterSymbol';

const NOUN = { state: 'state', cone: 'cone type', region: 'region' };

/** Letters of a word written out; longer ones are cut. */
const LETTERS = 16;

/** How many colours there are, and why. */
export function countText(g: Subgroup, a: Automaton, colour: GlassOptions['colour']): string {
  const small = a.roots.length / 3;
  const count = colour === 'cone' ? a.coneCount : a.states.length;
  const text = `W${coxeterSymbol(g.cartan)}: ${count} ${NOUN[colour]}s, ${small} small roots`;
  if (g.geometry === 'spherical') return `${text} · one for each element of the finite group`;
  // Two small roots, α and δ − α, for each of the hr/2 = h positive roots of the finite group.
  if (g.geometry === 'euclidean' && colour !== 'cone')
    return `${text} · (h + 1)² for h = ${small / 2}, as in the Shi arrangement`;
  return text;
}

/** The pane under the pointer: a shortest word for its chamber, and its colour's number. */
export function wordText(
  word: number[],
  names: string[],
  node: number,
  colour: GlassOptions['colour'],
): string {
  const letters = word.slice(0, LETTERS).map((s) => names[s]);
  const w = word.length ? letters.join('') + (word.length > LETTERS ? '…' : '') : '1';
  return `w = ${w} · length ${word.length} · ${NOUN[colour]} ${node + 1}`;
}
