import type { Knots, KnotsQuery } from '../api';
import { flowPoint, unit, type FlowPair } from '../../math/flow';
import { simpleConjugate, type Algebra } from './algebra';
import { coxeterMatrix, coxeterOrder } from './coxeter';
import { flowParts, type FlowPart } from './flow';

const SAME = 1e-6;
/** Coordinates smaller than this are zero. */
const TINY = 1e-7;
/** Coefficients of α_0 up to which the orbits of an affine algebra are looked for. */
const LEVELS = 3;
/**
 * Angle on the 3-sphere from a limit point within which roots and curves are left out. A shift
 * comes near its limit only as 1/t, and would wind round it many times.
 */
const BEAD_GAP = { stretch: 0.05, shift: 0.11, turn: 0 };
const CURVE_GAP = { stretch: 0.012, shift: 0.07, turn: 0 };
/** The length, in whole turns, of all the orbits drawn that wind without end. */
const TURNS = 42;
const MOST_STEPS = 60;
/** Roots of an affine algebra that keep their level are shown up to this one. */
const REGULAR = 4;

/** Roots of one orbit of w, with the times at which the flow meets them. */
type Orbit = { root: number[]; time: number }[];

/** The orbits of the Coxeter element in two of the parts of the space that it moves. */
export function knots(alg: Algebra, { pair: asked }: KnotsQuery): Knots {
  const parts = flowParts(alg);
  const pair = choose(alg, parts, asked);
  const shown: FlowPair = [parts[pair[0]], parts[pair[1]] ?? null];
  const rows = pair.flatMap((k) => (k < 0 ? [null, null] : [parts[k].x, parts[k].y]));
  const at = (root: number[]) => rows.map((r) => (r ? dot(r, root) : 0));
  const curves = new Curves(shown);
  const orbits = orbitsOf(alg, shown, at);
  let hidden = 0;
  const beads: { curve: number; time: number }[] = [];
  const known = new Map<string, number>();
  const roots: { root: number[]; bead: number; length: number; orbit: number; step: number }[] = [];
  for (const [o, orbit] of orbits.entries()) {
    const seed = at(orbit[0].root);
    if (Math.hypot(...seed) < TINY) {
      hidden += orbit.length;
      continue;
    }
    const { curve, time } = curves.through(unit(seed));
    for (const step of orbit) {
      const t = curves.normal(curve, time + step.time - orbit[0].time);
      const key = `${curve}:${Math.round(t / SAME / 10)}`;
      const bead = known.get(key) ?? beads.push({ curve, time: t }) - 1;
      known.set(key, bead);
      const length = Math.hypot(...at(step.root));
      roots.push({ root: step.root, bead, length, orbit: o, step: step.time });
    }
  }
  roots.sort((a, b) => a.bead - b.bead || b.length - a.length);
  const seeds = new Map(roots.flatMap((r, i) => (r.step === 0 ? [[r.orbit, i]] : [])));
  const spans = curves.list.map((_, c) =>
    curves.span(
      c,
      beads.filter((b) => b.curve === c).map((b) => b.time),
    ),
  );
  return {
    parts: parts.map(({ kind, turns, fraction, rate }) => ({ kind, turns, fraction, rate })),
    pair,
    size: alg.size,
    curves: Float64Array.from(curves.list.flat()),
    spans: Float64Array.from(spans.flat()),
    closed: Uint8Array.from(curves.list, (_, c) => (curves.period(c) ? 1 : 0)),
    torus: tori(curves.list),
    winding: curves.winding,
    beadCurve: Uint16Array.from(beads, (b) => b.curve),
    beadTime: Float64Array.from(beads, (b) => b.time),
    roots: Int32Array.from(roots.flatMap((r) => r.root)),
    rootBead: Uint16Array.from(roots, (r) => r.bead),
    rootLength: Float32Array.from(roots, (r) => r.length),
    orbit: Uint8Array.from(roots, (r) => alg.orbits[simpleConjugate(alg.cartan, r.root)]),
    rootSeed: Uint16Array.from(roots, (r) => seeds.get(r.orbit)!),
    rootStep: Int16Array.from(roots, (r) => r.step),
    whole: alg.spec.ext === null || (alg.spec.ext === 0 && shown[1]?.kind === 'turn'),
    hidden,
  };
}

/** The parts asked for, or those that show the algebra best. */
function choose(alg: Algebra, parts: FlowPart[], asked: number): [number, number] {
  const [i, j] = [Math.floor(asked / 100) - 1, (asked % 100) - 1];
  if (i >= 0 && i < j && j < parts.length) return [i, j];
  const last = parts.length - 1;
  if (!last) return [0, -1];
  // E8 folds onto H4, whose exponents are 1, 11, 19, 29, and E6 onto F4, with 1, 5, 7, 11.
  if (alg.spec.ext === null) return [0, alg.spec.family === 'E' && alg.r !== 7 ? 2 : 1];
  if (alg.spec.ext === 0) {
    // Two parts that turn at different speeds, so that the curves close up into knots.
    const [first] = parts;
    const other = parts.findIndex(
      ({ kind, turns: t }) =>
        kind === 'turn' && Math.abs(t - first.turns) > TINY && Math.abs(t + first.turns - 1) > TINY,
    );
    return [0, other < 0 ? last : other];
  }
  // The first part in which most of the simple roots are not small, and the way to infinity.
  const middling = parts.slice(0, -1).map(({ x, y }) => {
    const sizes = x.map((c, k) => Math.hypot(c, y[k])).sort((p, q) => p - q);
    return sizes[Math.floor(sizes.length / 2)];
  });
  const good = middling.findIndex((m) => m > 0.3);
  return [good < 0 ? middling.indexOf(Math.max(...middling)) : good, last];
}

/** The curves found so far, each by its point at time 0. */
class Curves {
  readonly list: number[][] = [];
  /** (p, q) when both parts turn by fractions of a turn. */
  readonly winding: [number, number] | null = null;
  private readonly close: number = 0;

  constructor(private readonly pair: FlowPair) {
    const [a, b] = pair;
    if (a.fraction && b?.fraction) {
      // a₁/b₁ : a₂/b₂ in lowest terms; after the time p/(a₁/b₁) both have turned whole turns.
      const [p, q] = [a.fraction[0] * b.fraction[1], b.fraction[0] * a.fraction[1]];
      const g = gcd(p, q);
      this.winding = [p / g, q / g];
      this.close = p / g / a.turns;
    }
  }

  /** The time after which a curve closes, or 0. */
  period(c: number): number {
    const p = this.list[c];
    const [a, b] = this.pair;
    const [first, second] = [Math.hypot(p[0], p[1]) > SAME, Math.hypot(p[2], p[3]) > SAME];
    if (!second) return a.kind === 'turn' ? 1 / a.turns : 0;
    if (!first && b!.kind === 'turn') return 1 / b!.turns;
    // A root without defect keeps its level: it goes round a circle.
    if (b!.kind === 'shift' && Math.abs(p[2]) < SAME) return 1 / a.turns;
    return b!.kind === 'turn' ? this.close : 0;
  }

  /** A time on the curve, brought into its first round when it closes. */
  normal(c: number, t: number): number {
    const period = this.period(c);
    return period ? Math.max(0, t - period * Math.floor(t / period + SAME)) : t;
  }

  /** The curve through a point and the time at which it is met, a new curve if need be. */
  through(q: number[]): { curve: number; time: number } {
    for (let c = 0; c < this.list.length; c++) {
      const time = this.meets(c, q);
      if (time !== null) return { curve: c, time };
    }
    this.list.push(q);
    return { curve: this.list.length - 1, time: 0 };
  }

  private meets(c: number, q: number[]): number | null {
    const p = this.list[c];
    for (const t of this.times(c, p, q)) {
      const r = flowPoint(this.pair, p, t);
      if (Math.hypot(...r.map((x, i) => x - q[i])) < 10 * SAME) return t;
    }
    return null;
  }

  /** The times at which the curve through p could be at q. */
  private times(c: number, p: number[], q: number[]): number[] {
    const [a, b] = this.pair;
    if (b?.kind === 'stretch') {
      const ratio = (q[2] * p[3]) / (q[3] * p[2]);
      if (ratio > 0 && Number.isFinite(ratio)) return [Math.log(ratio) / (2 * b.rate)];
    }
    if (b?.kind === 'shift' && Math.abs(p[2]) > SAME && Math.abs(q[2]) > SAME)
      return [(q[3] / q[2] - p[3] / p[2]) / b.rate];
    const k = Math.hypot(p[0], p[1]) > SAME ? 0 : 2;
    const part = k ? b : a;
    if (!part || part.kind !== 'turn') return [0];
    const turns = (Math.atan2(q[k + 1], q[k]) - Math.atan2(p[k + 1], p[k])) / (2 * Math.PI);
    const laps = Math.max(1, Math.round((this.period(c) || MOST_STEPS) * part.turns));
    return Array.from({ length: 2 * laps + 1 }, (_, i) => (turns + i - laps) / part.turns);
  }

  /** The times between which the curve is drawn, which carries beads at the times given. */
  span(c: number, beads: number[]): [number, number] {
    const period = this.period(c);
    if (period) return [0, period];
    const last = this.pair[1] ?? this.pair[0];
    if (last.kind === 'turn') return [Math.min(...beads) - 0.8, Math.max(...beads) + 0.8];
    return [-this.nearLimit(c, -1), this.nearLimit(c, 1)];
  }

  /** How long the curve takes to come close to where it ends, forwards or backwards. */
  private nearLimit(c: number, way: 1 | -1): number {
    const p = this.list[c];
    const gap = CURVE_GAP[(this.pair[1] ?? this.pair[0]).kind];
    const end = flowPoint(this.pair, p, way * 1e9);
    let t = 1;
    while (angle(flowPoint(this.pair, p, way * t), end) > gap && t < 1e4) t *= 1.1;
    return t;
  }
}

/** The orbits of w to draw. */
function orbitsOf(alg: Algebra, pair: FlowPair, at: (root: number[]) => number[]): Orbit[] {
  const order = coxeterOrder(alg.cartan).order;
  const w = coxeterMatrix(alg.cartan, order);
  if (alg.spec.ext === null) return closedOrbits(allRoots(alg, exactly), w, exactly);
  const last = pair[1] ?? pair[0];
  if (alg.spec.ext === 0 && last.kind === 'turn') {
    const key = classOf(alg);
    return closedOrbits(allRoots(alg, key), w, key);
  }
  // w⁻¹ is the product of the simple reflections in the opposite order.
  const back = coxeterMatrix(alg.cartan, [...order].reverse());
  if (alg.spec.ext === 0) return levelOrbits(alg, w, back, pair, at);
  // Orbits that wind without end share out a length that can still be told apart.
  const turns = Math.max(...pair.map((p) => (p?.kind === 'turn' ? p.turns : 0)));
  const steps =
    last.kind === 'stretch' ? 0 : Math.max(2, Math.round(TURNS / (4 * alg.size * turns)));
  return alg.cartan.flatMap((_, i) => {
    const seed = alg.cartan.map((_, j) => (i === j ? 1 : 0));
    const orbit = follow(seed, w, back, pair, at, steps);
    return [orbit, orbit.map(({ root, time }) => ({ root: root.map((x) => 0 - x), time }))];
  });
}

/**
 * The orbit of a root, both ways: for a number of steps, or with 0 until the roots come close to
 * the point of the 3-sphere where they accumulate.
 */
function follow(
  seed: number[],
  w: number[][],
  back: number[][],
  pair: FlowPair,
  at: (root: number[]) => number[],
  steps: number,
): Orbit {
  const orbit: Orbit = [{ root: seed, time: 0 }];
  const start = unit(at(seed));
  const gap = BEAD_GAP[(pair[1] ?? pair[0]).kind];
  for (const [m, way] of [
    [w, 1],
    [back, -1],
  ] as const) {
    const end = flowPoint(pair, start, way * 1e9);
    let v = seed;
    for (let k = 1; k <= (steps || MOST_STEPS); k++) {
      v = apply(m, v);
      if (v.some((x) => Math.abs(x) > 2 ** 30)) break;
      if (!steps && angle(flowPoint(pair, start, way * k), end) < gap) break;
      orbit.push({ root: v, time: way * k });
    }
  }
  return orbit;
}

/** The orbits of the real roots of an affine algebra about level 0, when the level is shown. */
function levelOrbits(
  alg: Algebra,
  w: number[][],
  back: number[][],
  pair: FlowPair,
  at: (root: number[]) => number[],
): Orbit[] {
  const s = pair[1] ? 2 : 0;
  const rate = (pair[1] ?? pair[0]).rate;
  const orbits: Orbit[] = [];
  const still: number[][] = [];
  for (const root of allRoots(alg, exactly, LEVELS)) {
    const [d, level] = at(root).slice(s);
    // Of an orbit that climbs or falls, the root whose level is nearest to 0 (on one side of it).
    const half = (Math.abs(d) * rate) / 2;
    if (Math.abs(d) < TINY) still.push(root);
    else if (level > -half + TINY && level < half + TINY)
      orbits.push(follow(root, w, back, pair, at, 0));
  }
  // The others keep their level: they go round among the roots of the same coefficient of δ.
  const level = (r: number[]) => Math.abs(at(r)[s + 1]);
  const near = still.filter((r) => level(r) < REGULAR);
  return [...orbits, ...closedOrbits(near, w, exactly)];
}

/** The orbits of w on a finite set of roots that it permutes; those with one key count as one. */
function closedOrbits(roots: number[][], w: number[][], key: (root: number[]) => string): Orbit[] {
  const left = new Map(roots.map((r) => [key(r), r]));
  const orbits: Orbit[] = [];
  for (const root of roots) {
    const orbit: Orbit = [];
    let at = key(root);
    for (let r = left.get(at), k = 0; r; r = left.get(at), k++) {
      left.delete(at);
      orbit.push({ root: r, time: k });
      at = key(apply(w, r));
    }
    if (orbit.length) orbits.push(orbit);
  }
  return orbits;
}

/**
 * The real roots, one for each key, found from the simple roots outwards: all of a finite algebra;
 * for an affine one up to multiples of δ, or as far as `level` allows the coefficient of α_0.
 */
function allRoots(alg: Algebra, key: (root: number[]) => string, level = Infinity): number[][] {
  const seen = new Set<string>();
  const queue: number[][] = [];
  const add = (r: number[]) => {
    const k = key(r);
    if (seen.has(k) || Math.abs(r[alg.r] ?? 0) > level) return;
    seen.add(k);
    queue.push(r);
  };
  alg.cartan.forEach((_, i) => add(alg.cartan.map((_, j) => (i === j ? 1 : 0))));
  for (const r of queue)
    for (let i = 0; i < alg.size; i++) {
      const c = dot(alg.cartan[i], r);
      if (c) add(r.map((x, j) => (j === i ? x - c : x)));
    }
  return queue;
}

/** Equal for roots that differ by a multiple of δ. */
const classOf = (alg: Algebra) => {
  const delta = [...alg.marks, 1];
  return (r: number[]) => r.map((x, i) => x - r[alg.r] * delta[i]).join();
};

const exactly = (r: number[]) => r.join();

/** Curves with the same |z₁| : |z₂| lie on one torus: their numbers, from the largest |z₁| on. */
function tori(curves: number[][]): Uint8Array {
  const size = curves.map((p) => Math.hypot(p[0], p[1]));
  const distinct: number[] = [];
  for (const r of [...size].sort((a, b) => b - a))
    if (!distinct.some((d) => Math.abs(d - r) < SAME)) distinct.push(r);
  return Uint8Array.from(size, (r) => distinct.findIndex((d) => Math.abs(d - r) < SAME));
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const angle = (a: number[], b: number[]) =>
  2 * Math.asin(Math.min(1, Math.hypot(...a.map((x, i) => x - b[i])) / 2));
const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
const apply = (m: number[][], v: number[]): number[] => m.map((row) => dot(row, v));
