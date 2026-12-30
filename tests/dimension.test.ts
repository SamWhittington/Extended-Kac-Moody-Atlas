import { describe as group, expect, it } from 'vitest';
import { limitDimension } from '../src/engine/geometry/dimension';
import type { RootGram } from '../src/engine/geometry/gram';
import { createEngine } from '../src/engine';
import { parseSpec } from '../src/spec';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;

/** Roots of squared length 2 with the given products, 0 where none is given. */
function gram(size: number, products: Record<string, number>): RootGram {
  const nodes = Array.from({ length: size }, (_, i) => i);
  const entry = (i: number, j: number) => products[[i, j].sort().join('')] ?? 0;
  return {
    gram: nodes.map((i) => nodes.map((j) => (i === j ? 2 : entry(i, j)))),
    orbits: nodes.map(() => 0),
  };
}

function ofGroup(name: string, symbol: string, size: 3 | 4 = 4) {
  const g = engine.subgroups(spec(name), size).find((x) => coxeterSymbol(x.cartan) === symbol)!;
  expect(g, `${name} ${symbol}`).toBeDefined();
  return engine.limitDimension(spec(name), g.roots)!;
}

// McMullen (1998) found 1.305688; Vytnova and Wormell (2024) 1.30568672804987718…
const GASKET = 1.3056867280498772;

group('the Hausdorff dimension of limit sets', () => {
  it('the Apollonian gasket, from four mirrors that touch each other', () => {
    const touching = gram(4, { '01': -2, '02': -2, '03': -2, '12': -2, '13': -2, '23': -2 });
    expect(limitDimension(touching)!.value).toBeCloseTo(GASKET, 5);
  });

  it.each([
    ['E8+1', '[3, 3, ∞]'],
    ['A1+2', '[3, ∞, ∞]'],
    ['A1+2', '[∞, ∞, ∞]'],
    ['A1+2', '{2, 2, 3, 3, 3, ∞}'],
    ['A1+2', '{2, 2, 3, 3, ∞, ∞}'],
    ['A1+2', '{2, 2, ∞, ∞, ∞, ∞}'],
  ])('and from another group whose limit set it is: %s %s', (name, symbol) => {
    expect(ofGroup(name, symbol).value).toBeCloseTo(GASKET, 5);
  });

  it('is 1 for a circle, with and without cusps', () => {
    expect(ofGroup('A1+1', '(2, 3, ∞)', 3).value).toBeCloseTo(1, 5);
    expect(ofGroup('A1+1', '(∞, ∞, ∞)', 3).value).toBeCloseTo(1, 5);
    expect(ofGroup('C2+1', '(3, 4, 4)', 3).value).toBeCloseTo(1, 8);
  });

  it('is 2 for a group of finite volume, whose limit set is the whole sphere', () => {
    expect(ofGroup('F4+1', '[(3, 4, 3, 4)]').value).toBeCloseTo(2, 4);
  });

  it.each([
    ['C2+1', '[3, 4, 4]'],
    ['G2+1', '[3, 3, 6]'],
    ['A2+1', '{3, 3, 3, 3, 3, 3}'],
  ])('and with cusps of rank 2 as nearly 2 as it says: %s %s', (name, symbol) => {
    const { value, digits } = ofGroup(name, symbol);
    expect(digits).toBeGreaterThan(2);
    expect(Math.abs(value - 2)).toBeLessThan(10 ** -digits);
  });

  it('is 0.753 ± 0.003 for the Hecke group of λ = 3 (Phillips and Sarnak, 1985)', () => {
    // Its mirrors are Re z = 0 and Re z = 3/2 and the unit circle, at the distance arccosh(3/2).
    const hecke = ofGroup('A1+1', '(2, ∞, ‖0.96)', 3).value;
    expect(Math.abs(hecke - 0.753)).toBeLessThan(0.003);
    // A mirror and its image in the one at right angles to it: a subgroup of index 2.
    expect(ofGroup('A1+1', '(∞, ∞, ‖1.92)', 3).value).toBeCloseTo(hecke, 5);
  });

  // By the transfer operator of z ↦ r²/(z + n) over the lattice of the cusp.
  it.each([
    ['‖1.57', 1.11213],
    ['‖0.96', 1.27999],
  ])('with a cusp of rank 2, over which a mirror stands apart by %s', (apart, dimension) => {
    const found = ofGroup('A2+1', `{2, 2, 3, 3, 3, ${apart}}`);
    expect(Math.abs(found.value - dimension)).toBeLessThan(0.02);
    // What is shown is off by one in its last decimal at most.
    const shown = Number(found.value.toFixed(found.digits));
    expect(Math.abs(shown - dimension)).toBeLessThan(10 ** -found.digits);
  });

  it('falls as three mirrors move apart', () => {
    const apart = (p: number) => limitDimension(gram(3, { '01': -p, '02': -p, '12': -p }))!.value;
    const [near, mid, far] = [3, 4, 6].map(apart);
    expect(near).toBeLessThan(1);
    expect(mid).toBeLessThan(near);
    expect(far).toBeLessThan(mid);
    expect(far).toBeGreaterThan(0.2);
  });

  it('is found for every group in the lists, between 0 and 2', () => {
    for (const name of ['A1+1', 'A3+1', 'D4(3)+1', 'A2(2)+2']) {
      const s = spec(name);
      const list = [...engine.subgroups(s, 3), ...engine.subgroups(s, 4)];
      const wild = list.filter((g) => g.volume === 'infinite');
      for (const g of wild.filter((_, k) => k % 17 === 0)) {
        const found = engine.limitDimension(s, g.roots)!;
        const text = `${name} ${coxeterSymbol(g.cartan)}`;
        expect(found, text).not.toBeNull();
        expect(found.value, text).toBeGreaterThan(0.1);
        expect(found.value, text).toBeLessThan(g.roots.length === 3 ? 1 : 2);
      }
    }
  });
});
