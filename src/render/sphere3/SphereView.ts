import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { Stage } from '../stage';
import { BallCamera } from './BallCamera';
import { Inertia } from './Inertia';
import { Turning } from './Turning';

/** Turning by itself, the centre of the ball moves this way (radians per second). */
const DRIFT = [0.022, 0.05, 0.03];
/** A press that moves less than this (CSS pixels) is a tap. */
const TAP = 5;

interface Handlers {
  /** Draw a frame, `ms` after the last; true to go on with another. */
  draw(ms: number): boolean;
  /** Where the pointer is, when it or the picture has moved; null when it leaves or holds the ball. */
  point(at: Point | null): void;
  tap?(at: Point): void;
  reset?(): void;
}

/**
 * The 3-sphere in a ball on a canvas, and what hands do to it: a drag turns the ball, with shift the
 * 3-sphere, and both glide on for a little when they are let go.
 */
export class SphereView {
  readonly stage: Stage;
  readonly ball: BallCamera;
  readonly turning = new Turning();
  /** The 3-sphere turns by itself, except while something is pointed at. */
  drifts = false;
  pointing = false;
  private readonly inertia = new Inertia(this.turning.move);
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private pointer: Point | null = null;
  /** The pointer has moved over the picture, or the picture under it. */
  private moved = false;
  private held: Point | null = null;

  constructor(
    host: HTMLElement,
    private readonly on: Handlers,
  ) {
    this.stage = new Stage(host, () => this.draw());
    this.ball = new BallCamera(this.stage);
    const { canvas, invalidate } = this.stage;
    this.gestures = new Gestures(canvas, {
      drag: (from, to) => this.ball.drag(from, to),
      rotate: (from, to) => this.inertia.push(this.ball.vector(from, to)),
      zoom: (at, factor) => {
        this.ball.zoomAt(at, factor);
        this.moved = true;
        invalidate();
      },
      reset: this.reset,
      changed: invalidate,
    });
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerleave', this.leave);
  }

  reset = (): void => {
    this.gestures.stop();
    this.ball.reset();
    this.inertia.stop();
    this.turning.reset();
    this.on.reset?.();
    this.stage.invalidate();
  };

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.release);
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.stage.dispose();
  }

  leave = (): void => {
    this.pointer = null;
    this.on.point(null);
  };

  private draw(): boolean {
    const ms = this.clock.tick();
    const gliding = this.gestures.step();
    const turning = this.inertia.glide(ms, this.held !== null);
    if (this.drifts && !this.held && !this.pointing && !turning)
      this.turning.move(DRIFT.map((v) => (v * ms) / 1000));
    this.ball.update();
    const moving = gliding || turning || this.drifts;
    if (this.pointer && (moving || this.moved)) this.on.point(this.pointer);
    this.moved = false;
    const again = this.on.draw(ms);
    return this.clock.goesOn(moving || again);
  }

  private at(e: PointerEvent): Point {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private press = (e: PointerEvent): void => {
    this.held = this.at(e);
    this.inertia.stop();
    this.leave();
  };

  private release = (e: PointerEvent): void => {
    const [from, to] = [this.held, this.at(e)];
    this.held = null;
    // A finger points at what it taps; a mouse has done so already.
    this.move(e);
    if (from && e.button === 0 && Math.hypot(to.x - from.x, to.y - from.y) < TAP) this.on.tap?.(to);
  };

  private move = (e: PointerEvent): void => {
    if (this.held) return;
    this.pointer = this.at(e);
    this.moved = true;
    this.stage.invalidate();
  };
}
