/** A symmetric matrix of bandwidth `width`: row i holds the entries (i, i − width) … (i, i). */
export interface Band {
  size: number;
  width: number;
  data: Float64Array;
}

export function bandMatrix(size: number, width: number): Band {
  return { size, width, data: new Float64Array(size * (width + 1)) };
}

/** Add x to the entries (i, j) and (j, i). */
export function addTo(m: Band, i: number, j: number, x: number): void {
  const [r, c] = i > j ? [i, j] : [j, i];
  m.data[r * (m.width + 1) + m.width - r + c] += x;
}

/** out = m x. */
export function bandTimes(m: Band, x: Float64Array, out: Float64Array): void {
  const { size, width, data } = m;
  out.fill(0);
  for (let i = 0; i < size; i++) {
    const row = i * (width + 1) + width - i;
    let s = data[row + i] * x[i];
    for (let j = Math.max(0, i - width); j < i; j++) {
      const a = data[row + j];
      s += a * x[j];
      out[j] += a * x[i];
    }
    out[i] += s;
  }
}

/** The Cholesky factor L (lower triangular, L Lᵀ = m) of a positive definite band matrix. */
export function bandCholesky(m: Band): Band {
  const { size, width } = m;
  const L = m.data.slice();
  for (let i = 0; i < size; i++) {
    const ri = i * (width + 1) + width - i;
    const first = Math.max(0, i - width);
    for (let j = first; j <= i; j++) {
      const rj = j * (width + 1) + width - j;
      let s = L[ri + j];
      for (let k = Math.max(first, j - width); k < j; k++) s -= L[ri + k] * L[rj + k];
      if (j < i) L[ri + j] = s / L[rj + j];
      else {
        if (!(s > 0)) throw new RangeError('the matrix is not positive definite');
        L[ri + i] = Math.sqrt(s);
      }
    }
  }
  return { size, width, data: L };
}

/** Solve L Lᵀ x = b in place. */
export function bandSolve(L: Band, b: Float64Array): void {
  const { size, width, data } = L;
  for (let i = 0; i < size; i++) {
    const row = i * (width + 1) + width - i;
    let s = b[i];
    for (let j = Math.max(0, i - width); j < i; j++) s -= data[row + j] * b[j];
    b[i] = s / data[row + i];
  }
  for (let i = size - 1; i >= 0; i--) {
    const row = i * (width + 1) + width - i;
    const x = (b[i] /= data[row + i]);
    for (let j = Math.max(0, i - width); j < i; j++) b[j] -= data[row + j] * x;
  }
}
