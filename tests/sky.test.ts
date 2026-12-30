import { describe as group, expect, it } from 'vitest';
import type { LatticeSky, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { apply, form, identity, mul, transvection, type Vec } from '../src/math/forms';
import { Journey } from '../src/render/sky/journey';
import { startOf } from '../src/render/sky/start';
import { FAMILIES, parseSpec, rankRange, specName, twists } from '../src/spec';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';
import { flightText, linesText, skyText, speedText, starText } from '../src/ui/views/sky/text';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;
const ETA = [-1, 1, 1, 1];

function find(name: string, symbol: string): { g: Subgroup; sky: LatticeSky } {
  const g = engine.cuspGroups(spec(name)).find((x) => coxeterSymbol(x.cartan) === symbol)!;
  expect(g, `${name} ${symbol}`).toBeDefined();
  return { g, sky: engine.sky(spec(name), g.roots) };
}
const star = (s: LatticeSky, i: number): Vec => Array.from(s.stars.subarray(4 * i, 4 * i + 4));
/** The null root of a star over the generators. */
const over = (s: LatticeSky, i: number): Vec =>
  s.cartan.map((_, k) =>
    Math.round(star(s, i).reduce((sum, x, a) => sum + x * s.roots[4 * k + a], 0)),
  );
/** The same over the simple roots of the algebra. */
const root = (g: Subgroup, coefficients: Vec): Vec =>
  g.roots[0].map((_, a) => g.roots.reduce((sum, r, k) => sum + coefficients[k] * r[a], 0));
const ofOneSign = (x: Vec) => x.every((c) => c >= 0) || x.every((c) => c <= 0);
/** The form of the algebra on its root lattice, with long roots of squared length 2. */
function product(name: string) {
  const { cartan, norms } = engine.describe(spec(name));
  return (x: Vec, y: Vec) =>
    x.reduce(
      (sum, a, i) => sum + a * cartan[i].reduce((s, c, j) => s + (c * norms[i] * y[j]) / 2, 0),
      0,
    );
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const divisors = (n: number) =>
  Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const sigma = (n: number, but: number) => divisors(n).reduce((s, d) => s + (d % but ? d : 0), 0);

/**
 * The number of pairs (p, q) without a common factor with |p|² + |q|² = n, in the integers of a
 * field without classes, from the number of all pairs and that of the ideals with a norm.
 */
function primitive(n: number, all: (n: number) => number, ideals: (n: number) => number): number {
  return divisors(n).reduce(
    (s, m) => (m > 1 ? s - ideals(m) * primitive(n / m, all, ideals) : s),
    all(n),
  );
}

group('the stars are the pairs of integers without a common factor', () => {
  // The null roots are −ξξ† for ξ = (p, q), up to a unit, and their products with 2δ + α₋₁ are
  // −|p|² − |q|² (Feingold, Kleinschmidt and Nicolai for the Eisenstein integers).
  const character = (values: number[]) => (n: number) =>
    divisors(n).reduce((s, d) => s + values[d % values.length], 0);
  const eisenstein = character([0, 1, -1]);
  const gauss = character([0, 1, 0, -1]);
  it.each([
    // Representations by A₂ ⊕ A₂, and by four squares (Jacobi).
    ['A2+1', '{2, 2, 3, 3, 3, 3}', 6, (n: number) => 12 * sigma(n, 3), eisenstein],
    ['G2+1', '[3, 3, 6]', 6, (n: number) => 12 * sigma(n, 3), eisenstein],
    ['C2+1', '[3, 4, 4]', 4, (n: number) => 8 * sigma(n, 4), gauss],
    // By two squares, in the plain integers.
    [
      'A1+1',
      '(2, 3, ∞)',
      2,
      (n: number) => 4 * gauss(n),
      (n: number) => Number(Number.isInteger(Math.sqrt(n))),
    ],
  ])('%s %s', (name, symbol, units, all, ideals) => {
    const { g, sky } = find(name, symbol);
    const times = product(name);
    const labels = engine.describe(spec(name)).labels;
    const delta = root(g, over(sky, 0));
    expect(delta[labels.indexOf('-1')]).toBe(0);
    const rest = delta.map((x, i) => 2 * x + Number(labels[i] === '-1'));
    expect(times(rest, rest)).toBeCloseTo(-2, 12);
    const counts = new Map<number, number>();
    for (let i = 0; i < sky.count; i++) {
      const n = Math.round(-times(root(g, over(sky, i)), rest));
      counts.set(n, (counts.get(n) ?? 0) + 1);
    }
    for (let n = 1; n <= 80; n++)
      expect(counts.get(n) ?? 0, `${n}`).toBe(primitive(n, all, ideals) / units);
  });
});

it('as many stars as the volume of the chamber has room for', () => {
  // The horoball −⟨n, x⟩ ≤ 1/T over an alcove of area A has the volume A T²/2. Volumes: Johnson,
  // Kellerhals, Ratcliffe and Tschantz; alcoves: the lattice of long roots over the finite group.
  for (const [name, symbol, volume, alcove] of [
    ['A2+1', '{2, 2, 3, 3, 3, 3}', 0.0845784672, Math.sqrt(3) / 6],
    ['G2+1', '[3, 3, 6]', 0.0422892336, Math.sqrt(3) / 12],
    ['C2+1', '[3, 4, 4]', 0.0763304662, 2 / 8],
    ['E8+10', '{2, 2, 3, 3, 3, 3}', 0.0845784672, Math.sqrt(3) / 6],
  ] as const) {
    const { sky } = find(name, symbol);
    const expected = (alcove * sky.reach ** 2) / (2 * volume);
    expect(sky.count / expected, name).toBeGreaterThan(0.997);
    expect(sky.count / expected, name).toBeLessThan(1.003);
  }
});

const ALL = FAMILIES.flatMap((family) =>
  [undefined, ...twists(family)].flatMap((twist) => {
    const [low, high] = rankRange(family, twist);
    return [...new Set([low, high])].map((rank) => ({ family, rank, twist }));
  }),
);

group('every algebra', () => {
  it('extended: null roots, primitive and of one sign, with the largest product as given', () => {
    let met = 0;
    for (const base of ALL)
      for (const ext of [1, 3]) {
        const name = specName({ ...base, ext });
        const times = product(name);
        for (const g of engine.cuspGroups({ ...base, ext }).slice(0, 2)) {
          const sky = engine.sky({ ...base, ext }, g.roots);
          const few = Math.min(sky.count, 60);
          const some = Array.from({ length: few }, (_, i) => root(g, over(sky, i)));
          let most = -Infinity;
          some.forEach((x, i) => {
            expect(times(x, x), name).toBeCloseTo(0, 9);
            expect(ofOneSign(x), name).toBe(true);
            expect(over(sky, i).reduce(gcd), name).toBe(1);
            for (let j = 0; j < i; j++) {
              const p = times(x, some[j]);
              most = Math.max(most, p);
              expect(form(ETA, star(sky, i), star(sky, j)), name).toBeCloseTo(p, 2);
            }
          });
          expect(most, `${name} ${coxeterSymbol(g.cartan)}`).toBeCloseTo(sky.product!, 9);
          expect(2 * sky.product!, name).toBeCloseTo(Math.round(2 * sky.product!), 9);
          expect(sky.dense, name).toBe(g.volume !== 'infinite');
          expect(sky.shape).toBe(g.roots.length === 4 ? 'sphere' : 'circle');
          for (let i = 1; i < few; i++)
            expect(sky.stars[4 * i]).toBeGreaterThanOrEqual(sky.stars[4 * i - 4]);
          met++;
        }
      }
    expect(met).toBeGreaterThan(50);
  });

  it('affine: the one star is δ itself, and nothing moves it', () => {
    for (const base of ALL) {
      const name = specName({ ...base, ext: 0 });
      const { cartan } = engine.describe({ ...base, ext: 0 });
      const [g] = engine.cuspGroups({ ...base, ext: 0 });
      const sky = engine.sky({ ...base, ext: 0 }, g.roots);
      expect([sky.shape, sky.count, sky.product, sky.flight], name).toEqual([
        'point',
        1,
        null,
        null,
      ]);
      const delta = root(g, over(sky, 0));
      expect(delta.reduce(gcd), name).toBe(1);
      for (const row of cartan)
        expect(row.reduce((s, a, i) => s + a * delta[i], 0) + 0, name).toBe(0);
    }
  });

  it('finite: there is none', () => {
    for (const base of ALL)
      if (!base.twist) expect(engine.cuspGroups({ ...base, ext: null })).toEqual([]);
  });
});

it('the lines join all the pairs with the largest product, and no others', () => {
  // The neighbours of δ on its horosphere are a hexagonal lattice for A₂⁺¹: six about each.
  const { sky } = find('A2+1', '{2, 2, 3, 3, 3, 3}');
  expect(sky.product).toBeCloseTo(-1, 12);
  const joined = new Set<string>();
  for (let i = 0; i < sky.pairs.length; i += 2) joined.add([sky.pairs[i], sky.pairs[i + 1]].join());
  for (let i = 0; i < 300; i++)
    for (let j = 0; j < i; j++) {
      const p = Math.round(form(ETA, star(sky, i), star(sky, j)));
      expect(joined.has([j, i].join()), `${j} ${i}`).toBe(p === -1);
    }
  expect(sky.stars[4 * Math.max(...sky.pairs)]).toBeLessThanOrEqual(sky.near);
  expect(find('A1+1', '(2, 3, ∞)').sky.product).toBeCloseTo(-1, 12);
});

/** An observer on their way, and the same one without the folding. */
class Double {
  readonly journey: Journey;
  pose;
  constructor(readonly sky: LatticeSky) {
    const start = startOf(sky);
    this.journey = new Journey(sky, start);
    this.pose = start.look;
  }
  recede(u: Vec, t: number) {
    // Towards a void of the fractal there is an end.
    if (!this.journey.recede(u, t)) return;
    const to = [Math.cosh(t), ...u.map((x) => Math.sinh(t) * x)];
    this.pose = mul(this.pose, transvection(ETA, [1, 0, 0, 0], to));
  }
  look(a: Vec, b: Vec) {
    this.journey.look(a, b);
    this.pose = mul(this.pose, transvection(ETA, [0, ...b], [0, ...a]));
  }
}
const unit = (v: Vec) => v.map((x) => x / Math.hypot(...v));

group('the observer', () => {
  it('starts upright, with the brightest star to the left and above', () => {
    for (const [name, symbol] of [
      ['A2+1', '{2, 2, 3, 3, 3, 3}'],
      ['A1+1', '(2, 3, ∞)'],
      ['A1+2', '[3, 3, ∞]'],
    ]) {
      const { sky } = find(name, symbol);
      const { look } = startOf(sky);
      const back = look.map((_, i) => look.map((row) => row[i]));
      mul(back, look).forEach((row, i) =>
        row.forEach((x, j) => expect(x).toBeCloseTo(Number(i === j), 12)),
      );
      const [, x, y, z] = apply(back, star(sky, 0));
      expect([x < 0, y > 0, z > 0]).toEqual([true, true, true]);
    }
  });

  it('sees light shifted and turned as Einstein found in 1905', () => {
    const { sky } = find('A2+1', '{2, 2, 3, 3, 3, 3}');
    const journey = new Journey(sky, startOf(sky));
    const seen = () => [0, 5, 40, 300].map((i) => apply(journey.view, star(sky, i)));
    const [before, way] = [seen(), journey.motion];
    // So little that nothing is folded.
    const speed = 0.2;
    journey.setRapidity(Math.atanh(speed));
    expect(Math.tanh(journey.rapidity)).toBeCloseTo(speed, 9);
    journey.motion.forEach((x, i) => expect(x).toBeCloseTo(way[i], 9));
    seen().forEach(([energy, ...n], k) => {
      const cos = before[k].slice(1).reduce((s, x, i) => s + x * way[i], 0) / before[k][0];
      const after = n.reduce((s, x, i) => s + x * way[i], 0) / energy;
      expect(energy / before[k][0]).toBeCloseTo((1 + speed * cos) / Math.sqrt(1 - speed ** 2), 5);
      expect(after).toBeCloseTo((cos + speed) / (1 + speed * cos), 5);
      expect(journey.shift(n.map((x) => x / energy))).toBeCloseTo(
        Math.log(energy / before[k][0]),
        5,
      );
    });
  });

  it('is folded without seeing it: the stars named are where they would be without', () => {
    for (const [name, symbol] of [
      ['A2+1', '{2, 2, 3, 3, 3, 3}'],
      ['G2+1', '[3, 6, 3]'],
      ['A1+2', '[3, 3, ∞]'],
    ]) {
      const { g, sky } = find(name, symbol);
      const two = new Double(sky);
      const ways = [
        [0.3, 0.2, 0.9],
        [-0.8, 0.1, 0.5],
        [0.1, -0.9, 0.2],
        [0.4, 0.4, -0.7],
      ].map(unit);
      let folded = 0;
      for (let step = 0; step < 24; step++) {
        two.recede(ways[step % 4], 0.35);
        two.look(ways[step % 4], ways[(step + 1) % 4]);
        const { journey, pose } = two;
        folded += Number(Math.abs(journey.pose[0][0] - pose[0][0]) > 1e-6);
        // cosh of the rapidity is the time that passes at the start for one here.
        expect(journey.rapidity).toBeCloseTo(Math.acosh(pose[0][0]), 6);
        for (const i of [0, 3, 20, 100]) {
          const seen = apply(journey.view, star(sky, i));
          const named = journey.rootOf(i)!;
          expect(over(sky, 0).length).toBe(named.length);
          // −Σ c_k β_k in the space of the group, from the rows that are dual to −β_k.
          const vector = dual(sky, named);
          const alone = ETA.map(
            (e, a) =>
              e *
              form(
                ETA,
                vector,
                pose.map((row) => row[a]),
              ),
          );
          alone.forEach((x, a) => expect(x / seen[0]).toBeCloseTo(seen[a] / seen[0], 3));
          expect(product(name)(root(g, named), root(g, named))).toBeCloseTo(0, 6);
        }
      }
      expect(folded, name).toBeGreaterThan(5);
    }
  });

  it('flies on for ever: after each step of the Coxeter element all is as before', () => {
    for (const [name, symbol, length] of [
      // The least Salem number of degree four, and the square of that of AE₃, the golden ratio squared.
      ['G2+1', '[3, 3, 6]', Math.log(1.7220838057)],
      ['A1+1', '(2, 3, ∞)', 4 * Math.log((1 + Math.sqrt(5)) / 2)],
    ] as const) {
      const { sky } = find(name, symbol);
      expect(sky.flight!.length, name).toBeCloseTo(length, 9);
      const journey = new Journey(sky, startOf(sky));
      journey.setFlight(true);
      for (let i = 0; i < 1500; i++) journey.advance(0.01, 16);
      const [before, rapidity] = [journey.view, journey.rapidity];
      for (let i = 0; i < 100; i++) journey.advance(length / 100, 16);
      expect(journey.rapidity - rapidity).toBeCloseTo(length, 4);
      journey.view.forEach((row, i) =>
        row.forEach((x, j) => expect(x).toBeCloseTo(before[i][j], 5)),
      );
    }
  });

  it('comes home, and stops where one star is all there is', () => {
    const { sky } = find('A2+1', '{2, 2, 3, 3, 3, 3}');
    const journey = new Journey(sky, startOf(sky));
    const start = journey.view;
    let steps = 0;
    const [energy, ...n] = apply(journey.view, star(sky, 0));
    while (
      journey.recede(
        n.map((x) => x / energy),
        0.1,
      )
    )
      steps++;
    expect(steps).toBeGreaterThan(30);
    expect(steps).toBeLessThan(60);
    journey.goHome();
    while (journey.approach(0.1));
    expect(journey.view).toEqual(start);
    expect(journey.rapidity).toBe(0);
  });

  it('with three roots does not leave their plane', () => {
    const { sky } = find('A1+1', '(2, 3, ∞)');
    const journey = new Journey(sky, startOf(sky));
    for (let i = 0; i < 30; i++) journey.recede(unit([Math.sin(i), 0.5, Math.cos(i)]), 0.3);
    expect(journey.pose[3][0]).toBeCloseTo(0, 9);
    expect(journey.rapidity).toBeGreaterThan(0.1);
  });
});

/** The vector n of a null root with these coefficients: the solution of roots · n = coefficients. */
function dual(sky: LatticeSky, coefficients: Vec): Vec {
  // By the images of the unit vectors: the rows of the reflections are the generators up to length.
  const n = coefficients.length;
  const rows = Array.from({ length: n }, (_, k) =>
    Array.from(sky.roots.subarray(4 * k, 4 * k + 4)),
  );
  const betas = rows.map((_, k) => {
    const wall = Array.from(sky.vectors.subarray(4 * k, 4 * k + 4));
    const scale = 1 / rows[k].reduce((s, x, a) => s + x * wall[a], 0);
    return wall.map((x) => x * scale);
  });
  return identity(4)[0].map((_, a) => betas.reduce((s, b, k) => s + coefficients[k] * b[a], 0));
}

it('says what is so', () => {
  const info = (name: string) => engine.describe(spec(name));
  const { g, sky } = find('A2+1', '{2, 2, 3, 3, 3, 3}');
  expect(skyText(sky, g, info('A2+1'))).toEqual([
    `W{2, 2, 3, 3, 3, 3}: ${sky.count.toLocaleString('en-GB')} of its null roots, all over the sky`,
  ]);
  expect(linesText(sky)).toContain('(δ, δ′) = −1');
  expect(flightText(sky)).toContain('step of w, a rapidity of 0.863');
  const free = find('A1+2', '[3, 3, ∞]');
  expect(skyText(free.sky, free.g, info('A1+2'))[0]).toContain('crowding to a fractal');
  const [a] = engine.cuspGroups(spec('G2+0'));
  expect(skyText(engine.sky(spec('G2+0'), a.roots), a, info('G2+0'))[1]).toBe(
    'It is 3α₁ + 2α₂ + α₀',
  );
  expect(speedText(Math.atanh(0.6))).toBe('0.600 c');
  // 1 − tanh r = 2/(e^{2r} + 1).
  expect(speedText(10)).toBe('(1 − 4.1 × 10⁻⁹) c');
  const pick = { energy: 2, x: 0, y: 0, radius: 1, width: 1 };
  expect(starText({ ...pick, root: [1, 1, 1, 0], shift: Math.log(2) }, g, info('A2+1'))).toEqual([
    'α₁ + α₂ + α₀',
    'energy 2.000 · blueshifted, × 2.00',
  ]);
  // e⁻¹⁰⁰⁰ = 5.1 × 10⁻⁴³⁵, too small for a double.
  expect(starText({ ...pick, root: null, shift: -1000 }, g, info('A2+1'))[1]).toContain(
    'redshifted, × 5.1 × 10⁻⁴³⁵',
  );
});
