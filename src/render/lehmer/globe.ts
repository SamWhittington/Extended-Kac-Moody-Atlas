import {
  apply,
  identity,
  mul,
  orthonormalise,
  transvection,
  type Mat,
  type Vec,
} from '../../math/forms';
import type { Point } from '../disk/gestures';
import type { Stage } from '../stage';

const SPHERE = [1, 1, 1];
/** The radius of the globe in the smaller side of the free area. */
const FIT = 0.45;
/** Magnification: beyond the greatest, the numbers of the graphics card run out of digits. */
const ZOOM = { least: 0.5, most: 120 };
/** Magnification follows the wheel with this delay (ms). */
const GLIDE_MS = 80;
/** A hand beside the globe holds it here, so near its rim. */
const RIM = 0.985;

/** A turn of the globe: about the vertical axis of the picture, then towards the eye. */
function turned(aside: number, rise: number): Mat {
  const [c, s, C, S] = [Math.cos(aside), Math.sin(aside), Math.cos(rise), Math.sin(rise)];
  return [
    [c, s, 0],
    [-s * C, c * C, S],
    [s * S, -c * S, C],
  ];
}
const HOME = turned(0.3, 0.5);

/**
 * A globe seen from far away, so that exactly half of it shows. It is held by its surface: what is
 * under the hand stays there, when it is turned as well as when it is magnified.
 */
export class Globe {
  /** Takes the globe to the picture, with x to the right, y up and z towards the eye. */
  turn: Mat = HOME;
  zoom = 1;
  private pending = { amount: 0, at: { x: 0, y: 0 } };

  constructor(private readonly stage: Stage) {}

  /** The middle of the globe and its radius, in CSS pixels. */
  get frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    return { cx: free / 2, cy: height / 2, radius: FIT * Math.min(free, height) * this.zoom };
  }

  reset(): void {
    this.turn = HOME;
    this.zoom = 1;
    this.pending.amount = 0;
  }

  drag(from: Point, to: Point): void {
    this.carry(this.held(from), this.held(to));
  }

  /** Turn the picture about its middle. */
  roll(from: Point, to: Point): void {
    const { cx, cy } = this.frame;
    const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
    this.turn = mul(turned(angle(from) - angle(to), 0), this.turn);
  }

  zoomAt(at: Point, factor: number): void {
    this.pending = { amount: this.pending.amount + Math.log(factor), at };
  }

  /** Go on with the magnification; true while it lasts. */
  glide(ms: number): boolean {
    const { amount, at } = this.pending;
    if (Math.abs(amount) < 1e-3) return false;
    const part = amount * (1 - Math.exp(-ms / GLIDE_MS));
    const before = this.held(at);
    this.zoom = Math.min(Math.max(this.zoom * Math.exp(part), ZOOM.least), ZOOM.most);
    this.carry(before, this.held(at));
    this.pending.amount -= part;
    return true;
  }

  /** The point of the globe seen at a point of the picture, or null beside it. */
  pointAt(p: Point): Vec | null {
    const { cx, cy, radius } = this.frame;
    const beside = Math.hypot(p.x - cx, p.y - cy) > radius * RIM;
    return beside ? null : apply(transpose(this.turn), this.held(p));
  }

  /** Where a point is seen; of it and its antipode, which are one, the one in front. */
  project(p: Vec): Point {
    const [x, y, z] = apply(this.turn, p);
    const { cx, cy, radius } = this.frame;
    const side = z < 0 ? -radius : radius;
    return { x: cx + side * x, y: cy - side * y };
  }

  /** What the hand holds, as seen from the eye: beside the globe, the nearest point of its rim. */
  private held({ x, y }: Point): Vec {
    const { cx, cy, radius } = this.frame;
    const [u, v] = [(x - cx) / radius, (cy - y) / radius];
    const k = Math.min(1, RIM / Math.max(Math.hypot(u, v), 1e-9));
    return [k * u, k * v, Math.sqrt(1 - k * k * (u * u + v * v))];
  }

  private carry(from: Vec, to: Vec): void {
    this.turn = orthonormalise(mul(transvection(SPHERE, from, to), this.turn), SPHERE);
  }
}

const transpose = (m: Mat): Mat => identity(3).map((_, i) => m.map((row) => row[i]));
