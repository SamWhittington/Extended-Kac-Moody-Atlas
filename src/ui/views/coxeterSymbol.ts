import { bondLabel } from '../format';

/**
 * A short name for a reflection group from its Cartan matrix: (p, q, r) for triangles; for
 * tetrahedra the bracket [p, q, r] of a linear diagram, [(p, q, r, s)] of a cycle, or else the
 * six dihedral labels {…} as in the paper. Labels: m, ∞ for parallel mirrors, ‖d for mirrors at
 * distance d.
 */
export function coxeterSymbol(cartan: number[][]): string {
  const n = cartan.length;
  const p = (i: number, j: number) => cartan[i][j] * cartan[j][i];
  if (n === 3) {
    // The Cartan product orders bonds by m, then ∞, then by the distance between the mirrors.
    const products = [p(1, 2), p(0, 2), p(0, 1)].sort((a, b) => a - b);
    return `(${products.map(bondLabel).join(', ')})`;
  }
  const nbrs = cartan.map((_, i) => cartan.flatMap((_, j) => (i !== j && p(i, j) ? [j] : [])));
  const edges = nbrs.reduce((s, l) => s + l.length, 0) / 2;
  const ends = nbrs.flatMap((l, i) => (l.length === 1 ? [i] : []));
  if (edges === n - 1 && ends.length === 2) {
    const path = [ends[0]];
    while (path.length < n) path.push(nbrs[path.at(-1)!].find((j) => !path.includes(j))!);
    const labels = path.slice(1).map((v, k) => bondLabel(p(path[k], v)));
    const [a, b] = [labels.join(', '), [...labels].reverse().join(', ')];
    return `[${a < b ? a : b}]`;
  }
  if (edges === n && nbrs.every((l) => l.length === 2)) {
    const cycle = [0];
    while (cycle.length < n) cycle.push(nbrs[cycle.at(-1)!].find((j) => !cycle.includes(j))!);
    // The same name wherever one begins and whichever way one goes round.
    const labels = cycle.map((v, k) => bondLabel(p(v, cycle[(k + 1) % n])));
    const names = [labels, [...labels].reverse()].flatMap((l) =>
      l.map((_, k) => [...l.slice(k), ...l.slice(0, k)].join(', ')),
    );
    return `[(${names.sort()[0]})]`;
  }
  const all = cartan.flatMap((_, i) => cartan.flatMap((_, j) => (i < j ? [p(i, j)] : [])));
  return `{${all
    .sort((a, b) => a - b)
    .map(bondLabel)
    .join(', ')}}`;
}
