import { Matrix, SingularValueDecomposition } from 'ml-matrix';

/** An orthonormal basis of the vectors that a square matrix takes to zero, up to `tol`. */
export function nullspace(m: number[][], tol = 1e-7): number[][] {
  const svd = new SingularValueDecomposition(new Matrix(m));
  const V = svd.rightSingularVectors;
  return svd.diagonal.flatMap((s, k) => (s < tol ? [V.getColumn(k)] : []));
}
