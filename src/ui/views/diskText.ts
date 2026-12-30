import type { Billiard, CoxeterAxis } from '../../engine/api';
import { int } from '../format';

/** The vertex configuration of the omnitruncated tiling: 2m for each pair, e.g. 4.6.12. */
export function tiling(coxeter: number[][]): string {
  return [coxeter[0][1], coxeter[0][2], coxeter[1][2]]
    .map((m) => 2 * m)
    .sort((a, b) => a - b)
    .join('.');
}

export function furtherText(total: number, drawn: number, name: string, depth: number): string {
  const within = Number.isFinite(depth) ? ` within depth ${depth}` : '';
  if (total === 0) return `No other mirror of W(${name})${within} crosses this plane`;
  const nearest = drawn < total ? `, the ${drawn} nearest drawn` : '';
  return `+ ${total} further mirrors of W(${name})${within}${nearest}`;
}

/** What the orbit overlay shows: which w^k β are circled, or how its mirrors meet the axis. */
export function orbitText(axis: CoxeterAxis, rings: { k: number }[], beta: string): string {
  if (rings.length > 0)
    return `Circled: wᵏ${beta} for k = ${rings.map((r) => int(r.k)).join(', ')}`;
  return Number.isNaN(axis.crossings[0])
    ? `The mirrors of wᵏ${beta} miss the axis`
    : `The mirrors of wᵏ${beta}, k = ${int(axis.k[0])}…${axis.k.at(-1)}, cross it log λ apart`;
}

const STOPS = {
  infinity: 'Then it leaves the table through its arc at infinity',
  cusp: 'Then it runs straight into a cusp',
};

/**
 * The billiard in words: the bounces as a word in the generators, split into eras for the
 * modular chamber; how the run ended; the BKL parameter as a continued fraction, whose terms are
 * the lengths of the eras; the walk in the graph.
 */
export function billiardText(b: Billiard, names: string[], walked: number): string[] {
  const walls = Array.from(b.walls);
  const shown = 24;
  const m = b.modular;
  // An epoch begins at each bounce off x = 0, and is the last of its era if u is then below 2.
  const epochs = m ? walls.flatMap((w, i) => (w === m.farey ? [i] : [])) : [];
  const u = (i: number) => Math.max(Math.abs(m!.u[i]), 1 / Math.abs(m!.u[i]));
  const eras = new Set(epochs.filter((_, k) => k > 0 && u(epochs[k - 1]) < 2));
  const word = walls
    .slice(0, shown)
    .map((w, i) => (eras.has(i) ? ` · ${names[w]}` : names[w]))
    .join('');
  const count = `${walls.length} bounce${walls.length === 1 ? '' : 's'}`;
  const lines = [`${count}: ${word}${walls.length > shown ? '…' : ''}`];
  if (b.end) lines.push(STOPS[b.end]);
  if (epochs.length) {
    const first = u(epochs[0]);
    lines.push(`u = ${first.toFixed(4)} = ${continuedFraction(first)}: the lengths of the eras`);
  }
  if (walked > 1) lines.push(`The roots wₖ⁻¹β walk ${walked} roots of the graph`);
  return lines;
}

/** [a0; a1, a2, …] to a few terms. */
function continuedFraction(x: number, terms = 5): string {
  const digits: number[] = [];
  for (let i = 0; i < terms; i++) {
    const a = Math.floor(x);
    digits.push(a);
    if (x - a < 1e-9) break;
    x = 1 / (x - a);
  }
  return `[${digits[0]}; ${digits.slice(1).join(', ')}, …]`;
}
