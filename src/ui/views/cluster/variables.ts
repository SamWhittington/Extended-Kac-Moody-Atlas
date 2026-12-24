import type { AlgebraInfo, ClusterFan, Subgroup } from '../../../engine/api';
import { rootString, subscript } from '../../format';

/**
 * A cluster variable: x₁, x₂, x₃ of the first cluster, or else x[β] with its denominator β, a
 * positive real root of the slice, in the simple roots of the algebra.
 */
export function variableName(
  fan: ClusterFan,
  seed: number,
  k: number,
  info: AlgebraInfo,
  group: Subgroup,
): string {
  const d = fan.denominators.subarray(9 * seed + 3 * k, 9 * seed + 3 * k + 3);
  const first = d.indexOf(-1);
  if (first >= 0) return `x${subscript(first + 1)}`;
  const root = info.labels.map((_, i) => group.roots.reduce((s, beta, j) => s + d[j] * beta[i], 0));
  return `x[${rootString(root, info.labels)}]`;
}

/** Whether the arrows of an orientation close into a cycle, which only a triangle can. */
export function isCyclic(cartan: number[][], orientation: number): boolean {
  const triangle = cartan[0][1] !== 0 && cartan[0][2] !== 0 && cartan[1][2] !== 0;
  return triangle && ((orientation & 7) === 0b010 || (orientation & 7) === 0b101);
}
