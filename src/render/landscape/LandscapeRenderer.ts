import { Camera, Scene, Vector2, Vector3, Vector4 } from 'three';
import type { DiskScene, Geometry, Landscape } from '../../engine/api';
import { apply, type Vec } from '../../math/forms';
import { couple, dot, onModel } from '../../math/potential';
import { FrameClock } from '../clock';
import type { Point } from '../disk/gestures';
import { fromCentre } from '../disk/navigation';
import { PlaneView, planeUniforms } from '../disk/PlaneView';
import { Ball, type BallState } from './Ball';
import { MAX_NEAR } from './potentialShader';
import { Relief } from './relief';
import { Gathering } from './Gathering';
import { Tilt } from './Tilt';

/** How near the eye is, and how large the picture. */
const LOOK: Record<Geometry, { near: number; zoom: number }> = {
  hyperbolic: { near: 0.25, zoom: 1 },
  euclidean: { near: 0, zoom: 2 },
  spherical: { near: 0, zoom: 1 },
};
export const MAX_TILT = 75;
/** Degrees of tilt, and of turning, for a pixel of a drag. */
const TILT_RATE = 0.3;
const TURN_RATE = 0.3;
/** The time constant with which a new tilt or new couplings are taken up (ms). */
const EASE_MS = 90;
/** The state of the ball is told so often (ms). */
const TELL_MS = 100;

/** What the renderer tells: the potential under the pointer, and the ball. */
interface Listeners {
  onValue(value: number | null): void;
  onBall(state: BallState | null): void;
  /** Tilted by hand; null for back to the first tilt. */
  onTilt(degrees: number | null): void;
}

/** The potential of a slice as a relief in polished metal, and a ball rolling in it. */
export class LandscapeRenderer {
  private readonly uniforms = {
    ...planeUniforms(),
    uTilt: { value: new Vector4() },
    uSize: { value: new Vector2() },
    uNearCount: { value: 0 },
    uNear: { value: Array.from({ length: MAX_NEAR }, () => new Vector4()) },
    uStep: { value: Array.from({ length: MAX_NEAR }, () => new Vector4()) },
    uShares: { value: [new Vector3(), new Vector3(), new Vector3()] },
    uFar: { value: [] as number[] },
    uPower: { value: 1 },
    uLevel: { value: 1 },
    uDepth: { value: 0.3 },
    uFloor: { value: 0 },
    uDeepest: { value: 1 },
    uFree: { value: new Vector3() },
  };
  private readonly gathering = new Gathering(this.uniforms);
  private readonly plane: PlaneView;
  private readonly overlay = new Scene();
  private readonly camera = new Camera();
  private readonly ball = new Ball(this.overlay, this.uniforms);
  private readonly clock = new FrameClock();
  private landscape: Landscape | null = null;
  private relief: Relief | null = null;
  private tilt = new Tilt();
  /** The tilt, the least value of the potential and the couplings: as shown, and as wanted. */
  private now: number[] = [];
  private wanted = { tilt: 0, least: 0, couplings: [] as number[] };
  private playing = true;
  private speed = 1;
  private told = 0;
  private turned = false;
  /** Whether the picture at rest can still grow sharper. */
  private more = false;

  constructor(
    host: HTMLElement,
    private readonly tell: Listeners,
  ) {
    this.plane = new PlaneView(
      host,
      this.gathering.material,
      { draw: () => this.draw(), tap: (at) => this.drop(at), reset: () => this.reset() },
      {
        adaptive: true,
        refine: () => {
          this.draw();
          return this.more;
        },
        unproject: (p) => this.tilt.unproject(p),
        rotate: (from, to) => this.turn(from, to),
        fit: (width, height) => {
          const { cos, narrowing } = this.tilt;
          return Math.min(width * Math.sqrt(narrowing), (height * narrowing) / cos);
        },
      },
    );
    this.plane.stage.renderer.autoClear = false;
    this.plane.stage.canvas.addEventListener('pointermove', this.hover);
    this.plane.stage.canvas.addEventListener('pointerleave', this.unhover);
    this.plane.stage.canvas.addEventListener('pointerup', this.release);
  }

  show(landscape: Landscape): void {
    this.landscape = landscape;
    this.clear();
    this.now = [];
    this.plane.show(landscape.disk, {
      zoom: LOOK[landscape.disk.geometry].zoom,
      ...home(landscape.disk),
    });
    this.plane.stage.recalibrate();
  }

  /** The coupling of each orbit, and the least value that V then has (0 for none). */
  setCouplings(couplings: number[], least: number): void {
    this.wanted = { ...this.wanted, couplings, least };
    this.plane.stage.invalidate();
  }

  setTilt(degrees: number): void {
    this.wanted.tilt = degrees;
    this.plane.stage.invalidate();
  }

  setPlaying(on: boolean, speed: number): void {
    this.playing = on;
    this.speed = speed;
    this.plane.stage.invalidate();
  }

  dispose(): void {
    this.plane.stage.canvas.removeEventListener('pointermove', this.hover);
    this.plane.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.plane.stage.canvas.removeEventListener('pointerup', this.release);
    this.ball.dispose();
    this.gathering.dispose();
    this.plane.dispose();
  }

  private draw(): boolean {
    if (!this.landscape || !this.wanted.couplings.length) return false;
    const ms = this.clock.tick();
    const easing = this.ease(ms);
    const gliding = this.plane.update();
    const { stage, nav } = this.plane;
    const { width, height, pixelRatio, renderer } = stage;
    const relief = this.relief!;
    this.uniforms.uSize.value.set(width, height).multiplyScalar(pixelRatio);
    this.more = this.gathering.draw(this.plane, this.now.join());
    const rolling = this.playing && this.ball.rolls;
    if (rolling) this.ball.run(ms * this.speed, relief);
    this.ball.place(relief, nav!, this.tilt, { ...this.plane.frame(), width, height });
    renderer.render(this.overlay, this.camera);
    if (performance.now() - this.told > TELL_MS || !rolling) this.report();
    return this.clock.goesOn(easing || gliding || rolling);
  }

  private report(): void {
    this.told = performance.now();
    this.tell.onBall(this.ball.state);
  }

  /** Come nearer to what is wanted; true while on the way. */
  private ease(ms: number): boolean {
    const { tilt, least, couplings } = this.wanted;
    const wanted = [tilt, least, ...couplings];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const part = this.now.length === wanted.length && !still ? 1 - Math.exp(-ms / EASE_MS) : 1;
    const next = wanted.map((goal, k) => {
      const from = this.now[k] ?? goal;
      return Math.abs(goal - from) < 1e-3 * (1 + Math.abs(goal))
        ? goal
        : from + part * (goal - from);
    });
    if (next.join() !== this.now.join()) this.take(next);
    return next.join() !== wanted.join();
  }

  private take(next: number[]): void {
    const { geometry } = this.landscape!.disk;
    const [degrees, least, ...couplings] = next;
    const round = geometry === 'spherical';
    this.tilt = new Tilt(round ? 0 : degrees, LOOK[geometry].near);
    const { cos, sin, near, raised } = this.tilt;
    this.uniforms.uTilt.value.set(cos, sin, near, raised);
    const same = couplings.join() === this.now.slice(2).join();
    this.now = next;
    if (!same || !this.relief) this.shape(couplings);
    this.uniforms.uDeepest.value = this.relief!.depthOf(least);
  }

  /** Make the ground anew. */
  private shape(couplings: number[]): void {
    const landscape = this.landscape!;
    const p = couple(landscape, couplings);
    const relief = (this.relief = new Relief(landscape, p));
    const u = this.uniforms;
    u.uNearCount.value = p.near.length;
    p.near.forEach(({ covector, step, strength }, k) => {
      const [x, y, z] = covector;
      const [a, b, c] = step ?? [0, 0, 0];
      const bend = relief.geometry === 'hyperbolic' ? -1 : 0;
      const length = Math.sqrt(bend * x * x + y * y + z * z);
      u.uNear.value[k].set(x, y, z, strength);
      u.uStep.value[k].set(a, b, c, step ? 0.5 / length : 0);
    });
    p.shares.forEach((c, k) => u.uShares.value[k].fromArray(c));
    u.uFar.value = p.far;
    u.uPower.value = p.power;
    u.uLevel.value = relief.level;
    u.uDepth.value = relief.depth;
    u.uFree.value.fromArray(landscape.orbits.map((orbit) => (couplings[orbit] ? 0 : 1)));
    // V is a sum of the parts of the orbits, each of them positive.
    u.uFloor.value = landscape.least * Math.min(...couplings);
    this.ball.reshape(relief);
  }

  /** Turn the plane, and tilt it, like something held by its front edge. */
  private turn(from: Point, to: Point): void {
    this.plane.nav?.rotate(((to.x - from.x) * TURN_RATE * Math.PI) / 180);
    const degrees = this.wanted.tilt - (to.y - from.y) * TILT_RATE;
    this.wanted.tilt = Math.min(Math.max(degrees, 0), MAX_TILT);
    this.turned = true;
  }

  /** The end of a drag. */
  private release = (): void => {
    if (this.turned) this.tell.onTilt(Math.round(this.wanted.tilt));
    this.turned = false;
  };

  /** The point of the model, in view coordinates, whose ground is seen at a point of the screen. */
  private pick(at: Point): Vec | null {
    const { nav } = this.plane;
    const { cx, cy, scale } = this.plane.frame();
    const p: [number, number] = [(at.x - cx) / scale, (cy - at.y) / scale];
    return nav && this.relief && this.relief.pick(p, this.tilt, nav);
  }

  private drop(at: Point): void {
    const y = this.pick(at);
    const { nav } = this.plane;
    if (!y || !nav || !this.relief) return;
    // From here on places are counted from the chamber that is in the middle now.
    nav.absolute = nav.view;
    this.ball.drop(this.relief, this.relief.offRidge(apply(nav.absolute, y)));
    this.plane.stage.invalidate();
  }

  private reset(): void {
    this.clear();
    this.tell.onTilt(null);
  }

  private clear(): void {
    this.ball.clear();
    this.report();
  }

  private hover = (e: PointerEvent): void => {
    if (e.buttons || e.pointerType === 'touch') return;
    const rect = this.plane.stage.canvas.getBoundingClientRect();
    const y = this.pick({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    this.tell.onValue(y && this.relief!.value(apply(this.plane.nav!.view, y)));
  };

  private unhover = (): void => this.tell.onValue(null);
}

/**
 * The view begins at the vertex of the chamber where the fewest mirrors meet, or on the plane and the
 * sphere the most, with one of them upright; or in the middle, if all vertices are at infinity.
 */
function home({ m, covectors, geometry }: DiskScene): { centre?: Vec; turn?: number } {
  const finite = m.filter((order) => order);
  if (!finite.length) return {};
  const k = m.indexOf((geometry === 'hyperbolic' ? Math.min : Math.max)(...finite));
  const [a, b] = [0, 1, 2].filter((i) => i !== k).map((i) => covectors.subarray(3 * i, 3 * i + 3));
  const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const centre = onModel(geometry, v[0] < 0 ? v.map((c) => -c) : v);
  const [, x, y] = [0, 1, 2].map((j) =>
    dot(
      a,
      fromCentre(geometry, centre).map((row) => row[j]),
    ),
  );
  return { centre, turn: -Math.atan2(y, x) };
}
