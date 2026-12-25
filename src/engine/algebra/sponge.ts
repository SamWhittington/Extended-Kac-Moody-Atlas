import type { Sponge, SpongeField, SpongeQuery } from '../api';
import { inverse } from '../linalg/eigen';
import { levelSets, lowest, rangeOnLevels, type Wave } from '../geometry/levelSets';
import type { Mat, Vec } from '../../math/forms';
import type { Algebra } from './algebra';
import { sliceTheta, type Term } from './sliceTheta';
import { finiteBasis, placement, slices, thetaBasis, type RootBasis, type Slice } from './torus';
import {
  adjoint,
  branching,
  dimension,
  dominantWeights,
  dual,
  smallest,
  weylOrbit,
  weightTheory,
  type Weight,
  type WeightTheory,
} from './weights';

/** Representations offered, and the largest dimension among them. */
const OFFERED = 5;
const LARGEST = 30380;
/** Frequencies weaker than this part of the strongest are not drawn. */
const FAINTEST = 1e-6;

/** The level sets of a character or of a theta function on a torus of dimension 3. */
export function sponge(alg: Algebra, query: SpongeQuery): Sponge {
  const finite = alg.spec.ext === null;
  const basis = finite ? finiteBasis(alg) : thetaBasis(alg);
  const all = slices(basis);
  const slice = Math.min(query.slice, all.length - 1);
  const at = all[slice];
  const modules = finite ? representations(basis.system) : cosets(basis.system);
  const module = Math.min(query.module, modules.length - 1);
  const y = query.height / 100;

  const own = finite
    ? character(basis, at, modules[module].weight)
    : theta(basis, at, modules[module].weight, y);
  // The other function: of the smallest other representation, or of the shortest vectors.
  const other = finite ? (module === 1 ? 0 : 1) : null;
  const tint = other === null ? firstShell(basis, at) : character(basis, at, modules[other].weight);

  const roots = placement(basis, at);
  const dualRoots = duals(roots, basis, at);
  const { field, waves, axes } = fieldOf(own, dualRoots, finite ? [] : period(basis, at));
  const sets = levelSets(waves, axes);
  return {
    kind: finite ? 'character' : 'theta',
    slices: all.map((s) => s.factors),
    slice,
    modules,
    module,
    field,
    roots: roots.flat(),
    spacing: (2 * Math.PI) / Math.cbrt(Math.abs(determinant(axes))),
    greatest: own.total,
    least: lowest(waves),
    ...sets,
    second: {
      of: other,
      field: fieldOf(tint, dualRoots, []).field,
      ...rangeOnLevels(own.list.map(toWave), tint.list.map(toWave), sets.levels),
    },
    parts: finite && !basis.from.includes('filler') ? parts(basis, at, modules[module].weight) : [],
  };
}

/** The adjoint representation and the smallest others, one of each pair of duals. */
function representations(g: WeightTheory): Sponge['modules'] {
  const first = adjoint(g);
  const others = smallest(g, OFFERED, LARGEST).filter(
    (w) => w.join() !== first.join() && dual(g, w).join() !== first.join(),
  );
  return [first, ...others]
    .slice(0, OFFERED)
    .map((weight) => ({ weight, dimension: dimension(g, weight) }));
}

/** The lattice itself and its cosets by the minuscule weights, one of each pair of opposites. */
function cosets(g: WeightTheory): Sponge['modules'] {
  const out: Weight[] = [Array<number>(g.size).fill(0)];
  for (let j = 0; j < g.size; j++) {
    const weight = out[0].map((_, i) => Number(i === j));
    const minuscule = g.roots.every((root) => onCoroot(g, root, j) <= 1);
    const opposite = dual(g, weight).join();
    if (minuscule && !out.some((w) => w.join() === opposite)) out.push(weight);
  }
  return out.map((weight) => ({ weight, dimension: null }));
}

/** ⟨ω_j, β^∨⟩ for a root β. */
function onCoroot(g: WeightTheory, root: WeightTheory['roots'][number], j: number): number {
  const { coefficients: c, labels } = root;
  const norm = c.reduce((s, x, i) => s + x * labels[i] * g.halves[i], 0);
  return Math.round((2 * c[j] * g.halves[j]) / norm);
}

const toWave = ({ labels, weight }: Term): Wave => ({ m: labels, c: weight });

const minus = (v: number[]) => v.map((x) => -x + 0);

/** A sum of terms with the same labels joined, and m with −m: only the cosine of a phase counts. */
class Terms {
  private readonly byLabel = new Map<string, Term>();

  add(labels: number[], weight: number): void {
    const first = labels.find((x) => x !== 0) ?? 0;
    const m = first < 0 ? minus(labels) : labels;
    const known = this.byLabel.get(m.join());
    if (known) known.weight += weight;
    else this.byLabel.set(m.join(), { labels: m, weight });
  }

  /** The value of the sum at 0. */
  get total(): number {
    return [...this.byLabel.values()].reduce((s, t) => s + t.weight, 0);
  }

  get list(): Term[] {
    const largest = Math.max(...[...this.byLabel.values()].map((t) => t.weight));
    return [...this.byLabel.values()].filter((t) => t.weight > FAINTEST * largest);
  }
}

/**
 * The character of a representation of g on the torus of three simple roots: each weight counts by
 * its labels on them. Dimensions that g does not have go to copies of sl₂: then the representation
 * is the sum of that of g and of one of each sl₂.
 */
function character(b: RootBasis, { chosen }: Slice, highest: Weight): Terms {
  const terms = new Terms();
  for (const { weight, multiplicity } of dominantWeights(b.system, highest))
    for (const mu of weylOrbit(b.system, weight))
      terms.add(
        chosen.map((i) => mu[i] ?? 0),
        multiplicity,
      );
  chosen.forEach((i, s) => {
    if (b.from[i] !== 'filler') return;
    const top = b.system.size === 1 ? highest[0] : 2;
    for (let k = -top; k <= top; k += 2)
      terms.add(
        chosen.map((_, t) => (t === s ? k : 0)),
        1,
      );
  });
  return terms;
}

/** The theta function of the coset μ + L there. */
function theta(b: RootBasis, { chosen }: Slice, mu: Weight, y: number): Terms {
  const toCoefficients = inverse(b.system.cartan);
  const shift = b.gram.map((_, i) =>
    mu.reduce((s, x, j) => s + x * (toCoefficients[i]?.[j] ?? 0), 0),
  );
  const terms = new Terms();
  for (const { labels, weight } of sliceTheta(b.gram, chosen, shift, y)) terms.add(labels, weight);
  return terms;
}

/** The sum over the shortest vectors of the lattice, or of each part where it is a sum. */
function firstShell(b: RootBasis, { chosen }: Slice): Terms {
  const terms = new Terms();
  const least = new Map(b.from.map((f) => [f, Infinity]));
  b.from.forEach((f, i) => least.set(f, Math.min(least.get(f)!, b.gram[i][i])));
  const whole = weightTheory({
    size: b.gram.length,
    gram: b.gram,
    cartan: b.gram.map((row, i) => row.map((x) => Math.round((2 * x) / b.gram[i][i]) + 0)),
    orbits: b.gram.map(() => 0),
  });
  for (const { coefficients: c, labels } of whole.roots) {
    const norm = c.reduce((s, x, i) => s + x * labels[i] * whole.halves[i], 0);
    if (Math.abs(norm - least.get(b.from[c.findIndex((x) => x !== 0)])!) < 1e-6)
      terms.add(
        chosen.map((i) => labels[i]),
        2,
      );
  }
  return terms;
}

/** The fundamental weights of the slice as vectors (rows): (ω_s, β_t^∨) = δ_st. */
function duals(roots: Mat, b: RootBasis, { chosen }: Slice): Mat {
  const coroots = roots.map((v, s) => v.map((x) => (2 * x) / b.gram[chosen[s]][chosen[s]]));
  const across = inverse(coroots);
  return [0, 1, 2].map((s) => across.map((row) => row[s]));
}

/** The labels of the frequencies that the vectors of a lattice have, faint or not. */
const period = (b: RootBasis, { chosen }: Slice): number[][] =>
  b.gram.map((row) => chosen.map((s) => Math.round((2 * row[s]) / b.gram[s][s]) + 0));

/**
 * The terms over a short basis of the lattice that their frequencies span, with those of `more`:
 * the function repeats along the dual lattice.
 */
function fieldOf({ list: terms }: Terms, weights: Mat, more: number[][]) {
  const place = (m: Vec) => [0, 1, 2].map((k) => m.reduce((s, x, i) => s + x * weights[i][k], 0));
  const span = reduced(spanOf([...terms.map((t) => t.labels), ...more]), place);
  const axes = span.map(place);
  const over = inverse(span);
  const waves: Wave[] = terms.map(({ labels, weight }) => ({
    m: [0, 1, 2].map((j) => Math.round(labels.reduce((s, x, i) => s + x * over[i][j], 0)) + 0),
    c: weight,
  }));
  const field: SpongeField = {
    axes: axes.flat(),
    terms: Float32Array.from(waves.flatMap(({ m, c }) => [...m, c])),
  };
  return { field, waves, axes };
}

/** A basis (rows) of the lattice that whole vectors of length 3 span, by Euclid's algorithm. */
function spanOf(vectors: number[][]): number[][] {
  let rest = vectors.filter((v) => v.some((x) => x !== 0)).map((v) => [...v]);
  const basis: number[][] = [];
  for (let k = 0; k < 3; k++) {
    for (;;) {
      const led = rest.filter((v) => v[k] !== 0).sort((a, b) => Math.abs(a[k]) - Math.abs(b[k]));
      if (!led.length) throw new Error('the frequencies do not span three dimensions');
      const [first, ...others] = led;
      if (!others.length) {
        basis.push(first);
        rest = rest.filter((v) => v !== first);
        break;
      }
      for (const v of others) {
        const q = Math.round(v[k] / first[k]);
        first.forEach((x, i) => (v[i] -= q * x));
      }
      rest = rest.filter((v) => v.some((x) => x !== 0));
    }
  }
  return basis;
}

/** A basis of the same lattice made of short vectors. */
function reduced(basis: number[][], place: (m: Vec) => Vec): number[][] {
  const norm = (m: Vec) => place(m).reduce((s, x) => s + x * x, 0);
  const b = basis.map((v) => [...v]);
  for (let better = true; better;) {
    better = false;
    for (let i = 0; i < 3; i++) {
      const [j, k] = [(i + 1) % 3, (i + 2) % 3];
      for (const p of [-1, 0, 1])
        for (const q of [-1, 0, 1]) {
          const v = b[i].map((x, l) => x + p * b[j][l] + q * b[k][l]);
          if (norm(v) >= norm(b[i]) - 1e-9) continue;
          b[i] = v;
          better = true;
        }
    }
  }
  return b;
}

function determinant([a, b, c]: Mat): number {
  return (
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
    a[1] * (b[0] * c[2] - b[2] * c[0]) +
    a[2] * (b[0] * c[1] - b[1] * c[0])
  );
}

/** The parts of a representation of g under the subalgebra with the chosen simple roots. */
function parts(b: RootBasis, { chosen, factors }: Slice, highest: Weight): Sponge['parts'] {
  const theory = (nodes: number[]) => {
    const cut = (m: number[][]) => nodes.map((i) => nodes.map((j) => m[i][j]));
    const orbits = nodes.map(() => 0);
    return weightTheory({
      size: nodes.length,
      cartan: cut(b.system.cartan),
      gram: cut(b.gram),
      orbits,
    });
  };
  const weights = new Map<string, { weight: Weight; multiplicity: number }>();
  for (const { weight, multiplicity } of dominantWeights(b.system, highest))
    for (const mu of weylOrbit(b.system, weight)) {
      const cut = chosen.map((i) => mu[i]);
      const known = weights.get(cut.join());
      if (known) known.multiplicity += multiplicity;
      else weights.set(cut.join(), { weight: cut, multiplicity });
    }
  const each = factors.map((f) => theory(f.nodes));
  return branching(theory(chosen), weights).map(({ weight, times }) => {
    let at = 0;
    return {
      times,
      factors: each.map((g) => {
        const own = weight.slice(at, (at += g.size));
        return { weight: own, dimension: dimension(g, own) };
      }),
    };
  });
}
