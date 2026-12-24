import { expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { apply } from '../src/math/forms';
import { rng } from '../src/engine/layout/random';
import { fromCentre, Navigation } from '../src/render/disk/navigation';
import { parseSpec } from '../src/spec';

const engine = createEngine();

function scene(name: string, index = 0) {
  const spec = parseSpec(name)!;
  return engine.diskScene(spec, engine.subgroups(spec, 3)[index].roots);
}

it.each([
  ['A1+1', 0],
  ['A3', 0],
  ['G2+0', 0],
])('%s: a point is carried into the chamber by an isometry of the group', (name, index) => {
  const disk = scene(name, index);
  const nav = new Navigation(disk);
  nav.drag([0, 0], [0.31, -0.17]);
  nav.rotate(0.8);
  for (const z of [
    [0, 0],
    [0.4, 0.3],
    [-0.7, 0.55],
  ] as [number, number][]) {
    const { x, into, word } = nav.locate(z);
    for (let i = 0; i < 3; i++) {
      const c = disk.covectors.subarray(3 * i, 3 * i + 3);
      expect(c[0] * x[0] + c[1] * x[1] + c[2] * x[2]).toBeGreaterThanOrEqual(-1e-12);
    }
    apply(into, nav.lift(z)).forEach((c, k) => expect(c).toBeCloseTo(x[k], 9));
    // The word leads back: s_1 … s_n x is the point itself.
    const reflect = (i: number, y: number[]) => {
      const c = disk.covectors.subarray(3 * i, 3 * i + 3);
      const h = c[0] * y[0] + c[1] * y[1] + c[2] * y[2];
      return y.map((t, k) => t - 2 * h * disk.vectors[3 * i + k]);
    };
    const back = word.reduceRight((y, i) => reflect(i, y), x);
    apply(nav.absolute, nav.lift(z)).forEach((c, k) => expect(c).toBeCloseTo(back[k], 9));
  }
});

it('starts from a chosen point of the chamber and returns to it', () => {
  const disk = scene('A1+1');
  const centre = [Math.hypot(1, 0.2, 0.3), 0.2, 0.3];
  const nav = new Navigation(disk, centre);
  const at = () => apply(nav.view, [1, 0, 0]);
  at().forEach((c, k) => expect(c).toBeCloseTo(centre[k], 12));
  nav.drag([0, 0], [0.2, 0.1]);
  nav.reset();
  at().forEach((c, k) => expect(c).toBeCloseTo(centre[k], 12));
  apply(fromCentre('euclidean', [1, 2, 3]), [1, 0, 0]).forEach((c, k) => expect(c).toBe(k + 1));
});

it.each([
  ['A1+1', 0],
  ['A1+1', 4],
  ['G2+1', 0],
  ['G2+0', 0],
  ['A3', 0],
])('%s, slice %i: the word of the chamber stays reduced, far away and back', (name, index) => {
  const spec = parseSpec(name)!;
  const g = engine.subgroups(spec, 3)[index];
  const nav = new Navigation(engine.diskScene(spec, g.roots));
  const { next } = engine.automaton(spec, g.roots);
  const runs = (word: number[]) =>
    word.reduce((state, s) => (state < 0 ? -1 : next[3 * state + s]), 0) >= 0;
  const step = rng(3);
  let longest = 0;
  // Out in one direction, wandering a little, then back the same way.
  const moves = Array.from({ length: 60 }, () => [-0.45 + 0.1 * step(), 0.3 * (step() - 0.5)]);
  for (const [x, y] of moves) {
    nav.drag([0, 0], [x, y]);
    expect(runs(nav.path), nav.path.join('')).toBe(true);
    expect(nav.path.length % 2).toBe(nav.parity);
    for (const z of [
      [0.5, 0.2],
      [-0.6, 0.5],
      [0.1, -0.8],
    ] as [number, number][]) {
      expect(runs(nav.locate(z).word)).toBe(true);
    }
    longest = Math.max(longest, nav.path.length);
  }
  if (name !== 'A3') expect(longest).toBeGreaterThan(20);
  // Back the same way from about 20 units off (further, rounding would lead astray).
  nav.reset();
  for (const [x, y] of moves.slice(0, 20)) nav.drag([0, 0], [x, y]);
  for (const [x, y] of moves.slice(0, 20).reverse()) nav.drag([x, y], [0, 0]);
  expect(nav.path).toEqual([]);
  // The view is back as well.
  nav.view.flat().forEach((c, k) => expect(c).toBeCloseTo(k % 4 ? 0 : 1, 3));
});
