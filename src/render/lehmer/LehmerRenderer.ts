import {
  ConstantAlphaFactor,
  CustomBlending,
  HalfFloatType,
  LinearMipmapNearestFilter,
  Matrix3,
  NearestFilter,
  OneMinusConstantAlphaFactor,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { Blowup } from '../../engine/api';
import type { Mat, Vec } from '../../math/forms';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { Pass } from '../Pass';
import { Stage } from '../stage';
import { Globe } from './globe';
import { Names } from './names';
import { developShader, lightShader, measureShader, PLANES, POINTS } from './shader';

/** Steps that discs are followed where the map has no period; else half of the period. */
const STEPS = 34;
/** The picture at rest is the mean of so many, each a part of a pixel aside. */
const SAMPLES = 24;
/** The patch of ink: its radius on the globe. */
const PATCH = 0.15;
/** How much of the light is left while there is ink, and the time constant of change (ms). */
const DIM = 0.4;
const CHANGE_MS = 170;
/** The side of the picture that measures the light. */
const MEASURE = 128;
/** The pointer is at a star within so many CSS pixels. */
const REACH = 14;

/** Ink dropped at a point of a plane, and how many steps of the map it has made; backwards below 0. */
export interface Ink {
  spot: Vec | null;
  plane: number;
  steps: number;
}

/** The star under the pointer, and where that is on the screen. */
export interface StarPick extends Point {
  index: number;
}

interface Handlers {
  hover(pick: StarPick | null): void;
  /** A click on a point of the globe. */
  drop(spot: Vec): void;
  /** That click was the first of a double-click. */
  undo(): void;
}

/** The projective plane as a globe, lit where a map draws small discs out into threads. */
export class LehmerRenderer {
  private readonly stage: Stage;
  private readonly globe: Globe;
  private readonly names: Names;
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private readonly shared = {
    uPlanes: { value: 1 },
    uSteps: { value: STEPS },
    uAhead: { value: Array.from({ length: PLANES }, () => new Vector4()) },
    uBack: { value: Array.from({ length: PLANES }, () => new Vector4()) },
    uInk: { value: new Vector4() },
  };
  private readonly mean = new WebGLRenderTarget(MEASURE, MEASURE, {
    count: 2,
    type: HalfFloatType,
    minFilter: LinearMipmapNearestFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  private readonly light = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });
  private readonly measure = new Pass(measureShader, {
    ...this.shared,
    uSide: { value: MEASURE },
  });
  private readonly draws = new Pass(lightShader, {
    ...this.shared,
    uMean: { value: this.mean.textures[0] },
    uSquare: { value: this.mean.textures[1] },
    uTurn: { value: new Matrix3() },
    uGlobe: { value: new Vector3() },
    uUnit: { value: 1 },
    uJitter: { value: new Vector2() },
    uPlane: { value: [0, 0] },
    uStep: { value: 0 },
    uPart: { value: 0 },
    uDim: { value: 1 },
    uPoints: { value: 0 },
    uPoint: { value: Array.from({ length: 2 * POINTS }, () => new Vector3()) },
    uCubic: { value: [new Matrix3(), new Matrix3()] },
    uCurve: { value: false },
  });
  private readonly develop = new Pass(developShader, { uLight: { value: this.light.texture } });
  private map: Blowup | null = null;
  private ink: Ink = { spot: null, plane: 0, steps: 0 };
  /** The step shown, on its way to that of the ink. */
  private step = 0;
  /** How much of the picture of the map before still shows. */
  private old = 0;
  private samples = 0;
  /** Whether the last click fell on the globe. */
  private dropped = false;
  private named: string[] = [];

  constructor(
    host: HTMLElement,
    private readonly on: Handlers,
  ) {
    this.stage = new Stage(host, () => this.draw(), undefined, {
      adaptive: true,
      refine: () => this.sample(),
    });
    this.stage.renderer.autoClear = false;
    this.globe = new Globe(this.stage);
    this.names = new Names(host);
    Object.assign(this.draws.material, {
      blending: CustomBlending,
      blendSrc: ConstantAlphaFactor,
      blendDst: OneMinusConstantAlphaFactor,
    });
    const { canvas } = this.stage;
    this.gestures = new Gestures(canvas, {
      drag: (from, to) => this.globe.drag(from, to),
      rotate: (from, to) => this.globe.roll(from, to),
      zoom: (at, factor) => {
        this.globe.zoomAt(at, factor);
        this.stage.invalidate();
      },
      tap: (at) => {
        const spot = this.globe.pointAt(at);
        this.dropped = spot !== null;
        if (spot) on.drop(spot);
      },
      reset: () => {
        this.globe.reset();
        this.gestures.stop();
        if (this.dropped) on.undo();
        this.stage.invalidate();
      },
      changed: this.stage.invalidate,
    });
    canvas.addEventListener('pointermove', this.hover);
    canvas.addEventListener('pointerleave', this.leave);
  }

  show(map: Blowup): void {
    this.map = map;
    const { shared } = this;
    shared.uPlanes.value = map.planes.length;
    shared.uSteps.value = map.order ? Math.max(4, map.order >> 1) : STEPS;
    map.planes.forEach(({ a, b, c, d }, k) => {
      shared.uAhead.value[k].set(a, b, c, d);
      shared.uBack.value[(k + 1) % map.planes.length].set(a, b, 1 / c, 1 / d);
    });
    this.measure.render(this.stage.renderer, this.mean);
    this.step = this.ink.steps;
    this.old = 1;
    this.stage.recalibrate();
  }

  /** Ink dropped anew is shown at once; the steps of a drop that is there are seen to be made. */
  setInk(ink: Ink): void {
    const same = ink.spot === this.ink.spot && ink.plane === this.ink.plane;
    const order = this.map?.order;
    this.ink = ink;
    if (!same) this.step = ink.steps;
    // Whole periods change nothing: go on the shorter way round.
    else if (order) this.step += order * Math.round((ink.steps - this.step) / order);
    this.stage.invalidate();
  }

  /** The names of the points, or none; and whether to draw the cubic through them. */
  setLook(named: string[], cubic: boolean): void {
    this.named = named;
    this.draws.material.uniforms.uCurve.value = cubic;
    this.stage.invalidate();
  }

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointermove', this.hover);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    for (const part of [this.names, this.mean, this.light, this.measure, this.draws, this.develop])
      part.dispose();
    this.stage.dispose();
  }

  private draw(): boolean {
    if (!this.map) return false;
    const ms = this.clock.tick();
    const { old } = this;
    const moving = [this.gestures.step(), this.globe.glide(ms), this.advance(ms)].includes(true);
    this.place();
    this.samples = 0;
    this.sample(old ? 1 - this.old / old : 1);
    return this.clock.goesOn(moving);
  }

  /** Go on with what changes by itself; true while something does. */
  private advance(ms: number): boolean {
    const { uDim } = this.draws.material.uniforms;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nearer = (from: number, to: number) =>
      still || Math.abs(to - from) < 0.004 ? to : to + (from - to) * Math.exp(-ms / CHANGE_MS);
    const dim = this.ink.spot ? DIM : 1;
    this.old = nearer(this.old, 0);
    this.step = nearer(this.step, this.ink.steps);
    uDim.value = nearer(uDim.value, dim);
    return this.old > 0 || this.step !== this.ink.steps || uDim.value !== dim;
  }

  /** Hand the state of the picture to the graphics card. */
  private place(): void {
    const { stage, globe, ink } = this;
    const u = this.draws.material.uniforms;
    const dpr = stage.pixelRatio;
    const { cx, cy, radius } = globe.frame;
    const size = stage.renderer.getDrawingBufferSize(new Vector2());
    this.light.setSize(size.x, size.y);
    u.uGlobe.value.set(cx * dpr, size.y - cy * dpr, radius * dpr);
    // Stars and lines are finer on a small globe.
    u.uUnit.value = dpr * Math.min(1, 0.5 + radius / 700);
    u.uTurn.value.set(...entries(globe.turn));
    u.uStep.value = Math.floor(this.step);
    u.uPart.value = this.step - u.uStep.value;
    u.uInk.value.set(
      ...((ink.spot ?? [0, 0, 1]) as [number, number, number]),
      ink.spot ? PATCH : 0,
    );
    [0, 1].forEach((next) => {
      const k = this.planeAt(u.uStep.value + next);
      const { points, cubic } = this.map!.planes[k];
      u.uPlane.value[next] = k;
      if (cubic) u.uCubic.value[next].set(...entries(cubic));
      points.forEach((p, i) => u.uPoint.value[next * POINTS + i].fromArray(p));
      u.uPoints.value = points.length;
    });
    this.names.write(this.stars, this.named, globe);
  }

  /** Mix a sample into the picture, by default into the mean of all; false once there are enough. */
  private sample(share = 1 / (this.samples + 1)): boolean {
    const { renderer } = this.stage;
    const { material } = this.draws;
    // Points that fill the pixel evenly, however many there are, the first in its middle.
    const aside = (step: number) => ((this.samples * step + 0.5) % 1) - 0.5;
    material.uniforms.uJitter.value.set(aside(0.7548776662), aside(0.569840291));
    material.blendAlpha = share;
    this.draws.render(renderer, this.light);
    this.develop.render(renderer, null);
    return ++this.samples < SAMPLES;
  }

  /** The number of the plane that the ink is in after so many steps. */
  private planeAt(step: number): number {
    const n = this.map!.planes.length;
    return (((this.ink.plane + step) % n) + n) % n;
  }

  private get stars(): Vec[] {
    return this.map!.planes[this.planeAt(Math.round(this.step))].points;
  }

  private hover = (e: PointerEvent): void => {
    if (!this.map || e.buttons || e.pointerType === 'touch') return this.leave();
    const at = { x: e.offsetX, y: e.offsetY };
    const far = this.stars.map((p) => {
      const star = this.globe.project(p);
      return Math.hypot(star.x - at.x, star.y - at.y);
    });
    const index = far.indexOf(Math.min(...far));
    this.on.hover(far[index] < REACH ? { index, ...at } : null);
  };

  private leave = (): void => this.on.hover(null);
}

const entries = (m: Mat) => m.flat() as Parameters<Matrix3['set']>;
