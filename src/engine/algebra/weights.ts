import { positiveRoots } from '../roots/enumerate';
import type { Algebra } from './algebra';

/**
 * Finite-dimensional representations of a semisimple Lie algebra through their weights. A weight μ
 * is its labels ⟨μ, α_i^∨⟩, the coefficients over the fundamental weights.
 */
export interface WeightTheory {
  size: number;
  cartan: number[][];
  /** Half the squared length of each simple root, up to a common factor. */
  halves: number[];
  /** The positive roots, as coefficients over the simple roots and as weights. */
  roots: { coefficients: number[]; labels: number[] }[];
}

export type Weight = number[];

const add = (a: number[], b: number[], k = 1) => a.map((x, i) => x + k * b[i]);
const isZero = (a: number[]) => a.every((x) => x === 0);

export function weightTheory({
  cartan,
  gram,
  orbits,
  size,
}: Pick<Algebra, 'cartan' | 'gram' | 'orbits' | 'size'>): WeightTheory {
  const set = positiveRoots(cartan, orbits, { depth: Infinity, maxRoots: Infinity });
  const roots = Array.from({ length: set.count }, (_, v) => {
    const coefficients = Array.from(set.coords.subarray(v * size, (v + 1) * size));
    return { coefficients, labels: toLabels(cartan, coefficients) };
  });
  return { size, cartan, halves: gram.map((row, i) => row[i] / 2), roots };
}

/** The labels of Σ c_i α_i. */
export const toLabels = (cartan: number[][], c: number[]): Weight =>
  cartan.map((row) => row.reduce((s, a, j) => s + a * c[j], 0));

/** (μ, α) for a weight and a combination α = Σ c_i α_i of simple roots. */
const pair = (g: WeightTheory, mu: Weight, c: number[]) =>
  c.reduce((s, x, i) => s + x * mu[i] * g.halves[i], 0);

/** Weyl's formula: ∏ (λ + ρ, α) / (ρ, α) over the positive roots. */
export function dimension(g: WeightTheory, lambda: Weight): number {
  const rho = lambda.map(() => 1);
  const shifted = add(lambda, rho);
  let d = 1;
  for (const { coefficients: c } of g.roots) d *= pair(g, shifted, c) / pair(g, rho, c);
  return Math.round(d);
}

/** s_i μ = μ − μ_i α_i. */
function reflected(g: WeightTheory, mu: Weight, i: number): Weight {
  const k = mu[i];
  return mu.map((x, j) => x - k * g.cartan[j][i] + 0);
}

/** The dominant weight in the Weyl orbit of μ. */
export function dominant(g: WeightTheory, mu: Weight): Weight {
  for (;;) {
    const i = mu.findIndex((x) => x < 0);
    if (i < 0) return mu;
    mu = reflected(g, mu, i);
  }
}

/** The images of a dominant weight under the Weyl group: down from it, a reflection at a time. */
export function weylOrbit(g: WeightTheory, lambda: Weight): Weight[] {
  const seen = new Set([lambda.join()]);
  const found = [lambda];
  for (const mu of found) {
    for (let i = 0; i < g.size; i++) {
      if (mu[i] <= 0) continue;
      const next = reflected(g, mu, i);
      const key = next.join();
      if (seen.has(key)) continue;
      seen.add(key);
      found.push(next);
    }
  }
  return found;
}

/** The highest weight of the dual representation, −w₀λ. */
export const dual = (g: WeightTheory, lambda: Weight): Weight =>
  dominant(
    g,
    lambda.map((x) => -x + 0),
  );

/** The highest weight of the adjoint representation of a simple algebra: its highest root. */
export const adjoint = (g: WeightTheory): Weight =>
  g.roots.reduce((a, b) => (height(b.coefficients) > height(a.coefficients) ? b : a)).labels;

const height = (c: number[]) => c.reduce((s, x) => s + x, 0);

/**
 * The dominant weights of the representation with highest weight λ and their multiplicities, by
 * Freudenthal's formula
 *
 *   ((λ + ρ)² − (μ + ρ)²) m(μ) = 2 Σ_{α > 0} Σ_{k ≥ 1} (μ + kα, α) m(μ + kα).
 *
 * Every dominant weight below λ is reached by subtracting positive roots with all steps dominant.
 */
export function dominantWeights(
  g: WeightTheory,
  lambda: Weight,
): { weight: Weight; multiplicity: number }[] {
  // Below: λ − μ over the simple roots.
  const found = new Map([[lambda.join(), { weight: lambda, below: lambda.map(() => 0) }]]);
  for (const { weight, below } of found.values()) {
    for (const { coefficients, labels } of g.roots) {
      const next = add(weight, labels, -1);
      if (next.some((x) => x < 0) || found.has(next.join())) continue;
      found.set(next.join(), { weight: next, below: add(below, coefficients) });
    }
  }
  const multiplicity = new Map<string, number>();
  const ordered = [...found.values()].sort((a, b) => height(a.below) - height(b.below));
  for (const { weight: mu, below } of ordered) {
    if (isZero(below)) {
      multiplicity.set(mu.join(), 1);
      continue;
    }
    let sum = 0;
    for (const { coefficients: c, labels } of g.roots) {
      for (let k = 1; ; k++) {
        const up = add(mu, labels, k);
        const m = multiplicity.get(dominant(g, up).join());
        if (!m) break;
        sum += m * pair(g, up, c);
      }
    }
    // (λ + ρ)² − (μ + ρ)² = (λ − μ, λ + μ + 2ρ).
    const gap = pair(
      g,
      add(lambda, mu).map((x) => x + 2),
      below,
    );
    multiplicity.set(mu.join(), Math.round((2 * sum) / gap));
  }
  return ordered.map(({ weight }) => ({ weight, multiplicity: multiplicity.get(weight.join())! }));
}

/** The highest weights of the smallest representations, up to duality, by dimension. */
export function smallest(g: WeightTheory, many: number, largest: number): Weight[] {
  // A larger label makes a larger dimension, so that they come in order from a growing front.
  const front = [{ weight: Array<number>(g.size).fill(0), size: 1 }];
  const met = new Set([front[0].weight.join()]);
  const out: Weight[] = [];
  const shown = new Set<string>();
  while (front.length && out.length < many) {
    front.sort((a, b) => b.size - a.size || (a.weight.join() < b.weight.join() ? -1 : 1));
    const { weight } = front.pop()!;
    if (!isZero(weight) && !shown.has(dual(g, weight).join())) out.push(weight);
    shown.add(weight.join());
    for (let i = 0; i < g.size; i++) {
      const next = weight.map((x, j) => x + Number(i === j));
      if (met.has(next.join())) continue;
      met.add(next.join());
      const size = dimension(g, next);
      if (size <= largest) front.push({ weight: next, size });
    }
  }
  return out;
}

/**
 * The parts of a representation of g under a smaller algebra, from its weights there: the highest
 * weight that is left belongs to a part, whose weights are taken away.
 */
export function branching(
  small: WeightTheory,
  weights: Map<string, { weight: Weight; multiplicity: number }>,
): { weight: Weight; times: number }[] {
  const left = [...weights.values()]
    .filter(({ weight }) => weight.every((x) => x >= 0))
    .map((w) => ({ ...w, height: levelOf(small, w.weight) }))
    .sort((a, b) => b.height - a.height || (b.weight.join() > a.weight.join() ? 1 : -1));
  const parts: { weight: Weight; times: number }[] = [];
  const rest = new Map(left.map((w) => [w.weight.join(), w.multiplicity]));
  for (const { weight } of left) {
    const times = rest.get(weight.join())!;
    if (!times) continue;
    parts.push({ weight, times });
    for (const w of dominantWeights(small, weight)) {
      const key = w.weight.join();
      rest.set(key, rest.get(key)! - times * w.multiplicity);
    }
  }
  return parts;
}

/** (μ, ρ^∨), which grows with the dominance order. */
const levelOf = (g: WeightTheory, mu: Weight) =>
  g.roots.reduce((s, { coefficients, labels }) => {
    // 2ρ^∨ is the sum of the positive coroots α^∨ = 2α/(α, α).
    const norm = pair(g, labels, coefficients);
    return s + (2 * pair(g, mu, coefficients)) / norm;
  }, 0);
