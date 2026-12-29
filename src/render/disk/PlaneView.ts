import {
  BufferAttribute,
  BufferGeometry,
  Matrix3,
  Mesh,
  OrthographicCamera,
  Scene,
  Vector2,
  Vector3,
  type ShaderMaterial,
} from 'three';
import type { DiskScene } from '../../engine/api';
import { Stage } from '../stage';
import { Gestures, type Point } from './gestures';
import { Navigation } from './navigation';

export const GEOMETRY = { spherical: 0, euclidean: 1, hyperbolic: 2 };
/** Disk radius as a fraction of the smaller side of the free area. */
const FIT = 0.46;
/** A press this short (ms) that moves less than this (CSS pixels) is a tap. */
const TAP_MS = 400;
const TAP_MOVE = 5;

/** The uniforms of the folding chunk. */
export function planeUniforms() {
  return {
    uGeometry: { value: 2 },
    uCov: { value: [new Vector3(), new Vector3(), new Vector3()] },
    uVec: { value: [new Vector3(), new Vector3(), new Vector3()] },
    uView: { value: new Matrix3() },
    uParity: { value: 0 },
    uCentre: { value: new Vector2() },
    uScale: { value: 1 },
    uDpr: { value: 1 },
    uInradius: { value: 0.3 },
  };
}

interface Handlers {
  /** Draw a frame; true to go on with another. */
  draw(): boolean;
  /** The second press of a double-click is not a tap. */
  tap?(at: Point): void;
  reset?(): void;
}

interface Options {
  adaptive?: boolean;
  /** What the material is drawn on, in place of a triangle over the whole picture. */
  geometry?: BufferGeometry;
  /** The point of the plane seen at a point of the picture, where the plane is looked at askew. */
  unproject?(p: [number, number]): [number, number];
  /** What a drag with shift or the right button does, in place of turning the plane. */
  rotate?(from: Point, to: Point): void;
  /** The side of the square that the disk fits in, in a free area of this size (CSS pixels). */
  fit?(width: number, height: number): number;
}

/**
 * The plane of a rank-3 reflection group on a canvas: a material that folds each pixel into the
 * chamber, navigated by isometries, with zoom and pan on top.
 */
export class PlaneView {
  readonly stage: Stage;
  readonly scene = new Scene();
  nav: Navigation | null = null;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly geometry: BufferGeometry;
  private readonly gestures: Gestures;
  /** Zoom (1 = fitted) and pan of the disk centre from the centre of the free area, CSS pixels. */
  private zoom = 1;
  private home = 1;
  private turn = 0;
  private pan = { x: 0, y: 0 };
  private press: (Point & { t: number }) | null = null;

  constructor(
    host: HTMLElement,
    private readonly material: ShaderMaterial,
    private readonly on: Handlers,
    private readonly options: Options = {},
  ) {
    this.stage = new Stage(host, () => on.draw(), undefined, options);
    this.geometry = options.geometry ?? wholePicture();
    const mesh = new Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.nav?.drag(this.toDisk(from), this.toDisk(to)),
      rotate: options.rotate ?? ((from, to) => this.rotate(from, to)),
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    this.stage.canvas.addEventListener('pointerdown', this.down);
    this.stage.canvas.addEventListener('pointerup', this.up);
  }

  /**
   * Show a group, at first from a point of its fundamental chamber (default: its centre), turned
   * by an angle and at a zoom of its own.
   */
  show(
    data: DiskScene,
    { centre, turn = 0, zoom = 1 }: { centre?: number[]; turn?: number; zoom?: number } = {},
  ): void {
    this.home = zoom;
    this.turn = turn;
    this.nav = new Navigation(data, centre);
    this.resetView();
    const u = this.material.uniforms;
    u.uGeometry.value = GEOMETRY[data.geometry];
    for (let i = 0; i < 3; i++) {
      u.uCov.value[i].fromArray(data.covectors, 3 * i);
      u.uVec.value[i].fromArray(data.vectors, 3 * i);
    }
    // Distance from the chamber's centre to its nearest wall.
    const s = Math.min(data.covectors[0], data.covectors[3], data.covectors[6]);
    u.uInradius.value =
      data.geometry === 'hyperbolic'
        ? Math.asinh(s)
        : data.geometry === 'spherical'
          ? Math.asin(Math.min(s, 1))
          : s;
    this.stage.invalidate();
  }

  reset(): void {
    this.resetView();
    this.on.reset?.();
    this.stage.invalidate();
  }

  /** Move on by one frame and set the uniforms of the view; true while it glides. */
  update(): boolean {
    if (!this.nav) return false;
    const gliding = this.gestures.step();
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    u.uDpr.value = dpr;
    u.uView.value.set(...(this.nav.view.flat() as Parameters<Matrix3['set']>));
    u.uParity.value = this.nav.parity;
    return gliding;
  }

  render(): void {
    this.stage.renderer.render(this.scene, this.camera);
  }

  /** Disk coordinates of a CSS pixel position. */
  toDisk({ x, y }: Point): [number, number] {
    const { cx, cy, scale } = this.frame();
    const p: [number, number] = [(x - cx) / scale, -(y - cy) / scale];
    return this.options.unproject?.(p) ?? p;
  }

  /** Centre and radius of the unit disk on screen, in CSS pixels. */
  frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    const side = this.options.fit?.(free, height) ?? Math.min(free, height);
    const scale = FIT * side * this.zoom;
    return { cx: free / 2 + this.pan.x, cy: height / 2 + this.pan.y, scale };
  }

  dispose(): void {
    this.stage.canvas.removeEventListener('pointerdown', this.down);
    this.stage.canvas.removeEventListener('pointerup', this.up);
    this.gestures.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.stage.dispose();
  }

  /** Turn by the angle swept about the centre of the disk. */
  private rotate(from: Point, to: Point): void {
    const { cx, cy } = this.frame();
    const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
    this.nav?.rotate(angle(to) - angle(from));
  }

  private resetView(): void {
    this.nav?.reset();
    if (this.turn) this.nav?.rotate(this.turn);
    this.zoom = this.home;
    this.pan = { x: 0, y: 0 };
    this.gestures.stop();
  }

  private zoomAt({ x, y }: Point, factor: number): void {
    const zoom = Math.min(Math.max(this.zoom * factor, 0.4), 400);
    const f = zoom / this.zoom;
    const { cx, cy } = this.frame();
    // Keep the point under the cursor fixed.
    this.pan.x += (x - cx) * (1 - f);
    this.pan.y += (y - cy) * (1 - f);
    this.zoom = zoom;
    this.stage.invalidate();
  }

  private at(e: PointerEvent): Point {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private down = (e: PointerEvent): void => {
    const p = this.at(e);
    const { press } = this;
    const again = press && e.timeStamp - press.t < TAP_MS && near(p, press);
    this.press = e.isPrimary && e.button === 0 && !again ? { ...p, t: e.timeStamp } : null;
  };

  private up = (e: PointerEvent): void => {
    const p = this.at(e);
    if (this.press && e.timeStamp - this.press.t < TAP_MS && near(p, this.press)) this.on.tap?.(p);
  };
}

/** A triangle that covers the whole picture. */
function wholePicture(): BufferGeometry {
  const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  return new BufferGeometry().setAttribute('position', new BufferAttribute(corners, 3));
}

const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < TAP_MOVE;
