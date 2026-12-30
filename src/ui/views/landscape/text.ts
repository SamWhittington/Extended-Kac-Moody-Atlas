import type { AlgebraSpec, Subgroup, Valley } from '../../../engine/api';
import type { BallState } from '../../../render/landscape/Ball';
import { algebraName } from '../../format';
import { coxeterSymbol } from '../coxeterSymbol';

/** Where the point y lies. */
const PLACE = { hyperbolic: '(y, y) = −1', euclidean: '(δ, y) = 1', spherical: '(y, y) = 1' };

/** Which roots the potential is a sum over. */
export function sumText(spec: AlgebraSpec, group: Subgroup): string {
  const whole = group.standard && group.roots[0].length === 3;
  const roots = whole
    ? `all real roots of ${algebraName(spec)}`
    : `the real roots of the slice ${coxeterSymbol(group.cartan)}`;
  return `V(y) = Σ g / (β, y)² over ${roots}, ${PLACE[group.geometry]}`;
}

/** Proved for the real roots of g⁺ⁿ, n ≥ 1, if the rank of g is 2 or more, and for A₁ if n ≥ 8. */
export const diverges = ({ rank, ext, twist }: AlgebraSpec): boolean =>
  !twist && (ext ?? 0) >= (rank > 1 ? 1 : 8);

/** The least value and where it is, for the names of the three roots. */
export function valleyText(valley: Valley | null, names: string[]): string {
  if (!valley) return 'V has no least value: it falls to 0 along the chamber';
  const { value, pairings, modular } = valley;
  const at = modular
    ? `z = ${modular[0].toFixed(3)} + ${modular[1].toFixed(3)}i in the modular triangle`
    : pairings.map((c, i) => `(${names[i]}, y) = ${c.toFixed(3)}`).join(', ');
  return `Least value ${number(value)}, at ${at}`;
}

/** The ball, or else the potential under the pointer: in the ground as drawn (see docs/landscape.md). */
export function hereText(ball: BallState | null, value: number | null): string {
  if (ball?.gone) return 'The ball has left through an open end of the chamber';
  const sure = (x: number) => (x < 10 ? 1 : 0);
  if (ball) {
    const { energy, kinetic } = ball;
    const [all, part] = [energy, kinetic].map((x) => number(x, sure(energy)));
    return `The ball: energy ≈ ${all}, of which ${part} kinetic`;
  }
  return value === null
    ? 'Point at the ground to read V, tap it to drop a ball'
    : `V ≈ ${number(value, sure(value))} at the pointer`;
}

/** The roots of the three that lie in an orbit. */
export const orbitText = (orbit: number, orbits: number[], names: string[]): string =>
  names.filter((_, i) => orbits[i] === orbit).join(', ');

const number = (x: number, digits = 2) =>
  x < 1e6 ? x.toFixed(x < 1000 ? digits : 0) : 'over a million';
