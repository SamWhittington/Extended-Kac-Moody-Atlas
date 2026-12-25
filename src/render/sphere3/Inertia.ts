import type { Vec } from '../../math/forms';

/** What is let go in motion runs out with this time constant (ms) … */
const GLIDE_MS = 420;
/** … and stops below this speed (radians per ms). */
const LEAST = 2e-5;
/** Held still for so long (ms) it does not go on. */
const STILL = 80;

/** Movements of a space by hand, which go on for a little when they are let go. */
export class Inertia {
  private speed: Vec = [0, 0, 0];
  private pushed = 0;

  constructor(private readonly move: (d: Vec) => void) {}

  push(d: Vec, now = performance.now()): void {
    const ms = Math.min(Math.max(now - this.pushed, 4), 60);
    const k = Math.min(1, ms / 40);
    this.speed = this.speed.map((v, i) => (1 - k) * v + (k * d[i]) / ms);
    this.pushed = now;
    this.move(d);
  }

  stop(): void {
    this.speed = [0, 0, 0];
  }

  /** Go on with a movement that was let go; true while it lasts. */
  glide(ms: number, held: boolean): boolean {
    if (held) {
      if (performance.now() - this.pushed > STILL) this.stop();
      return false;
    }
    if (Math.hypot(...this.speed) < LEAST) return false;
    const way = GLIDE_MS * (1 - Math.exp(-ms / GLIDE_MS));
    this.move(this.speed.map((v) => v * way));
    this.speed = this.speed.map((v) => v * Math.exp(-ms / GLIDE_MS));
    return true;
  }
}
