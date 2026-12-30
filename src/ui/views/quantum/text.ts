import type { Drum, Subgroup } from '../../../engine/api';
import { coxeterSymbol } from '../coxeterSymbol';
import type { QuantumOptions } from '../../options/quantum';

/** 4 cos² of the angles of the table, ascending; more where two walls do not meet. */
const angles = ({ cartan }: Subgroup) =>
  [
    [1, 2],
    [0, 2],
    [0, 1],
  ]
    .map(([i, j]) => cartan[i][j] * cartan[j][i])
    .sort((a, b) => a - b)
    .join();

/** The triangle (2, 3, ∞), whose waves odd in its mirrors are Maass forms. */
const MODULAR = '0,1,4';

/** The lowest energy of each Euclidean triangle, in the unit in which all are whole numbers (Lamé). */
const LOWEST: Record<string, number> = { '1,1,1': 3, '0,2,2': 5, '0,1,3': 7 };

/** What is shown: the level and its energy, exact on the sphere and the plane. */
export function waveText(
  { energies, frequencies }: Drum,
  group: Subgroup,
  mode: QuantumOptions['mode'],
  level: number,
  other: number,
): string {
  const { geometry } = group;
  // On the sphere the frequency is l + ½ for a whole number l.
  const degree = (n: number) => Math.round(frequencies[n - 1] - 0.5);
  // The Euclidean plane has no unit of length: energies are told by their ratios.
  const lowest = LOWEST[angles(group)];
  const whole = (n: number) => Math.round((lowest * energies[n - 1]) / energies[0]);
  // How much too high the energies may be (see docs/quantum.md).
  const error = (n: number) => 4e-4 * energies[n - 1] * (energies[n - 1] / energies.at(-1)!) ** 4;
  const sure = (x: number, by: number, most: number) =>
    x.toFixed(Math.max(0, Math.min(most, Math.floor(-Math.log10(2 * by)))));
  const frequency = (n: number) => {
    if (geometry === 'spherical') return String(degree(n) + 0.5);
    if (geometry === 'euclidean') return `${Math.sqrt(whole(n) / lowest).toFixed(4)} ω₁`;
    return sure(frequencies[n - 1], error(n) / (2 * frequencies[n - 1]), 4);
  };
  if (mode === 'packet') return `A packet of ${energies.length} standing waves`;
  if (mode === 'mix' && other !== level)
    return `Levels ${level} and ${other}: frequencies ${frequency(level)} and ${frequency(other)}`;
  if (geometry === 'spherical') {
    const l = degree(level);
    return `Level ${level}: E = ${l * (l + 1)} · E = l(l + 1), l = ${l}`;
  }
  if (geometry === 'euclidean') {
    const e = whole(level);
    return `Level ${level}: E = ${e % lowest ? `${e}/${lowest}` : e / lowest} E₁, E₁ being the lowest`;
  }
  const name = angles(group) === MODULAR ? ' · an odd Maass cusp form' : '';
  return `Level ${level}: E ≈ ${sure(energies[level - 1], error(level), 3)} · E = ¼ + R², R ≈ ${frequency(level)}${name}`;
}

/** The table. */
export function tableText(group: Subgroup): string {
  const triangle = `${group.geometry[0].toUpperCase()}${group.geometry.slice(1)} triangle ${coxeterSymbol(group.cartan)}`;
  return group.volume === 'infinite'
    ? `${triangle}, closed by a wall at the waist of each funnel`
    : triangle;
}
