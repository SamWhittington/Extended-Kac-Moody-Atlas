import type { AlgebraInfo, LatticeSky, Subgroup } from '../../../engine/api';
import type { StarPick } from '../../../render/sky/SkyRenderer';
import { count, int, rootString, superscript } from '../../format';
import { coxeterSymbol } from '../coxeterSymbol';

/** A number that may be too small or too large for a double, from its logarithm, with a power of ten. */
function scientific(log: number): string {
  const power = Math.floor(log / Math.LN10);
  return `${Math.exp(log - power * Math.LN10).toFixed(1)} × 10${superscript(power)}`;
}

/** The speed that belongs to a rapidity, as a part of that of light. */
export function speedText(rapidity: number): string {
  const speed = Math.tanh(rapidity);
  if (speed < 0.999) return `${speed.toFixed(3)} c`;
  return `(1 − ${scientific(Math.LN2 - 2 * rapidity)}) c`;
}

/** The positive one of the two null roots ±δ, given over the generators, over the simple roots. */
function nullRoot(delta: number[], group: Subgroup, info: AlgebraInfo): string {
  const coords = info.labels.map((_, i) => group.roots.reduce((s, r, j) => s + delta[j] * r[i], 0));
  const sign = coords.some((c) => c < 0) ? -1 : 1;
  return rootString(
    coords.map((c) => sign * c),
    info.labels,
  );
}

/** What the stars are. */
export function skyText(sky: LatticeSky, group: Subgroup, info: AlgebraInfo): string[] {
  if (sky.shape === 'point') {
    const delta = sky.cartan.map((_, i) => Math.round(sky.roots[4 * i] * sky.stars[0]));
    return [
      'The null roots of this group are the multiples of one: a single star',
      `It is ${nullRoot(delta, group, info)}`,
    ];
  }
  const where = sky.dense
    ? { sphere: 'all over the sky', circle: 'on one great circle' }
    : { sphere: 'crowding to a fractal', circle: 'near a Cantor set on a circle' };
  return [
    `W${coxeterSymbol(sky.cartan)}: ${count(sky.count)} of its null roots, ${where[sky.shape]}`,
  ];
}

/** What each step of the flight does, which leaves the picture as it was. */
export function flightText({ shape, flight }: LatticeSky): string {
  const w = shape === 'circle' ? 'w²' : 'w';
  return `With each step of ${w}, a rapidity of ${flight!.length.toFixed(3)}, the stars stand as before`;
}

export const linesText = ({ product }: LatticeSky): string =>
  `Lines join null roots with (δ, δ′) = ${int(Number(product!.toFixed(3)))}, the largest product of two different stars`;

/** The star under the pointer: its null root, and what is seen of it. */
export function starText(star: StarPick, group: Subgroup, info: AlgebraInfo): [string, string] {
  const { root, energy, shift } = star;
  const factor = Math.abs(shift) < 7 ? Math.exp(shift).toPrecision(3) : scientific(shift);
  const colour = shift > 0 ? 'blueshifted' : 'redshifted';
  return [
    root ? nullRoot(root, group, info) : 'a null root with very large coefficients',
    `energy ${energy.toPrecision(4)} · ${Math.abs(shift) < 5e-4 ? 'as at the start' : `${colour}, × ${factor}`}`,
  ];
}
