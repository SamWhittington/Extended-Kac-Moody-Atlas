import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const factorial = (k: number): number => (k <= 1 ? 1 : k * factorial(k - 1));

group('the tree of blocks of the A1 towers (Prop. 6, Fig. cells a)', () => {
  it('A1+2, orbit of α1 within depth 11, pruned: a tree of hexagonal prisms (12) and truncated octahedra (24)', () => {
    const t = engine.blockTree(parseSpec('A1+2')!, { depth: 11, prune: true });
    expect(t.tree).toBe(true);
    const sizes = (k: number) => Array.from(t.size).filter((_, b) => t.kind[b] === k);
    expect(Math.max(...sizes(0))).toBe(12);
    expect(Math.max(...sizes(1))).toBe(24);
    expect(sizes(0)).toContain(12);
    expect(sizes(1)).toContain(24);
  });

  it.each([1, 2, 3, 4])(
    'A1+%i: the block graph is a tree, its blocks orbits of W(A1 × An) and W(An+1)',
    (n) => {
      const t = engine.blockTree(parseSpec(`A1+${n}`)!, { depth: 10, prune: true });
      expect(t.tree).toBe(true);
      expect(t.kind.length).toBeGreaterThan(5);
      // An orbit K\W_J of a finite group: its size divides |W_J|, up to the cut at the depth.
      const orders = [2 * factorial(n + 1), factorial(n + 2)];
      for (let b = 0; b < t.kind.length; b++)
        expect(t.size[b]).toBeLessThanOrEqual(orders[t.kind[b]]);
      expect(t.kind[t.root]).toBe(0);
    },
  );

  it('is only defined for the towers over A1', () => {
    expect(() => engine.blockTree(parseSpec('A2+1')!, { depth: 6, prune: true })).toThrow(
      RangeError,
    );
  });
});

group('the winding cycle of the A_r towers (Prop. 5)', () => {
  it.each(['A2+1', 'A3+2', 'A5+1', 'A4+0'])(
    '%s: a closed walk of 2(r + 1) reflections, round the cycle of the diagram',
    (name) => {
      const info = engine.describe(parseSpec(name)!);
      const cycle = info.winding!;
      const r = parseSpec(name)!.rank;
      expect(cycle.length).toBe(2 * (r + 1));
      const reflect = (i: number, x: number[]) => {
        const c = info.cartan[i].reduce((s, a, j) => s + a * x[j], 0);
        return x.map((v, j) => (j === i ? v - c : v));
      };
      // Each step is a simple reflection, and the walk closes up.
      cycle.forEach((x, k) => {
        const next = cycle[(k + 1) % cycle.length];
        expect(info.cartan.some((_, i) => reflect(i, x).join() === next.join())).toBe(true);
      });
    },
  );

  it('p_γ = (s2 s1)(s3 s2)⋯(s0 sr)(s1 s0) fixes α1 and has infinite order', () => {
    for (const name of ['A2+1', 'A3+1', 'A4+1']) {
      const info = engine.describe(parseSpec(name)!);
      const n = info.cartan.length;
      const r = parseSpec(name)!.rank;
      const s = (i: number, x: number[]) => {
        const c = info.cartan[i].reduce((t, a, j) => t + a * x[j], 0);
        return x.map((v, j) => (j === i ? v - c : v));
      };
      // Indices: α_k is k − 1 for k = 1 … r, α_0 is r. The word, its last factor applied first.
      const word = Array.from({ length: r + 1 }, (_, k) => [(k + 1) % (r + 1), k]).flat();
      const p = (x: number[]) => [...word].reverse().reduce((y, i) => s(i, y), x);
      const alpha1 = Array.from({ length: n }, (_, k) => (k === 0 ? 1 : 0));
      expect(p(alpha1)).toEqual(alpha1);
      // Infinite order: some root keeps moving under its powers.
      let x: number[] = Array.from({ length: n }, (_, k) => (k === 1 ? 1 : 0));
      const seen = new Set([x.join()]);
      for (let k = 0; k < 12; k++) seen.add((x = p(x)).join());
      expect(seen.size).toBe(13);
    }
  });
});
