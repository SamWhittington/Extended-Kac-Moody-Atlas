import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { form } from '../src/math/forms';
import { packet, type Superposition } from '../src/render/quantum/waves';
import { parseSpec } from '../src/spec';

const engine = createEngine();

function table(name: string, index: number) {
  const spec = parseSpec(name)!;
  const g = engine.subgroups(spec, 3)[index];
  return {
    disk: engine.diskScene(spec, g.roots),
    drum: engine.drum(spec, g.roots, { levels: 64 }),
  };
}

/** |⟨a, b⟩|² of two waves of norm 1. */
function overlap(a: Superposition, b: Superposition): number {
  let [re, im] = [0, 0];
  a.re.forEach((x, n) => {
    re += x * b.re[n] + a.im[n] * b.im[n];
    im += x * b.im[n] - a.im[n] * b.re[n];
  });
  return re * re + im * im;
}

function evolve(s: Superposition, frequencies: Float64Array, t: number): Superposition {
  const [re, im] = [s.re.slice(), s.im.slice()];
  frequencies.forEach((w, n) => {
    const [c, d] = [Math.cos(w * t), -Math.sin(w * t)];
    re[n] = s.re[n] * c - s.im[n] * d;
    im[n] = s.re[n] * d + s.im[n] * c;
  });
  return { re, im };
}

group('a packet', () => {
  it.each([
    ['A1+1', 4, -1],
    ['A3', 0, 1],
  ] as const)('%s, slice %i: moves along the path of the ball at unit speed', (name, index, k) => {
    const { disk, drum } = table(name, index);
    const eta = [k, 1, 1];
    for (const angle of [0.4, 2.1, 4.4]) {
      let x = [1, 0, 0];
      let v = [0, Math.cos(angle), Math.sin(angle)];
      const start = packet(drum, disk, { at: x, towards: v, pace: 100 });
      // The ball: steps along a geodesic, reflected in any wall it has passed.
      const dt = 1e-3;
      const [c, s] = k < 0 ? [Math.cosh(dt), Math.sinh(dt)] : [Math.cos(dt), Math.sin(dt)];
      let bounces = 0;
      let t = 0;
      while (t < 1.2) {
        [x, v] = [x.map((a, i) => c * a + s * v[i]), v.map((a, i) => c * a - k * s * x[i])];
        t += dt;
        for (let i = 0; i < 3; i++) {
          const cov = disk.covectors.subarray(3 * i, 3 * i + 3);
          const n = disk.vectors.subarray(3 * i, 3 * i + 3);
          const h = cov.reduce((a, b, j) => a + b * x[j], 0);
          if (h >= 0) continue;
          const w = cov.reduce((a, b, j) => a + b * v[j], 0);
          x = x.map((a, j) => a - 2 * h * n[j]);
          v = v.map((a, j) => a - 2 * w * n[j]);
          bounces++;
        }
      }
      expect(form(eta, x, x)).toBeCloseTo(k, 6);
      const there = packet(drum, disk, { at: x, towards: v, pace: 100 });
      const now = evolve(start, drum.frequencies, t);
      // It spreads a little, and is still far likelier where the ball is than where it was.
      expect(overlap(now, there), `angle ${angle}, ${bounces} bounces`).toBeGreaterThan(0.3);
      expect(overlap(now, start)).toBeLessThan(0.5 * overlap(now, there));
    }
  });

  it('returns whole on the sphere, where all frequencies are halves of odd numbers', () => {
    const { disk, drum } = table('A3', 0);
    const start = packet(drum, disk, { at: [1, 0, 0], towards: [0, 1, 0], pace: 60 });
    expect(overlap(evolve(start, drum.frequencies, 2 * Math.PI), start)).toBeGreaterThan(0.98);
    expect(overlap(evolve(start, drum.frequencies, 1), start)).toBeLessThan(0.5);
  });

  it('has norm 1 whatever its fineness', () => {
    const { disk, drum } = table('G2+1', 0);
    for (const pace of [0, 50, 100]) {
      const { re, im } = packet(drum, disk, { at: [1, 0, 0], towards: [0, 0, 1], pace });
      expect(re.reduce((s, x, n) => s + x * x + im[n] ** 2, 0)).toBeCloseTo(1, 9);
    }
  });
});
