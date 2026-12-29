import type { Mat } from '../../math/forms';

/** By itself the page takes so long for a turn (ms), and lingers where a turn is complete. */
const TURN_MS = 15_000;
const LINGER = 0.75;
/** It gathers speed in this time, and comes to an angle asked for in this one (ms) … */
const START_MS = 500;
const COME_MS = 110;
/** … but at no more than so many degrees to a ms. */
const FASTEST = 0.16;

const RADIAN = Math.PI / 180;

/** The angle of the page as it turns, by itself or to where it is told. */
export class PageTurn {
  /** In degrees, from the start: it goes on over the turns completed. */
  angle = 0;
  playing = false;
  private target = 0;
  private speed = 0;

  play(on: boolean): void {
    this.playing = on;
    this.speed = 0;
  }

  /** Go to an angle, or be there at once. */
  goTo(degrees: number, jump: boolean): void {
    this.target = degrees;
    if (jump) this.angle = degrees;
  }

  /** Turn on for a frame; true while there is more to come. After `cycle` degrees it starts anew. */
  step(ms: number, cycle: number): boolean {
    if (this.playing) {
      this.speed += (1 - this.speed) * (1 - Math.exp(-ms / START_MS));
      // The integral of 1/(1 − k cos x) once round is 2π/√(1 − k²).
      const pace = 360 / TURN_MS / Math.sqrt(1 - LINGER ** 2);
      const here = pace * (1 - LINGER * Math.cos(this.angle * RADIAN));
      this.angle = (this.angle + this.speed * here * ms) % cycle;
      return true;
    }
    const way = this.target - this.angle;
    const step = Math.min(Math.abs(way) * (1 - Math.exp(-ms / COME_MS)), FASTEST * ms);
    this.angle = Math.abs(way) < 0.02 ? this.target : this.angle + Math.sign(way) * step;
    return way !== 0;
  }

  /** What turns the page at the angle 0 into the present one, given the weights of x and y. */
  matrix(weights: [number, number]): Mat {
    const [x, y] = weights.map((w) => w * this.angle * RADIAN);
    return [
      [Math.cos(x), -Math.sin(x), 0, 0],
      [Math.sin(x), Math.cos(x), 0, 0],
      [0, 0, Math.cos(y), -Math.sin(y)],
      [0, 0, Math.sin(y), Math.cos(y)],
    ];
  }
}
