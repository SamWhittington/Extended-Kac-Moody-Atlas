import {
  BufferAttribute,
  BufferGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
} from 'three';
import type { Geode } from '../../engine/api';
import { identity, mul, orthonormalise, type Mat, type Vec } from '../../math/forms';
import { DEPTH_RAMP, orbitColour } from '../../theme';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { rotationAbout } from '../marbles/moebius';
import type { Row16 } from '../matrix';
import { Stage } from '../stage';
import { Crystal, FIRST, type Found } from './crystal';
import { cellColours, stone } from './palette';
import { fragmentShader, vertexShader } from './shader';

/** The camera stands here on the z axis; the largest ball fits this slope of the picture. */
const EYE = 4.6;
const SLOPE = 0.25;
/** Magnification: least and most. */
const ZOOM = [0.5, 12];
/** A breath from the least ball to the largest and back takes this long (ms). */
const BREATH_MS = 16_000;
const LEAST = 0.14;
/** Turning another cut to the eye takes this long (ms). */
const TURN_MS = 700;
/** The crystal drifts by this much of the picture in a second, … */
const DRIFT = 0.035;
/** … this way, which is along no mirror, and takes up a change of direction slowly (ms). */
const DRIFT_WAY = [0.62, 0.35, 0.7];
const STEER_MS = 1600;

export interface GeodeLook {
  colour: 'cells' | 'chambers' | 'depth';
  cut: 'whole' | 'half' | 'corner';
  /** How far the cut goes, 0 to 1: at 1/2 it passes through the centre. */
  through: number;
  mirrors: boolean;
  bands: boolean;
}

/** What is under the pointer, and where that is on the screen. */
export interface GeodePick extends Found {
  x: number;
  y: number;
  width: number;
}

/** A solid ball of a 3-dimensional space filled with the chambers of a reflection group. */
export class GeodeRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      uCurvature: { value: 0 },
      uPlace: { value: new Matrix4() },
      uGram: { value: new Matrix4() },
      uMissing: { value: new Vector4() },
      uHeart: { value: new Vector4() },
      uParity: { value: 1 },
      uSoft: { value: 0.1 },
      uInradius: { value: 1 },
      uParts: { value: new Matrix4() },
      uShares: { value: new Vector4() },
      uColours: { value: new Matrix4() },
      uRamp: { value: DEPTH_RAMP.map(stone) },
      uByDepth: { value: 0 },
      uDepth: { value: 1 },
      uGrout: { value: 1 },
      uBands: { value: 1 },
      uApart: { value: new Matrix4() },
      uMirrors: { value: 1 },
      uFacet: { value: 0.1 },
      uTurn: { value: new Matrix3() },
      uRadius: { value: 1 },
      uDeep: { value: 1 },
      uCut: { value: 0 },
      uCutAt: { value: 0 },
      uCentre: { value: new Vector2() },
      uScale: { value: 1 },
      uDpr: { value: 1 },
    },
  });
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private data: Geode | null = null;
  private crystal: Crystal | null = null;
  private look: GeodeLook = {
    colour: 'cells',
    cut: 'corner',
    through: 0.5,
    mirrors: true,
    bands: true,
  };
  /** The ball's place in the space: a point and three directions, as columns. */
  private pose: Mat = identity(4);
  /** From the ball's axes to the view's. */
  private turn: Mat = HOME.corner;
  private turning: { from: Mat; to: Mat; part: number } | null = null;
  private zoom = 1;
  private shift: Point = { x: 0, y: 0 };
  /** The ball's radius as a share of the largest. */
  private share = FIRST;
  private breathing = false;
  private phase = 0;
  private drifting = false;
  private drift: Vec = [0, 0, 0];
  private pressed = false;
  /** Where the pointer rests, and what was last told of it. */
  private pointer: Point | null = null;
  private pointed = '';

  constructor(
    host: HTMLElement,
    private readonly on: {
      hover(pick: GeodePick | null): void;
      /** The ball has breathed to this share of the largest radius. */
      breathe(share: number): void;
    },
  ) {
    this.stage = new Stage(host, () => this.draw(), undefined, { adaptive: true });
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.scene.add(new Mesh(quad, this.material));
    const canvas = this.stage.canvas;
    this.gestures = new Gestures(canvas, {
      drag: (from, to) => this.roll(from, to),
      rotate: (from, to) => this.move(from, to),
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.lift);
    canvas.addEventListener('pointermove', this.hover);
    canvas.addEventListener('pointerleave', this.leave);
  }

  /** Show a group from its start. */
  show(data: Geode): void {
    this.data = data;
    this.crystal = new Crystal(data);
    const u = this.material.uniforms;
    const { crystal } = this;
    u.uCurvature.value = crystal.curvature;
    u.uGram.value.set(...(crystal.gram.flat() as Row16));
    u.uMissing.value.set(0, 0, 0, data.along ? 1e9 : 0);
    u.uInradius.value = crystal.inradius;
    u.uSoft.value = 0.4 * crystal.inradius;
    u.uDepth.value = crystal.depth;
    this.paint();
    this.reset();
    this.leave();
    this.stage.recalibrate();
  }

  setLook(look: GeodeLook): void {
    // Another cut is turned to the eye.
    if (look.cut !== this.look.cut) this.turning = { from: this.turn, to: HOME[look.cut], part: 0 };
    this.look = look;
    this.paint();
    this.stage.invalidate();
  }

  /** The radius of the ball as a share of the largest, 0 to 1. */
  setRadius(share: number): void {
    this.share = share;
    this.stage.invalidate();
  }

  setBreathing(on: boolean): void {
    if (on === this.breathing) return;
    this.breathing = on;
    // Begin with the present radius, on the way out.
    const s = Math.min(1, Math.max(0, (this.share - LEAST) / (1 - LEAST)));
    this.phase = Math.acos(1 - 2 * s);
    this.stage.invalidate();
  }

  setDrifting(on: boolean): void {
    this.drifting = on;
    this.drift = [0, 0, 0];
    this.stage.invalidate();
  }

  reset = (): void => {
    if (this.crystal) this.pose = this.crystal.home;
    this.turn = HOME[this.look.cut];
    this.turning = null;
    this.zoom = 1;
    this.shift = { x: 0, y: 0 };
    this.gestures.stop();
    this.stage.invalidate();
  };

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.lift);
    canvas.removeEventListener('pointermove', this.hover);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.material.dispose();
    this.stage.dispose();
  }

  /** Centre of the picture and pixels per unit of slope, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    const scale = (Math.min(free, height) / 2 / SLOPE) * this.zoom;
    return { cx: free / 2 + this.shift.x, cy: height / 2 + this.shift.y, scale };
  }

  /** The colours and shares of the parts of the chamber that the look asks for. */
  private paint(): void {
    const { data, crystal, look } = this;
    if (!data || !crystal) return;
    const u = this.material.uniforms;
    const byCell = look.colour === 'cells';
    u.uByDepth.value = look.colour === 'depth' ? 1 : 0;
    u.uGrout.value = byCell ? 1 : 0;
    u.uBands.value = byCell && look.bands ? crystal.layers : 0;
    u.uApart.value.set(...(crystal.apart.flat() as Row16));
    u.uMirrors.value = look.mirrors ? 1 : 0;
    u.uFacet.value = byCell ? (look.mirrors ? 0.1 : 0) : look.colour === 'chambers' ? 0.34 : 0.06;
    u.uParts.value.set(...((byCell ? crystal.byCell : crystal.byWall).flat() as Row16));
    const shares = byCell ? data.cellShares : data.wallShares;
    u.uShares.value.fromArray([...shares, 0].slice(0, 4));
    const colours = byCell ? cellColours(data.vertices) : data.orbits.map(orbitColour);
    u.uColours.value.fromArray(
      [0, 1, 2, 3].flatMap((k) => [...stone(colours[k] ?? '#000000').toArray(), 0]),
    );
    u.uCut.value = { whole: 0, half: 1, corner: 2 }[look.cut];
  }

  private draw(): boolean {
    const { crystal } = this;
    if (!crystal) return false;
    const ms = this.clock.tick();
    let moving = this.gestures.step();
    if (this.turning) {
      moving = true;
      this.advanceTurn(ms);
    }
    if (this.breathing) {
      moving = true;
      this.phase += (2 * Math.PI * ms) / BREATH_MS;
      this.share = LEAST + ((1 - LEAST) * (1 - Math.cos(this.phase))) / 2;
      this.on.breathe(this.share);
    }
    if (this.drifting && !this.pressed) {
      moving = true;
      this.steer(ms);
      this.carry(this.drift.map((x) => (x * DRIFT * ms) / 1000));
    }
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    u.uDpr.value = dpr;
    const place = mul(crystal.walls, this.pose);
    u.uPlace.value.set(...(place.flat() as Row16));
    u.uHeart.value.fromArray(place.map((row) => row[0]));
    u.uParity.value = crystal.parity(this.pose);
    u.uTurn.value.set(...(this.turn.flat() as Row9));
    const { radius, deep } = crystal.ball(this.share);
    u.uRadius.value = radius;
    u.uDeep.value = deep;
    u.uCutAt.value = this.cutAt(radius);
    this.stage.renderer.render(this.scene, this.camera);
    if (moving) this.point();
    return this.clock.goesOn(moving);
  }

  private advanceTurn(ms: number): void {
    const t = this.turning!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    t.part = still ? 1 : Math.min(1, t.part + ms / TURN_MS);
    this.turn = partWay(t.from, t.to, t.part * t.part * (3 - 2 * t.part));
    if (t.part === 1) this.turning = null;
  }

  /** Where the planes of the cut lie: at first just outside the ball, then through its centre. */
  private cutAt(radius: number): number {
    const reach = this.look.cut === 'corner' ? 1 / Math.sqrt(3) : 0.96;
    return radius * reach * (1 - 2 * this.look.through);
  }

  /** Turn the ball with the cut: a point on its near side follows the pointer. */
  private roll(from: Point, to: Point): void {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const size = Math.hypot(dx, dy);
    if (!size) return;
    this.turning = null;
    const angle = (size / this.frame().scale) * (EYE - 1);
    this.turn = mul(rotationAbout([dy / size, dx / size, 0], angle), this.turn);
    this.turn = orthonormalise(this.turn, [1, 1, 1]);
  }

  /** Move the crystal through the ball, which stays where it is, with the pointer. */
  private move(from: Point, to: Point): void {
    const k = EYE / this.frame().scale;
    const way = [(to.x - from.x) * k, (from.y - to.y) * k, 0];
    this.carry([0, 1, 2].map((a) => this.turn.reduce((s, row, i) => s + row[a] * way[i], 0)));
    this.leave();
  }

  /** Straight on, unless that leads out of the crystal into the parts of the space without end. */
  private steer(ms: number): void {
    const { away, back } = this.crystal!.astray(this.pose);
    const way = DRIFT_WAY.map((x, i) => (1 - away) * x + 1.6 * away * back[i]);
    const keep = Math.exp(-ms / STEER_MS);
    this.drift = this.drift.map((x, i) => keep * x + (1 - keep) * way[i]);
  }

  /** Move the crystal by a small step of the picture, in the axes of the ball. */
  private carry(step: Vec): void {
    const { crystal } = this;
    if (!crystal) return;
    const { deep } = crystal.ball(this.share);
    this.pose = crystal.fold(mul(this.pose, crystal.shift(step.map((x) => -2 * deep * x))));
  }

  private zoomAt(at: Point, factor: number): void {
    const { cx, cy } = this.frame();
    const zoom = Math.min(ZOOM[1], Math.max(ZOOM[0], this.zoom * factor));
    const f = zoom / this.zoom;
    this.shift = {
      x: this.shift.x + (at.x - cx) * (1 - f),
      y: this.shift.y + (at.y - cy) * (1 - f),
    };
    // On the way out the ball comes back to the middle.
    const keep = zoom <= 1 ? 0 : f < 1 ? Math.min(1, (zoom - 1) / (this.zoom - 1)) : 1;
    this.shift = { x: this.shift.x * keep, y: this.shift.y * keep };
    this.zoom = zoom;
    this.stage.invalidate();
  }

  /** The point of the stone at a point of the screen, in the ball's axes; null beside it. */
  private pointAt({ x, y }: Point): Vec | null {
    const { cx, cy, scale } = this.frame();
    const { radius } = this.crystal!.ball(this.share);
    const back = (v: Vec) =>
      [0, 1, 2].map((a) => this.turn.reduce((s, row, i) => s + row[a] * v[i], 0));
    const d = back([(x - cx) / scale, (cy - y) / scale, -1]);
    const o = back([0, 0, EYE]);
    const dd = d.reduce((s, c) => s + c * c, 0);
    const b = d.reduce((s, c, i) => s + c * o[i], 0) / dd;
    const disc = b * b - (EYE * EYE - radius * radius) / dd;
    if (disc < 0) return null;
    const on = (t: number) => o.map((c, i) => c + t * d[i]);
    const first = on(-b - Math.sqrt(disc));
    const level = this.cutAt(radius);
    const planes = { whole: [], half: [1], corner: [0, 1, 2] }[this.look.cut];
    if (!planes.length || planes.some((a) => first[a] <= level)) return first;
    const ways = planes.filter((a) => d[a] < 0).map((a) => (level - o[a]) / d[a]);
    const p = on(Math.min(...ways));
    return Math.hypot(...p) < radius ? p : null;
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

  /** Tell what is under the pointer, which may have moved there by itself. */
  private point(): void {
    const { crystal, pointer: at } = this;
    if (!crystal || !at) return;
    const p = this.pointAt(at);
    const { deep } = crystal.ball(this.share);
    const found =
      p &&
      crystal.find(
        this.pose,
        p.map((x) => x * deep),
      );
    const pointed = found ? [at.x, at.y, found.cell, ...found.word].join() : '';
    if (pointed === this.pointed) return;
    this.pointed = pointed;
    this.on.hover(found && { ...found, ...at, width: this.stage.width });
  }

  private leave = (): void => {
    this.pointer = null;
    this.pointed = '';
    this.on.hover(null);
  };
}

/** The turn that shows the ball's axis `up` rising by this angle towards the eye. */
const seen = (round: number, rise: number): Mat =>
  mul(rotationAbout([1, 0, 0], rise), rotationAbout([0, 1, 0], round));

/** The rotation this part of the way from one to another, about one axis. */
function partWay(from: Mat, to: Mat, part: number): Mat {
  const back = from.map((_, i) => from.map((row) => row[i]));
  const m = mul(to, back);
  const angle = Math.acos(Math.max(-1, Math.min(1, (m[0][0] + m[1][1] + m[2][2] - 1) / 2)));
  const axis = [m[2][1] - m[1][2], m[0][2] - m[2][0], m[1][0] - m[0][1]];
  const size = Math.hypot(...axis);
  if (part === 1 || size < 1e-6) return to;
  const by = rotationAbout(
    axis.map((x) => x / size),
    part * angle,
  );
  return mul(by, from);
}

/** The view at the start: a face of the cut, or the corner cut out, looks at the eye and the light. */
const HOME: Record<GeodeLook['cut'], Mat> = {
  whole: seen(-0.72, 0.5),
  corner: seen(-0.72, 0.5),
  half: mul(rotationAbout([0, 0, 1], 0.3), seen(-0.72, 0.8)),
};

type Row9 = Parameters<Matrix3['set']>;
