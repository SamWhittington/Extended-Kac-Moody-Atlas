import { buildAlgebra } from '../../engine/algebra/algebra';
import { symmetricEigen } from '../../engine/linalg/eigen';
import { parseSpec } from '../../spec';

/** The masses of the affine Toda theory of a simply laced algebra: the lowest eigenvector of its Cartan matrix. */
export function massesOf(name: string): number[] {
  const { cartan } = buildAlgebra(parseSpec(name)!);
  const lowest = symmetricEigen(cartan)
    .vectors[0].map(Math.abs)
    .sort((a, b) => a - b);
  return lowest.map((x) => x / lowest[0]);
}
