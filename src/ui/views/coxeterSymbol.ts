import { mLabel } from '../format';

/**
 * A short name for a Coxeter simplex group: (p, q, r) for triangles; for tetrahedra the bracket
 * [p, q, r] of a linear diagram or [(p, q, r, s)] of a cycle, otherwise null.
 */
export function coxeterSymbol(m: number[][]): string | null {
  const n = m.length;
  const order = (x: number) => (x === 0 ? Infinity : x);
  if (n === 3) {
    const angles = [m[1][2], m[0][2], m[0][1]].sort((a, b) => order(a) - order(b));
    return `(${angles.map(mLabel).join(', ')})`;
  }
  const nbrs = m.map((row, i) => row.flatMap((x, j) => (i !== j && x !== 2 ? [j] : [])));
  const edges = nbrs.reduce((s, l) => s + l.length, 0) / 2;
  const ends = nbrs.flatMap((l, i) => (l.length === 1 ? [i] : []));
  if (edges === n - 1 && ends.length === 2) {
    const path = [ends[0]];
    while (path.length < n) path.push(nbrs[path.at(-1)!].find((j) => !path.includes(j))!);
    const labels = path.slice(1).map((v, k) => mLabel(m[path[k]][v]));
    const [a, b] = [labels.join(', '), [...labels].reverse().join(', ')];
    return `[${a < b ? a : b}]`;
  }
  if (edges === n && nbrs.every((l) => l.length === 2)) {
    const cycle = [0];
    while (cycle.length < n) cycle.push(nbrs[cycle.at(-1)!].find((j) => !cycle.includes(j))!);
    return `[(${cycle.map((v, k) => mLabel(m[v][cycle[(k + 1) % n]])).join(', ')})]`;
  }
  return null;
}
