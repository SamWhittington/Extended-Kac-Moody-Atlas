import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import type { AlgebraSpec, Landscape, Subgroup } from '../src/engine/api';
import { summed } from '../src/engine/geometry/landscape';
import { rows, visitMirrors } from '../src/engine/geometry/mirrors';
import { apply, inverse3, type Vec } from '../src/math/forms';
import { couple, dot, evaluate, onModel } from '../src/math/potential';
import { Rolling } from '../src/math/rolling';
import { Navigation } from '../src/render/disk/navigation';
import { MAX_NEAR } from '../src/render/landscape/potentialShader';
import { Relief } from '../src/render/landscape/relief';
import { Tilt } from '../src/render/landscape/Tilt';
import { hereText } from '../src/ui/views/landscape/text';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();
const PI2 = Math.PI ** 2;

const labels = (g: Subgroup) =>
  [g.coxeter[1][2], g.coxeter[0][2], g.coxeter[0][1]].sort((a, b) => (a || 99) - (b || 99)).join();

/** The landscape of the first slice of an algebra with these labels m, 0 for ∞. */
function slice(name: string, m: string): [AlgebraSpec, Subgroup, Landscape] {
  const spec = parseSpec(name)!;
  const g = engine.subgroups(spec, 3).find((s) => labels(s) === m);
  if (!g) throw new Error(`${name} has no slice (${m})`);
  return [spec, g, engine.landscape(spec, g.roots)];
}

const ones = (l: Landscape) => l.far.map(() => 1);

/** The point of the chamber with these shares of the three walls. */
function point({ disk }: Landscape, shares: number[]): Vec {
  const inverse = inverse3(rows(disk.covectors));
  return onModel(
    disk.geometry,
    inverse.map((row) => dot(row, shares)),
  );
}

type C = [number, number];
const plus = ([a, b]: C, [c, d]: C): C => [a + c, b + d];
const times = ([a, b]: C, [c, d]: C): C => [a * c - b * d, a * d + b * c];
const divide = ([a, b]: C, [c, d]: C): C =>
  times([a, b], [c / (c * c + d * d), -d / (c * c + d * d)]);

/* AE₃: the roots are the integral forms (a, b, c) with b² − ac = 1, of norm 2, and
   (β, y)² = 2 (a|z|² − 2bx + c)² / (2y)² for the unit vector y of the point z = x + iy. */
const [, , ae3] = slice('A1+1', '2,3,0');
const zero = ae3.disk.m.indexOf(3);
const half = ae3.disk.m.indexOf(2);
/** The orbit of a form: that of the mirror x = 0 has a and c even. */
const orbitOf = (a: number, c: number) => ae3.orbits[a % 2 || c % 2 ? half : zero];

/** The point of the chamber of AE₃ at z, 0 < x < ½, |z| > 1. */
function modular(x: number, y: number): Vec {
  const values = [0, 0, 0];
  values[zero] = x / y;
  values[half] = (0.5 - x) / y;
  values[3 - zero - half] = (x * x + y * y - 1) / (2 * y);
  return apply(inverse3(rows(ae3.disk.covectors)), values);
}

describe('the potential of Lechtenfeld and Zagier', () => {
  it('adds up all integral forms of discriminant 4', () => {
    const [x, y] = [0.2, 1.3];
    // What is left out goes like log h / h.
    const partial = (h: number) => {
      const sums = [0, 0];
      for (let a = -h; a <= h; a++) {
        for (let b = -h; b <= h; b++) {
          const add = (c: number) =>
            (sums[orbitOf(a, c)] += 2 * (y / (a * (x * x + y * y) - 2 * b * x + c)) ** 2);
          if (a && (b * b - 1) % a === 0) add((b * b - 1) / a);
          if (!a && Math.abs(b) === 1) for (let c = -4 * h; c <= 4 * h; c++) add(c);
        }
      }
      return sums;
    };
    const [coarse, fine] = [partial(500), partial(2000)];
    for (const k of [0, 1]) {
      const { value } = evaluate(couple(ae3, [k ? 0 : 1, k]), modular(x, y));
      expect(value).toBeGreaterThan(fine[k]);
      expect(value - fine[k]).toBeLessThan(0.4 * (value - coarse[k]));
      expect(value - fine[k]).toBeLessThan(1e-3 * value);
    }
  });

  it('is the sum over the Coxeter orbits in closed form', () => {
    // Every orbit of the Coxeter element w = s₁s₋₁s₀ is summed exactly, with κ = φ⁴, as E(a, b, c) and
    // E(φ²a, φ⁻²b, −c) for the parts a, b, c of (α, y) along u₊, u₋ and the fixed direction e.
    const phi = (1 + Math.sqrt(5)) / 2;
    const kappa = phi ** 4;
    const E = (a: number, b: number, c: number) => {
      const D = c * c - 4 * a * b;
      // Complex numbers as pairs: the zeros t± of at² + ct + b may be conjugate.
      const root: C = D > 0 ? [Math.sqrt(D), 0] : [0, Math.sqrt(-D)];
      const zeros = [1, -1].map((s): C => [(s * root[0] - c) / (2 * a), (s * root[1]) / (2 * a)]);
      let S: C = [0, 0];
      let T: C = [0, 0];
      for (let k = -14; k <= 14; k++) {
        const g = zeros.map(([re, im]) => {
          const t: C = [re * kappa ** -k, im * kappa ** -k];
          return { t, over: divide([1, 0], [1 - t[0], -t[1]]) };
        });
        for (const { t, over } of g) S = plus(S, times(t, times(over, over)));
        T = plus(T, [g[0].over[0] - g[1].over[0], g[0].over[1] - g[1].over[1]]);
      }
      return plus(S, times(divide([c, 0], root), T))[0] / D;
    };
    // Roots k₁α₁ + k₀α₀ + k₋₁α₋₁, with the products of AE₃.
    const gram = [
      [2, -2, 0],
      [-2, 2, -1],
      [0, -1, 2],
    ];
    const pair = (u: Vec, v: Vec) =>
      dot(
        u,
        gram.map((row) => dot(row, v)),
      );
    const up = [2, (5 - Math.sqrt(5)) / 2, 1];
    const um = [2, (5 + Math.sqrt(5)) / 2, 1];
    const e = [1, 0, -2];
    const [x, y] = [0.2, 1.3];
    // (α₁, y), (α₀, y), (α₋₁, y) at z, for the walls x = 0, x = ½ and |z| = 1.
    const values = [x / y, (0.5 - x) / y, (x * x + y * y - 1) / (2 * y)].map((v) => Math.SQRT2 * v);
    const at = (v: Vec) => dot(v, values);
    let sum = 0;
    // One root of each orbit of w and −1, by a window for |a/b|, which w multiplies by φ⁴ = κ.
    const seen: Vec[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    for (const root of seen) {
      const a = (pair(root, um) * at(up)) / pair(up, um);
      const b = (pair(root, up) * at(um)) / pair(up, um);
      const ratio = Math.abs(pair(root, um) / pair(root, up));
      const c = (pair(root, e) * at(e)) / pair(e, e);
      if (ratio >= 0.9 && ratio < 0.9 * kappa)
        sum += 2 * (E(a, b, c) + E(phi ** 2 * a, b / phi ** 2, -c));
      gram.forEach((row, i) => {
        const k = dot(row, root);
        const next = root.map((r, j) => (j === i ? r - k : r));
        const first = gram.findIndex((other) => dot(other, next) > 0);
        if (k < 0 && first === i && at(next) < 3000) seen.push(next);
      });
    }
    const { value } = evaluate(couple(ae3, [1, 1]), modular(x, y));
    expect(sum).toBeLessThan(value);
    expect(sum / value).toBeCloseTo(1, 3);
  });

  it('has the mean over a horocycle that a Dirichlet series gives', () => {
    // Without the mirrors x = n/2, the mean over x of the sum over all forms with a ≠ 0 is
    // Σ_a ν(a) (2π / a² y) (1 − 1/a²y²)^{−3/2}, where ν(a) counts the b mod a with b² ≡ 1. By the
    // Euler product Σ ν(a) a^{−s} = ζ(s)² / ζ(2s), but for the factor at 2.
    const zeta = (s: number) => {
      let sum = 0;
      for (let n = 1; n < 40; n++) sum += n ** -s;
      return sum + 40 ** (1 - s) / (s - 1) + 40 ** -s / 2 + (s * 40 ** (-s - 1)) / 12;
    };
    const dirichlet = (s: number) => {
      const q = 2 ** -s;
      const atTwo = 1 + q + 2 * q * q + (4 * q ** 3) / (1 - q);
      return ((zeta(s) ** 2 / zeta(2 * s)) * atTwo * (1 - q)) / (1 + q);
    };
    const p = couple(ae3, [1, 1]);
    for (const y of [1.3, 2, 3]) {
      let exact = 0;
      let binomial = 1;
      for (let k = 0; k < 90; k++) {
        exact += ((2 * Math.PI) / y) * binomial * y ** (-2 * k) * dirichlet(2 + 2 * k);
        binomial *= (1.5 + k) / (k + 1);
      }
      const N = 32;
      let mean = 0;
      for (let n = 0; n < N; n++) {
        const x = (n + 0.5) / (2 * N);
        const vertical = (4 * PI2 * y * y) / Math.sin(2 * Math.PI * x) ** 2;
        mean += (evaluate(p, modular(x, y)).value - vertical) / N;
      }
      expect(Math.abs(mean - exact)).toBeLessThan(1e-4 * ae3.least);
    }
  });
});

/**
 * With V = Σ_{α > 0} c_α² (α, α) / (α, y)² = |∇ Σ c_α log (α, y)|² the least value on the unit sphere is
 * (Σ c_α)²; and with π²/sin² in place of the inverse squares it is π² |Σ c_α α|² (Calogero, Sutherland;
 * Corrigan and Sasaki). Here c_α² (α, α) = 2 g_α.
 */
describe('the least value of the classical Calogero and Sutherland models', () => {
  const positive = (name: string) => {
    const info = engine.describe(parseSpec(name)!);
    const { coords, size, count } = engine.rootScene(parseSpec(name)!, {
      depth: 40,
      signed: false,
      prune: false,
      layout: 'coxeter',
      plane: 0,
      edges: 'none',
    });
    const gram = info.cartan.map((row, i) => row.map((a) => (a * info.norms[i]) / 2));
    const product = (u: ArrayLike<number>, v: ArrayLike<number>) =>
      gram.reduce((s, row, i) => s + u[i] * row.reduce((t, x, j) => t + x * v[j], 0), 0);
    const roots = Array.from({ length: count }, (_, k) =>
      Array.from(coords.subarray(k * size, (k + 1) * size)),
    );
    return { roots, product };
  };
  /** The coupling of a root by its length, for couplings listed by the orbits of the walls. */
  const byLength = (l: Landscape, g: number[]) => (norm: number) =>
    g[
      l.orbits[l.lengths.findIndex((x) => Math.abs(x / l.lengths[0] - Math.sqrt(norm / 2)) < 1e-6)]
    ];

  it.each([
    ['A3', '2,3,3', [1]],
    ['A3', '2,3,3', [2.5]],
    ['B3', '2,3,4', [1, 1]],
    ['B3', '2,3,4', [0.4, 3]],
  ] as const)('%s on the sphere, (%s), couplings %j', (name, m, g) => {
    const [spec, group, l] = slice(name, m);
    const { roots, product } = positive(name);
    const coupling = byLength(l, [...g]);
    const sum = roots.reduce((s, r) => {
      const norm = product(r, r);
      return s + Math.sqrt((2 * coupling(norm)) / norm);
    }, 0);
    expect(engine.valley(spec, group.roots, [...g])!.value).toBeCloseTo(sum ** 2, 6);
  });

  it('A3: the least value is at the zeros of a Hermite polynomial', () => {
    const [spec, group] = slice('A3', '2,3,3');
    // Those of H₄ are ±√((3 ± √6)/2), and the squares of all four add up to 6.
    const [inner, outer] = [-1, 1].map((s) => Math.sqrt((3 + s * Math.sqrt(6)) / 2));
    const gaps = [outer - inner, 2 * inner, outer - inner].map((d) => d / Math.sqrt(6));
    const { pairings } = engine.valley(spec, group.roots, [1])!;
    [...pairings].sort().forEach((c, k) => expect(c).toBeCloseTo([...gaps].sort()[k], 5));
  });

  it.each([
    ['A2', '3,3,3'],
    ['B2', '2,4,4'],
    ['G2', '2,3,6'],
  ])('%s⁽¹⁾ on the plane, (%s)', (name, m) => {
    const [, , l] = slice(`${name}+0`, m);
    const { roots, product } = positive(name);
    const total = roots[0].map((_, i) =>
      roots.reduce((s, r) => s + (Math.SQRT2 / product(r, r) ** 0.5) * r[i], 0),
    );
    expect(l.least).toBeCloseTo(PI2 * product(total, total), 6);
  });
});

describe('slices of every kind', () => {
  it('one orbit of AE₃ alone is the potential of a group of index 2, and the other of index 6', () => {
    const [spec, group] = slice('A1+1', '2,3,0');
    const alone = (orbit: number) =>
      engine.valley(
        spec,
        group.roots,
        [0, 1].map((k) => (k === orbit ? 1 : 0)),
      )!;
    expect(alone(ae3.orbits[half]).value).toBeCloseTo(slice('A1+1', '3,3,0')[2].least, 2);
    expect(alone(ae3.orbits[zero]).value).toBeCloseTo(slice('A1+1', '0,0,0')[2].least, 2);
    // The ideal triangle has its middle at the corner e^{iπ/3} of the modular one.
    const [x, y] = alone(ae3.orbits[zero]).modular!;
    expect(x).toBeCloseTo(0.5, 2);
    expect(y).toBeCloseTo(Math.sqrt(0.75), 2);
  });

  it('V is known to a thousandth of its least value, near a cusp and a ridge too', () => {
    for (const [name, m] of [
      ['A1+1', '2,0,0'],
      ['A1+1', '0,0,0'],
      ['B2+1', '2,4,0'],
      ['G2+1', '2,6,6'],
      ['G2+1', '2,6,0'],
      ['A2(2)+1', '3,0,0'],
    ]) {
      const [, , l] = slice(name, m);
      for (const shares of [
        [1, 1, 1],
        [8, 1, 1],
        [1, 8, 1],
        [1, 1, 8],
        [0.05, 1, 1],
      ]) {
        const x = point(l, shares);
        const { value } = evaluate(couple(l, ones(l)), x);
        // The plain sum over the mirrors, up to where they are 3000 away; the rest is like log h / h.
        const sums = [0, 0];
        visitMirrors(l.disk, x, 3000, (_, c, wall) => {
          const term = 2 / (l.lengths[wall] * c) ** 2;
          sums[0] += term;
          if (c < 1000) sums[1] += term;
        });
        expect(value, name).toBeGreaterThan(sums[0] - 1e-3 * l.least);
        expect(value - sums[0], name).toBeLessThan(0.5 * (value - sums[1]) + 1e-3 * l.least);
      }
    }
  }, 60_000);

  it.each([
    ['A1+1', '2,-2,0,-2,2,-1,0,-1,2', 91.18271],
    ['G2+1', '2,0,-1,0,2,-1,-3,-3,2', 93.75237],
    ['A4(2)+1', '2,-1,-1,-1,2,-1,-2,-2,2', 62.74506],
    ['D4(3)+1', '2,-1,-1,-3,2,0,-3,0,2', 37.79912],
    ['D4(3)+1', '2,-1,-1,-3,2,-1,-3,-1,2', 19.16416],
  ])('%s, slice %s: the least value is %d, as a sum far out gives it', (name, cartan, value) => {
    const spec = parseSpec(name)!;
    const group = engine.subgroups(spec, 3).find((g) => String(g.cartan) === cartan)!;
    const { value: found } = engine.valley(spec, group.roots, [1, 1, 1])!;
    expect(Math.abs(found / value - 1)).toBeLessThan(3e-5);
  });

  it.each([
    ['A1+1', '2,-2,0,-2,2,-1,0,-1,2'],
    ['G2+1', '2,-1,-1,-3,2,-2,-3,-2,2'],
    ['A1+1', '2,-2,-2,-2,2,-13,-2,-13,2'],
    ['A2(2)+1', '2,-4,-2,-1,2,-5,-2,-20,2'],
  ])('%s, slice %s: the digits given at the pointer are sure', (name, cartan) => {
    const spec = parseSpec(name)!;
    const group = engine.subgroups(spec, 3).find((g) => String(g.cartan) === cartan)!;
    const l = engine.landscape(spec, group.roots);
    const couplings = [ones(l), ...l.far.map((_, k) => l.far.map((_, j) => (j === k ? 4 : 0)))];
    for (const shares of [
      [1, 1, 1],
      [8, 1, 1],
      [1, 8, 1],
      [1, 1, 8],
      [6, 5, 1],
    ]) {
      const x = point(l, shares);
      if (!(x[0] > 0 && x[0] < 20)) continue;
      const sums = summed(l, x, 3000);
      for (const g of couplings) {
        const { value } = evaluate(couple(l, g), x);
        const [, digits] = /V ≈ \d+\.?(\d*) at/.exec(hereText(null, value))!;
        const sum = sums.reduce((s, v, k) => s + g[k] * v, 0);
        expect(Math.abs(value - sum), `${shares} ${g}`).toBeLessThan(10 ** -digits.length);
      }
    }
  });

  it('the differential is that of the value, and no term is lost for the shader', () => {
    const specs = FAMILIES.flatMap((family): AlgebraSpec[] => [
      ...[null, 0, 1, MAX_EXT].map((ext) => ({ family, rank: rankRange(family)[0], ext })),
      ...twists(family).flatMap((twist) =>
        [0, 1].map((ext) => ({ family, rank: rankRange(family, twist)[0], ext, twist })),
      ),
    ]);
    const known = new Set<string>();
    for (const spec of specs) {
      for (const g of engine.subgroups(spec, 3)) {
        if (known.has(String(g.cartan))) continue;
        known.add(String(g.cartan));
        const l = engine.landscape(spec, g.roots);
        const at = `${specName(spec)} (${labels(g)})`;
        expect(l.near.length, at).toBeLessThanOrEqual(MAX_NEAR);
        expect(l.least > 0, at).toBe(g.volume !== 'infinite');
        const p = couple(
          l,
          ones(l).map((_, k) => 1 + k),
        );
        const x = onModel(l.disk.geometry, [1, 0.03, 0.02]);
        const { value, slope } = evaluate(p, x);
        expect(value, at).toBeGreaterThan(l.least);
        for (const way of [
          [0, 1, 0],
          [0, 0, 1],
          [1, 0, 0],
        ]) {
          const [up, down] = [1e-5, -1e-5].map(
            (h) =>
              evaluate(
                p,
                x.map((c, a) => c + h * way[a]),
              ).value,
          );
          expect((up - down) / 2e-5 / value, at).toBeCloseTo(dot(slope, way) / value, 3);
        }
      }
    }
    expect(known.size).toBeGreaterThan(200);
  }, 120_000);

  it('V has no least value where the chamber is open or nothing repels', () => {
    const [spec, group, l] = slice('A1+1', '2,0,0');
    expect(engine.valley(spec, group.roots, [0, 0, 0])).toBeNull();
    // With only one of its walls left a triangle with two cusps has an open one.
    const open = l.orbits.filter((o) => {
      const g = [0, 0, 0];
      g[o] = 1;
      return engine.valley(spec, group.roots, g) === null;
    });
    expect(open.length).toBe(2);
    const wide = engine.subgroups(spec, 3).find((g) => g.volume === 'infinite')!;
    expect(engine.valley(spec, wide.roots, [1, 1, 1])).toBeNull();
  });
});

describe('the ball', () => {
  const start = (l: Landscape, g: number[], x: Vec, v?: Vec) =>
    new Rolling(l.disk, couple(l, g), x, v);

  it.each([
    ['A1+1', '2,3,0'],
    ['G2+1', '2,6,6'],
    ['A2+0', '3,3,3'],
    ['B3', '2,3,4'],
  ])('%s (%s): keeps its energy and its chamber, and could go back', (name, m) => {
    const [, , l] = slice(name, m);
    const x = point(l, [3, 1, 1]);
    const ball = start(l, ones(l), x);
    const time = 40 / Math.sqrt(ball.energy);
    let low = Infinity;
    for (let n = 0; n < 400; n++) {
      ball.run(time / 400);
      expect(Math.abs(ball.kinetic + ball.value - ball.energy)).toBeLessThan(2e-4 * ball.energy);
      rows(l.disk.covectors).forEach((c) => (low = Math.min(low, dot(c, ball.place))));
    }
    expect(low).toBeGreaterThan(0);
    const back = start(l, ones(l), x);
    back.run(time / 40);
    const home = start(
      l,
      ones(l),
      back.place,
      back.velocity.map((v) => -v),
    );
    home.run(time / 40);
    home.place.forEach((c, a) => expect(c).toBeCloseTo(x[a], 5));
  });

  it('moves along a geodesic where nothing repels it, through mirrors', () => {
    const free = start(ae3, [0, 0], [1, 0, 0], [0, 3, 0]);
    free.run(1);
    [Math.cosh(3), Math.sinh(3), 0].forEach((c, a) => expect(free.place[a]).toBeCloseTo(c, 8));
  });
});

describe('the picture', () => {
  it('shows the ground that the pointer picks', () => {
    for (const [name, m, near] of [
      ['A1+1', '2,3,0', 0.25],
      ['A2+0', '3,3,3', 0],
      ['A3', '2,3,3', 0],
    ] as const) {
      const [, , l] = slice(name, m);
      const relief = new Relief(l, couple(l, ones(l)));
      const nav = new Navigation(l.disk);
      const tilt = new Tilt(name === 'A3' ? 0 : 50, near);
      for (const p of [
        [0.1, 0.2],
        [-0.3, 0.1],
        [0.4, -0.35],
      ] as [number, number][]) {
        const y = relief.pick(p, tilt, nav)!;
        const spot = relief.spot(y, relief.value(apply(nav.view, y)));
        tilt.project(spot).forEach((c, a) => expect(c, name).toBeCloseTo(p[a], 3));
      }
    }
  });

  it('a tilted plane keeps its disk in the middle', () => {
    const tilt = new Tilt(60, 0.25);
    const [[, top], [, bottom]] = [tilt.project([0, 1, 0]), tilt.project([0, -1, 0])];
    expect(top).toBeCloseTo(-bottom, 12);
    expect(top).toBeCloseTo(tilt.cos / tilt.narrowing, 12);
    const p = tilt.unproject([0.3, -0.2]);
    tilt.project([...p, 0]).forEach((c, a) => expect(c).toBeCloseTo([0.3, -0.2][a], 12));
  });
});
