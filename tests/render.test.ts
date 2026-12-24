import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, DiskScene } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { apply, form, mul } from '../src/math/forms';
import { circleBatches } from '../src/render/ball/circles';
import { geodesic } from '../src/render/ball/geodesic';
import { Navigation } from '../src/render/disk/navigation';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const unit = (n: number, i: number) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
const standard = (name: string): DiskScene =>
  engine.diskScene(
    spec(name),
    [0, 1, 2].map((i) => unit(3, i)),
  );

/** Fold a model point into the chamber; returns the folded point and the number of folds. */
function fold(scene: DiskScene, x: number[]): [number[], number] {
  const cov = (i: number) => Array.from(scene.covectors.subarray(3 * i, 3 * i + 3));
  const vec = (i: number) => Array.from(scene.vectors.subarray(3 * i, 3 * i + 3));
  let n = 0;
  for (; n < 1000; n++) {
    const d = [0, 1, 2].map((i) => cov(i).reduce((s, c, k) => s + c * x[k], 0));
    const i = d.indexOf(Math.min(...d));
    if (d[i] >= -1e-12) break;
    x = x.map((v, k) => v - 2 * d[i] * vec(i)[k]);
  }
  return [x, n];
}

group('disk navigation', () => {
  it.each(['A1+1', 'G2+0', 'B3'])(
    '%s: long drags keep the view an isometry and the picture intact',
    (name) => {
      const scene = standard(name);
      const nav = new Navigation(scene);
      const eta = scene.geometry === 'hyperbolic' ? [-1, 1, 1] : [1, 1, 1];
      const probe = nav.lift([0.3, -0.2]);
      const before = fold(scene, apply(nav.view, probe));
      for (let k = 0; k < 200; k++) {
        const t = k * 0.37;
        nav.drag(
          [0.1 * Math.cos(t), 0.1 * Math.sin(t)],
          [0.1 * Math.cos(t) + 0.05, 0.1 * Math.sin(t) - 0.03],
        );
      }
      // Drag back along the same path: the probe must show the same chamber point again.
      for (let k = 199; k >= 0; k--) {
        const t = k * 0.37;
        nav.drag(
          [0.1 * Math.cos(t) + 0.05, 0.1 * Math.sin(t) - 0.03],
          [0.1 * Math.cos(t), 0.1 * Math.sin(t)],
        );
      }
      const after = fold(scene, apply(nav.view, probe));
      // The drags travel into the cusp of (2,3,∞), where no element of the group brings the view
      // back and rounding grows with the distance; it stays far below a pixel.
      after[0].forEach((x, i) => expect(x).toBeCloseTo(before[0][i], 4));
      expect((after[1] + nav.parity) % 2).toBe(before[1] % 2);
      if (scene.geometry !== 'euclidean') {
        const V = nav.view;
        const E = eta.map((e, i) => eta.map((_, j) => (i === j ? e : 0)));
        const VtEV = mul(
          mul(
            V[0].map((_, j) => V.map((r) => r[j])),
            E,
          ),
          V,
        );
        VtEV.forEach((row, i) => row.forEach((x, j) => expect(x).toBeCloseTo(E[i][j], 9)));
      }
    },
  );

  it('keeps the screen centre in the fundamental chamber', () => {
    const scene = standard('A1+1');
    const nav = new Navigation(scene);
    for (let k = 0; k < 50; k++) nav.drag([0, 0], [0.4, 0.1]);
    const centre = apply(nav.view, [1, 0, 0]);
    expect(fold(scene, centre)[1]).toBe(0);
    expect(form([-1, 1, 1], centre, centre)).toBeCloseTo(-1, 9);
  });
});

group('ball circles', () => {
  it('every segment end lies on the sphere, in four width classes', () => {
    const roots = [0, 1, 2, 3].map((i) => unit(4, i));
    const scene = engine.ballScene(spec('G2+1'), roots, { depth: 10, minAngle: 0.01 });
    const batches = circleBatches(scene);
    expect(batches).toHaveLength(4);
    // For a ball that grows, the same segments in batches of one reflection depth each.
    const deep = circleBatches(scene, true);
    expect(new Set(deep.map((b) => b.depth))).toEqual(new Set(scene.depth));
    const total = (bs: typeof batches) => bs.reduce((n, b) => n + b.sweep.length, 0);
    expect(total(deep)).toBe(total(batches));
    for (const b of deep) {
      expect(b.positions).toHaveLength(6 * b.sweep.length);
      expect(b.sweep.every((x) => x >= 0 && x <= 1)).toBe(true);
    }
    for (const b of batches) {
      expect(b.depth).toBe(-1);
      for (let k = 0; k < b.positions.length; k += 3) {
        expect(Math.hypot(b.positions[k], b.positions[k + 1], b.positions[k + 2])).toBeCloseTo(
          1.002,
          5,
        );
      }
    }
  });
});

group('geodesics of the Poincaré ball', () => {
  it('run from end to end inside the ball, on a circle orthogonal to the sphere', () => {
    const unitVec = (v: number[]) => v.map((x) => x / Math.hypot(...v));
    for (const [p, q] of [
      [unitVec([1, 0.2, -0.3]), unitVec([-0.4, 1, 0.5])],
      [unitVec([0.3, -0.2, 1]), unitVec([0.31, -0.19, 0.99])],
      [
        [1, 0, 0],
        [-1, 0, 0],
      ],
    ]) {
      const arc = geodesic(p, q, 64);
      expect(arc[0].map((x, k) => x - p[k]).every((d) => Math.abs(d) < 1e-12)).toBe(true);
      expect(arc[64].map((x, k) => x - q[k]).every((d) => Math.abs(d) < 1e-12)).toBe(true);
      for (const x of arc.slice(1, -1)) expect(Math.hypot(...x)).toBeLessThan(1);
      // Orthogonal circle: centre c and radius r with |c|² = 1 + r² (a diameter when p = −q).
      if (Math.abs(1 + p.reduce((s, x, k) => s + x * q[k], 0)) > 1e-9) {
        const d = 1 + p.reduce((s, x, k) => s + x * q[k], 0);
        const c = p.map((x, k) => (x + q[k]) / d);
        const r = Math.hypot(...p.map((x, k) => x - c[k]));
        for (const x of arc) expect(Math.hypot(...x.map((y, k) => y - c[k]))).toBeCloseTo(r, 12);
        expect(c.reduce((s, x) => s + x * x, 0)).toBeCloseTo(1 + r * r, 12);
      }
    }
  });
});
