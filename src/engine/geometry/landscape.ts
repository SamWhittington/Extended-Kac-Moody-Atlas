import { Matrix, solve } from 'ml-matrix';
import type { DiskScene, Landscape, MirrorTerm, Valley } from '../api';
import { apply, form, inverse3, type Vec } from '../../math/forms';
import { couple, dot, evaluate, fold, monomials, onModel, sharesOf } from '../../math/potential';
import { diskScene } from './disk';
import type { RootGram } from './gram';
import { rows, visitMirrors, wallOrbits } from './mirrors';

/** Mirrors n with n · x beyond this are not summed, but extrapolated. */
const REACH = 250;
/** Intervals along a side of the grid of points at which they are summed. */
const GRID = 14;
/** So many points at least, for the 28 coefficients of a polynomial. */
const ENOUGH = 90;
/** A mirror is near if it makes up this share of V at one of these points. */
const NEAR = 0.03;
/** Near mirrors are looked for within this value of n · x at the centre. */
const AROUND = 40;
/** The grid ends at this distance from the centre, as cosh: V is known beyond, up the cusps. */
const FAR = 6;

const ETA = [-1, 1, 1];
const CENTRE = [1, 0, 0];

/** The potential of the slice spanned by three roots. */
export function landscape(g: RootGram, den: number): Landscape {
  const disk = diskScene(g);
  const orbits = wallOrbits(disk.m);
  const lengths = lengthsOf(g, den, disk);
  const count = Math.max(...orbits) + 1;
  const l: Landscape = {
    disk,
    orbits,
    lengths,
    near: [],
    far: Array.from({ length: count }, () => monomials(0, 0).map(() => 0)),
    power: 1,
    least: 0,
  };
  // Both β and −β count, hence the √½.
  const term = (wall: number, n: Vec, step: Vec | null = null, times = 1): MirrorTerm => {
    const scale = lengths[wall] * Math.SQRT1_2;
    return {
      orbit: orbits[wall],
      covector: n.map((c) => scale * c),
      step: step && step.map((c) => scale * c),
      times,
    };
  };
  if (disk.geometry === 'spherical')
    visitMirrors(disk, CENTRE, Infinity, (n, _, wall) => l.near.push(term(wall, n)));
  else if (disk.geometry === 'euclidean') l.near = parallels(disk, orbits, term);
  else hyperbolic(l, term);
  const even = l.far.map(() => 1);
  l.least = valley(l, even, true)?.value ?? 0;
  return l;
}

type Term = (wall: number, n: Vec, step?: Vec | null, times?: number) => MirrorTerm;

/**
 * The lengths of the three roots, so that (β_i, y) = length_i (n_i · x). The Euclidean plane is
 * that of the y with (δ, y) = 1, for the primitive null root δ, which sets its scale.
 */
function lengthsOf({ gram }: RootGram, den: number, { geometry, covectors }: DiskScene): number[] {
  const lengths = gram.map((row, i) => Math.sqrt(row[i] / den));
  if (geometry !== 'euclidean') return lengths;
  const [[a, b, c], [d, e, f]] = gram;
  const marks = [b * f - c * e, c * d - a * f, a * e - b * d].map(Math.abs);
  const least = Math.min(...marks);
  const level = lengths.reduce((s, x, i) => s + (marks[i] / least) * x * covectors[3 * i], 0);
  return lengths.map((x) => x / level);
}

/** The mirrors of an affine group, in families of parallel ones of the same orbit. */
function parallels(disk: DiskScene, orbits: number[], term: Term): MirrorTerm[] {
  const families = new Map<string, { wall: number; mirrors: Vec[] }>();
  visitMirrors(disk, CENTRE, 40 * disk.covectors[0], (n, _, wall) => {
    const sign = Math.abs(n[1]) > 1e-6 ? Math.sign(n[1]) : Math.sign(n[2]);
    const mirror = n.map((c) => sign * c);
    const key = [orbits[wall], ...mirror.slice(1).map((c) => Math.round(1e4 * c) + 0)].join();
    if (!families.has(key)) families.set(key, { wall, mirrors: [] });
    families.get(key)!.mirrors.push(mirror);
  });
  return [...families.values()].map(({ wall, mirrors }) => {
    const [first, second] = mirrors.sort((a, b) => a[0] - b[0]);
    return term(wall, first, [second[0] - first[0], 0, 0]);
  });
}

/** The sum over each orbit at a point, and what an error there is measured by. */
interface Sample {
  x: Vec;
  sums: number[];
  scale: number[];
}

/** The families of mirrors through the cusps, other near mirrors, and polynomials for the rest. */
function hyperbolic(l: Landscape, term: Term): void {
  const { disk, near } = l;
  const n = rows(disk.covectors);
  const pairs = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  const sum = ([i, j]: number[]) => n[i].map((c, a) => c + n[j][a]);
  // Two walls meet in a cusp where their sum is null. The mirrors through it are their images by
  // multiples of twice the sum.
  const cusps = pairs.filter((pair) => Math.abs(form(ETA, sum(pair), sum(pair))) < 1e-9);
  for (const pair of cusps) {
    const step = sum(pair).map((c) => 2 * c);
    near.push(...pair.map((wall) => term(wall, n[wall], step)));
  }
  const sums = grid(disk).map((x) => ({ x, sums: summed(l, x) }));
  const least = Math.min(...sums.map((p) => p.sums.reduce((total, v) => total + v)));
  const samples = sums.map((p) => ({ ...p, scale: p.sums.map((v) => v + least) }));
  visitMirrors(disk, CENTRE, AROUND, (c, _, wall) => {
    const through = cusps.filter((pair) => Math.abs(form(ETA, c, sum(pair))) < 1e-6).length;
    // A wall between two cusps has been counted twice.
    const t = term(wall, c, null, 1 - through);
    const part = ({ x, scale }: Sample) => dot(t.covector, x) ** -2 / scale[t.orbit];
    if (through === 2 || (!through && samples.some((s) => part(s) > NEAR))) near.push(t);
  });
  l.power = cusps.length ? 1 : 2;
  l.far = l.far.map((_, orbit) => remainder(l, samples, orbit));
}

/** The polynomial for what the near mirrors of an orbit leave of its sums, by least squares. */
function remainder(l: Landscape, samples: Sample[], orbit: number): number[] {
  const alone = couple(
    l,
    l.far.map((_, k) => (k === orbit ? 1 : 0)),
  );
  const lines = samples.map(({ x, sums, scale }) => {
    const [s, t, size] = sharesOf(alone, x);
    const weight = 1 / scale[orbit];
    return {
      row: monomials(s, t).map((m) => (weight * m) / size ** l.power),
      rest: weight * (sums[orbit] - evaluate(alone, x).value),
    };
  });
  const matrix = new Matrix(lines.map(({ row }) => row));
  return solve(matrix, Matrix.columnVector(lines.map(({ rest }) => rest))).getColumn(0);
}

/** Points spread over the chamber, but for the ends of its cusps and funnels. */
function grid(disk: DiskScene, side = GRID): Vec[] {
  const inverse = inverse3(rows(disk.covectors));
  const points: Vec[] = [];
  for (let i = 0; i <= side; i++) {
    for (let j = 0; j <= side - i; j++) {
      const shares = [i, j, side - i - j].map((s) => s + 0.3);
      const x = onModel(
        disk.geometry,
        inverse.map((row) => dot(row, shares)),
      );
      if (x[0] > 0 && x[0] < FAR) points.push(x);
    }
  }
  // Of a wide triangle only a small part may lie inside the disk.
  return points.length < ENOUGH ? grid(disk, 2 * side) : points;
}

/** A cut-off without edges, which three reaches combine so that what is cut goes like 1/reach. */
const taper = (s: number) => (s < 1 ? (1 - s * s) ** 3 : 0);

/**
 * V at x for each orbit alone. The number of mirrors with n · x ≤ h grows like h log h, or more
 * slowly, so that the sums up to h, h/2 and h/4 miss (a log h + b)/h, which 4, −4 and 1 times
 * them cancel.
 */
export function summed(l: Landscape, x: Vec, reach = REACH): number[] {
  const sums = l.far.map(() => 0);
  visitMirrors(l.disk, x, reach, (_, value, wall) => {
    const s = value / reach;
    const weight = 4 * taper(s) - 4 * taper(2 * s) + taper(4 * s);
    sums[l.orbits[wall]] += (2 * weight) / (l.lengths[wall] * value) ** 2;
  });
  return sums;
}

const DIRECTIONS = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
  const a = (k * Math.PI) / 4;
  return [0, Math.cos(a), Math.sin(a)];
});

/**
 * The least value of the potential, by a search from the best point of the grid: roughly, as the
 * polynomials give it, or from the sum itself.
 */
export function valley(l: Landscape, couplings: number[], rough = false): Valley | null {
  const { disk } = l;
  if (hasOpenEnd(l, couplings)) return null;
  const p = couple(l, couplings);
  let missing: Vec = [0, 0, 0];
  const at = (y: Vec) => {
    const { x } = fold(disk, onModel(disk.geometry, y));
    return { x, value: evaluate(p, x).value + dot(missing, x) };
  };
  const least = (points: Vec[]) => points.map(at).reduce((a, b) => (b.value < a.value ? b : a));
  let best = least(grid(disk));
  const about = (step: number) => DIRECTIONS.map((d) => best.x.map((c, a) => c + step * d[a]));
  const search = (first: number) => {
    for (let step = first; step > 1e-8;) {
      const next = least(about(step));
      if (next.value < best.value) best = next;
      else step /= 2;
    }
  };
  search(0.3 * disk.covectors[0]);
  if (disk.geometry === 'hyperbolic' && !rough) {
    // What the polynomials miss is found from the sum at three points near by, as a linear function of
    // the point.
    const points = [0, 3, 5].map((k) => at(about(0.1 * disk.covectors[0])[k]));
    missing = apply(
      inverse3(points.map(({ x }) => x)),
      points.map(({ x, value }) =>
        summed(l, x, 4 * REACH).reduce((s, v, k) => s + couplings[k] * v, -value),
      ),
    );
    best = at(best.x);
    search(0.1 * disk.covectors[0]);
  }
  const values = rows(disk.covectors).map((n) => dot(n, best.x));
  return {
    value: best.value,
    pairings: values.map((c, i) => l.lengths[i] * c),
    modular: modularPoint(disk.m, values),
  };
}

/** Whether V falls to 0 along the chamber: up a funnel, or up a cusp whose mirrors count for nothing. */
function hasOpenEnd({ disk, orbits }: Landscape, couplings: number[]): boolean {
  if (couplings.every((g) => !g)) return true;
  if (disk.geometry !== 'hyperbolic') return false;
  const n = rows(disk.covectors);
  return disk.m.some((order, k) => {
    if (order) return false;
    const [i, j] = [0, 1, 2].filter((w) => w !== k);
    const product = form(ETA, n[i], n[j]);
    return product < -1 - 1e-9 || !(couplings[orbits[i]] || couplings[orbits[j]]);
  });
}

/** For the triangle (2, 3, ∞), as {0 < x < ½, |z| > 1}: the point z = x + iy with these values. */
function modularPoint(m: DiskScene['m'], values: number[]): [number, number] | null {
  if ([...m].sort((a, b) => a - b).join() !== '0,2,3') return null;
  // On the walls x = 0 and x = ½ the values are x/y and (½ − x)/y.
  const [zero, half] = [values[m.indexOf(3)], values[m.indexOf(2)]];
  const y = 0.5 / (zero + half);
  return [zero * y, y];
}
