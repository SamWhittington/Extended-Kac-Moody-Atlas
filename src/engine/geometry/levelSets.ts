import type { Mat } from '../../math/forms';
import { rank } from '../linalg/exact';

/** Points of the grid along each side of the cell. */
const SIDE = 40;
const COUNT = SIDE ** 3;

/** A term c cos 2π(m · u) of a periodic function of u ∈ ℝ³/ℤ³. */
export interface Wave {
  m: number[];
  c: number;
}

/** The solids {f ≥ level} in the cell ℝ³/ℤ³, for levels that fill 0, 1, …, 100 per cent of it. */
export interface LevelSets {
  levels: Float64Array;
  /** The number of connected pieces of the solid, and of the space it leaves. */
  pieces: Int32Array;
  hollows: Int32Array;
  /** The Euler number of the solid; that of its surface is twice this. */
  euler: Int32Array;
  /** In how many independent directions the solid, and the space, run on from cell to cell. */
  solidWays: Int32Array;
  spaceWays: Int32Array;
  /** 1 where these numbers are sure: 0 where necks or gaps are too narrow for the grid. */
  sure: Int32Array;
  /** An upper bound for the second derivative of f in any direction, over the points outside. */
  bends: Float64Array;
}

/**
 * The level sets of a trigonometric polynomial, from its values on a grid. The solid is known up to
 * deformation by the simplices of a triangulation of the torus with all corners in it (that of
 * Kuhn, six tetrahedra to a cube), which are counted for every level at once. The rows of `axes`
 * are the vectors that the coordinates of a frequency m count.
 */
export function levelSets(waves: Wave[], axes: Mat): LevelSets {
  const f = onGrid(waves.map(({ m, c }) => ({ m, c: [c] })))[0];
  const levels = quantiles(f);
  const slack = 1e-9 * (levels[0] - levels[100]);
  // The least fill at which a point is inside.
  const entry = new Uint8Array(COUNT);
  for (let v = 0; v < COUNT; v++) entry[v] = entryAt(levels, f[v] + slack);
  const counts = topology(entry);
  // The mirror image of the grid has the other diagonals: where a neck or a gap is too narrow for
  // the grid, the two triangulations disagree.
  const other = topology(entry.map((_, v) => entry[v - (v % SIDE) + ((SIDE - (v % SIDE)) % SIDE)]));
  const sure = counts.euler.map((x, j) =>
    Number(
      x === other.euler[j] &&
        counts.pieces[j] === other.pieces[j] &&
        counts.hollows[j] === other.hollows[j],
    ),
  );
  return { levels, ...counts, sure, bends: curvatures(waves, axes, entry) };
}

/** The level that leaves j per cent of the values above it, for j = 0 … 100. */
function quantiles(f: Float64Array): Float64Array {
  const sorted = Float64Array.from(f).sort();
  return Float64Array.from({ length: 101 }, (_, j) =>
    j ? sorted[COUNT - Math.ceil((j * COUNT) / 100)] : sorted[COUNT - 1],
  );
}

function entryAt(levels: Float64Array, value: number): number {
  let [low, high] = [0, 100];
  while (low < high) {
    const j = (low + high) >> 1;
    if (levels[j] <= value) high = j;
    else low = j + 1;
  }
  return low;
}

/** The functions Σ c_k cos 2π(m · u), one for each coefficient c_k, at the points of the grid. */
function onGrid(waves: { m: number[]; c: number[] }[]): Float64Array[] {
  const many = waves[0].c.length;
  const cos = Float64Array.from({ length: SIDE }, (_, k) => Math.cos((2 * Math.PI * k) / SIDE));
  const sin = Float64Array.from({ length: SIDE }, (_, k) => Math.sin((2 * Math.PI * k) / SIDE));
  const at = (m: number, k: number) => (((m * k) % SIDE) + SIDE) % SIDE;
  // One coordinate is summed after another: first over the terms with the same m₁ and m₂ …
  const lines = new Map<string, { m: number[]; re: Float64Array; im: Float64Array }>();
  for (const { m, c } of waves) {
    const key = `${m[0]},${m[1]}`;
    const line = lines.get(key) ?? {
      m,
      re: new Float64Array(SIDE * many),
      im: new Float64Array(SIDE * many),
    };
    lines.set(key, line);
    for (let k = 0; k < SIDE; k++)
      for (let q = 0; q < many; q++) {
        line.re[k * many + q] += c[q] * cos[at(m[2], k)];
        line.im[k * many + q] += c[q] * sin[at(m[2], k)];
      }
  }
  // … then over those with the same m₁ …
  const planes = new Map<number, { re: Float64Array; im: Float64Array }>();
  for (const { m, re, im } of lines.values()) {
    const plane = planes.get(m[0]) ?? {
      re: new Float64Array(SIDE * SIDE * many),
      im: new Float64Array(SIDE * SIDE * many),
    };
    planes.set(m[0], plane);
    for (let j = 0; j < SIDE; j++) {
      const [c, s] = [cos[at(m[1], j)], sin[at(m[1], j)]];
      const row = j * SIDE * many;
      for (let i = 0; i < SIDE * many; i++) {
        plane.re[row + i] += re[i] * c - im[i] * s;
        plane.im[row + i] += re[i] * s + im[i] * c;
      }
    }
  }
  // … and last over m₁, of which only the real part is wanted.
  const out = Array.from({ length: many }, () => new Float64Array(COUNT));
  for (const [m, { re, im }] of planes) {
    for (let i = 0; i < SIDE; i++) {
      const [c, s] = [cos[at(m, i)], sin[at(m, i)]];
      for (let q = 0; q < many; q++) {
        const to = out[q];
        for (let v = 0; v < SIDE * SIDE; v++)
          to[i * SIDE * SIDE + v] += re[v * many + q] * c - im[v * many + q] * s;
      }
    }
  }
  return out;
}

/**
 * The steps of Kuhn's triangulation, as sets of coordinates that go up by one: the edges, and the
 * chains of two and of three sets that span the triangles and the tetrahedra.
 */
const EDGES = [1, 2, 3, 4, 5, 6, 7];
const TRIANGLES = EDGES.flatMap((a) =>
  EDGES.filter((b) => b !== a && (a & b) === a).map((b) => [a, b]),
);
const TETRAHEDRA = TRIANGLES.filter(([, b]) => b !== 7).map(([a, b]) => [a, b, 7]);

/**
 * The steps from every point along the edges, forwards and then back: where they lead, and the cell
 * of the periods that they lead into, a whole vector (a, b, c) written as a + 2¹⁰b + 2²⁰c.
 */
const WAYS = 2 * EDGES.length;
const TO = new Int32Array(WAYS * COUNT);
const INTO = new Int32Array(WAYS * COUNT);
for (let v = 0, i = 0; v < COUNT; v++) {
  const at = [Math.floor(v / SIDE ** 2), Math.floor(v / SIDE) % SIDE, v % SIDE];
  for (const sign of [1, -1])
    for (const set of EDGES) {
      at.forEach((x, k) => {
        const y = x + sign * ((set >> k) & 1);
        const cell = Math.floor(y / SIDE);
        TO[i] = TO[i] * SIDE + (y - cell * SIDE);
        INTO[i] += cell * 1024 ** k;
      });
      i++;
    }
}

function topology(entry: Uint8Array) {
  // Each simplex enters with the last of its corners.
  const born = new Int32Array(101);
  const at = new Uint8Array(8);
  for (let v = 0; v < COUNT; v++) {
    const e = entry[v];
    for (const s of EDGES) at[s] = entry[TO[WAYS * v + s - 1]];
    born[e]++;
    for (const s of EDGES) born[Math.max(e, at[s])]--;
    for (const [a, b] of TRIANGLES) born[Math.max(e, at[a], at[b])]++;
    for (const [a, b, c] of TETRAHEDRA) born[Math.max(e, at[a], at[b], at[c])]--;
  }
  let sum = 0;
  const euler = born.map((x) => (sum += x));

  const byEntry = Array.from({ length: 101 }, () => [] as number[]);
  entry.forEach((e, v) => byEntry[e].push(v));
  const [pieces, hollows] = [new Int32Array(101), new Int32Array(101)];
  const [solidWays, spaceWays] = [new Int32Array(101), new Int32Array(101)];
  const inside = new Components();
  for (let j = 0; j <= 100; j++) {
    for (const v of byEntry[j]) inside.add(v);
    pieces[j] = inside.count;
    solidWays[j] = inside.ways;
  }
  const outside = new Components();
  for (let j = 99; j >= 0; j--) {
    for (const v of byEntry[j + 1]) outside.add(v);
    hollows[j] = outside.count;
    spaceWays[j] = outside.ways;
  }
  return { euler, pieces, hollows, solidWays, spaceWays };
}

/**
 * The connected components of a growing set of points of the torus. Each point knows the cell in
 * which it lies when its component is unrolled from the root; two ways to a point that disagree
 * about it go round the torus, and the component runs on that way from cell to cell without end.
 */
class Components {
  count = 0;
  /** Independent ones among the whole vectors along which components run on. */
  private readonly round: number[][] = [];
  private readonly root = new Int32Array(COUNT).fill(-1);
  private readonly cell = new Int32Array(COUNT);

  add(v: number): void {
    const { root, cell } = this;
    root[v] = v;
    this.count++;
    for (let i = WAYS * v; i < WAYS * (v + 1); i++) {
      const w = TO[i];
      if (root[w] < 0) continue;
      // Most neighbours are linked to the same root already, in the same cell.
      if (root[w] === root[v] && cell[w] - cell[v] === INTO[i]) continue;
      const [a, b] = [this.find(v), this.find(w)];
      const gap = cell[w] - cell[v] - INTO[i];
      if (a === b) {
        if (gap !== 0 && this.ways < 3) this.note(gap);
        continue;
      }
      root[a] = b;
      cell[a] = gap;
      this.count--;
    }
  }

  get ways(): number {
    return this.round.length;
  }

  private note(gap: number): void {
    const c = Math.round(gap / 2 ** 20);
    const b = Math.round((gap - c * 2 ** 20) / 1024);
    const all = [...this.round, [gap - c * 2 ** 20 - b * 1024, b, c]];
    if (rank(all) === all.length) this.round.push(all.at(-1)!);
  }

  /** The root of the component of v, to which v is then linked directly. */
  private find(v: number): number {
    const { root, cell } = this;
    let [top, sum] = [v, 0];
    for (; root[top] !== top; top = root[top]) sum += cell[top];
    for (let u = v; root[u] !== u && root[u] !== top;) {
      const [next, own] = [root[u], cell[u]];
      root[u] = top;
      cell[u] = sum;
      sum -= own;
      u = next;
    }
    return top;
  }
}

/** Between the points of the grid a second derivative may be a little larger than at them. */
const MARGIN = 1.08;

/**
 * For each fill j, a bound for the second derivatives of f in all directions over the points where
 * f lies below the level, in units of the frequencies' lengths.
 */
function curvatures(waves: Wave[], axes: Mat, entry: Uint8Array): Float64Array {
  const pairs = [
    [0, 0],
    [1, 1],
    [2, 2],
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  const place = (m: number[]) =>
    axes[0].map((_, k) => m.reduce((s, x, i) => s + x * axes[i][k], 0));
  const hessian = onGrid(
    waves.map(({ m, c }) => {
      const p = place(m);
      return { m, c: pairs.map(([i, j]) => -c * p[i] * p[j]) };
    }),
  );
  const most = new Float64Array(101);
  const largest = (v: number) => {
    const [a, b, c, d, e, g] = hessian.map((h) => h[v]);
    // Gershgorin's bound decides whether the exact eigenvalue is worth finding.
    const rough = Math.max(
      a + Math.abs(d) + Math.abs(e),
      b + Math.abs(d) + Math.abs(g),
      c + Math.abs(e) + Math.abs(g),
    );
    if (rough <= most[entry[v]]) return 0;
    return largestEigenvalue(a, b, c, d, e, g);
  };
  for (let v = 0; v < COUNT; v++) most[entry[v]] = Math.max(most[entry[v]], largest(v));
  // The points below level j are those that enter after it.
  const bends = new Float64Array(101);
  let top = 0;
  for (let j = 100; j >= 0; j--) {
    bends[j] = MARGIN * top;
    top = Math.max(top, most[j]);
  }
  bends[100] = bends[99];
  return bends;
}

/** The largest eigenvalue of the symmetric matrix with diagonal a, b, c and d, e above b, c, g above c. */
function largestEigenvalue(a: number, b: number, c: number, d: number, e: number, g: number) {
  const mean = (a + b + c) / 3;
  const [x, y, z] = [a - mean, b - mean, c - mean];
  const size = Math.sqrt((x * x + y * y + z * z + 2 * (d * d + e * e + g * g)) / 6);
  if (size < 1e-300) return mean;
  const det = x * (y * z - g * g) - d * (d * z - g * e) + e * (d * g - y * e);
  const turn = Math.acos(Math.max(-1, Math.min(1, det / (2 * size ** 3)))) / 3;
  return mean + 2 * size * Math.cos(turn);
}

/** The least value of f: the lowest point of the grid, followed downhill. */
export function lowest(waves: Wave[]): number {
  const f = onGrid(waves.map(({ m, c }) => ({ m, c: [c] })))[0];
  let v = 0;
  for (let i = 1; i < COUNT; i++) if (f[i] < f[v]) v = i;
  let u = [Math.floor(v / SIDE ** 2), Math.floor(v / SIDE) % SIDE, v % SIDE].map((k) => k / SIDE);
  let best = f[v];
  // Steps against the gradient, longer after each success and shorter after each failure.
  const steep = waves.reduce((s, { m, c }) => s + c * m.reduce((t, x) => t + x * x, 0), 0);
  let step = 1 / (4 * Math.PI ** 2 * steep);
  for (let k = 0; k < 200; k++) {
    const slope = [0, 0, 0];
    for (const { m, c } of waves) {
      const s = 2 * Math.PI * c * Math.sin(2 * Math.PI * m.reduce((t, x, i) => t + x * u[i], 0));
      m.forEach((x, i) => (slope[i] -= s * x));
    }
    const next = u.map((x, i) => x - step * slope[i]);
    const value = waves.reduce(
      (s, { m, c }) => s + c * Math.cos(2 * Math.PI * m.reduce((t, x, i) => t + x * next[i], 0)),
      0,
    );
    if (value < best) [u, best, step] = [next, value, 1.6 * step];
    else step *= 0.4;
  }
  return best;
}

/** Points that a range is taken from, and how many of them count for a level. */
const SAMPLES = 6000;
const NEAREST = 240;

/** The range of g on the surfaces where f has the given levels, both over the same periods. */
export function rangeOnLevels(f: Wave[], g: Wave[], levels: Float64Array) {
  const value = (waves: Wave[], u: number[]) =>
    waves.reduce(
      (s, { m, c }) => s + c * Math.cos(2 * Math.PI * (m[0] * u[0] + m[1] * u[1] + m[2] * u[2])),
      0,
    );
  // Points spread evenly by the powers of the root of x⁴ = x + 1.
  const points = Array.from({ length: SAMPLES }, (_, k) => {
    const u = [0.8191725134, 0.6710436067, 0.5497004779].map((a) => (0.5 + k * a) % 1);
    return { at: value(f, u), g: value(g, u) };
  }).sort((a, b) => b.at - a.at);
  const low = new Float64Array(levels.length);
  const high = new Float64Array(levels.length);
  let k = 0;
  levels.forEach((level, j) => {
    while (k < SAMPLES && points[k].at > level) k++;
    const from = Math.max(0, Math.min(k - NEAREST / 2, SAMPLES - NEAREST));
    const near = points.slice(from, from + NEAREST).map((p) => p.g);
    [low[j], high[j]] = [Math.min(...near), Math.max(...near)];
  });
  return { low, high };
}
