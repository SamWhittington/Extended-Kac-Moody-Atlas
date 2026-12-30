import { inverse } from '../linalg/eigen';

/** A term of a Fourier series on the slice: a frequency by its labels, and its coefficient. */
export interface Term {
  labels: number[];
  weight: number;
}

/** Terms smaller than this part of the largest are left out of the sums over the lattice … */
const NEGLIGIBLE = 1e-14;
/** … and of the frequencies on the slice. */
const FAINT = 1e-9;

/**
 * The theta function of a lattice coset on a 3-dimensional slice through the origin, where μ is the
 * shortest vector of the coset,
 *
 *   Σ_v q^{(v, v)/2} cos (v, x),   q = e^{−2πy},   v ∈ μ + L,
 *
 * for x in the span S of three basis vectors β_s, as a Fourier series there. The frequency of v is
 * its projection p to S, known by the labels m_s = 2(v, β_s)/(β_s, β_s). What the rest of the
 * lattice adds to a frequency depends only on the class of p modulo L ∩ S:
 *
 *   coefficient(p) = C(class of p) q^{(p, p)/2}.
 *
 * The finitely many C are found from the values of the whole theta function at the finitely many
 * points x of S where the vectors of L ∩ S have phase 1, by the Fourier transform of the finite
 * group of classes. The lattice is given by a Gram matrix whose graph is a forest, so that each of
 * those values is a product of matrices along the diagram, whatever the rank.
 */
export function sliceTheta(gram: number[][], chosen: number[], shift: number[], y: number): Term[] {
  const cartan = chosen.map((s) => gram[s].map((x) => Math.round((2 * x) / gram[s][s])));
  const toCoefficients = inverse(cartan.map((row) => chosen.map((t) => row[t])));
  const form = chosen.map((s) => chosen.map((t) => gram[s][t]));
  const sums = new ForestSum(gram, shift, y);

  // Characters of the group of classes: m ↦ e(k · A⁻¹m) for whole vectors k.
  const characters = new Map<string, number[]>();
  const order = Math.round(1 / determinant3(toCoefficients));
  for (let k = 0; k < order ** 3 && characters.size < order; k++) {
    const ks = [k % order, Math.floor(k / order) % order, Math.floor(k / order ** 2)];
    const turn = [0, 1, 2].map((s) =>
      fraction(
        ks.reduce((x, c, t) => x + c * toCoefficients[t][s], 0),
        order,
      ),
    );
    characters.set(turn.join(), turn);
  }
  const values = [...characters.values()].map((turn) => ({
    turn,
    value: sums.at(
      gram.map((_, i) => 2 * Math.PI * cartan.reduce((s, row, t) => s + turn[t] * row[i], 0)),
    ),
  }));

  // The frequencies that count, by class.
  const longest = -Math.log(FAINT) / (Math.PI * y);
  const reach = chosen.map((s) => Math.floor(Math.sqrt((longest * 4) / gram[s][s])));
  const classes = new Map<
    string,
    { size: number; members: { labels: number[]; size: number }[] }
  >();
  for (let a = -reach[0]; a <= reach[0]; a++)
    for (let b = -reach[1]; b <= reach[1]; b++)
      for (let c = -reach[2]; c <= reach[2]; c++) {
        const labels = [a, b, c];
        const coefficients = toCoefficients.map((row) => dot(row, labels));
        const norm = dot(
          coefficients,
          form.map((row) => dot(row, coefficients)),
        );
        if (norm > longest) continue;
        const key = coefficients.map((x) => fraction(x, order)).join();
        const size = Math.exp(-Math.PI * y * norm);
        const found = classes.get(key) ?? { size: 0, members: [] };
        found.size += size;
        found.members.push({ labels, size });
        classes.set(key, found);
      }
  const terms: Term[] = [];
  for (const { size, members } of classes.values()) {
    let total = 0;
    for (const { turn, value } of values) {
      const angle = -2 * Math.PI * dot(turn, members[0].labels);
      total += value[0] * Math.cos(angle) - value[1] * Math.sin(angle);
    }
    const constant = total / (values.length * size);
    for (const m of members) terms.push({ labels: m.labels, weight: constant * m.size });
  }
  const largest = Math.max(...terms.map((t) => t.weight));
  return terms.filter((t) => t.weight > FAINT * largest);
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

/** x modulo 1, for a multiple x of 1/order. */
const fraction = (x: number, order: number) =>
  (((Math.round(x * order) % order) + order) % order) / order;

function determinant3([a, b, c]: number[][]): number {
  return (
    a[0] * (b[1] * c[2] - b[2] * c[1]) -
    a[1] * (b[0] * c[2] - b[2] * c[0]) +
    a[2] * (b[0] * c[1] - b[1] * c[0])
  );
}

/**
 * Σ_n exp(−πy |v|² + i Σ_j φ_j (n_j + c_j)), v = Σ_j (n_j + c_j) β_j, over whole vectors n. The
 * squares are completed from the leaves of the forest inwards, |v|² = Σ_j d_j (z_j − a_j z_parent)²
 * with z = n + c, so that every sum is over a few whole numbers near the middle of a Gaussian.
 */
class ForestSum {
  /** c, between −½ and ½: whole numbers more or less give the same coset. */
  private readonly shift: number[];
  /** Every node after its parent. */
  private readonly order: number[] = [];
  private readonly parent: number[];
  private readonly pivot: number[];
  private readonly slope: number[];
  /** The largest |n_j| that counts. */
  private readonly bound: number[];
  private readonly width: number[];

  /** The vector with the coefficients `shortest` is the shortest of the coset. */
  constructor(
    gram: number[][],
    shortest: number[],
    private readonly y: number,
  ) {
    const n = gram.length;
    this.shift = shortest.map((c) => c - Math.round(c));
    this.parent = Array<number>(n).fill(-1);
    const seen = new Set<number>();
    for (let root = 0; root < n; root++) {
      if (seen.has(root)) continue;
      seen.add(root);
      const queue = [root];
      for (const i of queue) {
        this.order.push(i);
        for (let j = 0; j < n; j++) {
          if (j === i || !gram[i][j] || seen.has(j)) continue;
          seen.add(j);
          this.parent[j] = i;
          queue.push(j);
        }
      }
    }
    this.pivot = gram.map((row, i) => row[i]);
    this.slope = Array<number>(n).fill(0);
    for (const i of [...this.order].reverse()) {
      const p = this.parent[i];
      if (p < 0) continue;
      this.slope[i] = -gram[i][p] / this.pivot[i];
      this.pivot[p] -= gram[i][p] ** 2 / this.pivot[i];
    }
    const norm = dot(
      shortest,
      gram.map((row) => dot(row, shortest)),
    );
    const longest = norm - Math.log(NEGLIGIBLE) / (Math.PI * y);
    const dual = inverse(gram);
    this.bound = gram.map((_, i) => Math.ceil(Math.sqrt(longest * dual[i][i])) + 1);
    this.width = this.pivot.map((d) => Math.sqrt(longest / d));
  }

  at(angles: number[]): [number, number] {
    const { order, parent, pivot, slope, bound, width, shift, y } = this;
    // For each node, the sum over it and all beyond it as a function of its parent's number.
    const inner = new Map<number, { re: Float64Array; im: Float64Array }[]>();
    let total: [number, number] = [1, 0];
    for (const i of [...order].reverse()) {
      const p = parent[i];
      const reach = p < 0 ? 0 : bound[p];
      const re = new Float64Array(2 * reach + 1);
      const im = new Float64Array(2 * reach + 1);
      const beyond = inner.get(i) ?? [];
      for (let k = -reach; k <= reach; k++) {
        const middle = p < 0 ? 0 : slope[i] * (k + shift[p]);
        const from = Math.max(-bound[i], Math.ceil(middle - width[i] - shift[i]));
        const to = Math.min(bound[i], Math.floor(middle + width[i] - shift[i]));
        let [sumRe, sumIm] = [0, 0];
        for (let n = from; n <= to; n++) {
          const z = n + shift[i];
          const size = Math.exp(-Math.PI * y * pivot[i] * (z - middle) ** 2);
          let a = size * Math.cos(angles[i] * z);
          let b = size * Math.sin(angles[i] * z);
          for (const t of beyond) {
            const [c, d] = [t.re[n + bound[i]], t.im[n + bound[i]]];
            [a, b] = [a * c - b * d, a * d + b * c];
          }
          sumRe += a;
          sumIm += b;
        }
        re[k + reach] = sumRe;
        im[k + reach] = sumIm;
      }
      if (p >= 0) inner.set(p, [...(inner.get(p) ?? []), { re, im }]);
      else total = [total[0] * re[0] - total[1] * im[0], total[0] * im[0] + total[1] * re[0]];
    }
    return total;
  }
}
