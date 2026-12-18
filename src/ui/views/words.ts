import type { AlgebraInfo, ChamberGraph, Subgroup } from '../../engine/api';
import { subscript } from '../format';

/** Names of the generating roots of a subgroup: α₁, α₀, α₋₁ for simple roots, else β₁, β₂, β₃. */
export function rootNames(group: Subgroup, info: AlgebraInfo): string[] {
  return group.roots.map((r, j) => {
    const simple = r.reduce((s, c) => s + c, 0) === 1 ? r.indexOf(1) : -1;
    return simple >= 0 ? `α${subscript(info.labels[simple])}` : `β${subscript(j + 1)}`;
  });
}

/** The reflections in them: s₁ for α₁, s_{β₁} written r₁. */
export function generatorNames(group: Subgroup, info: AlgebraInfo): string[] {
  return rootNames(group, info).map((name) =>
    name[0] === 'α' ? `s${name.slice(1)}` : `r${name.slice(1)}`,
  );
}

/** The word of w, with root v = w⁻¹β: the generators along the tree from β to v. */
export function wordOf(graph: ChamberGraph, v: number): number[] {
  const word: number[] = [];
  for (let u = v; graph.parent[u] >= 0; u = graph.parent[u]) word.push(graph.parentGen[u]);
  return word.reverse();
}

/** Generators are conjugate when joined by bonds m = 3, directly or through the third one. */
function sameOrbit(coxeter: number[][], a: number, b: number): boolean {
  const c = 3 - a - b;
  return a === b || coxeter[a][b] === 3 || (coxeter[a][c] === 3 && coxeter[c][b] === 3);
}

/** One generator per orbit (the first): conjugate generators give the same graph. */
export function orbitRepresentatives(coxeter: number[][]): number[] {
  return [0, 1, 2].filter((i) => ![0, 1, 2].some((j) => j < i && sameOrbit(coxeter, j, i)));
}

/** The representative of the orbit of generator i. */
export function representative(coxeter: number[][], i: number): number {
  return [0, 1, 2].find((j) => sameOrbit(coxeter, j, i))!;
}
