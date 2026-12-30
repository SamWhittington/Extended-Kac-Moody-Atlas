import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing, simpleConjugate } from '../src/engine/algebra/algebra';
import { modularFrame } from '../src/engine/geometry/billiard';
import { realiseTriangle } from '../src/engine/geometry/disk';
import { rootGram } from '../src/engine/geometry/gram';
import { parseSpec } from '../src/spec';
import { billiardText } from '../src/ui/views/diskText';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const AE3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const vec = (a: Float64Array, k: number) => Array.from(a.subarray(3 * k, 3 * k + 3));
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

group('the cosmological billiard (Sect. 10)', () => {
  const t = realiseTriangle(rootGram(buildAlgebra(spec('A1+1')), AE3));
  const third = t.m.indexOf(0); // the wall opposite the cusp
  const right = [0, 1, 2].find((i) => i !== third && t.m[3 - i - third] === 2)!;
  const other = 3 - third - right;

  it('the boundary coordinate puts the chamber at {0 < x < 1/2, |z| > 1}', () => {
    const u = modularFrame(t).coordinate;
    const ends = (c: number[]) => {
      const n2 = c[1] ** 2 + c[2] ** 2;
      const [a, b] = [(-c[0] * c[1]) / n2, (-c[0] * c[2]) / n2];
      const h = Math.sqrt((1 - a * a - b * b) / n2);
      return [u([1, a - h * c[2], b + h * c[1]]), u([1, a + h * c[2], b - h * c[1]])];
    };
    const finite = (xs: number[]) => xs.filter((x) => Math.abs(x) < 1e6).sort((a, b) => a - b);
    expect(finite(ends(t.covectors[right]))[0]).toBeCloseTo(0, 9);
    expect(finite(ends(t.covectors[other]))[0]).toBeCloseTo(0.5, 9);
    expect(finite(ends(t.covectors[third]))).toEqual([expect.closeTo(-1, 9), expect.closeTo(1, 9)]);
  });

  it('u is the forward end of the folded trajectory, read in that coordinate, as walls reflect it', () => {
    const scene = engine.diskScene(spec('A1+1'), AE3);
    const reflect = (i: number, x: number[]) => {
      const c = 2 * dot(Array.from(scene.covectors.subarray(3 * i, 3 * i + 3)), x);
      return x.map((xi, k) => xi - c * scene.vectors[3 * i + k]);
    };
    const coordinate = modularFrame(t).coordinate;
    for (const angle of [0.3, 1.1, 2, 2.9, 4, 5.5]) {
      const b = engine.billiard(spec('A1+1'), AE3, {
        start: 'centre',
        angle,
        bounces: 40,
        base: 0,
      });
      let end = [1, Math.cos(angle), Math.sin(angle)];
      b.walls.forEach((w, k) => {
        end = reflect(w, end);
        // Read off the circle the coordinate loses digits deep in the cusp: relative tolerance.
        expect(Math.abs(coordinate(end) / b.modular!.u[k] - 1)).toBeLessThan(1e-4);
      });
    }
  });

  it('so two bounces between the cusp walls move u by one (an epoch), the third wall inverts it', () => {
    for (const angle of [0.3, 1.1, 2, 2.9, 4, 5.5]) {
      const b = engine.billiard(spec('A1+1'), AE3, {
        start: 'centre',
        angle,
        bounces: 200,
        base: 0,
      });
      const u = Array.from(b.modular!.u);
      for (let k = 2; k < u.length; k++) {
        if (b.walls[k] !== third && b.walls[k - 1] !== third)
          expect(Math.abs(Math.abs(u[k] - u[k - 2]) - 1)).toBeLessThan(1e-9);
        if (b.walls[k] === third) expect(u[k] * u[k - 1]).toBeCloseTo(1, 9);
      }
    }
  });

  it.each(['A1+1', 'E8+1', 'G2+1', 'C3+2'])(
    '%s: the folded points lie on walls of the chamber, the unfolded ones on one geodesic',
    (name) => {
      for (const g of engine
        .subgroups(spec(name), 3)
        .filter((s) => s.geometry === 'hyperbolic')
        .slice(0, 5)) {
        const scene = engine.diskScene(spec(name), g.roots);
        const walls = [0, 1, 2].map((i) => Array.from(scene.covectors.subarray(3 * i, 3 * i + 3)));
        const b = engine.billiard(spec(name), g.roots, {
          start: 'centre',
          angle: 0.7,
          bounces: 30,
          base: 0,
        });
        const [back, ahead] = [vec(b.ends, 0), vec(b.ends, 1)];
        const line = [
          back[1] * ahead[2] - back[2] * ahead[1],
          back[2] * ahead[0] - back[0] * ahead[2],
          back[0] * ahead[1] - back[1] * ahead[0],
        ];
        let previous = -Infinity;
        for (let k = 0; k < b.walls.length; k++) {
          const f = vec(b.folded, k);
          expect(Math.abs(dot(walls[b.walls[k]], f)) / f[0]).toBeLessThan(1e-9);
          for (const c of walls) expect(dot(c, f) / f[0]).toBeGreaterThan(-1e-9);
          const x = vec(b.unfolded, k);
          expect(Math.abs(dot(line, x)) / (Math.hypot(...x) * Math.hypot(...line))).toBeLessThan(
            1e-7,
          );
          // In order along the geodesic: ever further from where the ball started, (1, 0, 0).
          const along = x[0];
          expect(along).toBeGreaterThan(previous);
          previous = along;
        }
      }
    },
  );

  it('the roots w_k⁻¹ β walk the reflection graph: each step a reflection, all in the orbit of β', () => {
    const alg = buildAlgebra(spec('A1+1'));
    const b = engine.billiard(spec('A1+1'), AE3, {
      start: 'centre',
      angle: 1.1,
      bounces: 40,
      base: 0,
    });
    const root = (k: number) => Array.from(b.roots.subarray(3 * k, 3 * k + 3));
    for (let k = 0; k <= b.walls.length; k++) {
      expect(pairing(alg.gram, root(k), root(k))).toBe(pairing(alg.gram, AE3[0], AE3[0]));
      expect(alg.orbits[simpleConjugate(alg.cartan, root(k))]).toBe(alg.orbits[0]);
    }
    for (let k = 0; k < b.walls.length; k++) {
      const s = AE3[b.walls[k]];
      const c = (2 * pairing(alg.gram, root(k), s)) / pairing(alg.gram, s, s);
      expect(root(k + 1)).toEqual(root(k).map((x, i) => x - c * s[i]));
    }
  });

  it.each(['A1+1', 'E8+1', 'G2+1', 'C3+1', 'A2+1'])(
    '%s: started on the axis of w, the trajectory is periodic, bouncing in the word of w',
    (name) => {
      for (const g of engine
        .subgroups(spec(name), 3)
        .filter((s) => s.geometry === 'hyperbolic')
        .slice(0, 6)) {
        const order = engine.coxeterAxis(spec(name), g.roots, { base: 0, steps: 0 }).order;
        const b = engine.billiard(spec(name), g.roots, {
          start: 'axis',
          angle: 0,
          bounces: 30,
          base: 0,
        });
        expect(b.end).toBeNull();
        const word = Array.from(b.walls);
        // A rotation of the word of w, repeated: the bounces x → w x along the axis.
        for (let k = 3; k < word.length; k++) expect(word[k]).toBe(word[k - 3]);
        const period = word.slice(0, 3);
        const rotations = [0, 1, 2].map((r) => [...order.slice(r), ...order.slice(0, r)].join());
        expect(rotations).toContain(period.join());
      }
    },
  );

  it('the wall x = 0 and |z| = 1 are those the engine names', () => {
    const b = engine.billiard(spec('A1+1'), AE3, {
      start: 'centre',
      angle: 1,
      bounces: 1,
      base: 0,
    });
    expect([b.modular!.farey, b.modular!.third]).toEqual([right, third]);
    // For A1+1 these are the walls of α1 (whose W-orbit of mirrors is the Farey tessellation)
    // and of α−1.
    expect([right, third]).toEqual([0, 2]);
  });

  it('Series: across the Farey tessellation the geodesic turns n1, n2, … times, u = [n1; n2, …]', () => {
    const cross = (a: number[], b: number[]) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    let compared = 0;
    for (const angle of [0.3, 1.1, 2, 2.9, 4, 5.5, 0.05, 3.3, 1.7, 4.6]) {
      const b = engine.billiard(spec('A1+1'), AE3, {
        start: 'centre',
        angle,
        bounces: 400,
        base: 0,
      });
      const plane = cross(vec(b.ends, 0), vec(b.ends, 1));
      // The Farey edges crossed: images of the wall x = 0. Two in a row bound one Farey triangle
      // and share an ideal vertex, on the left or the right of the trajectory.
      // Deep in a cusp the trajectory passes ever closer to the shared vertex, and which side it
      // is on drowns in rounding: turns are read only while x0 < 10³ (the screen shows nothing
      // beyond).
      const edges = Array.from(b.walls).flatMap((w, k) =>
        w === right && b.unfolded[3 * k] < 1e3 ? [k] : [],
      );
      const turns = edges.slice(0, -1).map((k, i) => {
        let vertex = cross(vec(b.crossed, k), vec(b.crossed, edges[i + 1]));
        if (vertex[0] < 0) vertex = vertex.map((x) => -x);
        return dot(plane, vertex) > 0;
      });
      const runs: number[] = [];
      turns.forEach((turn, i) =>
        i > 0 && turn === turns[i - 1] ? runs[runs.length - 1]++ : runs.push(1),
      );
      // The continued fraction of |u| as the first Farey edge is crossed; a leading 0 (|u| < 1)
      // is no turn at all.
      let x = Math.abs(b.modular!.u[edges[0]]);
      if (x < 1) x = 1 / x;
      const digits: number[] = [];
      for (let i = 0; i < 4; i++) {
        digits.push(Math.floor(x));
        x = 1 / (x - Math.floor(x));
      }
      // The last run is cut off by the bounce budget; compare the complete ones.
      const n = Math.min(4, runs.length - 1);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(runs.slice(0, n)).toEqual(digits.slice(0, n));
      compared += n;
    }
    expect(compared).toBeGreaterThanOrEqual(15);
  });

  it('the periodic trajectory of AE3 along the axis of w ends at the golden ratio: u = [0; 1, 1, …]', () => {
    // The periodic orbit is unstable: rounding grows by λ = φ² a period, so ten periods.
    const b = engine.billiard(spec('A1+1'), AE3, { start: 'axis', angle: 0, bounces: 30, base: 0 });
    const phi = (1 + Math.sqrt(5)) / 2;
    // The ends of the axis of w (λ = φ²) are quadratic irrationals of Q(√5), with periodic expansion.
    for (let k = 0; k < b.walls.length; k++) {
      if (b.walls[k] !== right) continue;
      const u = Math.abs(b.modular!.u[k]);
      expect(Math.min(Math.abs(u - phi), Math.abs(u - (phi - 1)))).toBeLessThan(1e-9);
    }
  });

  it('a ball heading into the cusp bounces between its walls ever longer, and escapes in the limit', () => {
    const b = engine.billiard(spec('A1+1'), AE3, {
      start: 'centre',
      angle: 1.1,
      bounces: 400,
      base: 0,
    });
    // A run of cusp bounces has no bound (m = ∞): this one is long.
    const runs = Array.from(b.walls)
      .join('')
      .split(String(third))
      .map((r) => r.length);
    expect(Math.max(...runs)).toBeGreaterThan(20);
  });
});

group('billiards on other tables', () => {
  it('on the axis of w the ball goes round for ever, in three bounces and the time log λ', () => {
    for (const name of ['A1+1', 'A2(2)+1', 'G2+1', 'D4(3)+1', 'E8+1'])
      for (const { roots, geometry, cartan } of engine.subgroups(spec(name), 3)) {
        if (geometry !== 'hyperbolic') continue;
        const at = `${name}, ${cartan}`;
        const run = { start: 'axis', angle: 0, bounces: 200, base: 0 } as const;
        const { walls, folded, end } = engine.billiard(spec(name), roots, run);
        expect(end, at).toBeNull();
        expect([...walls].slice(3), at).toEqual([...walls].slice(0, -3));
        const last = walls.length - 1;
        const time = [0, 1, 2].reduce((sum, k) => {
          const [x, y] = [vec(folded, last - k), vec(folded, last - k - 1)];
          // In a corner two bounces are one.
          return sum + Math.acosh(Math.max(1, x[0] * y[0] - x[1] * y[1] - x[2] * y[2]));
        }, 0);
        const { lambda } = engine.coxeterAxis(spec(name), roots, { base: 0, steps: 0 });
        expect(time, at).toBeCloseTo(Math.log(lambda), 5);
      }
  });

  it('only the modular triangle with a true cusp is read as AE3: walls apart are not a cusp', () => {
    const far = engine
      .subgroups(spec('E8+1'), 3)
      .find((g) => g.volume === 'infinite' && g.cartan.flat().filter((a) => a === 0).length === 2)!;
    const b = engine.billiard(spec('E8+1'), far.roots, {
      start: 'centre',
      angle: 1.1,
      bounces: 20,
      base: 0,
    });
    expect(b.modular).toBeNull();
  });

  it('a table of infinite area lets the ball out through its arc at infinity', () => {
    const far = engine.subgroups(spec('E8+1'), 3).find((g) => g.volume === 'infinite')!;
    const ends = new Set<string | null>();
    for (let a = 0; a < 360; a += 15) {
      ends.add(
        engine.billiard(spec('E8+1'), far.roots, {
          start: 'centre',
          angle: (a * Math.PI) / 180,
          bounces: 200,
          base: 0,
        }).end,
      );
    }
    expect(ends).toContain('infinity');
  });

  it('through a corner of 60° the ball goes as it does close by on either side', () => {
    const run = (angle: number) =>
      engine.billiard(spec('A1+1'), AE3, { start: 'centre', angle, bounces: 6, base: 0 });
    const { m } = realiseTriangle(rootGram(buildAlgebra(spec('A1+1')), AE3));
    const [, x, y] = vec(run(0).chamber, m.indexOf(3));
    const [left, into, right_] = [-1e-7, 0, 1e-7].map((d) => run(Math.atan2(y, x) + d));
    expect(into.walls.slice(0, 3)).toEqual(
      Uint8Array.of(into.walls[0], into.walls[1], into.walls[0]),
    );
    // Three bounces in the corner, then the same wall at nearly the same place.
    for (const b of [left, right_])
      vec(into.folded, 3).forEach((c, k) => expect(c).toBeCloseTo(vec(b.folded, 3)[k], 4));
  });

  it('aimed at the cusp the ball runs into it, and not out through an arc', () => {
    const run = (angle: number) =>
      engine.billiard(spec('A1+1'), AE3, { start: 'centre', angle, bounces: 60, base: 0 });
    const { m } = realiseTriangle(rootGram(buildAlgebra(spec('A1+1')), AE3));
    const [, x, y] = vec(run(0).chamber, m.indexOf(0));
    expect(run(Math.atan2(y, x)).end).toBe('cusp');
  });

  it('the eras in the word of the walls are as long as the terms of the continued fraction say', () => {
    for (let a = 1; a < 360; a += 7) {
      const angle = (a * Math.PI) / 180;
      const b = engine.billiard(spec('A1+1'), AE3, {
        start: 'centre',
        angle,
        bounces: 60,
        base: 0,
      });
      const lines = billiardText(b, ['a', 'b', 'c'], 0);
      const wall = 'abc'[b.modular!.farey];
      const eras = lines[0]
        .replace(/^.*: |…$/g, '')
        .split(' · ')
        .slice(0, -1);
      const terms = lines
        .find((l) => l.startsWith('u ='))!
        .match(/\[(.*), …\]/)![1]
        .split(/[;,] /);
      eras.slice(0, 5).forEach((e, k) => expect(e.split(wall).length - 1).toBe(Number(terms[k])));
    }
  });

  it('a compact table never lets the ball out', () => {
    const compact = engine.subgroups(spec('G2+1'), 3).find((g) => g.volume === 'compact')!;
    for (let a = 0; a < 360; a += 20) {
      const b = engine.billiard(spec('G2+1'), compact.roots, {
        start: 'centre',
        angle: (a * Math.PI) / 180 + 0.01,
        bounces: 150,
        base: 0,
      });
      expect(b.end).toBeNull();
      expect(b.walls.length).toBeGreaterThanOrEqual(150);
    }
  });
});
