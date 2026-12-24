import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import type { AlgebraSpec, Automaton, Subgroup } from '../src/engine/api';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;

const labels = (g: Subgroup) =>
  [g.coxeter[1][2], g.coxeter[0][2], g.coxeter[0][1]].sort((a, b) => (a || 99) - (b || 99)).join();

function slice(name: string, m: string): [AlgebraSpec, Subgroup] {
  const g = engine.subgroups(spec(name), 3).find((s) => labels(s) === m);
  if (!g) throw new Error(`${name} has no slice (${m})`);
  return [spec(name), g];
}

const machine = (name: string, m: string) => {
  const [algebra, g] = slice(name, m);
  return engine.automaton(algebra, g.roots);
};

/** Reflections in the generators, on integer coefficient vectors. */
function reflections(g: Subgroup) {
  return [0, 1, 2].map((s) => (v: number[]) => {
    const a = v.reduce((t, x, j) => t + g.cartan[s][j] * x, 0);
    return v.map((x, j) => (j === s ? x - a : x));
  });
}

/** The elements of length at most `length`: the images of the generators, and a word for each. */
function elements(g: Subgroup, length: number): { w: number[][]; word: number[] }[][] {
  const start: number[][] = [0, 1, 2].map((i) => [0, 1, 2].map((j) => (i === j ? 1 : 0)));
  const seen = new Set([start.join(';')]);
  const layers = [[{ w: start, word: [] as number[] }]];
  const s = reflections(g);
  for (let l = 0; l < length; l++) {
    const layer: { w: number[][]; word: number[] }[] = [];
    for (const { w, word } of layers[l]) {
      for (let k = 0; k < 3; k++) {
        // The images of the generators under w s_k: w applied to s_k α_i.
        const image = start.map((e) => {
          const c = s[k](e);
          return [0, 1, 2].map((j) => c.reduce((t, x, i) => t + x * w[i][j], 0));
        });
        if (seen.has(image.join(';'))) continue;
        seen.add(image.join(';'));
        layer.push({ w: image, word: [...word, k] });
      }
    }
    layers.push(layer);
  }
  return layers;
}

const run = (a: Automaton, word: number[]) =>
  word.reduce((state, s) => (state < 0 ? -1 : a.next[3 * state + s]), 0);

/**
 * The elements of each length from the series of the group, 1/W(1/t) = Σ (−1)^{|I|} / W_I(t) over
 * the subsets I of the generators with W_I finite (Steinberg), for an infinite group.
 */
function steinberg(m: number[][], length: number): number[] {
  // Series in t: 1/W(1/t) = 1 − 3/(1 + t) + Σ 1/([2][m]), with 1/(…) expanded in x = 1/t.
  const N = length + 1;
  const times = (a: number[], b: number[]) =>
    Array.from({ length: N }, (_, n) => {
      let s = 0;
      for (let k = 0; k <= n; k++) s += (a[k] ?? 0) * (b[n - k] ?? 0);
      return s;
    });
  const over = (a: number[], b: number[]) => {
    const q: number[] = [];
    for (let n = 0; n < N; n++) {
      let s = a[n] ?? 0;
      for (let k = 1; k <= n; k++) s -= (b[k] ?? 0) * q[n - k];
      q.push(s / b[0]);
    }
    return q;
  };
  // W(x)^{-1} = Σ_I (−1)^{|I|} / W_I(1/x), and 1/W_I(1/x) = x^{top}/W_I(x).
  const one = [1];
  const sum = Array.from({ length: N }, () => 0);
  const add = (c: number, s: number[]) => s.forEach((x, n) => (sum[n] += c * x));
  add(1, times(one, one));
  add(-3, over([0, 1], [1, 1]));
  for (const [i, j] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ]) {
    if (!m[i][j]) continue;
    const dihedral = times([1, 1], Array<number>(m[i][j]).fill(1));
    add(1, over([...Array<number>(m[i][j]).fill(0), 1], dihedral));
  }
  return over(one, sum).map(Math.round);
}

const SLICES: [string, string][] = [
  ['A2+0', '3,3,3'],
  ['G2+0', '2,3,6'],
  ['A1+1', '2,3,0'],
  ['A1+1', '0,0,0'],
  ['G2+1', '2,6,6'],
  ['C2+2', '3,4,4'],
];

group('the automaton of small roots', () => {
  it('has |W| states for a finite group, every positive root being small', () => {
    for (const [name, m, order, roots] of [
      ['A3', '2,3,3', 24, 6],
      ['B3', '2,3,4', 48, 9],
    ] as const) {
      const a = machine(name, m);
      expect(a.states).toHaveLength(order);
      expect(a.roots).toHaveLength(3 * roots);
      expect(a.coneCount).toBe(order);
      expect(Math.max(...a.depth)).toBe(roots);
    }
  });

  it('has (h + 1)^r states for an affine group: the regions of the Shi arrangement', () => {
    for (const [name, m, h, cones] of [
      ['A2+0', '3,3,3', 3, 16],
      ['C2+0', '2,4,4', 4, 24],
      ['G2+0', '2,3,6', 6, 41],
    ] as const) {
      const a = machine(name, m);
      expect(a.states).toHaveLength((h + 1) ** 2);
      // α and δ − α for each positive root α of the finite group.
      expect(a.roots).toHaveLength(3 * 2 * h);
      expect(a.coneCount).toBe(cones);
    }
  });

  it.each(SLICES)(
    '%s (%s): its states are the small roots made negative, for every element',
    (name, m) => {
      const [algebra, g] = slice(name, m);
      const a = engine.automaton(algebra, g.roots);
      const small = Array.from({ length: a.roots.length / 3 }, (_, i) =>
        a.roots.subarray(3 * i, 3 * i + 3),
      );
      const layers = elements(g, 7);
      for (const { w, word } of layers.flat()) {
        const state = run(a, word);
        expect(state).toBeGreaterThanOrEqual(0);
        small.forEach((c, i) => {
          const image = [0, 1, 2].map((j) => c.reduce((t, x, k) => t + x * w[k][j], 0));
          const negative = image.every((x) => x <= 0);
          expect(negative || image.every((x) => x >= 0)).toBe(true);
          expect((a.states[state] >> i) & 1).toBe(negative ? 1 : 0);
        });
      }
      // It refuses a letter exactly when the word gets shorter.
      const lengths = new Map(
        layers.flatMap((l, n) => l.map(({ w }) => [w.join(';'), n] as const)),
      );
      const s = reflections(g);
      for (const { w, word } of layers.slice(0, 6).flat()) {
        for (let k = 0; k < 3; k++) {
          const image = [0, 1, 2].map((i) => {
            const c = s[k]([0, 1, 2].map((j) => (i === j ? 1 : 0)));
            return [0, 1, 2].map((j) => c.reduce((t, x, n) => t + x * w[n][j], 0));
          });
          expect(run(a, [...word, k]) < 0).toBe(lengths.get(image.join(';'))! < word.length);
        }
      }
    },
  );

  it.each(SLICES)('%s (%s): the group grows by the series of Steinberg', (name, m) => {
    const [algebra, g] = slice(name, m);
    const a = engine.automaton(algebra, g.roots);
    const known = steinberg(g.coxeter, 9);
    expect(elements(g, 9).map((l) => l.length)).toEqual(known);
    // The reduced words, counted by the paths of the automaton and one by one.
    let paths = Float64Array.from(a.states, (_, k) => (k ? 0 : 1));
    let words = [[] as number[]];
    for (let l = 1; l <= 6; l++) {
      const then = new Float64Array(paths.length);
      paths.forEach((x, k) => {
        for (let s = 0; s < 3; s++) if (a.next[3 * k + s] >= 0) then[a.next[3 * k + s]] += x;
      });
      paths = then;
      words = words.flatMap((w) => [0, 1, 2].map((s) => [...w, s]).filter((v) => run(a, v) >= 0));
      expect(paths.reduce((x, y) => x + y, 0)).toBe(words.length);
    }
  });

  it('joins states only when the same words lead on from them', () => {
    const a = machine('G2+0', '2,3,6');
    const count = a.states.length;
    // The words up to length 14 that lead on from a state, as a tree written out.
    const memo = new Map<string, string>();
    const language = (state: number, length: number): string => {
      if (length === 0) return '.';
      const key = `${state}/${length}`;
      if (!memo.has(key)) {
        const on = [0, 1, 2].map((s) => a.next[3 * state + s]);
        const text = on.map((to) => (to < 0 ? '-' : language(to, length - 1))).join('');
        // Equal trees get equal short names.
        const name = `<${length}:${text}>`;
        if (!names.has(name)) names.set(name, `(${names.size})`);
        memo.set(key, names.get(name)!);
      }
      return memo.get(key)!;
    };
    const names = new Map<string, string>();
    const tree = Array.from({ length: count }, (_, k) => language(k, 14));
    for (let i = 0; i < count; i++)
      for (let j = 0; j < i; j++)
        expect(tree[i] === tree[j], `states ${j} and ${i}`).toBe(a.cones[i] === a.cones[j]);
    expect(a.cones[0]).toBe(0);
  });

  it('has the covectors of its roots as unit normals', () => {
    const [algebra, g] = slice('G2+1', '2,6,6');
    const a = engine.automaton(algebra, g.roots);
    const disk = engine.diskScene(algebra, g.roots);
    for (let i = 0; i < a.roots.length / 3; i++) {
      const [x, y, z] = a.covectors.subarray(3 * i, 3 * i + 3);
      expect(-x * x + y * y + z * z).toBeCloseTo(1, 9);
      expect(x).toBeGreaterThan(0); // positive at the centre of the chamber
      if (i < 3) [x, y, z].forEach((c, k) => expect(c).toBeCloseTo(disk.covectors[3 * i + k], 9));
    }
  });
});

group('every algebra', () => {
  const specs = FAMILIES.flatMap((family) => [
    ...[...new Set(rankRange(family))].flatMap((rank) =>
      [null, 0, 1, 2, MAX_EXT].map((ext): AlgebraSpec => ({ family, rank, ext })),
    ),
    ...twists(family).flatMap((twist) =>
      [...new Set(rankRange(family, twist))].flatMap((rank) =>
        [0, 1, MAX_EXT].map((ext): AlgebraSpec => ({ family, rank, ext, twist })),
      ),
    ),
  ]);

  it.each(specs.map((s) => [specName(s), s] as const))('%s', (_, s) => {
    for (const g of engine.subgroups(s, 3)) {
      const a = engine.automaton(s, g.roots);
      const count = a.states.length;
      expect(a.roots.length / 3).toBeLessThanOrEqual(12);
      expect(count).toBeLessThanOrEqual(49);
      expect(a.coneCount).toBeLessThanOrEqual(count);
      expect(new Set(a.states).size).toBe(count);
      expect(a.positions.every((x) => Math.abs(x) <= 1 + 1e-6)).toBe(true);
      expect(a.conePositions).toHaveLength(2 * a.coneCount);
      expect(a.covectors.every(Number.isFinite)).toBe(true);
    }
  });
});
