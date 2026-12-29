import {
  Color,
  Euler,
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector4,
  type IUniform,
} from 'three';
import { lessMotion } from '../clock';
import type { ModularKnot } from '../../engine/api';
import { unit } from '../../math/flow';
import { apply, type Vec } from '../../math/forms';
import type { Point } from '../disk/gestures';
import { BallCamera } from '../sphere3/BallCamera';
import { SphereView } from '../sphere3/SphereView';
import { colourOf, HOME, mirrored, placeOf, swell, trefoil } from './setting';
import { beadVertex, shadowFragment, TONES, tubeFragment } from './shaders';
import { Studio } from './Studio';
import { Tube, type Curve } from './Tube';

/** How the ball is turned at first. */
const VIEW = new Quaternion().setFromEuler(new Euler(-0.45, 0.2, 0));
/** Speed of the bead (hyperbolic length per second), as of the ball in the Billiard view. */
const SPEED = 0.9;
/** A knot is tied in this time (ms), and as fast the last one is undone. */
const TIE_MS = 1500;
/** The threads of the other knots grow to their thickness with this time constant (ms). */
const FADE_MS = 160;
/** The trefoil, a knot, the threads of the others, and the radius of the bead. */
const GOLD = { radius: 0.04, sides: 24, metal: true };
const KNOT = { radius: 0.024, sides: 16, trail: 0.7 };
const THREAD = { radius: 0.008, sides: 8 };
const BEAD = 0.037;
/** A tube this near the pointer is under it (CSS pixels). */
const REACH = 9;
/** It is looked for along every so many-th point. */
const EVERY = 4;

export interface KnotHover extends Point {
  knot: ModularKnot;
}

/**
 * Periodic trajectories of the billiard as knots about a golden trefoil, on the 3-sphere of the
 * lattices, laid out in a ball. A new knot is tied by its bead, which then runs along it in the time
 * of the billiard.
 */
export class CosmologiesRenderer {
  private readonly view: SphereView;
  private readonly studio = new Studio();
  private readonly shared: Record<string, IUniform> = {
    ...this.studio.uniforms,
    uTurn: { value: new Matrix4() },
    uEye: { value: BallCamera.DISTANCE },
    uTime: { value: 0 },
    uBead: { value: new Vector4() },
  };
  private readonly gold = new Tube(this.shared, GOLD);
  private readonly threads = new Tube(this.shared, THREAD);
  private own = new Tube(this.shared, KNOT);
  /** The knot shown before, while it is undone. */
  private last = new Tube(this.shared, KNOT);
  private readonly bead = new Mesh(new SphereGeometry(1, 40, 28), this.material(tubeFragment));
  private readonly beadCaster = new Mesh(this.bead.geometry, this.material(shadowFragment));
  private readonly scene = new Scene();
  /** What casts shadows: the tubes, and the bead that runs along them. */
  private readonly casters = new Scene();
  private readonly beadCasters = new Scene();
  private readonly quiet = lessMotion();
  private compiled = false;
  private knot: ModularKnot | null = null;
  private others: ModularKnot[] = [];
  /** How many of the others are to be shown, and are. */
  private count = { asked: 0, now: 0 };
  /** How far the knot is tied, and how much of the last one there was, from 0 to 1. */
  private tied = 1;
  private had = 0;
  private running = false;
  private speed = 1;
  /** The knot under the pointer. */
  private picked: ModularKnot | null = null;
  /** The knot that gave way to another at the last click. */
  private replaced: ModularKnot | null = null;

  constructor(
    host: HTMLElement,
    private readonly on: {
      hover(hover: KnotHover | null): void;
      /** Another knot was chosen, by a click on it. */
      choose(eras: number[]): void;
      /** The time on the knot, with every frame. */
      time(time: number): void;
    },
  ) {
    this.view = new SphereView(host, {
      draw: (ms) => this.draw(ms),
      point: (at) => this.point(at),
      tap: (at) => {
        const found = this.pick(at);
        const another = found && found !== this.knot;
        this.replaced = another ? this.knot : null;
        if (another) this.on.choose(found.eras);
      },
      reset: () => {
        if (this.replaced) this.putBack(this.replaced);
        this.shared.uTime.value = 0;
      },
    });
    this.view.ball.setHome(VIEW);
    this.view.turning.setHome(HOME);
    if (this.view.stage.software) this.studio.spare();
    this.take(this.gold, [trefoil()]);
    const tubes = [this.gold, this.threads, this.own, this.last];
    this.scene.add(new Group().add(this.bead, ...tubes.map((t) => t.mesh)));
    this.casters.add(new Group().add(...tubes.map((t) => t.caster)));
    this.beadCasters.add(new Group().add(this.beadCaster));
    for (const m of [this.bead, this.beadCaster]) m.frustumCulled = false;
    void this.compile();
  }

  /** Tie a knot, while the last one is undone. */
  show(knot: ModularKnot): void {
    if (knot.eras.join() === this.knot?.eras.join()) return;
    this.view.leave();
    this.had = this.knot ? ease(this.tied) : 0;
    this.knot = knot;
    [this.own, this.last] = [this.last, this.own];
    this.take(this.own, [curveOf(knot)]);
    this.tied = this.quiet ? 1 : 0;
    this.shared.uTime.value = 0;
    this.view.stage.invalidate();
  }

  /** Take back what the first click of a double-click did. */
  private putBack(knot: ModularKnot): void {
    this.show(knot);
    this.tied = 1;
    this.on.choose(knot.eras);
  }

  /** The trajectories whose knots are drawn as threads, one of each two that are mirror images. */
  setOthers(knots: ModularKnot[], shown: number): void {
    const both = (k: ModularKnot) => (k.eras.length % 2 ? [k] : [k, mirrored(k)]);
    // Every algebra has the same list.
    if (this.others.length !== knots.flatMap(both).length) {
      this.others = knots.flatMap(both);
      this.take(this.threads, this.others.map(curveOf));
    }
    this.count.asked = knots.slice(0, shown).flatMap(both).length;
    this.view.stage.invalidate();
  }

  /** Let the bead run, at so many times the usual speed. */
  setRun(on: boolean, speed: number): void {
    [this.running, this.speed] = [on, speed];
    this.view.stage.invalidate();
  }

  dispose(): void {
    for (const t of [this.gold, this.threads, this.own, this.last]) t.dispose();
    this.bead.geometry.dispose();
    for (const m of [this.bead, this.beadCaster]) m.material.dispose();
    this.studio.dispose();
    this.view.dispose();
  }

  private async compile(): Promise<void> {
    const { renderer } = this.view.stage;
    await Promise.all([
      this.studio.compile(renderer, this.casters),
      this.studio.compile(renderer, this.beadCasters),
      renderer.compileAsync(this.scene, this.view.ball.camera),
    ]);
    this.compiled = true;
  }

  private take(tube: Tube, curves: Curve[]): void {
    tube.set(curves, this.view.stage.software);
  }

  /** All that the shadows of the tubes depend on. */
  private state(): string {
    const { ball, turning } = this.view;
    const { eras } = this.knot!;
    return [
      ball.view.toArray(),
      turning.matrix,
      eras,
      this.tied,
      this.had,
      this.count.now,
      this.picked?.eras,
    ].join(';');
  }

  private material(fragmentShader: string): ShaderMaterial {
    const uniforms = {
      ...this.shared,
      uTone: { value: Array.from({ length: TONES }, () => new Color('#e6e0d4')) },
      uTrail: { value: 0 },
      uMetal: { value: false },
    };
    return new ShaderMaterial({ vertexShader: beadVertex, fragmentShader, uniforms });
  }

  private draw(ms: number): boolean {
    if (!this.knot) return false;
    // Ask again until there is something to draw with.
    if (!this.compiled) return true;
    const u = this.shared;
    const tying = this.tie(ms);
    if (this.running && !tying)
      u.uTime.value = (u.uTime.value + (ms * SPEED * this.speed) / 1000) % periodOf(this.knot);
    const fading = this.fade(ms);
    this.on.time(u.uTime.value);
    const { ball, turning, stage } = this.view;
    u.uTurn.value.set(...turning.matrix.flat());
    const bead = apply(turning.matrix, this.pointAt(u.uTime.value));
    u.uBead.value.set(...(placeOf(bead) as [number, number, number]), BEAD * swell(bead));
    for (const scene of [this.scene, this.casters, this.beadCasters])
      scene.children[0].quaternion.copy(ball.view);
    this.studio.cast(stage.renderer, this.casters, this.beadCasters, this.state());
    stage.renderer.render(this.scene, ball.camera);
    return tying || fading || this.running;
  }

  /** Draw the knot out of its bead, and the last one back into its end; true until that is done. */
  private tie(ms: number): boolean {
    const before = this.tied;
    this.tied = Math.min(1, this.tied + ms / TIE_MS);
    const [now, then] = [this.own.lengths, this.last.lengths].map((l) => l[l.length - 1]);
    const share = ease(this.tied);
    const done = this.tied === 1;
    this.own.span(done ? null : [0, share * now]);
    this.last.span([share * then, this.had * then]);
    this.own.visible = true;
    this.last.visible = !done;
    if (before < 1) this.shared.uTime.value = done ? 0 : this.timeAt(share * now);
    return !done;
  }

  /** Let threads appear one after another, or go. */
  private fade(ms: number): boolean {
    const { asked, now } = this.count;
    const next = asked + (now - asked) * Math.exp(-ms / FADE_MS);
    this.count.now = this.quiet || Math.abs(next - asked) < 0.02 ? asked : next;
    this.threads.count(this.count.now);
    return this.count.now !== asked;
  }

  /** The time at which the knot has this length. */
  private timeAt(length: number): number {
    const [k, t] = locate(this.own.lengths, length);
    const { times } = this.knot!;
    return times[k] + t * (times[k + 1] - times[k]);
  }

  /** Where the bead is on the 3-sphere at a time. */
  private pointAt(time: number): Vec {
    const { times, points } = this.knot!;
    const [k, t] = locate(times, time);
    return unit([0, 1, 2, 3].map((j) => (1 - t) * points[4 * k + j] + t * points[4 * k + 4 + j]));
  }

  /** Name the knot under the pointer. */
  private point(at: Point | null): void {
    const found = at && this.pick(at);
    if (!found && !this.picked) return;
    this.picked = found;
    this.threads.pick(found ? this.others.indexOf(found) : -1);
    const { canvas, invalidate } = this.view.stage;
    canvas.style.cursor = found && found !== this.knot ? 'pointer' : '';
    this.on.hover(found && { knot: found, ...at! });
    invalidate();
  }

  /** The foremost knot at a place, or else the nearest beside it. */
  private pick(at: Point): ModularKnot | null {
    let [best, least]: [ModularKnot | null, number] = [null, Infinity];
    for (const knot of this.knot ? [this.knot, ...this.others.slice(0, this.count.asked)] : []) {
      const { away, depth } = this.nearest(knot, at);
      const rank = away < REACH / 2 ? depth : 100 + away;
      if (away < REACH && rank < least) [best, least] = [knot, rank];
    }
    return best;
  }

  /** How near a knot comes to a place of the screen, and how far from the camera it is there. */
  private nearest({ points, times }: ModularKnot, at: Point): { away: number; depth: number } {
    const { ball, turning } = this.view;
    let best = { away: Infinity, depth: 0 };
    let last: { x: number; y: number } | null = null;
    for (let i = 0; i < times.length; i += EVERY) {
      const q = apply(turning.matrix, Array.from(points.subarray(4 * i, 4 * i + 4)));
      const p = ball.project(placeOf(q));
      const away = last ? distance(at, last, p) : Infinity;
      if (away < best.away) best = { away, depth: p.depth };
      last = p;
    }
    return best;
  }
}

const curveOf = ({ points, times, length }: ModularKnot): Curve => ({
  points,
  times,
  colour: colourOf(length),
});

const periodOf = ({ times }: ModularKnot) => times[times.length - 1];

const ease = (t: number) => t * t * (3 - 2 * t);

/** The place of a number in an ascending list: so far, 0 to 1, from the entry k to the next. */
function locate(list: ArrayLike<number>, x: number): [k: number, t: number] {
  let k = 0;
  while (k < list.length - 2 && list[k + 1] < x) k++;
  return [k, (x - list[k]) / (list[k + 1] - list[k])];
}

/** From a point to the segment between two others. */
function distance(p: Point, a: Point, b: Point): number {
  const [x, y] = [b.x - a.x, b.y - a.y];
  const t = ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1);
  const s = Math.min(1, Math.max(0, t));
  return Math.hypot(p.x - a.x - s * x, p.y - a.y - s * y);
}
