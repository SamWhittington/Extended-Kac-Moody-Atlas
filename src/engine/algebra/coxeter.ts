import { complexEigen } from '../linalg/eigen';

/** A plane on which w acts as the rotation by `angle`; x, y span it, x + iy an eigenvector. */
export interface RotationPlane {
  angle: number;
  x: number[];
  y: number[];
}

/**
 * Planes rotated by the real matrix m (eigenvalues e^{iφ}, 0 < φ < π), by increasing angle. A
 * Jordan block at 1 (affine Coxeter elements) splits numerically into 1 ± iε, ε ~ 1e-8: angles
 * that small are not rotations.
 */
export function rotationPlanes(m: number[][]): RotationPlane[] {
  return complexEigen(m)
    .upper.filter(
      (e) => Math.abs(Math.hypot(e.re, e.im) - 1) < 1e-6 && Math.atan2(e.im, e.re) > 1e-5,
    )
    .map((e) => ({ angle: Math.atan2(e.im, e.re), x: e.x, y: e.y }))
    .sort((a, b) => a.angle - b.angle);
}

/**
 * Coxeter elements. On a bipartite diagram (every tree, and the even cycles A_r^(1), r odd) we use
 * the bipartite class c_X c_Y; otherwise the basis order. Only the A_{r≥2} towers contain a cycle,
 * and there the conjugacy class matters (see the paper).
 */
export function coxeterOrder(cartan: number[][]): { order: number[]; bipartite: boolean } {
  const n = cartan.length;
  const colour = Array<number>(n).fill(-1);
  let bipartite = true;
  for (let s = 0; s < n; s++) {
    if (colour[s] >= 0) continue;
    colour[s] = 0;
    const stack = [s];
    while (stack.length) {
      const i = stack.pop()!;
      for (let j = 0; j < n; j++) {
        if (i === j || cartan[i][j] === 0) continue;
        if (colour[j] < 0) {
          colour[j] = 1 - colour[i];
          stack.push(j);
        } else if (colour[j] === colour[i]) bipartite = false;
      }
    }
  }
  const basis = [...Array(n).keys()];
  if (!bipartite) return { order: basis, bipartite };
  return {
    order: [...basis.filter((i) => colour[i] === 0), ...basis.filter((i) => colour[i] === 1)],
    bipartite,
  };
}

/** Integer matrix of w = s_{order[0]} ⋯ s_{order[N−1]} on coefficient vectors. */
export function coxeterMatrix(cartan: number[][], order: number[]): number[][] {
  let w: number[][] = cartan.map((_, i) => cartan.map((_, j) => (i === j ? 1 : 0)));
  for (const i of order) {
    // w ← w s_i, where s_i = 1 − e_i (row i of A).
    w = w.map((row) => row.map((x, j) => x - row[i] * cartan[i][j]));
  }
  return w;
}
