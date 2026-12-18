import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { buildAlgebra, pairing } from '../src/engine/algebra/algebra';
import { realiseTriangle } from '../src/engine/geometry/disk';
import { rootGram } from '../src/engine/geometry/gram';
import { crosses, tracer } from '../src/engine/geometry/slice';
import { positiveRoots } from '../src/engine/roots/enumerate';
import { form } from '../src/math/forms';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const unit = (n: number, i: number) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
const angles = (g: Subgroup) => [g.coxeter[0][1], g.coxeter[0][2], g.coxeter[1][2]].sort().join();

group('triangle vertices', () => {
  it.each(['A1+2', 'G2+1', 'C3+1', 'E8+2', 'G2+0', 'B3'])(
    '%s: vertex k lies on the walls other than k',
    (name) => {
      const alg = buildAlgebra(spec(name));
      for (const g of engine.subgroups(spec(name), 3)) {
        const t = realiseTriangle(rootGram(alg, g.roots));
        t.vertices.forEach((v, k) => {
          const scale = Math.hypot(...v);
          t.covectors.forEach((c, i) => {
            if (i === k) expect(dot(c, v) / scale).toBeGreaterThan(1e-9);
            else expect(Math.abs(dot(c, v)) / scale).toBeLessThan(1e-9);
          });
          // Vertex k is finite, ideal or hyperideal as the Cartan product of the other two
          // walls is below, equal to or above 4: they meet, are parallel, or never meet.
          if (t.geometry === 'hyperbolic') {
            const q = form([-1, 1, 1], v, v) / (scale * scale);
            const [i, j] = [0, 1, 2].filter((x) => x !== k);
            const p = g.cartan[i][j] * g.cartan[j][i];
            if (p === 4) expect(Math.abs(q)).toBeLessThan(1e-9);
            else expect(Math.sign(q)).toBe(p < 4 ? -1 : 1);
          }
          if (t.geometry === 'euclidean') expect(Math.abs(v[0]) < 1e-12).toBe(t.m[k] === 0);
        });
      }
    },
  );
});

group('mirrors of W through the plane of a subgroup', () => {
  it.each(['E8+2', 'A2+3', 'G2+1', 'C3+2'])(
    '%s: the trace of β vanishes exactly where (β, x) = 0',
    (name) => {
      const alg = buildAlgebra(spec(name));
      const sub = engine.subgroups(spec(name), 3).find((s) => s.geometry === 'hyperbolic')!;
      const g = rootGram(alg, sub.roots);
      const t = realiseTriangle(g);
      const trace = tracer(alg, sub.roots, g, t);
      // The model point of x = Σ c_j β_j is Σ c_j |β_j| n_j; the map preserves the form.
      const model = (c: number[]) =>
        [0, 1, 2].map((k) =>
          c.reduce((s, cj, j) => s + cj * Math.sqrt(g.gram[j][j]) * t.vectors[j][k], 0),
        );
      const vector = (c: number[]) =>
        alg.gram.map((_, i) => c.reduce((s, cj, j) => s + cj * sub.roots[j][i], 0));
      // Generic points, so that (β, x) = 0 happens only where it must.
      const points = [
        [1, Math.SQRT2, Math.PI / 3],
        [Math.E, -0.5, 2.25],
        [0.75, Math.SQRT1_2, -1.5],
      ];
      for (const c of points) {
        for (const d of points) {
          expect(form([-1, 1, 1], model(c), model(d))).toBeCloseTo(
            pairing(alg.gram, vector(c), vector(d)),
            8,
          );
        }
      }
      const set = positiveRoots(alg.cartan, alg.orbits, { depth: 6, maxRoots: 1e5 });
      let traced = 0;
      for (let v = 0; v < set.count; v++) {
        const beta = set.coords.subarray(v * alg.size, (v + 1) * alg.size);
        const cov = trace(beta);
        if (!cov) continue;
        traced++;
        // cov·X is proportional to (β, x), with one constant for all x.
        const [[a0, b0], [a1, b1]] = points
          .slice(0, 2)
          .map((c) => [dot(cov, model(c)), pairing(alg.gram, beta, vector(c))]);
        expect(a0 * b1).toBeCloseTo(a1 * b0, 6);
      }
      expect(traced).toBeGreaterThan(10);
    },
  );

  it('the Weyl group of A1+1 has no mirrors beyond those of its own triangle group', () => {
    const roots = [0, 1, 2].map((i) => unit(3, i));
    expect(engine.sliceMirrors(spec('A1+1'), roots, { depth: 14 }).total).toBe(0);
  });

  // The plane of (α1, α_-1, δ − α1) in E10 is U = span(α1, α_-1, δ) = (E7)^⊥, with E7 the roots
  // of E8 orthogonal to α1: it is the fixed plane of W(E7), on which W acts as W(2,3,∞).
  it('no other mirror of E10 crosses the plane of its (2,3,∞) group', () => {
    const roots = [unit(10, 0), unit(10, 9), [1, 3, 4, 6, 5, 4, 3, 2, 1, 0]];
    expect(engine.sliceMirrors(spec('E8+1'), roots, { depth: 16 }).total).toBe(0);
  });

  // Observed (to depth 11 here, 13 in a survey of 70 planes up to n = 5): on a plane spanned by
  // roots of g^{+1}, the mirrors of the whole of W(g^{+n}) are the same for every n.
  it.each(['A2', 'G2', 'C3'])(
    '%s: on a plane of g^{+1} the mirrors of W(g^{+n}) do not depend on n',
    (base) => {
      const planes = engine
        .subgroups(spec(`${base}+1`), 3)
        .filter((g) => g.geometry === 'hyperbolic');
      for (const plane of planes.slice(0, 4)) {
        const keys = (n: number) => {
          const roots = plane.roots.map((r) => [...r, ...Array<number>(n - 1).fill(0)]);
          const s = engine.sliceMirrors(spec(`${base}+${n}`), roots, { depth: 11 });
          return Array.from({ length: s.count }, (_, k) =>
            Array.from(s.covectors.subarray(3 * k, 3 * k + 3), (x) => x.toFixed(5)).join(),
          ).sort();
        };
        const one = keys(1);
        expect(keys(2)).toEqual(one);
        expect(keys(3)).toEqual(one);
      }
    },
  );

  it('a plane through the new tail of A2+2 meets mirrors no plane of A2+1 has', () => {
    const plane = engine.subgroups(spec('A2+2'), 3).find((g) => angles(g) === '0,0,0')!;
    expect(plane.roots.some((r) => r[4] !== 0)).toBe(true);
    expect(engine.sliceMirrors(spec('A2+2'), plane.roots, { depth: 12 }).total).toBe(12);
  });

  it('every mirror returned is a unit spacelike line crossing the fundamental triangle', () => {
    const alg = buildAlgebra(spec('E8+3'));
    const sub = engine.subgroups(spec('E8+3'), 3).find((g) => angles(g) === '0,3,3')!;
    const t = realiseTriangle(rootGram(alg, sub.roots));
    const s = engine.sliceMirrors(spec('E8+3'), sub.roots, { depth: 10 });
    expect(s.count).toBeGreaterThan(0);
    for (let k = 0; k < s.count; k++) {
      const cov = Array.from(s.covectors.subarray(3 * k, 3 * k + 3));
      expect(form([-1, 1, 1], cov, cov)).toBeCloseTo(1, 5);
      const sides = t.vertices.map((v) => dot(cov, v) / Math.hypot(...v));
      expect(Math.min(...sides)).toBeLessThan(0);
      expect(Math.max(...sides)).toBeGreaterThan(0);
    }
  });

  it('is refused where the plane is not a slice of the space W acts on', () => {
    const affine = engine.subgroups(spec('G2+0'), 3)[0];
    expect(() => engine.sliceMirrors(spec('G2+0'), affine.roots, { depth: 5 })).toThrow(/slice/);
  });
});

group('mirrors crossing a chamber with a hyperideal vertex', () => {
  /** Brute force: sample the chord of the line in the Klein disk, test each point against the walls. */
  const sampled = (cov: number[], walls: number[][]) => {
    // The line cov·(1, u, v) = 0: a point on it nearest the origin and its direction.
    const n2 = cov[1] ** 2 + cov[2] ** 2;
    const [u0, v0] = [(-cov[0] * cov[1]) / n2, (-cov[0] * cov[2]) / n2];
    const half = Math.sqrt(Math.max(0, 1 - u0 * u0 - v0 * v0));
    const [du, dv] = [-cov[2] / Math.sqrt(n2), cov[1] / Math.sqrt(n2)];
    for (let k = 1; k < 4000; k++) {
      const s = -half + (2 * half * k) / 4000;
      const x = [1, u0 + s * du, v0 + s * dv];
      if (walls.every((c) => dot(c, x) > 1e-7)) return true;
    }
    return false;
  };

  it('the exact test agrees with sampling, also where the cone reaches beyond infinity', () => {
    // Mirrors that cross the cone over the vertices only beyond the circle at infinity.
    let beyond = 0;
    for (const name of ['E8+1', 'G2+1', 'C3+1', 'A2+2']) {
      const alg = buildAlgebra(spec(name));
      const groups = engine.subgroups(spec(name), 3).filter((g) => g.volume === 'infinite');
      expect(groups.length).toBeGreaterThan(0);
      for (const g of groups.slice(0, 6)) {
        const t = realiseTriangle(rootGram(alg, g.roots));
        expect(t.vertices.some((v) => form([-1, 1, 1], v, v) > 1e-9)).toBe(true); // hyperideal
        const trace = tracer(alg, g.roots, rootGram(alg, g.roots), t);
        const set = positiveRoots(alg.cartan, alg.orbits, { depth: 10, maxRoots: 4000 });
        for (let v = 0; v < set.count; v++) {
          const cov = trace(set.coords.subarray(v * alg.size, (v + 1) * alg.size));
          if (!cov) continue;
          const exact = crosses(cov, t);
          expect(exact).toBe(sampled(cov, t.covectors));
          const f = t.vertices.map((p) => dot(cov, p) / Math.hypot(...p));
          if (!exact && Math.min(...f) < -1e-9 && Math.max(...f) > 1e-9) beyond++;
        }
      }
    }
    expect(beyond).toBeGreaterThan(0);
  });
});
