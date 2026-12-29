import type { LatticeSky } from '../../engine/api';
import type { Vec } from '../../math/forms';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { Stage } from '../stage';
import { Journey } from './journey';
import { SkyPicture } from './picture';
import { directionAt, starAt, type Frame, type Seen } from './projection';
import { startOf } from './start';

/** Half the height of the sky that is seen, as tan θ/2, on a square of the free area. */
const VIEW = 0.76;
/** The sky turns by this much on its own (radians per second), and the flight gains this rapidity. */
const SPIN = 0.018;
const PACE = 0.2;
/** Boosts by the wheel follow with this delay, lines appear, and the way home takes this long (ms). */
const GLIDE_MS = 110;
const APPEAR_MS = 500;
const HOME_MS = 900;

/** A star under the pointer. */
export interface StarPick extends Omit<Seen, 'star'> {
  /** Its null root over the generators; null where the coefficients are too large to be exact. */
  root: Vec | null;
  /** The logarithm of its energy over that at the start. */
  shift: number;
  /** The width of the screen. */
  width: number;
}

/** The null roots of a Lorentzian group as the stars that an observer sees. */
export class SkyRenderer {
  private readonly stage: Stage;
  private readonly picture = new SkyPicture();
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private sky: LatticeSky | null = null;
  private journey: Journey | null = null;
  private spinning = false;
  private flying = false;
  private joined = false;
  private pressed = false;
  private pointer: Point | null = null;
  /** Rapidity still to come, and the star to fly from. */
  private pending = { amount: 0, from: [0, 0, 1] };

  constructor(
    host: HTMLElement,
    private readonly on: {
      hover(pick: StarPick | null): void;
      /** The rapidity against the start. */
      travel(rapidity: number): void;
      /** Someone has taken the helm, and the flight along the axis is over. */
      steer(): void;
      /** The observer returns to rest at the start. */
      rest(): void;
    },
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.resize(),
      { adaptive: true },
    );
    const canvas = this.stage.canvas;
    this.gestures = new Gestures(canvas, {
      drag: (from, to) => {
        const [a, b] = [from, to].map((p) => directionAt(this.frame, p));
        this.journey?.look(a, b);
      },
      rotate: (from, to) => {
        const { cx, cy } = this.frame;
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.journey?.roll(angle(from) - angle(to));
      },
      zoom: (at, factor) => {
        this.steer();
        const amount = this.pending.amount + Math.log(factor);
        this.pending = { amount, from: directionAt(this.frame, at) };
        this.stage.invalidate();
      },
      reset: this.reset,
      changed: this.stage.invalidate,
    });
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.lift);
    canvas.addEventListener('pointermove', this.hover);
    canvas.addEventListener('pointerleave', this.leave);
  }

  /** Show the sky of a group, at this rapidity against the start. */
  show(sky: LatticeSky, rapidity: number): void {
    this.sky = sky;
    this.journey = new Journey(sky, startOf(sky));
    this.journey.setRapidity(rapidity);
    this.journey.setFlight(this.flying);
    this.pending.amount = 0;
    this.gestures.stop();
    this.picture.show(sky);
    this.leave();
    this.resize();
    this.stage.recalibrate();
  }

  /** Come to this rapidity against the start, in the direction of motion. */
  setRapidity(rapidity: number): void {
    this.steer();
    this.pending.amount = 0;
    this.journey?.setRapidity(rapidity);
    this.stage.invalidate();
  }

  /** Join the pairs of nearest stars. */
  setLines(on: boolean): void {
    this.joined = on;
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    this.spinning = on;
    this.stage.invalidate();
  }

  /** Accelerate for ever along the axis of the Coxeter element. */
  setFlight(on: boolean): void {
    this.flying = on;
    this.journey?.setFlight(on);
    this.stage.invalidate();
  }

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.lift);
    canvas.removeEventListener('pointermove', this.hover);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.picture.dispose();
    this.stage.dispose();
  }

  private reset = (): void => {
    this.steer();
    this.gestures.stop();
    this.pending.amount = 0;
    if (this.still) this.journey?.reset();
    else this.journey?.goHome();
    this.on.rest();
    this.leave();
    this.stage.invalidate();
  };

  private steer(): void {
    if (!this.flying) return;
    this.setFlight(false);
    this.on.steer();
  }

  private get still(): boolean {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** The middle of the free area and pixels per unit of z, in CSS pixels. */
  private get frame(): Frame {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    return { cx: free / 2, cy: height / 2, scale: Math.sqrt(free * height) / (2 * VIEW) };
  }

  private resize(): void {
    if (this.sky) this.picture.resize(this.stage, this.frame, this.sky);
  }

  private draw(): boolean {
    const { journey, sky } = this;
    if (!journey || !sky) return false;
    const ms = this.clock.tick();
    const moving = [
      this.gestures.step(),
      this.glide(journey, ms),
      journey.approach(ms / HOME_MS),
      this.drift(journey, sky, ms),
      this.appear(ms),
    ].some(Boolean);
    this.picture.draw(this.stage, sky, journey);
    if (moving) this.point();
    this.on.travel(journey.rapidity);
    return this.clock.goesOn(moving);
  }

  /** What the wheel has asked for. */
  private glide(journey: Journey, ms: number): boolean {
    const { pending } = this;
    if (Math.abs(pending.amount) < 1e-3) return false;
    const step = pending.amount * (1 - Math.exp(-ms / GLIDE_MS));
    pending.amount = journey.recede(pending.from, step) ? pending.amount - step : 0;
    return true;
  }

  /** What goes on by itself. */
  private drift(journey: Journey, sky: LatticeSky, ms: number): boolean {
    if (this.flying && sky.flight) journey.advance((PACE * ms) / 1000, ms);
    else if (this.spinning && !this.still && !this.pressed) journey.yaw((SPIN * ms) / 1000);
    else return false;
    return true;
  }

  /** The lines come and go. */
  private appear(ms: number): boolean {
    const { uLines } = this.picture.uniforms;
    const change = Number(this.joined) - uLines.value;
    const step = this.still ? 1 : ms / APPEAR_MS;
    uLines.value += Math.min(Math.max(change, -step), step);
    return change !== 0;
  }

  private local(e: PointerEvent): Point {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private press = (): void => {
    this.pressed = true;
    this.leave();
  };

  private lift = (): void => {
    this.pressed = false;
    this.stage.invalidate();
  };

  private hover = (e: PointerEvent): void => {
    if (e.buttons || e.pointerType === 'touch') return this.leave();
    this.pointer = this.local(e);
    this.point();
  };

  private leave = (): void => {
    this.pointer = null;
    this.on.hover(null);
  };

  /** Tell which star is under the pointer; the sky may have moved there by itself. */
  private point(): void {
    const { pointer, journey, sky, frame } = this;
    if (!pointer || !journey || !sky) return;
    const { uniforms, near, unit } = this.picture;
    const seen = starAt(frame, pointer, sky.stars, near, uniforms);
    this.on.hover(
      seen && {
        ...seen,
        energy: seen.energy * unit,
        root: journey.rootOf(seen.star),
        shift: journey.shift(directionAt(frame, seen)),
        width: this.stage.width,
      },
    );
  }
}
