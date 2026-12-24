import { describe as group, expect, it } from 'vitest';
import type { ThetaFactor } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { foldAll, over, series, times, turns, unfolded, type Complex } from '../src/math/theta';
import { approachFrom, glide, Window, type Approach } from '../src/render/modular/frame';
import { phaseColour } from '../src/render/modular/palette';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const factors = ['E8', 'A1', 'A4', 'D5', 'A11', 'A12'].map(
  (name) => engine.theta(parseSpec(name)!).factors[0],
);
/** A_2(3), a factor with a scale. */
const scaled = engine.theta(parseSpec('G2+3')!).factors[1];

/** Phase and log |·| of Θ_0(scale · τ), folded from τ itself. */
function direct(f: ThetaFactor, tau: Complex) {
  const end = foldAll(f, unfolded([f.scale * tau[0], f.scale * tau[1]]));
  return { end, ...value(f, end) };
}

function value(f: ThetaFactor, end: ReturnType<typeof foldAll>) {
  const g = series(f, end.state, end.tau);
  const k = f.rank / 2;
  return {
    phase: end.phase + k * end.turn + turns(g),
    log: k * end.log + Math.log(Math.hypot(...g)),
  };
}

/** What the shader makes of δ: the Möbius map of the approach, then the folding. */
function through(f: ThetaFactor, { base, move, pole, fold }: Approach, delta: Complex) {
  const [x, y] = times(delta, pole);
  const j: Complex = [1 + x, y];
  const [u, v] = over(times(delta, move), j);
  const end = foldAll(f, {
    ...fold,
    tau: [base[0] + u, base[1] + v],
    turn: fold.turn - turns(j),
    log: fold.log - Math.log(Math.hypot(...j)),
  });
  return { end, ...value(f, end) };
}

const apart = (a: number, b: number) => Math.abs(a - b - Math.round(a - b));

group('the way of a pixel to the fundamental domain', () => {
  it('from a point of reference near the rim gives the same values as directly', () => {
    for (const f of [...factors, scaled]) {
      for (const [tau, reach] of [
        [[0.31, 0.7], 0.5],
        [[1.618, 0.02], 0.015],
        [[-0.7321, 3e-5], 2e-5],
      ] as [Complex, number][]) {
        const approach = approachFrom(f, tau);
        // However deep, the numbers handed to the shader are of moderate size.
        expect(Math.abs(approach.base[0])).toBeLessThanOrEqual(0.5);
        expect(approach.base[1]).toBeGreaterThan(0.8);
        expect(Math.hypot(...approach.move) * reach).toBeLessThan(3 * approach.base[1] + 3);
        for (const angle of [0.3, 1.4, 2.9, 4.4, 5.8]) {
          const delta: Complex = [1.7 * reach * Math.cos(angle), 0.9 * reach * Math.sin(angle)];
          const a = direct(f, [tau[0] + delta[0], tau[1] + delta[1]]);
          const b = through(f, approach, delta);
          expect(b.log).toBeCloseTo(a.log, 4);
          expect(apart(a.phase, b.phase), `${f.type} ${tau} ${angle}`).toBeLessThan(1e-4);
        }
      }
    }
  });

  it('through the disk: |Θ|(Im τ)^{k/2} is that of the point shown, wherever one has travelled', () => {
    for (const f of [...factors, scaled]) {
      const w = new Window(f);
      let [alpha, beta]: [Complex, Complex] = [
        [1, 0],
        [0, 0],
      ];
      for (let n = 0; n < 12; n++) {
        const step = glide([0.4 * Math.cos(n), 0.1], [0.05, 0.42 * Math.sin(1 + 2 * n)]);
        w.move(...step);
        const [a, b] = step;
        const add = (u: Complex, v: Complex): Complex => [u[0] + v[0], u[1] + v[1]];
        const bar = ([x, y]: Complex): Complex => [x, -y];
        [alpha, beta] = [
          add(times(alpha, a), times(beta, bar(b))),
          add(times(alpha, b), times(beta, bar(a))),
        ];
      }
      const { approach } = w;
      expect(approach.fold.tau[0]).toBeCloseTo(approach.base[0], 6);
      expect(approach.fold.tau[1]).toBeCloseTo(approach.base[1], 6);
      for (const at of [
        [0, 0],
        [0.3, -0.5],
        [-0.62, 0.2],
      ] as Complex[]) {
        // The point of the disk w, carried by hand to τ = i(1 + w)/(1 − w).
        const top = times(alpha, at).map((x, i) => x + beta[i]) as Complex;
        const low = times([beta[0], -beta[1]], at).map((x, i) => x + [alpha[0], -alpha[1]][i]);
        const [p, q] = over(top, low as Complex);
        const [x, y] = over([1 + p, q], [1 - p, -q]);
        const a = direct(f, [-y, x]);
        const b = through(f, approach, at);
        const invariant = (v: typeof a) =>
          Math.log(Math.hypot(...series(f, v.end.state, v.end.tau))) +
          (f.rank / 4) * Math.log(v.end.tau[1]);
        expect(invariant(b)).toBeCloseTo(invariant(a), 3);
      }
    }
  });

  it('the colours of the disk turn smoothly as it is dragged', () => {
    for (const f of [...factors, scaled]) {
      const w = new Window(f);
      let last: number | null = null;
      for (let n = 0; n < 400; n++) {
        w.move(...glide([0, 0], [0.011, 0.006 * Math.cos(n / 40)]));
        const { phase, end } = through(f, w.approach, [0, 0]);
        // Close to a zero the phase goes round quickly, as it should.
        const size = Math.log(Math.hypot(...series(f, end.state, end.tau)));
        if (size < -1) last = null;
        if (last !== null) expect(apart(phase, last), `${f.type} step ${n}`).toBeLessThan(0.12);
        last = size < -1 ? null : phase;
      }
    }
  });

  it('a glide takes one point to the other, along the geodesic', () => {
    const [p, q]: Complex[] = [
      [0.3, -0.2],
      [-0.5, 0.6],
    ];
    const [a, b] = glide(p, q);
    const image = (z: Complex): Complex => {
      const [x, y] = times(a, z);
      const [u, v] = times([b[0], -b[1]], z);
      return over([x + b[0], y + b[1]], [u + a[0], v - a[1]]);
    };
    expect(image(p)[0]).toBeCloseTo(q[0], 10);
    expect(image(p)[1]).toBeCloseTo(q[1], 10);
    // A translation along the geodesic through p and q carries q as far again from p.
    const distance = (u: Complex, v: Complex) => {
      const [x, y] = times([u[0], -u[1]], v);
      return 2 * Math.atanh(Math.hypot(...over([v[0] - u[0], v[1] - u[1]], [1 - x, -y])));
    };
    expect(distance(p, image(q))).toBeCloseTo(2 * distance(p, q), 9);
  });

  it('the palette goes round once, from cream at a positive value', () => {
    expect(phaseColour(-0.5)).toBe('#14246b');
    expect(phaseColour(0.5)).toBe(phaseColour(-0.5));
    expect(phaseColour(0)).not.toBe(phaseColour(0.25));
  });
});
