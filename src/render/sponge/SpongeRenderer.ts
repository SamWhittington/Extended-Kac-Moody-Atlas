import {
  Color,
  Matrix3,
  Mesh,
  NoBlending,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { Sponge, SpongeField } from '../../engine/api';
import { apply, identity, mul, type Mat, type Vec } from '../../math/forms';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { rotationAbout } from '../marbles/moebius';
import { Stage } from '../stage';
import { FieldTexture, screenTriangle } from './FieldTexture';
import { screenVertex, spongeFragment } from './shaders';
import { levelAt, trace } from './trace';

/** The camera stands here on the z axis, and the ball fills this slope of the picture. */
const EYE = 4.6;
const SLOPE = 0.255;
/** Towards the light: up, to the left and from the front, whichever way the ball is turned. */
const LIGHT: Vec = [-0.45, 0.62, 0.64];
/** The radius of the ball at scale 1, for a lattice of periods whose cells have volume 1. */
const RADIUS = 2.05;
/** Texels along a cell of the periods. */
const SIDE = 64;
/** From the rim of a cut to its middle, and from the centre of the ball to its outside. */
const PALETTES = {
  character: ['#2a1b6b', '#3b57d8', '#22b0c4', '#f2c14e', '#f0683f', '#fbe9c6'],
  theta: ['#0f2350', '#2f5fd0', '#7a49c0', '#d8497f', '#f7a072', '#f4efe2'],
};
/** The first look at the ball. */
const START = mul(rotationAbout([1, 0, 0], 0.42), rotationAbout([0, 1, 0], 0.62));
/** How often the flood rises and falls (ms), and how far (per cent). */
const FLOOD_MS = 16_000;
const [EBB, FLOW] = [6, 94];
/** The drift: cells a second, and turns (radians a second). */
const DRIFT = 0.045;
const TURN = 0.07;
const ZOOM = [0.5, 12];
/** While the picture moves, what is under the pointer is told so often (ms). */
const TELL_MS = 90;

/** The point of the sponge under the pointer. */
export interface SpongeHover {
  /** Its place in the space of the field, and whether it lies on the skin or on a wall. */
  at: Vec;
  skin: boolean;
  /** The pointer, in CSS pixels, and the width of the picture. */
  x: number;
  y: number;
  width: number;
}

export interface SpongeLook {
  /** Per cent of the torus that is solid. */
  fill: number;
  /** The radius of the ball, 1 being as set for the sponge. */
  scale: number;
  /** Colour the surfaces by the second function rather than by the distance from the centre. */
  second: boolean;
  rings: boolean;
}

/** The sponge {f ≥ c} of a periodic function f, inside a ball. */
export class SpongeRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly field = new FieldTexture(SIDE);
  private readonly second = new FieldTexture(SIDE);
  private readonly material = new ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: spongeFragment,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
    uniforms: {
      uField: { value: this.field.texture },
      uSide: { value: SIDE },
      uCell: { value: new Matrix3() },
      uOrigin: { value: new Vector3() },
      uAcross: { value: new Matrix3() },
      uAcrossScale: { value: 1 },
      uLevel: { value: 0 },
      uTop: { value: 1 },
      uBend: { value: 1 },
      uRings: { value: new Vector3(1, 0, 1) },
      uReach: { value: 0.1 },
      uEye: { value: EYE },
      uCentre: { value: new Vector2() },
      uScale: { value: 1 },
      uPalette: { value: PALETTES.character.map((c) => new Color(c)) },
      uLight: { value: new Vector3(...LIGHT).normalize() },
      uSecond: { value: this.second.texture },
      uSecondCell: { value: new Matrix3() },
      uSecondOrigin: { value: new Vector3() },
      uSecondRange: { value: new Vector2(0, 1) },
    },
  });
  private readonly gestures: Gestures;
  private data: Sponge | null = null;
  private look: SpongeLook = { fill: 50, scale: 1, second: false, rings: true };
  private rotation: Mat = START;
  /** The point of the space of the field that lies at the centre of the ball. */
  private centre: Vec = [0, 0, 0];
  private zoom = 1;
  private flooding = false;
  private flood = 0;
  private drifting = false;
  private filled = false;
  /** What the second function is divided by in its texture. */
  private secondSize = 1;
  private readonly clock = new FrameClock();
  private pointer: Point | null = null;
  private told = 0;

  constructor(
    host: HTMLElement,
    private readonly on: {
      /** The flood has come to this level (per cent). */
      flood(fill: number): void;
      hover(hover: SpongeHover | null): void;
    },
  ) {
    this.stage = new Stage(host, () => this.draw(), undefined, { adaptive: true });
    this.scene.add(new Mesh(screenTriangle(), this.material));
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.drag(from, to),
      rotate: (from, to) => this.move(from, to),
      zoom: (_, factor) => {
        this.zoom = Math.min(Math.max(this.zoom * factor, ZOOM[0]), ZOOM[1]);
        this.stage.invalidate();
      },
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    this.stage.canvas.addEventListener('pointermove', this.point);
    this.stage.canvas.addEventListener('pointerdown', this.leave);
    this.stage.canvas.addEventListener('pointerleave', this.leave);
  }

  show(data: Sponge): void {
    this.data = data;
    this.filled = false;
    this.material.uniforms.uPalette.value = PALETTES[data.kind].map((c) => new Color(c));
    this.stage.invalidate();
  }

  setLook(look: SpongeLook): void {
    this.look = look;
    const on = 'SECOND' in this.material.defines;
    if (on !== look.second) {
      this.material.defines = look.second ? { SECOND: 1 } : {};
      this.material.needsUpdate = true;
    }
    this.stage.invalidate();
  }

  setFlood(on: boolean): void {
    if (on && !this.flooding)
      // It sets out from the level where the slider stands.
      this.flood = Math.acos(
        Math.max(-1, Math.min(1, 1 - (2 * (this.look.fill - EBB)) / (FLOW - EBB))),
      );
    this.flooding = on;
    this.stage.invalidate();
  }

  setDrift(on: boolean): void {
    this.drifting = on;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.rotation = START;
    this.centre = [0, 0, 0];
    this.zoom = 1;
    this.gestures.stop();
    this.stage.invalidate();
  };

  dispose(): void {
    this.stage.canvas.removeEventListener('pointermove', this.point);
    this.stage.canvas.removeEventListener('pointerdown', this.leave);
    this.stage.canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.field.dispose();
    this.second.dispose();
    this.material.dispose();
    (this.scene.children[0] as Mesh).geometry.dispose();
    this.stage.dispose();
  }

  /** Centre of the free area and pixels per unit of slope, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    return {
      cx: free / 2,
      cy: height / 2,
      scale: (this.zoom * Math.min(free, height)) / 2 / SLOPE,
    };
  }

  /** The radius of the ball in the space of the field. */
  private get radius(): number {
    return RADIUS * this.look.scale * (this.data?.spacing ?? 1);
  }

  private drag(from: Point, to: Point): void {
    const { scale } = this.frame();
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const size = Math.hypot(dx, dy);
    if (!size) return;
    // A point on the near side of the ball follows the pointer.
    const by = rotationAbout([dy / size, dx / size, 0], (size / scale) * (EYE - 1));
    this.rotation = mul(by, this.rotation);
  }

  /** Move the sponge through the ball. */
  private move(from: Point, to: Point): void {
    const k = (this.radius * EYE) / this.frame().scale;
    const by = apply(transposed(this.rotation), [k * (to.x - from.x), -k * (to.y - from.y), 0]);
    this.centre = this.centre.map((x, i) => x - by[i]);
  }

  private draw(): boolean {
    const data = this.data;
    if (!data) return false;
    const ms = this.clock.tick();
    const gliding = this.gestures.step();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flooding = this.flooding && !still;
    const drifting = this.drifting && !still;
    if (flooding) {
      this.flood += (2 * Math.PI * ms) / FLOOD_MS;
      this.look = { ...this.look, fill: (EBB + FLOW - (FLOW - EBB) * Math.cos(this.flood)) / 2 };
      this.on.flood(this.look.fill);
    }
    if (drifting) {
      const way = (DRIFT * data.spacing * ms) / 1000;
      this.centre = this.centre.map((x, i) => x + way * [0.62, 0.35, 0.7][i]);
      this.rotation = mul(rotationAbout([0, 1, 0], (TURN * ms) / 1000), this.rotation);
    }
    this.setUniforms(data);
    this.stage.renderer.render(this.scene, this.camera);
    if (this.pointer && performance.now() - this.told > TELL_MS) this.tell(this.pointer);
    return this.clock.goesOn(gliding || flooding || drifting);
  }

  private point = (e: PointerEvent): void => {
    if (e.buttons) return this.leave();
    const rect = this.stage.canvas.getBoundingClientRect();
    this.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    this.tell(this.pointer);
  };

  private leave = (): void => {
    this.pointer = null;
    this.on.hover(null);
  };

  /** Follow the ray through the pointer, as the picture does. */
  private tell({ x, y }: Point): void {
    this.told = performance.now();
    if (!this.data) return;
    const { cx, cy, scale } = this.frame();
    const ray = [(x - cx) / scale, (cy - y) / scale, -1];
    const size = Math.hypot(...ray);
    const back = transposed(this.rotation);
    const R = this.radius;
    const eye = apply(back, [0, 0, EYE]).map((v, i) => this.centre[i] + R * v);
    const d = apply(
      back,
      ray.map((v) => v / size),
    );
    const hit = trace(this.data, this.look.fill, { centre: this.centre, radius: R }, eye, d);
    this.on.hover(hit && { at: hit.x, skin: hit.skin, x, y, width: this.stage.width });
  }

  private setUniforms(data: Sponge): void {
    const { look, stage } = this;
    const u = this.material.uniforms;
    const middle = (data.greatest + data.least) / 2;
    const half = (data.greatest - data.least) / 2;
    if (!this.filled) {
      this.field.fill(stage.renderer, data.field, middle, half);
      const { field } = data.second;
      const size = field.terms.reduce((s, c, i) => (i % 4 === 3 ? s + c : s), 0);
      this.second.fill(stage.renderer, field, 0, size);
      this.secondSize = size;
      this.filled = true;
    }
    const j = Math.floor(look.fill);
    const level = levelAt(data, look.fill);
    const R = this.radius;
    const back = transposed(this.rotation);
    const cell = cellOf(data.field);
    u.uCell.value.set(...flat(mul(cell, scaled(back, R))));
    u.uOrigin.value.set(...(apply(cell, this.centre).map(mod1) as Three));
    u.uAcross.value.set(...flat(scaled(back, R)));
    u.uAcrossScale.value = R;
    u.uLevel.value = (level - middle) / half;
    u.uBend.value = (Math.max(data.bends[j], 1e-6 * half) * R * R) / half;
    const ring = roundStep((data.greatest - level) / 13);
    u.uRings.value.set(ring / half, -middle / half, look.rings ? 0.55 : 0);
    u.uReach.value = (0.42 * data.spacing) / R;
    const second = cellOf(data.second.field);
    u.uSecondCell.value.set(...flat(mul(second, scaled(back, R))));
    u.uSecondOrigin.value.set(...(apply(second, this.centre).map(mod1) as Three));
    const [low, high] = [data.second.low[j], data.second.high[j]];
    u.uSecondRange.value.set(low, Math.max(high - low, 1e-6)).divideScalar(this.secondSize);
    const dpr = stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
  }
}

type Three = [number, number, number];
type Nine = [number, number, number, number, number, number, number, number, number];

const mod1 = (x: number) => x - Math.floor(x);
const flat = (m: Mat) => m.flat() as Nine;
const scaled = (m: Mat, k: number): Mat => m.map((row) => row.map((x) => k * x));
const transposed = (m: Mat): Mat => identity(3).map((_, i) => m.map((row) => row[i]));

/** From the space of the field to its cell: u_j = (a_j, x)/2π. */
const cellOf = ({ axes }: SpongeField): Mat =>
  [0, 1, 2].map((j) => axes.slice(3 * j, 3 * j + 3).map((x) => x / (2 * Math.PI)));

/** The least number 1, 2 or 5 times a power of ten that is not below x. */
export function roundStep(x: number): number {
  const ten = 10 ** Math.floor(Math.log10(x));
  return [1, 2, 5, 10].map((k) => k * ten).find((s) => s >= x * (1 - 1e-9)) ?? 10 * ten;
}
