import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, RootQuery, RootScene } from '../src/engine/api';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { coxeterMatrix, coxeterOrder } from '../src/engine/algebra/coxeter';
import { createEngine } from '../src/engine';
import { positiveRoots } from '../src/engine/roots/enumerate';
import {
  coxeterOrbits,
  descent,
  evenness,
  MAX_STEPS,
  MIN_STEPS,
  orbitSteps,
  period,
} from '../src/engine/roots/orbits';
import { edgeOpacity } from '../src/render/roots/exposure';
import { Growth } from '../src/render/roots/growth';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
/** The picture the app opens on for the nearest edges of an extended algebra. */
const query = (q: Partial<RootQuery> = {}): RootQuery => ({
  depth: 14,
  signed: true,
  prune: true,
  layout: 'coxeter',
  plane: 0,
  edges: 'nearest',
  orbits: true,
  ...q,
});

const root = (s: { coords: Int32Array; size: number }, v: number) =>
  s.coords.subarray(v * s.size, (v + 1) * s.size);
const radius = (s: RootScene, v: number) => Math.hypot(s.positions[3 * v], s.positions[3 * v + 1]);

/** The distinct segments drawn, as pairs of points of the picture. */
function segments(s: RootScene, turn = 0): Set<string> {
  const at = (v: number) => {
    const [x, y] = [s.positions[3 * v], s.positions[3 * v + 1]];
    const p = [Math.cos(turn) * x - Math.sin(turn) * y, Math.sin(turn) * x + Math.cos(turn) * y];
    // Rounded, and without a negative zero.
    return p.map((c) => (Math.round(c * 2000) / 2000 + 0).toFixed(3)).join(',');
  };
  const out = new Set<string>();
  for (let e = 0; e < s.edges.length; e += 2)
    out.add([at(s.edges[e]), at(s.edges[e + 1])].sort().join('|'));
  return out;
}

group('how much of an orbit to draw', () => {
  it('a rotation by 2π p/m has period m, and one by an irrational angle none', () => {
    expect(period((2 * Math.PI) / 3)).toBe(3);
    expect(period(Math.PI / 2)).toBe(4);
    expect(period((2 * Math.PI * 7) / 30)).toBe(30);
    expect(period(0.34897 * Math.PI)).toBe(0);
    // The angles of the app itself.
    const angle = (name: string) => engine.describe(spec(name)).coxeter.planeAngles[0];
    expect(period(angle('A2+2'))).toBe(3);
    expect(period(angle('E8+4'))).toBe(8);
    expect(period(angle('E8+1'))).toBe(0);
  });

  it('evenness is 1 for a regular polygon and 0 when two roots share a point', () => {
    // Seven steps of a seventh of a turn, and their negatives: a regular 14-gon.
    expect(evenness((2 * Math.PI) / 7, 7)).toBeCloseTo(1, 9);
    // An eighth step returns to the first point.
    expect(evenness((2 * Math.PI) / 7, 8)).toBeCloseTo(0, 9);
    for (let n = MIN_STEPS; n <= MAX_STEPS; n++) {
      const e = evenness(0.34897 * Math.PI, n);
      expect(e).toBeGreaterThan(0);
      expect(e).toBeLessThanOrEqual(1);
    }
  });

  it('closed orbits are drawn for whole laps, open ones where they lie most evenly', () => {
    // m = 3: four laps make the dozen; m = 8: two laps; m = 30 fits once.
    expect(orbitSteps((2 * Math.PI) / 3, 24)).toBe(12);
    expect(orbitSteps(Math.PI / 4, 24)).toBe(16);
    expect(orbitSteps((2 * Math.PI) / 30, 12, 40)).toBe(30);
    // The laps may pass `max`, up to `most`: the roots of a lap share its points.
    expect(orbitSteps(Math.PI / 6, 17, 40)).toBe(24);
    // E10: 20 roots and their negatives, the most even of all up to 24.
    const theta = engine.describe(spec('E8+1')).coxeter.planeAngles[0];
    const steps = orbitSteps(theta, 24);
    expect(steps).toBe(20);
    for (let n = MIN_STEPS; n <= 24; n++)
      expect(evenness(theta, n)).toBeLessThanOrEqual(evenness(theta, steps));
    // G2++ nearly closes after 11 steps: 22 points evenly, where 40 would bunch in threes.
    const g2 = engine.describe(spec('G2+1')).coxeter.planeAngles[0];
    expect(orbitSteps(g2, 40)).toBe(11);
    expect(evenness(g2, 11)).toBeGreaterThan(0.8);
    expect(evenness(g2, 40)).toBeLessThan(0.4);
    // A further step is worth a little: E7+++ takes 21 at 0.60 over 8 at 0.73.
    const e7 = engine.describe(spec('E7+2')).coxeter.planeAngles[0];
    expect(orbitSteps(e7, 24)).toBe(21);
    expect(evenness(e7, 8)).toBeGreaterThan(evenness(e7, 21));
    // With little room, the best of what there is.
    expect(orbitSteps(theta, 9)).toBeLessThanOrEqual(9);
    expect(orbitSteps(theta, 9)).toBeGreaterThanOrEqual(MIN_STEPS);
  });
});

group('the reflection depth of a root by descent', () => {
  it('agrees with the breadth-first enumeration, and finds the Weyl orbit', () => {
    for (const name of ['G2+1', 'E8+1', 'C3+1', 'A4(2)+1']) {
      const a = buildAlgebra(spec(name));
      const set = positiveRoots(a.cartan, a.orbits, { depth: 9, maxRoots: 1e6 });
      for (let v = 0; v < set.count; v++) {
        const d = descent(a.cartan, root(set, v));
        expect(d.steps).toBe(set.depth[v]);
        expect(a.orbits[d.simple]).toBe(set.orbit[v]);
        // A root and its negative are as deep.
        expect(
          descent(
            a.cartan,
            Array.from(root(set, v), (c) => -c),
          ).steps,
        ).toBe(set.depth[v]);
      }
    }
  });

  it('refuses a vector that is not a real root', () => {
    const affine = buildAlgebra(spec('A1+0'));
    // δ = α_0 + α_1 is imaginary; 2α_1 and α_0 − α_1 are not roots at all.
    for (const v of [
      [1, 1],
      [2, 0],
      [1, -1],
      [0, 0],
    ])
      expect(() => descent(affine.cartan, v)).toThrow(/not a real root/);
  });
});

group('the orbits of the Coxeter element (nearest edges of an extended algebra)', () => {
  it('E10: 20 roots of the orbit of each simple root and their negatives, on 10 circles', () => {
    const s = engine.rootScene(spec('E8+1'), query());
    expect(s.steps).toBe(20);
    expect(s.count).toBe(400);
    expect(s.edges.length / 2).toBe(18_382);
    expect(s.truncated).toBe(false);
    // Ten circles of 40: the orbit of a simple root and that of its negative share one.
    const rings = new Map<string, number>();
    for (let v = 0; v < s.count; v++) {
      const r = radius(s, v).toFixed(3);
      rings.set(r, (rings.get(r) ?? 0) + 1);
    }
    expect([...rings.values()]).toEqual(Array(10).fill(40));
    // The picture is fitted to the outermost circle, as that of a finite type is.
    expect(Math.max(...[...rings.keys()].map(Number))).toBeCloseTo(1, 3);
    // The simple roots are there, and nothing else has depth 0.
    const simple = Array.from({ length: s.count }, (_, v) => v).filter((v) => s.depth[v] === 0);
    expect(simple.length).toBe(20);
    for (const v of simple) expect(root(s, v).reduce((n, c) => n + Math.abs(c), 0)).toBe(1);
  });

  it('each stretch is an orbit: w takes a root to the next, round one circle', () => {
    for (const name of ['E8+1', 'G2+2', 'D4+2', 'A1+3', 'A2+2', 'E8+4', 'A4(2)+1']) {
      const a = buildAlgebra(spec(name));
      const w = coxeterMatrix(a.cartan, coxeterOrder(a.cartan).order);
      const set = coxeterOrbits(a, 0, true)!;
      const s = engine.rootScene(spec(name), query());
      expect(s.steps).toBe(set.steps);
      expect(s.count).toBe(set.count);
      const index = new Map(
        Array.from({ length: set.count }, (_, v) => [root(set, v).join(), v] as const),
      );
      let pairs = 0;
      for (let v = 0; v < set.count; v++) {
        const image = w.map((row) => row.reduce((sum, x, j) => sum + x * root(set, v)[j], 0));
        const u = index.get(image.join());
        // The stretch ends somewhere: the image of its last root is not drawn.
        if (u === undefined) continue;
        // An orbit is drawn once: the image is never on another stretch.
        expect(set.strand[u]).toBe(set.strand[v]);
        expect(set.step[u]).toBe(set.step[v] + 1);
        expect(radius(s, u)).toBeCloseTo(radius(s, v), 4);
        pairs++;
      }
      // All but the last root of each stretch.
      const strands = new Set(set.strand).size;
      expect(pairs).toBe(set.count - strands);
      expect(set.count).toBe(strands * set.steps);
    }
  });

  it('every algebra and plane: real roots, with their negatives, joined at the least distance', () => {
    for (const name of [
      'A1+2',
      'A2+1',
      'A3+3',
      'A12+1',
      'B2+1',
      'B4+2',
      'C3+1',
      'C3+2',
      'D4+1',
      'D12+1',
      'E6+1',
      'E7+3',
      'E8+2',
      'E8+10',
      'F4+1',
      'G2+1',
      'G2+10',
      'A4(2)+1',
      'D4(3)+2',
    ]) {
      const a = buildAlgebra(spec(name));
      const info = engine.describe(spec(name));
      const short = Math.min(...a.gram.map((_, i) => a.gram[i][i]));
      for (let plane = 0; plane < info.coxeter.planeAngles.length; plane++) {
        const s = engine.rootScene(spec(name), query({ plane }));
        expect(s.steps).toBeGreaterThanOrEqual(MIN_STEPS);
        expect(s.steps).toBeLessThanOrEqual(MAX_STEPS);
        const keys = new Set(Array.from({ length: s.count }, (_, v) => root(s, v).join()));
        expect(keys.size).toBe(s.count);
        for (let v = 0; v < s.count; v++) {
          const c = root(s, v);
          expect(keys.has(Array.from(c, (x) => -x).join())).toBe(true);
          // A real root: it descends to a simple root, of its Weyl orbit and norm, in `depth` steps.
          const d = descent(a.cartan, c);
          expect(d.steps).toBe(s.depth[v]);
          expect(a.orbits[d.simple]).toBe(s.orbit[v]);
          expect(pairing(a.gram, c, c)).toBe(a.gram[d.simple][d.simple]);
        }
        expect(s.depthReached).toBe(s.depth.reduce((m, d) => Math.max(m, d), 0));
        expect(s.edges.length).toBeGreaterThan(0);
        expect(s.edges.length / 2).toBeLessThanOrEqual(60_000);
        for (let e = 0; e < s.edges.length; e += 2) {
          const diff = Array.from(root(s, s.edges[e]), (x, i) => x - root(s, s.edges[e + 1])[i]);
          expect(pairing(a.gram, diff, diff)).toBe(short);
        }
      }
    }
  }, 60_000);

  it('where the orbits close up, the picture has the symmetry of the rotation', () => {
    for (const name of ['A2+2', 'C3+2', 'B4+2', 'E6+4', 'E8+4', 'D12+1']) {
      const theta = engine.describe(spec(name)).coxeter.planeAngles[0];
      const m = period(theta);
      expect(m).toBeGreaterThan(0);
      const s = engine.rootScene(spec(name), query());
      // Whole laps, two at least, and every edge drawn alike, as for a finite type.
      expect(s.steps % m).toBe(0);
      expect(s.steps / m).toBeGreaterThanOrEqual(2);
      expect(s.edgeWeights.length).toBe(0);
      expect(segments(s, theta)).toEqual(segments(s));
      expect(segments(s, Math.PI)).toEqual(segments(s));
    }
    // The orbits of E10 never close: its edges are weighted by their length in the picture.
    const open = engine.rootScene(spec('E8+1'), query());
    expect(open.edgeWeights.length).toBe(open.edges.length / 2);
  });

  it('without the negative roots, the positive half of the same picture', () => {
    const both = engine.rootScene(spec('E8+1'), query());
    const positive = engine.rootScene(spec('E8+1'), query({ signed: false }));
    expect(positive.steps).toBe(both.steps);
    expect(positive.count).toBe(both.count / 2);
    for (let v = 0; v < positive.count; v++)
      expect(root(positive, v).every((c) => c >= 0)).toBe(true);
  });

  it('is for the nearest edges of an extended algebra in a Coxeter plane, and by choice', () => {
    // Not asked for: the roots within the reflection depth, as before.
    const within = engine.rootScene(spec('E8+1'), query({ orbits: false }));
    expect(within.steps).toBe(0);
    expect(within.count).toBe(304);
    expect(within.edges.length / 2).toBe(10_536);
    expect(engine.rootScene(spec('E8+1'), { ...query(), orbits: undefined }).steps).toBe(0);
    // Finite and affine types, other edges and other layouts are as they were.
    const e8 = engine.rootScene(spec('E8'), query());
    expect([e8.steps, e8.count, e8.edges.length / 2]).toEqual([0, 240, 6720]);
    expect(engine.rootScene(spec('E8+0'), query()).steps).toBe(0);
    expect(engine.rootScene(spec('E8+1'), query({ edges: 'coxeter' })).steps).toBe(0);
    expect(engine.rootScene(spec('E8+1'), query({ edges: 'reflections' })).steps).toBe(0);
    expect(engine.rootScene(spec('E8+1'), query({ layout: 'force2d', depth: 6 })).steps).toBe(0);
    // AE3 has no plane in which w rotates.
    expect(() => engine.rootScene(spec('A1+1'), query())).toThrow(/rotation plane/);
  });
});

group('the orbits of the roots within a reflection depth', () => {
  const keys = (s: RootScene) =>
    new Set(Array.from({ length: s.count }, (_, v) => root(s, v).join()));
  const rings = (s: RootScene) =>
    new Set(Array.from({ length: s.count }, (_, v) => radius(s, v).toFixed(3))).size;

  it('E10: the roots within depth 3 lie on the orbits of the simple roots; depth 4 adds one', () => {
    const at = (orbitDepth: number) => engine.rootScene(spec('E8+1'), query({ orbitDepth }));
    const simple = at(0);
    for (const d of [1, 2, 3]) {
      const s = at(d);
      expect([s.orbitDepth, s.count, s.edges.length / 2]).toEqual([d, 400, 18_382]);
      expect(s.truncated).toBe(false);
    }
    // One more orbit and that of its negatives: 40 roots on an eleventh circle.
    const four = at(4);
    expect([four.steps, four.orbitDepth, four.count]).toEqual([20, 4, 440]);
    expect(four.edges.length / 2).toBe(22_118);
    expect(rings(four)).toBe(11);
    expect(four.truncated).toBe(false);
    for (const k of keys(simple)) expect(keys(four).has(k)).toBe(true);
  });

  it('each depth holds the one before, with as many roots of every orbit', () => {
    for (const name of ['E8+2', 'G2+1', 'F4+2', 'C3+1', 'A2+2', 'E8+4', 'A4(2)+1']) {
      const a = buildAlgebra(spec(name));
      const w = coxeterMatrix(a.cartan, coxeterOrder(a.cartan).order);
      let before: Set<string> | null = null;
      const steps = engine.rootScene(spec(name), query()).steps;
      for (const depth of [0, 2, 4, 6]) {
        const s = engine.rootScene(spec(name), query({ orbitDepth: depth }));
        const set = coxeterOrbits(a, 0, true, { depth })!;
        expect(s.steps).toBe(steps);
        expect(s.orbitDepth).toBe(depth);
        expect(s.count).toBe(set.count);
        if (before) for (const k of before) expect(keys(s).has(k)).toBe(true);
        before = keys(s);
        // Whole stretches, each an orbit drawn once.
        const strands = new Set(set.strand).size;
        expect(set.count).toBe(strands * steps);
        const index = new Map(
          Array.from({ length: set.count }, (_, v) => [root(set, v).join(), v] as const),
        );
        for (let v = 0; v < set.count; v++) {
          const image = w.map((row) => row.reduce((sum, x, j) => sum + x * root(set, v)[j], 0));
          const u = index.get(image.join());
          if (u !== undefined) expect(set.strand[u]).toBe(set.strand[v]);
        }
        // Every root within the depth is drawn or lies further along a drawn orbit: the simple
        // roots and those of depth up to `depth` that the picture holds are as deep as they say.
        for (let v = 0; v < s.count; v++) {
          const d = descent(a.cartan, root(s, v));
          expect(d.steps).toBe(s.depth[v]);
          expect(a.orbits[d.simple]).toBe(s.orbit[v]);
          expect(keys(s).has(Array.from(root(s, v), (c) => -c).join())).toBe(true);
        }
      }
    }
  }, 60_000);

  it('where the orbits close up, the symmetry of the rotation holds at every depth', () => {
    for (const [name, depth] of [
      ['A2+2', 4],
      ['E8+4', 6],
      ['C3+2', 3],
    ] as const) {
      const theta = engine.describe(spec(name)).coxeter.planeAngles[0];
      const s = engine.rootScene(spec(name), query({ orbitDepth: depth }));
      expect(s.orbitDepth).toBe(depth);
      expect(segments(s, theta)).toEqual(segments(s));
      expect(segments(s, Math.PI)).toEqual(segments(s));
    }
  });

  it('is held back, whole depths at a time, where the roots or their edges outgrow the budget', () => {
    // The coefficients of the deeper orbits of A1++++ soon pass exact arithmetic.
    const a1 = engine.rootScene(spec('A1+3'), query({ orbitDepth: 12 }));
    expect(a1.truncated).toBe(true);
    expect(a1.orbitDepth).toBeLessThan(12);
    expect(a1.orbitDepth).toBeGreaterThan(0);
    // The picture is that of the depth it reached.
    const reached = engine.rootScene(spec('A1+3'), query({ orbitDepth: a1.orbitDepth }));
    expect(reached.truncated).toBe(false);
    expect(keys(reached)).toEqual(keys(a1));
    // The edges of D4+++ pass 60,000.
    const d4 = engine.rootScene(spec('D4+2'), query({ orbitDepth: 12 }));
    expect(d4.truncated).toBe(true);
    expect(d4.edges.length / 2).toBeLessThanOrEqual(60_000);
    expect(d4.orbitDepth).toBeGreaterThan(0);
    // E10 reaches depth 12 whole.
    const e10 = engine.rootScene(spec('E8+1'), query({ orbitDepth: 12 }));
    expect([e10.truncated, e10.orbitDepth, e10.count, rings(e10)]).toEqual([false, 12, 560, 14]);
  });

  it('without the negative roots, the positive half at every depth', () => {
    const both = engine.rootScene(spec('G2+1'), query({ orbitDepth: 6 }));
    const positive = engine.rootScene(spec('G2+1'), query({ orbitDepth: 6, signed: false }));
    expect(positive.count).toBe(both.count / 2);
    expect(positive.orbitDepth).toBe(6);
  });
});

group('a picture of orbits that grows from the simple roots', () => {
  const NAMES = ['E8+1', 'G2+1', 'F4+2', 'C3+1', 'A2+2', 'D4+2'];
  const edgeKeys = (s: RootScene, first = s.edges.length / 2) =>
    Array.from({ length: first }, (_, e) =>
      [root(s, s.edges[2 * e]).join(), root(s, s.edges[2 * e + 1]).join()].sort().join('|'),
    ).sort();

  it('the simple roots are born first, then each depth in turn, within its own level', () => {
    for (const name of NAMES) {
      const s = engine.rootScene(spec(name), query({ orbitDepth: 12 }));
      expect(s.birth).toHaveLength(s.count);
      for (let v = 0; v < s.count; v++) {
        const simple = root(s, v).reduce((sum, c) => sum + Math.abs(c), 0) === 1;
        if (simple) expect(s.birth[v]).toBe(0);
        expect(s.birth[v]).toBeLessThan(s.orbitDepth + 1);
        // The roots of an orbit lie on one circle, and none is born before its seed.
        expect(s.birth[v] % 1 === 0 || s.birth[v] % 1 >= 0.25).toBe(true);
      }
    }
    // Not for the roots within a reflection depth, which are no orbits.
    expect(engine.rootScene(spec('E8+1'), query({ orbits: false })).birth).toHaveLength(0);
  });

  it('what is born by the end of a level is the picture of that depth, roots and edges', () => {
    for (const name of NAMES) {
      const whole = engine.rootScene(spec(name), query({ orbitDepth: 12 }));
      const born = (v: number) => whole.birth[v];
      for (let depth = 0; depth <= whole.orbitDepth; depth++) {
        const part = engine.rootScene(spec(name), query({ orbitDepth: depth }));
        const roots = Array.from({ length: whole.count }, (_, v) => v)
          .filter((v) => born(v) < depth + 1)
          .map((v) => root(whole, v).join())
          .sort();
        expect(roots).toEqual(
          Array.from({ length: part.count }, (_, v) => root(part, v).join()).sort(),
        );
        const edges = edgeKeys(whole).length;
        const within = Array.from({ length: edges }, (_, e) => e).filter(
          (e) => Math.max(born(whole.edges[2 * e]), born(whole.edges[2 * e + 1])) < depth + 1,
        );
        expect(within).toHaveLength(part.edges.length / 2);
      }
    }
  });

  it('ends as the picture drawn without growing, having filled the view all the way', () => {
    for (const name of NAMES) {
      const s = engine.rootScene(spec(name), query({ orbitDepth: 12 }));
      const growth = new Growth(s);
      expect(edgeKeys({ ...s, edges: growth.edges })).toEqual(edgeKeys(s));
      // Levels are the depths that add roots, one after another.
      const levels = new Set(Array.from(growth.birth, Math.floor));
      expect([...levels].sort((a, b) => a - b)).toEqual([...levels].map((_, k) => k));
      expect(growth.end).toBeCloseTo(levels.size + 0.3, 5);
      // Nothing is drawn of an edge before its younger root is born; in the end, all of each.
      growth.advance(0);
      for (let e = 0; e < growth.edges.length; e += 2)
        expect(Array.from(growth.ends.subarray(3 * e, 3 * e + 3))).toEqual(
          Array.from(growth.ends.subarray(3 * e + 3, 3 * e + 6)),
        );
      let last = Infinity;
      for (let t = 0; t <= growth.end + 0.01; t += 0.25) {
        growth.advance(t);
        const by = growth.magnification(t);
        expect(by).toBeGreaterThanOrEqual(1 - 1e-9);
        expect(by).toBeLessThanOrEqual(last + 1e-9);
        last = by;
        // The roots born so far are in view.
        for (let v = 0; v < s.count; v++)
          if (growth.birth[v] <= t) expect(by * radius(s, v)).toBeLessThanOrEqual(1 + 1e-5);
        expect(growth.size(t)).toBeGreaterThanOrEqual(1 - 1e-9);
        expect(growth.opacity(t)).toBeGreaterThan(0);
      }
      growth.advance(growth.end);
      growth.edges.forEach((v, k) =>
        expect(Array.from(growth.ends.subarray(3 * k, 3 * k + 3))).toEqual(
          Array.from(s.positions.subarray(3 * v, 3 * v + 3)),
        ),
      );
      expect(growth.magnification(growth.end)).toBeCloseTo(1, 9);
      expect(growth.size(growth.end)).toBeCloseTo(1, 9);
      expect(growth.opacity(growth.end)).toBeCloseTo(
        edgeOpacity(s.positions, s.edges, s.edgeWeights),
        4,
      );
    }
  });
});
