import {
  BufferAttribute,
  BufferGeometry,
  Euler,
  Matrix3,
  Matrix4,
  Mesh,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';
import type { Films } from '../../engine/api';
import type { Vec } from '../../math/forms';
import { ORBIT_COLOURS } from '../../theme';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { BallCamera } from '../sphere3/BallCamera';
import { Inertia } from '../sphere3/Inertia';
import { Stage } from '../stage';
import { Place } from './motion';
import { newtonTexture, swirlTexture } from './newton';
import { fragmentShader, vertexShader } from './shader';
import { cellsBeside, products, trace, wallsAt, type Met, type Spot } from './trace';

const FAR = 1e9;
const KAPPA = { hyperbolic: 1, spherical: -1, euclidean: 0 };
/** The size of the swirls, in the units of the distances to the walls. */
const GRAIN = { spherical: 0.55, euclidean: 0.12, hyperbolic: 0.3 };
/** Films fade between these distances: in shares of what is shown, or in hyperbolic space so far. */
const FOAM_REACH = [1.5, 2.8];
const MIRROR_REACH = [0.75, 1.3];
const FLAT_REACH = [0.7, 1.04];
/** In a flat foam, of the centres of the cells that are shown. */
const CELL_REACH: Record<number, number[]> = { 2: [0.7, 0.9], 3: [0.74, 0.92], 4: [0.61, 0.8] };
const HYPERBOLIC_REACH = [1.4, 3.4];
const HYPERBOLIC_MIRRORS = [0.4, 1.6];
/** The height of flat columns, and the radius of parallel films, in shares of what is shown. */
const SLAB: Record<number, number> = { 2: 0.62, 3: 0.17 };
/** The ball as it is turned at first: from the side, off the corner, or for columns from above. */
const SIDE = new Quaternion().setFromEuler(new Euler(0.42, -0.5, 0.12));
const CORNER = new Quaternion().setFromEuler(new Euler(0.46, -0.6, 0.1));
const ABOVE = new Quaternion().setFromEuler(new Euler(-0.72, 0.1, 0.25));
/** Where m whole mirrors meet: how strong the thread is. The edges of a foam count as 1. */
const STRENGTH: Record<number, number> = { 2: 0.42, 3: 0.75, 4: 0.95, 6: 1.15 };
/** Moving by itself, the middle of the picture goes this way (per second). */
const DRIFT = [0.032, 0.014, 0.021];

export interface FilmLook {
  /** Of the films, in nanometres. */
  thickness: number;
  /** In the colours of the Weyl orbits instead of those of thin films. */
  tinted: boolean;
  /** How far films are shown in an endless space, 1 as usual. */
  reach: number;
}

/** A film under the pointer: wall `wall` of the chamber that `word` leads to. */
export interface FilmHover extends Point {
  word: number[];
  wall: number;
  width: number;
}

/**
 * The films on the mirrors of a reflection group, drawn for every pixel by a shader that follows the
 * line of sight from chamber to chamber.
 */
export class FilmsRenderer {
  private readonly stage: Stage;
  private readonly ball: BallCamera;
  private readonly gestures: Gestures;
  private readonly inertia = new Inertia((d) => this.move(d));
  private readonly clock = new FrameClock();
  private readonly quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly uniforms: Record<string, IUniform> = {
    uSize: { value: new Vector2(1, 1) },
    uInverse: { value: new Matrix4() },
    uBack: { value: new Matrix3() },
    uFront: { value: new Vector3() },
    uEye: { value: BallCamera.DISTANCE },
    uScale: { value: 1 },
    uPixel: { value: 0.001 },
    uKappa: { value: 0 },
    uReach: { value: new Vector2(1, 2) },
    uBound: { value: 1 },
    uCells: { value: -1 },
    uSlab: { value: FAR },
    uNearRoom: { value: 0.3 },
    uGain: { value: 1 },
    uWall: { value: new Matrix4() },
    uGram: { value: new Matrix4() },
    uEdge: { value: new Matrix4() },
    uWeight: { value: new Matrix4() },
    uAbsent: { value: new Vector4() },
    uShown: { value: new Vector4() },
    uOrbit: { value: new Vector4() },
    uTint: { value: ORBIT_COLOURS.map(paint) },
    uTinted: { value: 0 },
    uThick: { value: 520 },
    uThread: { value: 0.003 },
    uGrain: { value: 1 },
    uTime: { value: 0 },
    uPicked: { value: new Vector4() },
    uPicking: { value: 0 },
    uNewton: { value: newtonTexture() },
    uSwirl: { value: swirlTexture() },
  };
  private readonly scene = new Scene();
  private readonly screen: Mesh<BufferGeometry, ShaderMaterial>;
  private data: Films | null = null;
  private place: Place | null = null;
  private look: FilmLook = { thickness: 520, tinted: false, reach: 1 };
  private flowing = false;
  private drifting = false;
  private pointer: Point | null = null;
  private held = false;
  /** What the view was last told of the film under the pointer. */
  private told = 'null';

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: FilmHover | null) => void,
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => {},
      { adaptive: true },
    );
    this.ball = new BallCamera(this.stage);
    const quad = new BufferGeometry();
    const corners = Float32Array.from([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
    quad.setAttribute('position', new BufferAttribute(corners, 3));
    this.screen = new Mesh(
      quad,
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: this.uniforms,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.screen.frustumCulled = false;
    this.scene.add(this.screen);
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.ball.drag(from, to),
      rotate: (from, to) => this.inertia.push(this.ball.vector(from, to)),
      zoom: (at, factor) => {
        this.ball.zoomAt(at, factor);
        this.stage.invalidate();
      },
      reset: this.reset,
      changed: this.stage.invalidate,
    });
    const { canvas } = this.stage;
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointermove', this.point);
    canvas.addEventListener('pointerleave', this.leave);
  }

  /** Show a group; `orbits` are the Weyl orbits of its generators. */
  show(data: Films, orbits: number[]): void {
    this.data = data;
    this.place = new Place(data);
    this.leave();
    const u = this.uniforms;
    const { size, coxeter: m, walls, geometry } = data;
    const four = [0, 1, 2, 3];
    const on = (i: number) => (i < size && walls & (1 << i) ? 1 : 0);
    // Films that meet at an edge: the images of either wall come round it m times.
    const sheets = (i: number, j: number) =>
      i < size && j < size && i !== j ? m[i][j] * (on(i) + on(j)) : 0;
    const matrix = (f: (i: number, j: number) => number) =>
      new Matrix4().set(
        ...(four.flatMap((i) => four.map((j) => f(i, j))) as Parameters<Matrix4['set']>),
      );
    const gram = products(data);
    u.uGram.value = matrix((i, j) => gram[i][j]);
    u.uEdge.value = matrix((i, j) =>
      sheets(i, j) > 2 && on(j) ? 1 / Math.sin(Math.PI / m[i][j]) : 0,
    );
    u.uWeight.value = matrix((i, j) =>
      sheets(i, j) ? (on(i) && on(j) ? (STRENGTH[m[i][j]] ?? 1) : 1) : 0,
    );
    u.uAbsent.value.set(...four.map((i) => (i < size ? 0 : 1)));
    u.uShown.value.set(...four.map(on));
    u.uOrbit.value.set(...four.map((i) => (orbits[i] ?? 0) % ORBIT_COLOURS.length));
    u.uKappa.value = KAPPA[geometry];
    u.uGrain.value = GRAIN[geometry];
    u.uNearRoom.value = geometry === 'euclidean' ? 0.6 : 0.3;
    // Many mirrors one behind another are dimmer; flat ones seldom face a window.
    u.uGain.value = geometry === 'euclidean' ? (size === 3 ? 2.2 : 1.4) : data.foam ? 1 : 0.6;
    this.ball.setHome(geometry !== 'euclidean' || size < 3 ? SIDE : size === 3 ? ABOVE : CORNER);
    this.setLook(this.look);
    this.inertia.stop();
    this.stage.recalibrate();
  }

  setLook(look: FilmLook): void {
    this.look = look;
    const u = this.uniforms;
    u.uThick.value = look.thickness;
    u.uTinted.value = look.tinted ? 1 : 0;
    if (this.data) {
      const { geometry, extent, size, foam, walls } = this.data;
      const flat = geometry === 'euclidean';
      const cells = flat && foam !== null;
      const shown = flat ? extent * look.reach : extent;
      const hyperbolic = geometry === 'hyperbolic';
      const [near, far] = reachOf(this.data, look.reach);
      u.uScale.value = hyperbolic ? (foam ? 1 : 0.7) : shown * 1.12;
      u.uReach.value.set(near, far);
      u.uCells.value = cells ? Math.log2(walls) : -1;
      u.uBound.value = hyperbolic ? Math.tanh(far / 2) : cells ? 1.6 * shown : far;
      u.uSlab.value = flat && size < 4 ? SLAB[size] * extent : FAR;
    }
    this.stage.invalidate();
  }

  /** Let the films swirl. */
  setFlow(on: boolean): void {
    this.flowing = on && !this.quiet;
    this.stage.invalidate();
  }

  /** Let the picture move through the space by itself. */
  setDrift(on: boolean): void {
    this.drifting = on && !this.quiet;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.gestures.stop();
    this.inertia.stop();
    this.ball.reset();
    this.place?.reset();
    this.uniforms.uTime.value = 0;
    this.stage.invalidate();
  };

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.release);
    canvas.removeEventListener('pointermove', this.point);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.uniforms.uNewton.value.dispose();
    this.uniforms.uSwirl.value.dispose();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.stage.dispose();
  }

  /** Move what is in the middle of the picture by a vector of the ball. */
  private move(d: Vec): void {
    if (!this.place) return;
    // Lengths near the middle: 2|dx| in the conformal picture of a curved space.
    const k = (this.place.curvature ? 2 : 1) * this.uniforms.uScale.value;
    this.place.move(d.map((x) => k * x));
  }

  private draw(): boolean {
    if (!this.data || !this.place) return false;
    const ms = this.clock.tick();
    const gliding = this.gestures.step();
    const moving = this.inertia.glide(ms, this.held);
    if (this.drifting && !this.held && !moving) {
      const k = ms / 1000 / (this.place.curvature ? 1 : 1 / this.uniforms.uScale.value);
      this.place.move(DRIFT.map((v) => v * k));
    }
    const u = this.uniforms;
    if (this.flowing) u.uTime.value += ms / 1000;
    this.ball.update();
    const { camera, view } = this.ball;
    u.uInverse.value.copy(camera.projectionMatrixInverse);
    u.uBack.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(view.clone().invert()));
    u.uFront.value.set(0, 0, -1).applyMatrix3(u.uBack.value);
    const { canvas } = this.stage;
    u.uSize.value.set(canvas.width, canvas.height);
    u.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / canvas.height;
    u.uWall.value.fromArray(wallsAt(this.data, this.place.pose).flat());
    if (this.pointer) this.pick(this.pointer);
    this.stage.renderer.render(this.scene, camera);
    return this.clock.goesOn(gliding || moving || this.flowing || this.drifting);
  }

  private press = (): void => {
    this.held = true;
    this.inertia.stop();
    this.leave();
  };

  private release = (e: PointerEvent): void => {
    this.held = false;
    // A finger names the film it taps; a mouse has done so already.
    this.point(e);
    this.stage.invalidate();
  };

  private point = (e: PointerEvent): void => {
    if (this.held) return;
    const rect = this.stage.canvas.getBoundingClientRect();
    this.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    this.stage.invalidate();
  };

  private leave = (): void => {
    this.pointer = null;
    this.uniforms.uPicking.value = 0;
    this.told = 'null';
    this.onHover(null);
    this.stage.invalidate();
  };

  private pick(at: Point): void {
    const met = this.filmAt(at);
    const u = this.uniforms;
    u.uPicking.value = met ? 1 : 0;
    if (met) u.uPicked.value.set(...(met.mirror as [number, number, number, number]));
    const hover = met && {
      word: [...this.place!.word, ...met.word],
      wall: met.wall,
      ...at,
      width: this.stage.width,
    };
    // While the picture moves this happens at every frame, and mostly brings nothing new.
    const news = JSON.stringify(hover);
    if (news !== this.told) this.onHover(hover);
    this.told = news;
  }

  /** The film nearest to the eye at a pixel. */
  private filmAt(at: Point): Met | null {
    const { width, height } = this.stage;
    const u = this.uniforms;
    const back = (v: Vector3): Vec => v.applyMatrix3(u.uBack.value).toArray();
    const d = back(
      new Vector3((2 * at.x) / width - 1, 1 - (2 * at.y) / height, 0.5)
        .applyMatrix4(this.ball.camera.projectionMatrixInverse)
        .normalize(),
    );
    const eye = back(new Vector3(0, 0, BallCamera.DISTANCE * u.uScale.value));
    const from = -eye.reduce((s, x, i) => s + x * d[i], 0);
    const x = eye.map((c, i) => c + from * d[i]);
    const kappa = u.uKappa.value as number;
    const [near, far] = [u.uReach.value.x, u.uReach.value.y];
    const left = u.uBound.value ** 2 - x.reduce((s, c) => s + c * c, 0);
    if (left <= 0) return null;
    const seen = ({ x: p, heights, walls }: Spot) => {
      if (Math.hypot(...heights) > u.uSlab.value) return 0;
      const r = Math.hypot(...p);
      const cell = u.uCells.value as number;
      const away =
        kappa > 0
          ? 2 * Math.atanh(Math.min(r, 0.99999))
          : cell < 0
            ? r
            : Math.min(...cellsBeside(walls, cell));
      return Math.min(1, Math.max(0, (far - away) / (far - near)));
    };
    return trace(this.data!, this.place!.pose, { x, d }, kappa, Math.sqrt(left), seen);
  }
}

/** Films fade between these two distances from the middle. */
function reachOf({ geometry, extent, size, foam }: Films, reach: number): [number, number] {
  const times = (share: number[], unit: number): [number, number] => [
    share[0] * unit,
    share[1] * unit,
  ];
  if (geometry === 'hyperbolic') return times(foam ? HYPERBOLIC_REACH : HYPERBOLIC_MIRRORS, reach);
  if (geometry === 'spherical') return times(foam ? FOAM_REACH : MIRROR_REACH, extent);
  return times(foam ? CELL_REACH[size] : FLAT_REACH, extent * reach);
}

/** A colour of the theme in linear light. */
function paint(hex: string): Vector3 {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return new Vector3(r, g, b);
}
