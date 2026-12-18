import type { AlgebraInfo, CoxeterInfo } from '../api';
import { complexEigen, symmetricEigen } from '../linalg/eigen';
import { charpoly, determinant, formatFraction } from '../linalg/exact';
import { factorCyclotomic } from '../linalg/polynomial';
import { positiveRoots } from '../roots/enumerate';
import type { Algebra } from './algebra';
import { latticeInfo } from './lattice';
import { coxeterMatrix, coxeterOrder, rotationPlanes } from './coxeter';
import { kindOf, nodeLabel, specName } from '../../spec';

export function describe(alg: Algebra): AlgebraInfo {
  const { spec, cartan, gram, den, size } = alg;
  const kind = kindOf(spec);
  return {
    name: specName(spec),
    aliases: aliases(alg),
    kind,
    labels: cartan.map((_, i) => nodeLabel(i, alg.r)),
    cartan,
    norms: gram.map((row, i) => row[i] / den),
    orbits: alg.orbits,
    signature: signature(gram.map((row) => row.map((g) => g / den))),
    determinant: formatFraction(determinant(gram), BigInt(den) ** BigInt(size)),
    coxeter: coxeterInfo(cartan),
    lattice: latticeInfo(alg),
    winding: windingCycle(alg),
    parity: parityRoot(alg),
    finite: kind === 'finite' ? finiteInfo(alg) : null,
  };
}

function signature(gram: number[][]): [number, number, number] {
  const tol = 1e-9;
  const { values } = symmetricEigen(gram);
  return [
    values.filter((v) => v > tol).length,
    values.filter((v) => v < -tol).length,
    values.filter((v) => Math.abs(v) <= tol).length,
  ];
}

function coxeterInfo(cartan: number[][]): CoxeterInfo {
  const { order, bipartite } = coxeterOrder(cartan);
  const w = coxeterMatrix(cartan, order);
  const poly = charpoly(w);
  const { text, rest } = factorCyclotomic(poly);
  // All roots of unity: ρ = 1 exactly (the eigensolver is only good to √ε on a Jordan block).
  const radius =
    rest.length === 1
      ? 1
      : Math.max(...complexEigen(w).values.map(([re, im]) => Math.hypot(re, im)));
  return {
    order,
    bipartite,
    polynomial: poly.map(Number),
    factorisation: text,
    spectralRadius: radius,
    planeAngles: rotationPlanes(w).map((p) => p.angle),
  };
}

function finiteInfo(alg: Algebra) {
  const positive = positiveRoots(alg.cartan, alg.orbits, {
    depth: Infinity,
    maxRoots: Infinity,
  }).count;
  return {
    coxeterNumber: (2 * positive) / alg.r,
    positiveRoots: positive,
    dimension: alg.r + 2 * positive,
  };
}

function aliases({ spec }: Algebra): string[] {
  const base = `${spec.family}${spec.rank}`;
  const names: Record<string, string> = { 'E8+1': 'E10', 'E8+2': 'E11', 'A1+1': 'AE3' };
  const out = [names[specName(spec)]];
  if (spec.twist) return [];
  if (spec.ext === 1) out.push(`${base}++`);
  if (spec.ext === 2) out.push(`${base}+++`);
  return out.filter((s): s is string => s !== undefined);
}

/** The winding cycle of A_r (r ≥ 2) round the cycle α_1 … α_r, α_0 of its affine diagram. */
function windingCycle({ spec, r, size }: Algebra): number[][] | null {
  if (spec.family !== 'A' || spec.twist || r < 2 || spec.ext === null) return null;
  const unit = (i: number) => Array.from({ length: size }, (_, k) => (k === i ? 1 : 0));
  const sum = (i: number, j: number) => unit(i).map((x, k) => x + unit(j)[k]);
  // Around the cycle 0, 1, …, r − 1, r (α_1 … α_r are indices 0 … r − 1, α_0 is index r).
  return Array.from({ length: r + 1 }, (_, i) => [unit(i), sum(i, (i + 1) % (r + 1))]).flat();
}

/**
 * α_L for A_1, B_2 and C_r beyond the finite: the long roots form two W-orbits, told apart by
 * the parity of the α_L^∨-coefficient of β^∨ (Sect. 4.1). α_1 for A_1 and B_2, α_r for C_r.
 * Duality does not preserve it (Sect. 9): untwisted types only.
 */
function parityRoot({ spec }: Algebra): number | null {
  if (spec.ext === null || spec.twist) return null;
  if ((spec.family === 'A' && spec.rank === 1) || (spec.family === 'B' && spec.rank === 2))
    return 0;
  return spec.family === 'C' ? spec.rank - 1 : null;
}
