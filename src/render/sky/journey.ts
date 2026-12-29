import type { LatticeSky } from '../../engine/api';
import { apply, identity, mul, transvection, type Mat, type Vec } from '../../math/forms';
import { Space, turn } from '../honeycomb/flight';
import { inverseOf } from '../marbles/moebius';

const ETA = [-1, 1, 1, 1];
/** The cosh of how far one may go from the middle of the chamber: beyond, one star is all there is. */
const FAR = Math.cosh(4.2);
/** The flight comes to its axis with this time constant (ms). */
const JOIN_MS = 900;
/** With entries of the word up to this the coefficients of a star, also over the simple roots, are exact. */
const EXACT = 1e8;
/** Below this speed there is no direction of motion. */
const LEAST = 1e-6;

const unit = (v: Vec) => v.map((x) => x / Math.hypot(...v));
/** log cosh r, for any r. */
const logCosh = (r: number) => r + Math.log1p(Math.exp(-2 * r)) - Math.LN2;
const lerp = (a: number, b: number, s: number) => a + (b - a) * s;

/** How the observer looks, a pose at the middle of the chamber, and which way they move. */
export interface Start {
  look: Mat;
  motion: Vec;
}

/**
 * Where the observer is among the unit timelike vectors, a hyperbolic space, and which way they look: a
 * pose, whose columns are the observer and the directions to the left, downwards and behind. For the
 * light of a star comes from the lattice point −n, and so from the side opposite to n; and one who moves
 * in the hyperbolic space towards the point n at infinity flies away from the star.
 *
 * The Weyl group carries stars to stars, so the pose is kept in the fundamental chamber.
 */
export class Journey {
  pose: Mat = identity(4);
  /** The rapidity against the start, and the direction of motion as the observer sees it. */
  rapidity = 0;
  motion: Vec = [0, 0, 1];
  private readonly space: Space;
  /** The element of the group that was left out, on coefficients over the roots of the generators. */
  private word: Mat = [];
  /** The axis of the Coxeter element, the pose as seen from it, and which way to fly. */
  private flight: { axis: Mat; side: Mat; way: number } | null = null;
  private homeward: { from: Mat; way: Mat; rapidity: number; motion: Vec; share: number } | null =
    null;

  constructor(
    private readonly sky: LatticeSky,
    private readonly start: Start,
  ) {
    this.space = new Space({ geometry: 'hyperbolic', ...sky });
    this.reset();
  }

  reset(): void {
    this.pose = this.start.look;
    this.rapidity = 0;
    this.motion = unit(this.within(this.start.motion));
    this.word = identity(this.sky.cartan.length);
    this.flight = null;
    this.homeward = null;
  }

  /** From the space of the group to what the observer sees: energy, right, up and ahead. */
  get view(): Mat {
    return inverseOf(this.pose);
  }

  /** At the distance d from the middle of the chamber an energy n0 is e^{−d} n0 at the least: this is e^d. */
  get stretch(): number {
    const cosh = Math.max(1, this.pose[0][0]);
    return cosh + Math.sqrt(cosh * cosh - 1);
  }

  /**
   * The null root of a star of the list, as coefficients over the generators: with the element of the
   * group that was left out. Null once these are too large to be exact.
   */
  rootOf(star: number): Vec | null {
    const { stars, roots } = this.sky;
    const listed = this.word.map((_, i) =>
      Math.round([0, 1, 2, 3].reduce((s, a) => s + roots[4 * i + a] * stars[4 * star + a], 0)),
    );
    const exact = this.word.every((row) => row.every((x) => Math.abs(x) < EXACT));
    return exact ? apply(this.word, listed) : null;
  }

  /** The logarithm of the Doppler factor, the energy of light from the direction u over that at the start. */
  shift(u: Vec): number {
    const along = u.reduce((s, x, i) => s + x * this.motion[i], 0);
    return -logCosh(this.rapidity) - Math.log(1 - Math.tanh(this.rapidity) * along);
  }

  /** Turn so that what was seen in the direction a is seen in the direction b. */
  look(a: Vec, b: Vec): void {
    this.move(transvection(ETA, [0, ...b], [0, ...a]));
  }

  /** Turn about the direction ahead. */
  roll(angle: number): void {
    this.move(turn(3, angle));
  }

  /** Turn to the right. */
  yaw(angle: number): void {
    this.move(turn(2, angle));
  }

  /** Fly away from the star in the direction u with so much more rapidity; false if that leads nowhere. */
  recede(u: Vec, amount: number): boolean {
    const d = this.within(u);
    const share = Math.hypot(...d);
    const t = amount * share;
    if (Math.abs(t) < 1e-9) return false;
    const to = [Math.cosh(t), ...d.map((x) => (Math.sinh(t) * x) / share)];
    const by = transvection(ETA, [1, 0, 0, 0], to);
    const far = this.space.fold(mul(this.pose, by))[0][0];
    if (far > FAR && far > this.pose[0][0]) return false;
    this.move(by);
    return true;
  }

  /** Come to a rapidity without a change of direction. */
  setRapidity(rapidity: number): void {
    this.flight = null;
    this.recede(this.motion, this.rapidity - rapidity);
  }

  /** Fly along the axis of the Coxeter element, that way which opens the sky ahead; or let go. */
  setFlight(on: boolean): void {
    this.flight = null;
    if (!on || !this.sky.flight) return;
    const { frame } = this.sky.flight;
    const axis = this.space.fold(
      [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((k) => frame[4 * k + i])),
    );
    const side = this.space.between(axis, this.pose);
    this.flight = { axis, side, way: side[3][3] < 0 ? -1 : 1 };
  }

  /** Fly on by some rapidity. After each step of the Coxeter element the sky is the same again. */
  advance(rapidity: number, ms: number): void {
    const { flight } = this;
    if (!flight) return;
    const { length, turn: angle } = this.sky.flight!;
    const screw = (s: number) => mul(this.space.shift(3, s * length), turn(3, s * angle));
    const at = Math.atanh(flight.side[3][0] / flight.side[0][0]) / length;
    const beside = this.space.tidy(mul(screw(-at), flight.side));
    // Its place is (cosh ρ, x, y, 0) at the distance ρ from the axis, which shrinks.
    const place = beside.map((row) => row[0]);
    const [x, y] = [1, 2].map((i) => place[i] * Math.exp(-ms / JOIN_MS));
    const joined = mul(transvection(ETA, place, [Math.hypot(1, x, y), x, y, 0]), beside);
    const next = at + (flight.way * rapidity) / length;
    this.move(this.space.between(flight.side, mul(screw(next), joined)));
    flight.side = mul(screw(next - Math.floor(next)), joined);
    // Rounding errors grow along the axis; the place on it is known better.
    const exact = this.space.fold(mul(flight.axis, flight.side));
    if (exact.every((row, i) => row.every((v, j) => Math.abs(v - this.pose[i][j]) < 1e-6)))
      this.pose = exact;
  }

  /** Come to rest at the start: at the place where the sky is that of the start, in this chamber. */
  goHome(): void {
    this.flight = null;
    const { pose: from, rapidity, motion } = this;
    const way = this.space.between(from, this.start.look);
    this.homeward = { from, way, rapidity, motion, share: 0 };
  }

  /** Go on home by a share of the way; true until that is done. */
  approach(share: number): boolean {
    const h = this.homeward;
    if (!h) return false;
    h.share += share;
    if (h.share >= 1) {
      this.reset();
      return true;
    }
    const s = h.share * h.share * (3 - 2 * h.share);
    // The chamber is convex, so there is nothing to fold.
    this.pose = mul(h.from, this.space.part(h.way, s));
    this.rapidity = lerp(h.rapidity, 0, s);
    const home = unit(this.within(this.start.motion));
    // They may be opposite to each other, but for a trifle.
    this.motion = unit(h.motion.map((x, i) => lerp(x, home[i] + 1e-6, s)));
    return true;
  }

  /** Three roots span two directions of space only, those of the circle: what a direction has of them. */
  private within(u: Vec): Vec {
    if (this.sky.shape !== 'circle') return u;
    const across = this.pose[3].slice(1);
    const off = u.reduce((s, x, i) => s + x * across[i], 0);
    return u.map((x, i) => x - off * across[i]);
  }

  private move(by: Mat): void {
    if (this.homeward) return;
    this.pose = this.space.fold(mul(this.pose, by), (wall) => {
      const { cartan } = this.sky;
      this.word = this.word.map((row) => row.map((x, j) => x - row[wall] * cartan[wall][j]));
    });
    if (this.flight) this.flight.side = mul(this.flight.side, by);
    this.track(inverseOf(by));
  }

  /**
   * Keep account of the start, which is (cosh ρ, sinh ρ m) for the observer with rapidity ρ and motion m:
   * by the logarithm of cosh ρ, as ρ has no bound.
   */
  private track(by: Mat): void {
    const { rapidity: r } = this;
    const v = Math.tanh(r);
    const [t, ...s] = apply(by, [1, ...this.motion.map((x) => v * x)]);
    const cosh = logCosh(r) + Math.log(t);
    this.motion = unit(Math.hypot(...s) > LEAST ? s : apply(by, [0, ...this.motion]).slice(1));
    this.rapidity = cosh > 0 ? cosh + Math.log(1 + Math.sqrt(1 - Math.exp(-2 * cosh))) : 0;
  }
}
