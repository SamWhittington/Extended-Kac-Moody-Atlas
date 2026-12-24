import type { Drum, Subgroup } from '../../../engine/api';
import { coxeterSymbol } from '../coxeterSymbol';
import type { QuantumOptions } from '../../options/quantum';

/** The label of the frequency: E is its square, up to a shift by the curvature. */
const ENERGY = {
  hyperbolic: (w: string) => `E = ¼ + R², R = ${w}`,
  spherical: (w: string) => `E = l(l + 1), l = ${w}`,
};

/** The modular triangle (2, 3, ∞), whose waves odd in its mirrors are Maass forms. */
const isModular = (g: Subgroup) =>
  [
    [1, 2],
    [0, 2],
    [0, 1],
  ]
    .map(([i, j]) => g.cartan[i][j] * g.cartan[j][i])
    .sort((a, b) => a - b)
    .join() === '0,1,4';

/** What is shown: the level and its energy. */
export function waveText(
  drum: Drum,
  group: Subgroup,
  mode: QuantumOptions['mode'],
  level: number,
  other: number,
): string {
  const frequency = (n: number) => {
    const w = drum.frequencies[n - 1];
    if (group.geometry === 'euclidean') return `${(w / drum.frequencies[0]).toFixed(4)} ω₁`;
    // On the sphere the frequency is l + ½ for a whole number l.
    return group.geometry === 'spherical' ? String(Math.round(w - 0.5)) : w.toFixed(4);
  };
  if (mode === 'packet') return `A packet of ${drum.energies.length} standing waves`;
  if (mode === 'mix' && other !== level)
    return `Levels ${level} and ${other}: frequencies ${frequency(level)} and ${frequency(other)}`;
  const e = drum.energies[level - 1];
  // The Euclidean plane has no unit of length: energies are told by their ratios.
  if (group.geometry === 'euclidean')
    return `Level ${level}: E = ${ratio(e / drum.energies[0])} E₁, E₁ being the lowest`;
  const name = isModular(group) ? ' · an odd Maass cusp form' : '';
  return `Level ${level}: E = ${e.toFixed(e < 1000 ? 3 : 1)} · ${ENERGY[group.geometry](frequency(level))}${name}`;
}

/** A ratio of energies of a Euclidean triangle, a fraction with the denominator 3, 5 or 7. */
function ratio(x: number): string {
  const d = [1, 3, 5, 7].find((n) => Math.abs(n * x - Math.round(n * x)) < 2e-3 * n * x ** 0.5);
  return d === undefined
    ? x.toFixed(3)
    : d === 1
      ? String(Math.round(x))
      : `${Math.round(d * x)}/${d}`;
}

/** The table. */
export function tableText(group: Subgroup): string {
  const triangle = `${group.geometry[0].toUpperCase()}${group.geometry.slice(1)} triangle ${coxeterSymbol(group.cartan)}`;
  return group.volume === 'infinite'
    ? `${triangle}, closed by a wall at the waist of each funnel`
    : triangle;
}
