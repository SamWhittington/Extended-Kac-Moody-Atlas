import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Sponge } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra } from '../src/engine/algebra/algebra';
import {
  adjoint,
  dimension,
  dominantWeights,
  weightTheory,
  weylOrbit,
} from '../src/engine/algebra/weights';
import { thetaValue } from '../src/math/theta';
import { fieldAt, levelAt, trace } from '../src/render/sponge/trace';
import { FAMILIES, headOf, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import {
  levelText,
  moduleNames,
  partsText,
  shapeText,
  sliceNames,
} from '../src/ui/views/sponge/text';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const show = (name: string, { slice = 0, module = 0, height = 50 } = {}): Sponge =>
  engine.sponge(spec(name), { slice, module, height });
const theory = (name: string) => weightTheory(buildAlgebra(spec(name)));

/** The fundamental weight ω_i. */
const omega = (rank: number, ...nodes: number[]) =>
  Array.from({ length: rank }, (_, j) => nodes.filter((i) => i === j + 1).length);

/** The point of the torus where the simple roots of the slice have the given labels as angles. */
function pointWith(s: Sponge, coefficients: number[]): number[] {
  // x = Σ θ_s β_s^∨, so that a weight has the phase Σ θ_s · label_s.
  const roots = [0, 1, 2].map((i) => s.roots.slice(3 * i, 3 * i + 3));
  return [0, 1, 2].map((k) =>
    roots.reduce(
      (sum, r, i) => sum + (2 * coefficients[i] * r[k]) / r.reduce((n, x) => n + x * x, 0),
      0,
    ),
  );
}
const value = (s: Sponge, x: number[]) => fieldAt(s.field, x).value;

group('weights and their multiplicities', () => {
  it.each([
    ['E8', [8], 248],
    ['E8', [1], 3875],
    ['E8', [8, 8], 27000],
    ['E8', [7], 30380],
    ['E7', [7], 56],
    ['E7', [2], 912],
    ['E6', [1], 27],
    ['E6', [3], 351],
    ['F4', [4], 26],
    ['F4', [3], 273],
    ['F4', [2], 1274],
    ['G2', [1], 7],
    ['G2', [1, 1], 27],
    ['G2', [1, 2], 64],
    ['B4', [4], 16],
    ['C4', [4], 42],
    ['D5', [5], 16],
    ['A5', [3], 20],
  ])('%s, highest weight %j: dimension %i (Bourbaki; Slansky)', (name, nodes, size) => {
    const g = theory(name);
    const highest = omega(g.size, ...nodes);
    expect(dimension(g, highest)).toBe(size);
    // Freudenthal’s multiplicities over the orbits add up to Weyl’s dimension.
    const sum = dominantWeights(g, highest).reduce(
      (s, { weight, multiplicity }) => s + multiplicity * weylOrbit(g, weight).length,
      0,
    );
    expect(sum).toBe(size);
  });

  it('the zero weight of E8: S²(248) = 1 + 3875 + 27000 and Λ²(248) = 248 + 30380', () => {
    const g = theory('E8');
    const zero = (...nodes: number[]) =>
      dominantWeights(g, omega(8, ...nodes)).find((w) => w.weight.every((x) => x === 0))!
        .multiplicity;
    // Pairs of opposite roots, and pairs from the Cartan subalgebra.
    expect(1 + zero(1) + zero(8, 8)).toBe(120 + 36);
    expect(zero(8) + zero(7)).toBe(120 + 28);
    expect(zero(1)).toBe(35);
  });

  it('the adjoint representation has the roots and the rank', () => {
    for (const name of ['A4', 'B5', 'C4', 'D6', 'E6', 'F4', 'G2']) {
      const info = engine.describe(spec(name));
      const g = theory(name);
      expect(dimension(g, adjoint(g)), name).toBe(info.finite!.dimension);
      const weights = dominantWeights(g, adjoint(g));
      expect(weights.at(-1)!.multiplicity, name).toBe(info.cartan.length);
    }
  });
});

group('characters on a torus', () => {
  it.each([
    ['E8', 0, '248 = 15 + 10·6 + 16·4 + 16·4̄ + 45·1 under A₃'],
    ['F4', 0, '52 = 21 + 2·7 + 2·8 + 1 under B₃'],
    ['D4', 0, '28 = 15 + 2·6 + 1 under A₃'],
    ['A12', 0, '168 = 15 + 9·4 + 9·4̄ + 81·1 under A₃'],
    ['D4', 1, '8 = 4 + 4̄ under A₃'],
    // Through SU(8) ⊃ SU(4)²: 56 = Λ²8 + Λ²8̄ and 133 = 63 + Λ⁴8, with 8 = 4 + 4·1.
    ['E7', 1, '56 = 2·6 + 4·4 + 4·4̄ + 12·1 under A₃'],
    ['E7', 0, '133 = 15 + 6·6 + 8·4 + 8·4̄ + 18·1 under A₃'],
  ])('%s, representation %i: %s (Slansky)', (name, module, text) => {
    const s = show(name, { module });
    const label = moduleNames(s, spec(name))[module].label;
    expect(partsText(s, label)).toBe(text);
    const size = s.parts.reduce(
      (sum, p) => sum + p.times * p.factors.reduce((d, f) => d * f.dimension, 1),
      0,
    );
    expect(size).toBe(s.modules[module].dimension);
    expect(s.greatest).toBeCloseTo(size, 6);
  });

  it('the least value of the adjoint character is the least trace of a Weyl group element (Serre)', () => {
    // On the reflection representation: −1 for A_r, −rank where −1 is in W, 2 − r for D_r, r odd.
    const least: Record<string, number> = {
      A3: -1,
      B3: -3,
      C3: -3,
      D4: -4,
      D5: -3,
      F4: -4,
      E8: -8,
    };
    for (const [name, x] of Object.entries(least)) expect(show(name).least, name).toBeCloseTo(x, 6);
    // The torus of a slice need not meet it, but no value lies below.
    for (const [name, x] of [
      ['E6', -3],
      ['E7', -7],
      ['D7', -5],
      ['B12', -12],
      ['A12', -1],
    ] as const)
      expect(show(name).least, name).toBeGreaterThan(x - 1e-6);
  });

  it('E8 at the elements of order 2 and 3: the traces of the classes of the group', () => {
    // dim C − (248 − dim C) and dim C − (248 − dim C)/2 for the centralisers E7A1, D8; E7T1, D7T1,
    // E6A2 and A8 (Kac’s classification).
    const s = show('E8');
    for (const [order, traces] of [
      [2, [248, 24, -8]],
      [3, [248, 77, 14, 5, -4]],
    ] as const) {
      const met = new Set<number>();
      for (let k = 0; k < order ** 3; k++) {
        const c = [k % order, Math.floor(k / order) % order, Math.floor(k / order ** 2)];
        const v = value(
          s,
          pointWith(
            s,
            c.map((x) => (2 * Math.PI * x) / order),
          ),
        );
        expect(traces.some((t) => Math.abs(t - v) < 1e-4)).toBe(true);
        met.add(Math.round(v));
      }
      expect(met.size).toBeGreaterThan(2);
    }
  });

  it('is orthonormal over the group: Schur, with Weyl’s density on a torus of rank 3', () => {
    for (const [name, order] of [
      ['A3', 24],
      ['B3', 48],
      ['C3', 48],
    ] as const) {
      const all = [0, 1, 2, 3].map((module) => show(name, { module }));
      const g = theory(name);
      const N = 20;
      const sums = all.map(() => all.map(() => 0));
      for (let k = 0; k < N ** 3; k++) {
        const angles = [k % N, Math.floor(k / N) % N, Math.floor(k / N ** 2)].map(
          (x) => (2 * Math.PI * x) / N,
        );
        // The slice lists its simple roots in an order of its own.
        const at = pointWith(all[0], angles);
        const density = g.roots.reduce((d, { labels }) => {
          const phase = all[0].slices[0][0].nodes.reduce((p, i, s) => p + labels[i] * angles[s], 0);
          return d * (2 - 2 * Math.cos(phase));
        }, 1);
        const values = all.map((s) => value(s, at));
        values.forEach((a, i) =>
          values.forEach((b, j) => (sums[i][j] += (a * b * density) / N ** 3 / order)),
        );
      }
      // Of a representation that is not its own dual the real part has the square ½.
      const own = (s: Sponge) => {
        const w = s.modules[s.module].weight;
        return name !== 'A3' || w[0] === w[2] ? 1 : 0.5;
      };
      sums.forEach((row, i) =>
        row.forEach((x, j) =>
          expect(x, `${name} ${i} ${j}`).toBeCloseTo(i === j ? own(all[i]) : 0, 5),
        ),
      );
    }
  });
});

const theta3 = (x: number, q: number) => 1 + 2 * series((n) => q ** (n * n) * Math.cos(2 * n * x));
const theta4 = (x: number, q: number) =>
  1 + 2 * series((n) => (-1) ** n * q ** (n * n) * Math.cos(2 * n * x));
const theta2 = (x: number, q: number) =>
  2 * series((n) => q ** ((n - 0.5) ** 2) * Math.cos((2 * n - 1) * x));
const series = (term: (n: number) => number) =>
  Array.from({ length: 12 }, (_, i) => term(i + 1)).reduce((s, x) => s + x, 0);

group('theta functions on a torus', () => {
  it('E8 as two cosets of D8: a sum of products of Jacobi’s functions', () => {
    for (const height of [25, 50, 100]) {
      const s = show('E8+0', { height });
      const q = Math.exp((-Math.PI * height) / 100);
      for (const x of [
        [0, 0, 0],
        [1, 0.3, -2],
        [Math.PI, 0.5, 2.2],
        [2.9, 2.9, 0.1],
      ]) {
        // The placement of A₃ = D₃ is that of three coordinates of ℝ⁸.
        const product = (f: typeof theta3) => x.reduce((p, a) => p * f(a / 2, q), 1) * f(0, q) ** 5;
        const exact = (product(theta3) + product(theta4) + product(theta2)) / 2;
        expect(Math.abs(value(s, x) - exact) / s.greatest).toBeLessThan(2e-5);
      }
    }
  });

  it('E8 at τ = i has the value 3 Γ(¼)⁸/(2π)⁶ of the Eisenstein series E₄', () => {
    const gamma = 3.625609908221908;
    expect(show('E8+0', { height: 100 }).greatest).toBeCloseTo(
      (3 * gamma ** 8) / (2 * Math.PI) ** 6,
      6,
    );
  });

  it.each([4, 8, 12])(
    'the coset of the spinor weight of B%i: 2ʳ vectors (±½, …, ±½) first',
    (r) => {
      // Where short roots have norm 2 those have norm r/2, and the next ones are far behind.
      const s = show(`B${r}+1`, { module: 1, height: 150 });
      expect(s.greatest / (2 ** r * Math.exp((-1.5 * Math.PI * r) / 2))).toBeCloseTo(1, 5);
    },
  );

  it('small values are written by powers of ten', () => {
    expect(levelText(show('B12+1', { module: 1, height: 150 }), 50)).toBe(
      'Θ ≥ 0 on 50% of the torus · from −2.15·10⁻⁹ to 2.15·10⁻⁹',
    );
  });

  it('the lattice A3 and its cosets, summed directly', () => {
    for (const [module, shift] of [
      [0, [0, 0, 0]],
      [1, [0.5, 0.5, 0.5]],
      [2, [1, 0, 0]],
    ] as const) {
      const s = show('A3+0', { module, height: 40 });
      for (const x of [
        [0, 0, 0],
        [0.4, 1.9, -1],
      ]) {
        let sum = 0;
        for (let a = -7; a <= 7; a++)
          for (let b = -7; b <= 7; b++)
            for (let c = -7; c <= 7; c++) {
              if ((a + b + c) % 2) continue;
              const v = [a + shift[0], b + shift[1], c + shift[2]];
              const norm = v.reduce((n, y) => n + y * y, 0);
              const phase = v.reduce((p, y, i) => p + y * x[i], 0);
              sum += Math.exp(-Math.PI * 0.4 * norm) * Math.cos(phase);
            }
        expect(value(s, x), `coset ${module}`).toBeCloseTo(sum, 4);
      }
    }
  });
});

const CATALOGUE: AlgebraSpec[] = FAMILIES.flatMap((family) => [
  ...[...new Set(rankRange(family))].flatMap((rank) =>
    [null, 0, 1, 2, MAX_EXT].map((ext) => ({ family, rank, ext })),
  ),
  ...twists(family).flatMap((twist) =>
    [...new Set(rankRange(family, twist))].flatMap((rank) =>
      [0, 1, 2, MAX_EXT].map((ext) => ({ family, rank, ext, twist })),
    ),
  ),
]);

group('the solids', () => {
  it.each([
    // cos x + cos y + cos z: Schwarz’s P. 4 Σ cos x cos y + 3: the topology of Schoen’s I-WP.
    ['A1', 0, 3],
    ['A1', 1, 3],
    ['A3', 2, 3],
    ['A3', 0, 4],
  ])(
    '%s, representation %i: a wall of genus %i half way up, as is known',
    (name, module, genus) => {
      const s = show(name, { module });
      expect(shapeText(s, 50)).toContain(`a wall of genus ${genus} between two mazes`);
    },
  );

  it('Σ cos pinches at its saddles ±1 and closes up at ±3', () => {
    // The level of A3’s representation 6 is 2 Σ cos.
    const s = show('A3', { module: 2 });
    const least = s.levels.findIndex((c) => c <= 2);
    const last = s.levels.findIndex((c) => c <= -2);
    expect(Math.abs(s.solidWays.indexOf(3) - least)).toBeLessThanOrEqual(1);
    expect(Math.abs(s.spaceWays.indexOf(0) - last)).toBeLessThanOrEqual(1);
    expect(shapeText(s, least - 3)).toContain('one separate ball');
    expect(shapeText(s, last + 3)).toContain('one closed hollow');
    expect(s.levels[50]).toBeCloseTo(0, 6);
  });

  it('names the slices by the root system they belong to', () => {
    const names = (name: string) => sliceNames(show(name).slices);
    expect(names('E8')).toEqual(['A₃', 'A₂A₁', 'A₁³']);
    expect(names('F4')).toEqual(['B₃', 'C₃', 'A₂Ã₁', 'Ã₂A₁']);
    expect(names('C4').slice(0, 2)).toEqual(['C₃', 'Ã₃']);
    expect(names('C2')).toEqual(['C₂A₁']);
    // The translations of an untwisted affine Weyl group are made of coroots: of the dual type.
    expect(names('B3+0')).toEqual(['C₃']);
    expect(names('C2+0')).toEqual(['B₂A₁']);
    // With a tail, planes of g with a line of the tail come first.
    expect(names('E8+3')).toEqual(['A₂+A₁', 'A₁+A₂', 'A₃']);
    // Dynkin: E7 has two classes of 3A₁, and D5 two of A₃, of which one is D₃.
    expect(names('E7')).toEqual(['A₃', 'A₂A₁', 'A₁³', 'A₁³′']);
    expect(names('D5').slice(0, 2)).toEqual(['A₃', 'A₃′']);
  });

  it('says so where a neck is just closing, and what the bodies are', () => {
    // Up to a constant this function is 4 cos a cos b cos c: at half fill its walls are planes.
    const planes = show('D6', { module: 1 });
    expect(shapeText(planes, 40)).toContain('one separate ball');
    expect(shapeText(planes, 50)).toContain('necks are just opening or closing');
    expect(shapeText(planes, 60)).toContain('one closed hollow');
    const waves = show('B6', { slice: 6, module: 1 });
    expect(shapeText(waves, 20)).toContain('a column without end');
    expect(shapeText(waves, 80)).toContain('a tunnel without end');
    // A ball within the hollow, and then handles.
    const sum = show('A1', { module: 3 });
    expect(shapeText(sum, 54)).toContain('2 pieces and one hollow, the wall with Euler number 4');
    expect(shapeText(sum, 72)).toContain('one closed hollow with 5 handles');
  });

  it.each([
    ['F4', 1, 0, 56],
    ['D6', 0, 1, 47],
  ])(
    '%s: fills the share it says, by points spread over the torus',
    (name, slice, module, fill) => {
      const s = show(name, { slice, module });
      let above = 0;
      const many = 40_000;
      for (let k = 0; k < many; k++) {
        const x = pointWith(
          s,
          [0.8191725134, 0.6710436067, 0.5497004779].map((a) => 2 * Math.PI * ((k * a) % 1)),
        );
        if (value(s, x) >= s.levels[fill]) above++;
      }
      expect(Math.abs(above / many - fill / 100)).toBeLessThan(0.007);
    },
  );

  it('no ray passes a wall: the bound on second derivatives holds', () => {
    const s = show('D5');
    const fill = 40;
    const level = levelAt(s, fill);
    const ball = { centre: [0.3, 0.1, 0.2], radius: 9 };
    for (let k = 0; k < 40; k++) {
      const eye = [0.4 * k - 8, 0.31 * k - 6, 40];
      const size = Math.hypot(...eye);
      const d = eye.map((x, i) => (ball.centre[i] - 0.8 * x * Math.sin(k) - x) / size);
      const n = Math.hypot(...d);
      const u = d.map((x) => x / n);
      const hit = trace(s, fill, ball, eye, u);
      // The first point of the solid by small steps.
      let first: number | null = null;
      for (let t = 0; t < 100 && first === null; t += 0.004) {
        const x = eye.map((y, i) => y + t * u[i]);
        const r = Math.hypot(...x.map((y, i) => y - ball.centre[i]));
        if (r <= ball.radius && value(s, x) >= level) first = t;
      }
      expect(hit === null, `ray ${k}`).toBe(first === null);
      if (hit && first !== null)
        expect(Math.hypot(...hit.x.map((x, i) => x - eye[i])), `ray ${k}`).toBeCloseTo(first, 1);
    }
  });
});

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: a sponge to look at', (name, s) => {
  const first = engine.sponge(s, { slice: 0, module: 0, height: 50 });
  expect(first.slices.length).toBeGreaterThan(0);
  expect(first.modules.length).toBeGreaterThan(0);
  expect(new Set(sliceNames(first.slices)).size).toBe(first.slices.length);
  // The value at the identity: the dimension, or the theta function of the Modular forms view.
  if (s.ext === null) {
    const size = first.modules.map((m) => m.dimension!);
    expect(size[0]).toBe(engine.describe(s).finite!.dimension);
    const fillers = first.slices[0].filter((f) => f.from === 'filler').length;
    expect(first.greatest).toBeCloseTo(size[0] + 3 * fillers, 4);
  } else {
    const at = 1.5;
    const high = engine.sponge(s, { slice: 0, module: 0, height: 150 });
    const fillers = high.slices[0].filter((f) => f.from === 'filler').length;
    const filler = (1 + 2 * series((n) => Math.exp(-2 * Math.PI * at * n * n))) ** fillers;
    if (s.ext > 0) {
      const known = Math.exp(thetaValue(engine.theta(s), [0, at]).log);
      expect(high.greatest / known / filler).toBeCloseTo(1, 4);
    } else {
      // The lattice of the translations has as many vectors of norm 2 as balls touch a ball.
      const { kissing } = engine.packing(s, [], { balls: 100 }).lattice!;
      const q = Math.exp(-2 * Math.PI * at);
      expect((high.greatest / filler - 1) / q / kissing).toBeGreaterThan(0.999);
      expect((high.greatest / filler - 1) / q / kissing).toBeLessThan(1.02);
    }
  }
  const last = first.slices.length - 1;
  for (const query of [
    { slice: 0, module: 0, height: 25 },
    { slice: last, module: 1, height: 60 },
    { slice: Math.floor(last / 2), module: 99, height: 150 },
  ]) {
    const d = engine.sponge(s, query);
    for (const list of [d.levels, d.bends, d.field.terms, d.field.axes, d.second.low, d.roots])
      expect(Array.from(list).every(Number.isFinite), name).toBe(true);
    expect(d.levels[0]).toBeGreaterThan(d.levels[100]);
    for (const each of [d.levels, d.euler, d.pieces, d.hollows, d.sure])
      expect(each).toHaveLength(101);
    expect(d.greatest).toBeGreaterThanOrEqual(d.levels[0] - 1e-6 * Math.abs(d.greatest));
    expect(d.least).toBeLessThanOrEqual(d.levels[100] + 1e-9);
    expect(d.field.terms.length / 4).toBeLessThan(700);
    expect(d.spacing).toBeGreaterThan(1);
    expect(headOf(s).rank >= 3 ? d.slices[0].every((f) => f.from !== 'filler') : true).toBe(true);
  }
});
