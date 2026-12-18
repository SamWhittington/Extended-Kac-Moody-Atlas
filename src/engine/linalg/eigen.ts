import {
  CholeskyDecomposition,
  EigenvalueDecomposition,
  Matrix,
  inverse as mlInverse,
  solve as mlSolve,
} from 'ml-matrix';

export interface SymmetricEigen {
  /** Ascending. */
  values: number[];
  /** vectors[k] is the unit eigenvector of values[k]. */
  vectors: number[][];
}

export function symmetricEigen(m: number[][]): SymmetricEigen {
  const evd = new EigenvalueDecomposition(new Matrix(m), { assumeSymmetric: true });
  const V = evd.eigenvectorMatrix;
  const order = evd.realEigenvalues.map((v, k) => [v, k]).sort((a, b) => a[0] - b[0]);
  return {
    values: order.map(([v]) => v),
    vectors: order.map(([, k]) => V.getColumn(k)),
  };
}

export interface ComplexEigenvector {
  re: number;
  im: number;
  /** v = x + i y with M v = (re + i im) v. */
  x: number[];
  y: number[];
}

/** Eigenvalues of a real matrix, and the eigenvectors of those with im > 0. */
export function complexEigen(m: number[][]): {
  values: [number, number][];
  upper: ComplexEigenvector[];
} {
  const M = new Matrix(m);
  const evd = new EigenvalueDecomposition(M);
  const re = evd.realEigenvalues;
  const im = evd.imaginaryEigenvalues;
  const V = evd.eigenvectorMatrix;
  const upper: ComplexEigenvector[] = [];
  for (let k = 0; k < re.length; k++) {
    if (im[k] <= 0) continue;
    const a = V.getColumn(k);
    const b = V.getColumn(k + 1);
    // The storage convention of the pair is checked rather than assumed: M(a + ib) = λ(a + ib)?
    const y =
      residual(M, a, b, re[k], im[k]) <=
      residual(
        M,
        a,
        b.map((t) => -t),
        re[k],
        im[k],
      )
        ? b
        : b.map((t) => -t);
    upper.push({ re: re[k], im: im[k], x: a, y });
  }
  return { values: re.map((r, k) => [r, im[k]]), upper };
}

function residual(M: Matrix, x: number[], y: number[], re: number, im: number): number {
  const Mx = M.mmul(Matrix.columnVector(x)).getColumn(0);
  const My = M.mmul(Matrix.columnVector(y)).getColumn(0);
  let s = 0;
  for (let i = 0; i < x.length; i++) {
    s += (Mx[i] - (re * x[i] - im * y[i])) ** 2 + (My[i] - (im * x[i] + re * y[i])) ** 2;
  }
  return s;
}

/** Lower triangular L with L Lᵀ = m (m positive definite). */
export function cholesky(m: number[][]): number[][] {
  return new CholeskyDecomposition(new Matrix(m)).lowerTriangularMatrix.to2DArray();
}

export function solve(m: number[][], b: number[]): number[] {
  return mlSolve(new Matrix(m), Matrix.columnVector(b)).getColumn(0);
}

export function inverse(m: number[][]): number[][] {
  return mlInverse(new Matrix(m)).to2DArray();
}
